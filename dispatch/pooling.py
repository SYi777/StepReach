"""Plan a second compartment from released parcels at the same pickup point."""
from __future__ import annotations

from dataclasses import dataclass
from math import ceil

from .matching import Matcher, minimum_charge
from .models import DeliveryOrder, RobotStateRecord
from .router import RouteResult


@dataclass(frozen=True)
class PairPlan:
    path: RouteResult
    need: float
    kg: float
    via: RouteResult | None = None
    saved_m: float = 0.
    extra_s: float = 0.


# The second customer may spend at most four more minutes in transit than
# on a dedicated trip. Compare like-for-like round trips, not crow-flight radii.
MAX_EXTRA_SEC = 240.
MIN_CYCLE_SAVING = .15


def plan_pair(matcher: Matcher, robot: RobotStateRecord, first: DeliveryOrder,
              second: DeliveryOrder, *, before_loading: bool = True) -> PairPlan | None:
    cfg, graph, energy = matcher.config, matcher.graph, matcher.energy
    kg = first.payload_kg + second.payload_kg
    multi = first.dropoff_poi_id != second.dropoff_poi_id
    if (second.order_id == first.order_id or first.pickup_poi_id != second.pickup_poi_id
            or kg > robot.max_payload_kg or (multi and cfg.strategy not in ('pooled', 'coordinated'))):
        return None
    origin = graph.get_poi(first.pickup_poi_id).node_id
    a = graph.get_poi(first.dropoff_poi_id).node_id
    depot = matcher.depot

    def route(start, end, weight=0.):
        return matcher.router.shortest_path(start, end, payload_kg=weight, avoid_terrains=robot.avoid_terrains)

    path, return_a = route(origin, a, kg), route(a, depot)
    if not path or not return_a:
        return None
    if not multi:
        need = minimum_charge(energy, graph, cfg, None, path, return_a, kg, before_loading=before_loading)
        return PairPlan(path, need, kg) if robot.battery_pct >= need else None

    # The vehicle must be able to abort at A or finish A -> B -> depot.
    b = graph.get_poi(second.dropoff_poi_id).node_id
    via, home = route(a, b, second.payload_kg), route(b, depot)
    solo_a, solo_b = route(origin, a, first.payload_kg), route(origin, b, second.payload_kg)
    if not via or not home or not solo_a or not solo_b:
        return None
    extra = (path.total_time_s + cfg.user_pickup_duration_sec + via.total_time_s
             + cfg.loading_duration_sec - solo_b.total_time_s)
    delay_a = path.total_time_s - solo_a.total_time_s + cfg.loading_duration_sec
    if max(delay_a, extra) > MAX_EXTRA_SEC:
        return None
    separate = (solo_a, return_a, solo_b, home)
    together = (path, via, home)
    saved = sum(p.total_length_m for p in separate) - sum(p.total_length_m for p in together)
    if saved <= 0 or (sum(p.total_time_s for p in together)
                      > (1 - MIN_CYCLE_SAVING) * sum(p.total_time_s for p in separate)):
        return None
    # Two independent handoffs. Include the reserve also required at A when
    # recomputing B, so a marginally feasible plan can actually leave stop A.
    idle = (2 * max(cfg.pickup_timeout_sec, cfg.user_pickup_duration_sec) + 6 * cfg.dt_sec
            + cfg.user_pickup_duration_sec + (2 * cfg.loading_duration_sec if before_loading else 0))
    drain = energy.route_drain_pct
    need = (energy.recharge_threshold_pct + energy.safety_margin_pct + idle * energy.idle_pct_per_sec
            + drain(path, graph, kg) + max(drain(return_a, graph),
                                           drain(via, graph, second.payload_kg) + drain(home, graph)))
    need = ceil(need * 100) / 100
    return PairPlan(path, need, kg, via, saved, extra) if robot.battery_pct >= need else None
