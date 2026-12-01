"""Build a map-wide demo CampusGraph from the checked-in OSM road geometry.

This is an offline data preparation step. It does not infer robot traversability.
Run from the repository root: python navigation/build_full_graph.py
"""

from __future__ import annotations

import json
import math
from collections import defaultdict
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / "assets" / "shahe_topdown.json"
SAMPLE = ROOT / "navigation" / "data" / "campus_graph_sample.json"
OUTPUT = ROOT / "navigation" / "data" / "campus_graph_full.json"


def clip_segment(a, b, bounds):
    """Return the part of one road segment inside the displayed map bounds."""
    xmin, ymin, xmax, ymax = bounds
    dx, dy = b[0] - a[0], b[1] - a[1]
    lo, hi = 0.0, 1.0
    for p, q in ((-dx, a[0] - xmin), (dx, xmax - a[0]),
                 (-dy, a[1] - ymin), (dy, ymax - a[1])):
        if abs(p) < 1e-12:
            if q < 0:
                return None
            continue
        t = q / p
        if p < 0:
            lo = max(lo, t)
        else:
            hi = min(hi, t)
        if lo > hi:
            return None
    return (tuple(round(a[i] + lo * (b[i] - a[i]), 2) for i in (0, 1)),
            tuple(round(a[i] + hi * (b[i] - a[i]), 2) for i in (0, 1)))


def build():
    source = json.loads(SOURCE.read_text(encoding="utf-8"))
    sample = json.loads(SAMPLE.read_text(encoding="utf-8"))
    bounds = source["coordinate_system"]["bounds_xy_m"]
    segments = []
    for road in source["roads"]:
        for index, (a, b) in enumerate(zip(road["points"], road["points"][1:]), 1):
            clipped = clip_segment(a, b, bounds)
            if clipped and math.dist(*clipped) >= 0.1:
                segments.append((road, index, *clipped))

    coordinates = sorted({point for _, _, a, b in segments for point in (a, b)})
    ids = {point: f"n_{index:04d}" for index, point in enumerate(coordinates, 1)}
    neighbors = defaultdict(set)
    for _, _, a, b in segments:
        neighbors[a].add(b)
        neighbors[b].add(a)
    components = []
    unseen = set(coordinates)
    while unseen:
        pending = [min(unseen)]
        component = set(pending)
        unseen.remove(pending[0])
        while pending:
            for point in neighbors[pending.pop()]:
                if point in unseen:
                    unseen.remove(point)
                    component.add(point)
                    pending.append(point)
        components.append(component)
    main_component = max(components, key=len)

    nodes = [{"node_id": ids[p], "x": p[0], "y": p[1],
              "kind": "intersection" if len(neighbors[p]) > 2 else "road_vertex"}
             for p in coordinates]
    edges = []
    for road, index, a, b in segments:
        kind = road["kind"]
        terrain = {"steps": "steps", "footway": "footway", "path": "footway"}.get(kind, "unknown")
        speed = {"steps": 0.3, "footway": 0.6, "path": 0.6}.get(kind, 1.0)
        length = math.dist(a, b)
        edges.append({
            "edge_id": f"osm_{road['id'].replace('/', '_')}_{index:02d}",
            "from_node": ids[a], "to_node": ids[b], "bidirectional": True,
            "length_m": round(length, 3), "width_m": road["width_m"],
            "slope_deg": 0.0, "terrain": terrain, "step_height_m": 0.0,
            "travel_time_s": round(length / speed, 2), "max_speed_mps": speed,
            "closed": a not in main_component,
            "verified_for_real_robot": False, "source_way_id": road["id"],
            "polyline": [a, b],
        })

    pois = sample["pois"]
    for poi in pois:
        point = min(main_component, key=lambda p: math.dist(p, (poi["x"], poi["y"])))
        poi["node_id"] = ids[point]
    return {
        "schema_version": "stepreach/v1", "map_id": "shahe_full_v1", "frame_id": "map",
        "description": "全幅 OSM 道路几何生成的先验演示路网；未接实机。孤立道路默认封闭，坡度、路面、速度为占位值。",
        "pois": pois, "nodes": nodes, "edges": edges,
    }


if __name__ == "__main__":
    graph = build()
    OUTPUT.write_text(json.dumps(graph, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"Wrote {OUTPUT}: {len(graph['nodes'])} nodes, {len(graph['edges'])} edges")
