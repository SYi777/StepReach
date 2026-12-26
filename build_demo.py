r"""Build an offline StepReach WebGL replay from actual scheduler runs.

Usage: .venv\Scripts\python.exe build_demo.py
No server, CDN or browser file access is required at playback time.
"""
from __future__ import annotations

import argparse
import json
from pathlib import Path
from typing import Any

from shapely.geometry import LineString, Polygon
from shapely.ops import unary_union

from dispatch import SimConfig, build_scenario, compute_metrics, run_simulation
from dispatch.router import single_file
from stepreach_interfaces import CampusGraph

ROOT = Path(__file__).resolve().parent
WEB = ROOT / "demo3d"
SCENES = ("fault_demo", "resilience", "normal", "blocked_uncompleted")
STRATEGIES = ("cost_aware", "nearest_idle")


def campus(graph: CampusGraph) -> dict[str, Any]:
    """Clip schematic footprints near the simulation corridors for rendering only."""
    base = json.loads((ROOT / "assets/shahe_topdown.json").read_text(encoding="utf-8"))
    nodes = {p.node_id: (p.x, p.y) for p in graph.nodes}
    edges = []
    for edge in graph.edges:
        points = edge.polyline or [nodes[edge.from_node], nodes[edge.to_node]]
        edges.append(dict(id=edge.edge_id, pts=points, single=single_file(edge),
                          terrain=edge.terrain.value, width=edge.width_m, closed=edge.closed))
    corridors = unary_union([LineString(e["pts"]).buffer(4 if e["single"] else 5.5)
                             for e in edges])
    buildings = []
    for b in base["buildings"]:
        for piece in b["footprint_parts"]:
            shape = Polygon(piece).buffer(0).difference(corridors).simplify(.18)
            for poly in getattr(shape, "geoms", [shape]):
                if poly.geom_type == "Polygon" and poly.area > 25:
                    buildings.append(dict(name=b["name"], h=b["height_m"],
                                          pts=[[round(x, 2), round(y, 2)]
                                               for x, y in list(poly.exterior.coords)[:-1]]))
    return dict(buildings=buildings, roads=base["roads"], areas=base["areas"],
                border=base["campus_boundary"], edges=edges, map_id=graph.map_id,
                pois=[dict(id=p.poi_id, name=p.name, x=p.x, y=p.y, type=p.poi_type.value)
                      for p in graph.pois if p.poi_type.value not in ("HANDOFF", "DEPOT")])


def pack_run(result) -> dict[str, Any]:
    """Keep every timestamp and position, deriving UI state only from events up to t."""
    tracks = {r.robot_id: [] for r in result.robots}
    for f in result.replay_frames:
        tracks[f.robot_id].append([f.sim_time_sec, f.x, f.y, f.yaw, f.battery_pct,
                                   f.nav_state.value, f.motion_mode.value,
                                   f.order_id, f.leg_type.value if f.leg_type else None,
                                   int(f.carrying_cargo)])
    orders = [dict(id=o.order_id, poi=o.dropoff_poi_id, dest=o.dropoff_name,
                   kg=o.payload_kg, start=o.created_time_sec, assign=o.assigned_time_sec,
                   pickup=o.pickup_time_sec, arrive=o.arrived_time_sec, done=o.completed_time_sec,
                   wait=o.wait_to_arrival_sec, state=o.state.value, reason=o.uncompleted_reason,
                   history=o.history_robot_ids, recovery=o.fault_to_delivery_sec)
              for o in result.orders]
    return dict(metrics=compute_metrics(result), tracks=tracks, orders=orders, decisions=result.decisions,
                orderEvents=result.order_events, robotEvents=result.robot_events,
                logs=[dict(t=e.time_sec, lv=e.level, cat=e.category, msg=e.message)
                      for e in result.timeline_logs],
                closures=result.edge_closure_history,
                recoveries=[dict(t=w.created_time_sec, end=w.resolved_time_sec,
                                 oid=w.order_id, rid=w.faulty_robot_id, x=w.fault_x, y=w.fault_y)
                            for w in result.recovery_orders])


def build(out: Path, fleet: int = 3, orders: int = 20, seed: int = 42) -> None:
    graph = CampusGraph.load(ROOT / "examples/campus_graph_sample.json")
    data = dict(seed=seed, campus=campus(graph), runs={})
    for name in SCENES:
        scenario = build_scenario(name, graph, order_count=orders, seed=seed, fleet_size=fleet)
        data["runs"][name] = {}
        for strategy in STRATEGIES:
            result = run_simulation(graph, scenario,
                                    SimConfig(strategy=strategy, max_sim_time_sec=max(10800, orders * 1500 // fleet)))
            data["runs"][name][strategy] = pack_run(result)
            m = compute_metrics(result)
            print(f"{name:22} {strategy:14} {m['completed_orders']}/{orders}   {result.total_sim_time_sec:.0f}s", flush=True)
    write_page(out, data)


def write_page(out: Path, data: dict) -> None:
    def read(name):
        return (WEB / name).read_text(encoding="utf-8")
    payload = json.dumps(data, ensure_ascii=False, allow_nan=False, separators=(",", ":")).replace("<", "\\u003c")
    scripts = "\n".join(read(f) for f in ("vendor/three.min.js", "dog.js", "campus.js", "player.js"))
    page = (read("layout.html").replace("/*STYLE*/", read("style.css"))
            .replace("/*SCRIPTS*/", scripts).replace("/*MODEL*/", payload)
            .replace("<!--LICENSE-->", "<!--\n" + read("vendor/LICENSE-three.txt") + "\n-->"))
    out.parent.mkdir(exist_ok=True, parents=True)
    out.write_text(page, encoding="utf-8", newline="\n")
    print("StepReach 3D:", out.resolve())


if __name__ == "__main__":
    cli = argparse.ArgumentParser(description="生成越达调度三维仿真回放，含四类场景和两种策略")
    cli.add_argument("--out", type=Path, default=ROOT / "outputs/StepReach-3D.html")
    cli.add_argument("--fleet", type=int, choices=range(2, 6), default=3)
    cli.add_argument("--orders", type=int, choices=range(1, 101), metavar="1..100", default=20)
    cli.add_argument("--seed", type=int, default=42)
    args = cli.parse_args()
    build(args.out, args.fleet, args.orders, args.seed)
