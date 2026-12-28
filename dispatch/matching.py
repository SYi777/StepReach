"""Online matching for 2–5 couriers. No access to the scenario or future orders."""
from __future__ import annotations

from dataclasses import dataclass
from math import ceil
from typing import Callable, Optional

from .energy import EnergyModel
from .models import DeliveryOrder, OrderState, RobotStateRecord, RobotWorkState, SimConfig
from .router import CampusRouter, RouteResult, single_file


def minimum_charge(energy: EnergyModel, graph, config: SimConfig, approach: Optional[RouteResult],
                   delivery: RouteResult, home: RouteResult, kg: float, *, before_loading=True, approach_drain=None) -> float:
    """Protect the return trip even if the user never arrives. Round the requirement up."""
    stop = max(config.pickup_timeout_sec, config.user_pickup_duration_sec) + 3 * config.dt_sec
    if before_loading:
        stop += config.loading_duration_sec
    if config.strategy in ("paired", "pooled", "coordinated"):
        stop += config.user_pickup_duration_sec + (config.loading_duration_sec if before_loading else 0)
    need = (energy.recharge_threshold_pct + energy.safety_margin_pct
            + (approach_drain if approach_drain is not None else
               energy.route_drain_pct(approach, graph) if approach else 0)
            + energy.route_drain_pct(delivery, graph, kg)
            + energy.route_drain_pct(home, graph) + stop * energy.idle_pct_per_sec)
    return ceil(need * 100) / 100


@dataclass(frozen=True)
class Offer:
    order: DeliveryOrder
    rid: str
    approach: RouteResult
    score: float
    priority: str
    age: float
    conflict: float
    eta: float
    approach_drain: float = 0.
    cycle: float = 0.


def assign(rows: list[list[Offer]], ids: list[str]) -> tuple[Offer, ...]:
    """Exact one-to-one matching of released orders and free vehicles in O(n k 2^k).

    Each mask carries the best prefix for that exact set of vehicles. Compare
    recovery count first, then cardinality, aged orders and finally total cost.
    A new row reads only the preceding row, so a job cannot be used twice.
    """
    bits = {rid: 1 << i for i, rid in enumerate(ids)}
    states = {0: ((0, 0, 0, 0.0), ())}
    for row in rows:
        following = states.copy()
        for offer in row:
            bit = bits[offer.rid]
            for mask, (value, plan) in states.items():
                if mask & bit:
                    continue
                rank = (value[0] + (offer.priority == 'recovery'), value[1] + 1,
                        value[2] + (offer.priority == 'aged'), value[3] - offer.score)
                target = mask | bit
                if target not in following or rank > following[target][0]:
                    following[target] = (rank, plan + (offer,))
        states = following
    return max(states.values(), key=lambda state: state[0])[1]


class Matcher:
    """Score a single dispatch epoch. Reservations are soft; traffic still owns the lane."""

    def __init__(self, router: CampusRouter, energy: EnergyModel, config: SimConfig):
        self.router, self.energy, self.config = router, energy, config
        self.graph = router.graph
        self.depot = self.graph.get_poi(config.depot_poi_id).node_id
        self.active_edges: dict[str, str] = {}
        self.windows: dict[str, list[tuple[str, float, float]]] = {}

    def passages(self, path: RouteResult, start: float):
        for eid in path.edge_ids:
            edge = self.graph.get_edge(eid)
            end = start + self.router.effective_travel_time(edge)
            if single_file(edge):
                yield eid, start, end
            start = end

    def reserve(self, rid: str, path: RouteResult, start: float) -> None:
        self.windows[rid] = list(self.passages(path, start))

    def bid(self, now: float, robot: RobotStateRecord, order: DeliveryOrder, bid: dict,
            *, has_partner: bool, pending: int,
            has_second_stop: Optional[Callable[[float], bool]] = None) -> Optional[Offer]:
        if order.payload_kg > robot.max_payload_kg:
            bid['reason'] = 'PAYLOAD'
            return None
        pickup = self.graph.get_poi(order.pickup_poi_id).node_id
        door = self.graph.get_poi(order.dropoff_poi_id).node_id
        node = self.router.nearest_node_id(robot.pose.x, robot.pose.y)
        path = self.router.shortest_path
        avoid = robot.avoid_terrains
        approach_drain = None
        if robot.work_state == RobotWorkState.RETURNING:
            # Reuse the navigation planner's actual exit and residual polyline;
            # a nearest-node estimate loses half the approach near a long edge.
            current = self.active_edges.get(robot.robot_id)
            if not current or self.router.is_edge_closed(current):
                return None
            segments = self.router.plan_from_pose(
                (robot.pose.x, robot.pose.y), current, None, pickup, payload_kg=0,
                avoid_terrains=avoid, blocked_edges=())
            if segments is None:
                bid['reason'] = 'ROUTE'
                return None
            seconds = sum(s[2] / s[5] for s in segments)
            approach_drain = (sum(self.energy.segment_drain_pct(s[2], s[4]) for s in segments)
                              + seconds * self.energy.idle_pct_per_sec)
            edges = tuple(dict.fromkeys(s[3] for s in segments if s[3]))
            approach = RouteResult((), edges, sum(s[2] for s in segments), seconds,
                                   tuple(self.graph.get_edge(e).terrain for e in edges))
        else:
            approach = path(node, pickup, avoid_terrains=avoid)
        delivery = path(pickup, door, payload_kg=order.payload_kg, avoid_terrains=avoid)
        home = path(door, self.depot, avoid_terrains=avoid)
        if approach is None or delivery is None or home is None:
            bid['reason'] = 'ROUTE'
            return None
        cfg = self.config
        need = minimum_charge(self.energy, self.graph, cfg, approach, delivery, home, order.payload_kg,
                              approach_drain=approach_drain)
        travel = approach.total_time_s + delivery.total_time_s
        bid.update(pickup_m=approach.total_length_m, travel_s=round(travel, 2), min_battery=need)
        if robot.battery_pct < need:
            bid['reason'] = 'BATTERY'
            return None
        depart = now + approach.total_time_s + cfg.loading_duration_sec
        overlap = sum(max(0., min(end, b) - max(start, a))
                      for eid, start, end in self.passages(delivery, depart)
                      for other, slots in self.windows.items() if other != robot.robot_id
                      for edge, a, b in slots if eid == edge)
        age = max(0., now - order.created_time_sec)
        # The route cycle is the scarce resource under backlog. Towards the
        # end, launch the long tail first so that other vehicles can finish in parallel.
        priority = ('recovery' if order.state == OrderState.PENDING_REDELIVERY else
                    'aged' if age >= 3000 else 'regular')
        cycle = delivery.total_time_s + home.total_time_s
        eta = travel + cfg.loading_duration_sec + overlap
        if priority != 'regular':
            service = -age
        elif pending <= 6 and age > 900:
            service = -0.32 * cycle - 0.45 * age
        else:
            # A second delivery stop may save a trip, but costs additional
            # travel and another handoff. Never prefer this over an equal
            # same-door offer. These are hints, not a reservation.
            service = cycle / 2 if has_partner else cycle
            if not has_partner and has_second_stop is not None:
                spent = (approach_drain if approach_drain is not None else
                         self.energy.route_drain_pct(approach, self.graph))
                if has_second_stop(spent):
                    service = cycle * .68
                    bid['poolable'] = True
            service -= age * (0.14 + 0.0001 * age)
        score = round(approach.total_time_s + service + overlap * 1.6
                      + 0.5 * (100. - robot.battery_pct), 3)
        bid.update(reason='ELIGIBLE', score=score)
        if cfg.strategy == "coordinated" and approach_drain is None:
            approach_drain = self.energy.route_drain_pct(approach, self.graph)
        return Offer(order, robot.robot_id, approach, score, priority, round(age, 1),
                     round(overlap, 1), round(eta, 1), approach_drain or 0., cycle)
