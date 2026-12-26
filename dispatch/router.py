"""语义路网路由引擎（带地形/载重/封路约束的 Dijkstra 最短路 + 折线精确位置插值）。

核心职责：
1. 将 CampusGraph 构建为高效邻接表；
2. 支持运行期动态封路 (close_edge) / 解封 (reopen_edge)；
3. 按 travel_time_s 或 length_m 计算最优路径，并硬过滤封闭路段、超载路段及不可通行地形；
4. 将离散路段序列转换为连续折线轨迹，支持任意行驶里程 s -> (x, y, yaw, current_edge_id) 精确插值。
"""
from __future__ import annotations

from bisect import bisect_left
from dataclasses import dataclass
from functools import lru_cache
import heapq
import math
from typing import Iterable, Optional

from stepreach_interfaces import CampusGraph, GraphEdge, TerrainType

Point = tuple[float, float]
Segment = tuple[Point, Point, float, Optional[str], TerrainType, float]


def single_file(edge: GraphEdge) -> bool:
    """窄道、台阶和明确标记为单车道的路段，两个方向共享一份通行权。"""
    return edge.narrow_single_lane or edge.terrain in (TerrainType.NARROW, TerrainType.STEPS)


@dataclass(frozen=True)
class RouteResult:
    """一次路径规划的完整结果。"""

    node_ids: tuple[str, ...]
    edge_ids: tuple[str, ...]
    total_length_m: float
    total_time_s: float
    terrains: tuple[TerrainType, ...]


@dataclass
class PolylinePoint:
    """沿规划路径上某里程点的精确几何状态。"""

    x: float
    y: float
    yaw: float
    edge_id: Optional[str]
    terrain: TerrainType
    max_speed_mps: float


class CampusRouter:
    """基于 CampusGraph 的带约束 Dijkstra 路径规划器。

    拓扑、地形和载重上限在建图后视为固定。动态路况经下方三个方法更新。
    """

    def __init__(self, graph: CampusGraph) -> None:
        self.graph = graph
        self._nodes = {n.node_id: n for n in graph.nodes}
        self._edges = {e.edge_id: e for e in graph.edges}
        self._closed_edges: set[str] = {e.edge_id for e in graph.edges if e.closed}
        self._speed_overrides: dict[str, float] = {}
        self._revision = 0
        # 绑定到当前实例。封路和限速只影响本次仿真中的缓存，且不持有其他仿真对象。
        self._route = lru_cache(maxsize=2048)(self._dijkstra)
        self._payload_limits = sorted({e.max_payload_kg for e in graph.edges if e.max_payload_kg is not None})
        self._payload_limits.append(math.inf)
        self._adj: dict[str, list[tuple[str, str]]] = {n.node_id: [] for n in graph.nodes}
        for e in graph.edges:
            self._adj[e.from_node].append((e.to_node, e.edge_id))
            if e.bidirectional:
                self._adj[e.to_node].append((e.from_node, e.edge_id))

    @property
    def closed_edge_ids(self) -> list[str]:
        return sorted(self._closed_edges)

    @property
    def revision(self) -> int:
        """路况版本号，供导航进度与调度预估判断是否需要重新计算。"""
        return self._revision

    def _invalidate(self) -> None:
        self._revision += 1
        self._route.cache_clear()  # 包括此前判定为不可达的路径

    def close_edge(self, edge_id: str) -> None:
        if edge_id in self._edges and edge_id not in self._closed_edges:
            self._closed_edges.add(edge_id)
            self._invalidate()

    def reopen_edge(self, edge_id: str) -> None:
        if edge_id in self._closed_edges:
            self._closed_edges.remove(edge_id)
            self._invalidate()

    def set_speed_limit(self, edge_id: str, speed_mps: float) -> None:
        if edge_id in self._edges and speed_mps > 0:
            edge = self._edges[edge_id]
            limit = min(edge.max_speed_mps, float(speed_mps))
            if limit != self.effective_speed(edge):
                self._speed_overrides[edge_id] = limit
                self._invalidate()

    def is_edge_closed(self, edge_id: str) -> bool:
        return edge_id in self._closed_edges

    def effective_speed(self, edge: GraphEdge) -> float:
        base = edge.max_speed_mps
        if edge.edge_id in self._speed_overrides:
            return min(base, self._speed_overrides[edge.edge_id])
        return base

    def effective_travel_time(self, edge: GraphEdge) -> float:
        return max(edge.travel_time_s, edge.length_m / self.effective_speed(edge))

    def nearest_node_id(self, x: float, y: float) -> str:
        """将任意二维平面坐标吸附到最近路网拓扑节点。"""
        best_id = ""
        best_dist = float("inf")
        for nid, node in self._nodes.items():
            d = math.hypot(node.x - x, node.y - y)
            if d < best_dist:
                best_dist = d
                best_id = nid
        return best_id

    def shortest_path(
        self,
        start_node_id: str,
        goal_node_id: str,
        *,
        payload_kg: float = 0.0,
        avoid_terrains: Iterable[TerrainType] = (),
        extra_blocked_edges: Iterable[str] = (),
        weight: str = "time",
    ) -> Optional[RouteResult]:
        """带约束 Dijkstra 最短路搜索。

        参数:
            weight: "time"（按通行时间最优，默认）或 "distance"（按路程长度最短）。
            payload_kg: 当前载重；若路段设置 max_payload_kg 且超载则自动跳过。
            avoid_terrains: 需硬过滤的地形集合（如普通轮式车避开 steps）。
            extra_blocked_edges: 本次查询额外临时排除的边。
        """
        if start_node_id not in self._nodes or goal_node_id not in self._nodes:
            return None
        # 路径仅依赖是否超过每条边的限载。同区间的重量可以共享结果，
        # bisect_left 保证等于上限时仍可通行。能耗计算仍用订单原始重量。
        band = bisect_left(self._payload_limits, payload_kg)
        return self._route(start_node_id, goal_node_id, self._payload_limits[band],
                           frozenset(avoid_terrains), frozenset(extra_blocked_edges), weight)

    def _dijkstra(
        self, start_node_id: str, goal_node_id: str, payload_kg: float,
        forbidden_terrains: frozenset[TerrainType], extra_blocked_edges: frozenset[str], weight: str,
    ) -> Optional[RouteResult]:
        if start_node_id == goal_node_id:
            return RouteResult(
                node_ids=(start_node_id,),
                edge_ids=(),
                total_length_m=0.0,
                total_time_s=0.0,
                terrains=(),
            )

        blocked = self._closed_edges | extra_blocked_edges

        # (累计代价, 当前节点)
        pq: list[tuple[float, str]] = [(0.0, start_node_id)]
        best_cost: dict[str, float] = {start_node_id: 0.0}
        prev: dict[str, tuple[str, str]] = {}

        while pq:
            cur_cost, u = heapq.heappop(pq)
            if cur_cost > best_cost.get(u, float("inf")):
                continue
            if u == goal_node_id:
                break

            for v, eid in self._adj[u]:
                if eid in blocked:
                    continue
                edge = self._edges[eid]
                if edge.terrain in forbidden_terrains:
                    continue
                if edge.max_payload_kg is not None and payload_kg > edge.max_payload_kg:
                    continue

                step_cost = edge.length_m if weight == "distance" else self.effective_travel_time(edge)
                new_cost = cur_cost + step_cost
                if new_cost < best_cost.get(v, float("inf")):
                    best_cost[v] = new_cost
                    prev[v] = (u, eid)
                    heapq.heappush(pq, (new_cost, v))

        if goal_node_id not in prev:
            return None

        # 回溯还原节点与边序列
        nodes_rev: list[str] = [goal_node_id]
        edges_rev: list[str] = []
        cur = goal_node_id
        while cur != start_node_id:
            parent, eid = prev[cur]
            edges_rev.append(eid)
            nodes_rev.append(parent)
            cur = parent

        nodes_rev.reverse()
        edges_rev.reverse()
        total_len = sum(self._edges[eid].length_m for eid in edges_rev)
        total_time = sum(self.effective_travel_time(self._edges[eid]) for eid in edges_rev)
        terrains = tuple(self._edges[eid].terrain for eid in edges_rev)
        return RouteResult(
            node_ids=tuple(nodes_rev),
            edge_ids=tuple(edges_rev),
            total_length_m=round(total_len, 2),
            total_time_s=round(total_time, 2),
            terrains=terrains,
        )

    def _edge_points(self, edge: GraphEdge, start_node: str) -> list[Point]:
        """规范正反向折线，双向宽路靠右行驶，在节点处平滑并回中心线。"""
        start, end = self._nodes[edge.from_node], self._nodes[edge.to_node]
        points = [(start.x, start.y), *(tuple(p) for p in edge.polyline[1:-1]), (end.x, end.y)]
        if start_node == edge.to_node:
            points.reverse()
        pts = [points[0]]
        for point in points[1:]:
            if math.dist(pts[-1], point) > 1e-6:
                pts.append(point)
        if single_file(edge) or not edge.bidirectional or edge.width_m < 3.0 or len(pts) < 2:
            return pts
        # 在直道两端增加缓入点，避免从路口直接横移到对向车道。
        side = min(1.0, edge.width_m / 4)
        road = [pts[0]]
        for i, (a, b) in enumerate(zip(pts, pts[1:])):
            length = math.dist(a, b)
            inset = min(4., length / 3)
            dx, dy = (b[0] - a[0]) / length, (b[1] - a[1]) / length
            if i == 0:
                road.append((a[0] + dx * inset, a[1] + dy * inset))
            if i == len(pts) - 2:
                road.append((b[0] - dx * inset, b[1] - dy * inset))
            road.append(b)
        result = [road[0]]
        for a, p, b in zip(road, road[1:], road[2:]):
            scale = min(side, math.dist(road[0], p) / 4, math.dist(road[-1], p) / 4)
            ratio = scale / max(1e-6, math.dist(a, b))
            result.append((p[0] + (b[1] - a[1]) * ratio, p[1] - (b[0] - a[0]) * ratio))
        return result + [road[-1]]

    def _segments(self, edge: GraphEdge, pts: list[Point]) -> list[Segment]:
        return [
            (a, b, math.dist(a, b), edge.edge_id, edge.terrain, self.effective_speed(edge))
            for a, b in zip(pts, pts[1:]) if math.dist(a, b) > 1e-6
        ]

    def build_route_segments(self, route: RouteResult, start_xy: Optional[Point] = None) -> list[Segment]:
        """按行驶方向将节点路径展开为连续的、带路段标识的几何轨迹。"""
        segments: list[Segment] = []
        if not route.node_ids:
            return segments
        first_node = self._nodes[route.node_ids[0]]
        first = (first_node.x, first_node.y)
        if start_xy is not None and math.dist(first, start_xy) > 1e-6:
            segments.append((start_xy, first, math.dist(first, start_xy), None, TerrainType.ASPHALT, 1.2))
        for i, eid in enumerate(route.edge_ids):
            edge = self._edges[eid]
            segments.extend(self._segments(edge, self._edge_points(edge, route.node_ids[i])))
        return segments

    def plan_from_pose(
        self, xy: Point, current_edge_id: Optional[str], entry_node: Optional[str],
        goal_node: str, *, payload_kg: float, avoid_terrains: Iterable[TerrainType],
        blocked_edges: Iterable[str],
    ) -> Optional[list[Segment]]:
        """在途重派先沿当前道路到合法出口，再走拓扑最短路，避免直线穿楼。

        若当前道路被封，双向道路只允许原路退出。单向道路没有安全出口则拒绝规划。
        """
        edge = self._edges.get(current_edge_id) if current_edge_id else None
        blocked, avoid = set(blocked_edges) | self._closed_edges, set(avoid_terrains)
        if not edge:
            route = self.shortest_path(
                self.nearest_node_id(*xy), goal_node, payload_kg=payload_kg,
                avoid_terrains=avoid, extra_blocked_edges=blocked,
            )
            return None if route is None else self.build_route_segments(route, start_xy=xy)

        candidates: list[tuple[float, list[Segment]]] = []
        for origin, dest in ((edge.from_node, edge.to_node), (edge.to_node, edge.from_node)):
            if origin == edge.to_node and not edge.bidirectional:
                continue
            if edge.edge_id in blocked and (dest != entry_node or not edge.bidirectional):
                continue
            # 先选定出口，之后的路径不再倒回此路段。
            route = self.shortest_path(
                dest, goal_node, payload_kg=payload_kg, avoid_terrains=avoid,
                extra_blocked_edges=blocked | {edge.edge_id},
            )
            if route is None:
                continue
            pts = self._edge_points(edge, origin)
            # 当前位姿投影到该方向的车道，在转向时也计入横向距离。
            best = float("inf")
            tail: list[Point] = []
            for i, (a, b) in enumerate(zip(pts, pts[1:])):
                dx, dy = b[0] - a[0], b[1] - a[1]
                t = ((xy[0] - a[0]) * dx + (xy[1] - a[1]) * dy) / max(1e-12, dx*dx + dy*dy)
                t = max(0., min(1., t))
                p = (a[0] + dx*t, a[1] + dy*t)
                if math.dist(xy, p) < best:
                    best = math.dist(xy, p)
                    tail = [xy, p, *pts[i+1:]]
            prefix = self._segments(edge, tail)
            cost = sum(s[2] / s[5] for s in prefix) + route.total_time_s
            candidates.append((cost, prefix + self.build_route_segments(route)))
        return min(candidates, key=lambda q: q[0])[1] if candidates else None
