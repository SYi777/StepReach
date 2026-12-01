"""Route planning on the shared CampusGraph, without robot control or ROS dependencies."""

from __future__ import annotations

import heapq
import math
from collections import defaultdict


def _point_on_line(points, lengths, distance):
    if distance <= 0:
        return points[0]
    if distance >= lengths[-1]:
        return points[-1]
    for index in range(len(points) - 1):
        if distance <= lengths[index + 1]:
            segment = lengths[index + 1] - lengths[index]
            fraction = (distance - lengths[index]) / segment if segment else 0.0
            a, b = points[index], points[index + 1]
            return (a[0] + fraction * (b[0] - a[0]), a[1] + fraction * (b[1] - a[1]))
    return points[-1]


def _slice_line(points, lengths, start_fraction, end_fraction):
    start = start_fraction * lengths[-1]
    end = end_fraction * lengths[-1]
    result = [_point_on_line(points, lengths, start)]
    result.extend(points[i] for i in range(1, len(points) - 1) if start < lengths[i] < end)
    result.append(_point_on_line(points, lengths, end))
    return result


class RoutePlanner:
    """Snap arbitrary map coordinates to graph edges and find a directed route."""

    def __init__(self, graph):
        if hasattr(graph, "to_dict"):
            graph = graph.to_dict()
        if not isinstance(graph, dict) or any(not isinstance(graph.get(key), list) for key in ("pois", "nodes", "edges")):
            raise ValueError("路网需要包含 pois、nodes 和 edges 数组")
        if graph.get("schema_version") != "stepreach/v1" or not graph.get("map_id") or not graph.get("frame_id"):
            raise ValueError("路网需要有效的 schema_version、map_id 和 frame_id")
        self.graph = graph
        self.nodes = {node["node_id"]: node for node in graph["nodes"]}
        if len(self.nodes) != len(graph["nodes"]):
            raise ValueError("node_id 不能重复")
        for poi in graph["pois"]:
            if poi["node_id"] not in self.nodes or not all(math.isfinite(float(poi[key])) for key in ("x", "y")):
                raise ValueError(f"POI {poi.get('poi_id', '?')} 坐标或关联节点无效")
        self.edges = []
        seen_edges = set()
        for edge in graph["edges"]:
            edge_id = edge["edge_id"]
            if edge_id in seen_edges:
                raise ValueError(f"edge_id 重复：{edge_id}")
            seen_edges.add(edge_id)
            if edge["from_node"] not in self.nodes or edge["to_node"] not in self.nodes:
                raise ValueError(f"路段 {edge_id} 引用了不存在的节点")
            points = [tuple(map(float, point)) for point in edge.get("polyline", [])]
            if len(points) < 2:
                a, b = self.nodes[edge["from_node"]], self.nodes[edge["to_node"]]
                points = [(float(a["x"]), float(a["y"])), (float(b["x"]), float(b["y"]))]
            lengths = [0.0]
            for a, b in zip(points, points[1:]):
                lengths.append(lengths[-1] + math.dist(a, b))
            if lengths[-1] <= 0 or float(edge["length_m"]) <= 0:
                raise ValueError(f"路段 {edge_id} 长度无效")
            self.edges.append((edge, points, lengths))

    def plan(self, start, goal, *, avoid_terrains=(), blocked_edge_ids=(), metric="distance"):
        if metric not in ("distance", "time"):
            raise ValueError("metric 只能是 distance 或 time")
        start = tuple(map(float, start))
        goal = tuple(map(float, goal))
        if len(start) != 2 or len(goal) != 2 or not all(map(math.isfinite, start + goal)):
            raise ValueError("起终点需要有效的二维坐标")
        avoid = set(avoid_terrains)
        blocked = set(blocked_edge_ids)
        usable = [record for record in self.edges if not record[0].get("closed", False)
                  and record[0]["edge_id"] not in blocked and record[0].get("terrain") not in avoid]
        if not usable:
            raise ValueError("没有可用路段，请检查封路和地形过滤条件")

        def snap(point):
            best = None
            for edge, points, lengths in usable:
                for i, (a, b) in enumerate(zip(points, points[1:])):
                    dx, dy = b[0] - a[0], b[1] - a[1]
                    length_sq = dx * dx + dy * dy
                    fraction = max(0.0, min(1.0, ((point[0] - a[0]) * dx + (point[1] - a[1]) * dy) / length_sq)) if length_sq else 0.0
                    projected = (a[0] + fraction * dx, a[1] + fraction * dy)
                    distance = math.dist(point, projected)
                    along = lengths[i] + fraction * (lengths[i + 1] - lengths[i])
                    candidate = (distance, edge["edge_id"], along / lengths[-1], projected)
                    if best is None or candidate[:2] < best[:2]:
                        best = candidate
            return best

        start_snap, goal_snap = snap(start), snap(goal)
        adjacency = defaultdict(list)
        for edge, points, lengths in usable:
            edge_id = edge["edge_id"]
            cuts = [(0.0, edge["from_node"]), (1.0, edge["to_node"])]
            if edge_id == start_snap[1]:
                cuts.append((start_snap[2], "@start"))
            if edge_id == goal_snap[1]:
                cuts.append((goal_snap[2], "@goal"))
            cuts.sort()
            edge_length = float(edge["length_m"])
            edge_time = float(edge.get("travel_time_s") or edge_length / float(edge.get("max_speed_mps") or 1.0))
            for (t1, node1), (t2, node2) in zip(cuts, cuts[1:]):
                segment = _slice_line(points, lengths, t1, t2)
                distance = edge_length * (t2 - t1)
                duration = edge_time * (t2 - t1)
                adjacency[node1].append((node2, edge_id, distance, duration, segment))
                # A virtual point at a junction may coincide with a node. Its
                # zero-length connection must work in both directions even on
                # a one-way road.
                if edge.get("bidirectional", False) or distance < 1e-9:
                    adjacency[node2].append((node1, edge_id, distance, duration, list(reversed(segment))))

        costs = {"@start": 0.0}
        previous = {}
        queue = [(0.0, "@start")]
        while queue:
            cost, node = heapq.heappop(queue)
            if cost > costs[node]:
                continue
            if node == "@goal":
                break
            for arc in adjacency[node]:
                next_node, _, distance, duration, _ = arc
                next_cost = cost + (distance if metric == "distance" else duration)
                if next_cost < costs.get(next_node, math.inf):
                    costs[next_node] = next_cost
                    previous[next_node] = (node, arc)
                    heapq.heappush(queue, (next_cost, next_node))
        if "@goal" not in costs:
            raise ValueError("当前路网中起点与终点不连通；可检查封路或改选位置")

        arcs = []
        node = "@goal"
        while node != "@start":
            node, arc = previous[node]
            arcs.append(arc)
        arcs.reverse()
        polyline = [start_snap[3]]
        edge_ids = []
        for _, edge_id, distance, _, segment in arcs:
            if distance > 1e-9 and (not edge_ids or edge_ids[-1] != edge_id):
                edge_ids.append(edge_id)
            for point in segment[1:]:
                if math.dist(polyline[-1], point) > 1e-8:
                    polyline.append(point)
        return {
            "map_id": self.graph.get("map_id"),
            "metric": metric,
            "start": {"requested": start, "snapped": start_snap[3], "snap_distance_m": start_snap[0], "edge_id": start_snap[1]},
            "goal": {"requested": goal, "snapped": goal_snap[3], "snap_distance_m": goal_snap[0], "edge_id": goal_snap[1]},
            "distance_m": round(sum(arc[2] for arc in arcs), 2),
            "eta_sec": round(sum(arc[3] for arc in arcs), 1),
            "edge_ids": edge_ids,
            "polyline": polyline,
        }
