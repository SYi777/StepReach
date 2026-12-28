"""重新下发导航指令前，按剩余行程复核电量。"""
from __future__ import annotations

import math

from stepreach_interfaces import LegType, TerrainType

from .matching import Matcher, minimum_charge
from .models import DeliveryOrder, RobotStateRecord


def travel_charge(matcher: Matcher, robot: RobotStateRecord, current_edge: str | None,
                  blocked: list[str], target_id: str, payload: float) -> float:
    """从实际位置沿路网到达目标，用较保守的可行退出方向核算。"""
    router, graph, energy = matcher.router, matcher.graph, matcher.energy
    target = graph.get_poi(target_id)
    xy = (robot.pose.x, robot.pose.y)
    entries = [None]
    if current_edge:
        try:
            edge = graph.get_edge(current_edge)
        except KeyError:
            return math.inf
        if current_edge in blocked or router.is_edge_closed(current_edge):
            # V1 只上报所在道路，未上报进入方向。封路时按可行退出方向中较高的预算校验。
            entries = [edge.from_node, edge.to_node]
    costs = []
    for entry in entries:
        path = router.plan_from_pose(xy, current_edge, entry, target.node_id, payload_kg=payload,
                                     avoid_terrains=robot.avoid_terrains, blocked_edges=blocked)
        if path is None:
            continue
        cost = sum(energy.segment_drain_pct(s[2], s[4], payload)
                   + s[2] / s[5] * energy.idle_pct_per_sec for s in path)
        end = path[-1][1] if path else xy
        tail = math.dist(end, (target.x, target.y))
        costs.append(cost + energy.segment_drain_pct(tail, TerrainType.ASPHALT, payload)
                     + tail / 1.2 * energy.idle_pct_per_sec)
    if not costs:
        return math.inf
    return max(costs)


def reroute_charge(matcher: Matcher, robot: RobotStateRecord, current_edge: str | None,
                   blocked: list[str], order: DeliveryOrder | None, partner: DeliveryOrder | None,
                   payload: float) -> float:
    """从当前车道退出到目标点，再为余下的交付与返程留足电量。无可行路线返回 inf。"""
    router, graph = matcher.router, matcher.graph
    cfg, energy = matcher.config, matcher.energy
    target = graph.get_poi(robot.current_target_poi_id)
    remaining = travel_charge(matcher, robot, current_edge, blocked, target.poi_id, payload)
    if not math.isfinite(remaining):
        return math.inf
    # 空载去西门取件也能先回充。仅对锁仓前会重新检查电量的策略允许分段核验。
    returning_empty = (robot.current_leg_type == LegType.TO_PICKUP and target.node_id == matcher.depot
                       and cfg.strategy in ("cost_aware", "paired", "pooled", "coordinated"))
    if returning_empty or robot.current_leg_type in (LegType.RETURN_TO_DEPOT, LegType.TO_CHARGE):
        return math.ceil((remaining + energy.safety_margin_pct) * 100) / 100
    if order is None:
        return math.inf

    def route(start, end, kg=0.):
        return router.shortest_path(start, end, payload_kg=kg, avoid_terrains=robot.avoid_terrains)

    # 临时行人障碍仅影响当前段。永久封路已经写入路由器，后续段也会避开。
    first = graph.get_poi(order.dropoff_poi_id).node_id
    home = route(first, matcher.depot)
    loading = robot.current_leg_type == LegType.TO_PICKUP
    # 载货时，remaining 已含从当前位姿到首站的全部路程，不能再次计入。
    delivery = route(target.node_id, first, order.payload_kg)
    if delivery is None or home is None:
        return math.inf
    need = minimum_charge(energy, graph, cfg, None, delivery, home, order.payload_kg,
                          before_loading=loading, approach_drain=remaining)
    if partner is None or partner.dropoff_poi_id == order.dropoff_poi_id:
        return need
    second = graph.get_poi(partner.dropoff_poi_id).node_id
    via, back = route(first, second, partner.payload_kg), route(second, matcher.depot)
    if via is None or back is None:
        return math.inf
    stop = max(cfg.pickup_timeout_sec, cfg.user_pickup_duration_sec) + 3 * cfg.dt_sec
    onward = minimum_charge(energy, graph, cfg, None, via, back, partner.payload_kg,
                            before_loading=False, approach_drain=remaining + stop * energy.idle_pct_per_sec)
    return max(need, onward)
