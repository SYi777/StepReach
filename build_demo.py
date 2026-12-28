r"""Build an offline StepReach WebGL replay from actual scheduler runs.

Usage: .venv\Scripts\python.exe build_demo.py
No server, CDN or browser file access is required at playback time.
"""
from __future__ import annotations

import argparse
import base64
import csv
import json
from pathlib import Path
from typing import Any

from shahe_scene import GRAPH, campus

from dispatch import SimConfig, build_scenario, compute_metrics, run_simulation
from stepreach_interfaces import CampusGraph

ROOT = Path(__file__).resolve().parent
WEB = ROOT / "demo3d"
SCENES = ("fault_demo", "resilience", "normal", "blocked_uncompleted")
STRATEGIES = ("pooled", "paired", "cost_aware", "nearest_idle", "coordinated")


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
                                 oid=w.order_id, partner=w.companion_order_id, rid=w.faulty_robot_id, x=w.fault_x, y=w.fault_y)
                            for w in result.recovery_orders])


def build(out: Path, fleet: int = 3, orders: int = 20, seed: int = 42) -> None:
    graph = CampusGraph.load(GRAPH)
    textures = {asset.stem: "data:image/jpeg;base64," + base64.b64encode(asset.read_bytes()).decode()
                for asset in sorted((WEB / "textures").glob("*.jpg"))}
    data = dict(seed=seed, campus=campus(graph), textures=textures, runs={})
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


def encode_tracks(data: dict) -> dict:
    """Intern four repeated string fields for the offline bundle. Leave API responses unchanged."""
    if "trackLabels" in data:
        return data
    labels = {}
    runs = {}
    for name, strategies in data["runs"].items():
        runs[name] = {}
        for strategy, run in strategies.items():
            tracks = {}
            for rid, track in run["tracks"].items():
                tracks[rid] = [
                    [int(n) if type(n) is float and n.is_integer() else n for n in frame[:5]]
                    + [labels.setdefault(v, len(labels)) for v in frame[5:9]] + frame[9:]
                    for frame in track
                ]
            runs[name][strategy] = {**run, "tracks": tracks}
    return {**data, "runs": runs, "trackLabels": list(labels)}


def coordination_study():
    """Keep the historical paired comparisons separate from a custom replay."""
    from compare_coordinated import GROUPS, POLICIES, cases, summarize
    with (ROOT / 'docs/coordinated_trials.csv').open(encoding='utf-8-sig', newline='') as stream:
        raw = list(csv.DictReader(stream))
    table = {}
    fields = ('avg_wait_to_arrival_sec', 'p95_wait_to_arrival_sec', 'total_distance_m',
              'delivery_trips', 'total_charge_sessions', 'narrow_wait_sec')
    for group in GROUPS:
        rows = [row for row in raw if row['group'] == group]
        summarize(rows)  # Checks duplicates and identical signed order IDs within each pair.
        index = {(r['scene'], int(r['seed']), int(r['fleet']), int(r['orders']), r['strategy']): r for r in rows}
        table[group] = []
        for _, scene, seed, fleet, count in cases(group):
            a, b = [index.pop((scene, seed, fleet, count, policy)) for policy in POLICIES]
            table[group].append(dict(scene=scene, seed=seed, fleet=fleet, count=count,
                                     signed=int(a['completed_orders']),
                                     metrics=[[float(r[field]) for r in (a, b)] for field in fields]))
        if index:
            raise ValueError('Unexpected runs in coordination study')
    return table


def write_page(out: Path, data: dict) -> None:
    data = {**encode_tracks(data), "study": coordination_study()}
    def read(name):
        return (WEB / name).read_text(encoding="utf-8")
    renders = {asset.stem: "data:image/jpeg;base64," + base64.b64encode(asset.read_bytes()).decode()
               for asset in sorted((WEB / "renders").glob("*.jpg"))}
    aerial = WEB / "aerial"
    layers = {asset.stem: "data:image/jpeg;base64," + base64.b64encode(asset.read_bytes()).decode()
              for asset in sorted(aerial.glob("*.jpg"))}
    calibration = aerial / "lenses.json"
    lenses = json.loads(calibration.read_text(encoding="utf-8")) if calibration.exists() else {}
    sources = json.loads((ROOT / 'assets' / 'shahe_references.json').read_text(encoding='utf-8'))
    survey = json.loads((ROOT / 'assets' / 'shahe_survey.json').read_text(encoding='utf-8'))
    plan = base64.b64encode((ROOT / "docs" / "shahe_entrances.svg").read_bytes()).decode()
    payload = json.dumps({**data, "siteReferences": sources, "siteSurvey": survey, "entrancePlan": "data:image/svg+xml;base64," + plan, "renders": renders, "aerial": layers, "lenses": lenses}, ensure_ascii=False, allow_nan=False, separators=(",", ":")).replace("<", "\\u003c")
    scripts = "\n".join(read(f) for f in ("vendor/three.min.js", "dog.js", "foliage.js", "horizon.js", "grounds.js", "streets.js", "terrain.js", "library.js", "academic.js", "roofscape.js", "waterside.js", "southgate.js", "public_teaching.js", "school_details.js", "service_details.js", "court_tree.js", "inner_street.js", "residences.js", "westgate.js", "cycle_parking.js", "architecture.js", "orbit.js", "cycles.js", "campus.js", "flight.js", "player.js"))
    page = (read("layout.html").replace("/*STYLE*/", read("style.css"))
            .replace("/*SCRIPTS*/", scripts).replace("/*MODEL*/", payload)
            .replace("<!--LICENSE-->", "<!--\n" + read("vendor/LICENSE-three.txt") + "\n-->"))
    out.parent.mkdir(exist_ok=True, parents=True)
    out.write_text(page, encoding="utf-8", newline="\n")
    print("StepReach 3D:", out.resolve())


if __name__ == "__main__":
    cli = argparse.ArgumentParser(description="生成越达调度三维仿真回放，含四类场景和五种策略")
    cli.add_argument("--out", type=Path, default=ROOT / "outputs/StepReach-3D.html")
    cli.add_argument("--fleet", type=int, choices=range(2, 6), default=3)
    cli.add_argument("--orders", type=int, choices=range(1, 101), metavar="1..100", default=20)
    cli.add_argument("--seed", type=int, default=42)
    args = cli.parse_args()
    build(args.out, args.fleet, args.orders, args.seed)
