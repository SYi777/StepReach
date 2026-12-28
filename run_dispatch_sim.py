"""StepReach 第一阶段二维调度模拟器，支持 2–5 台机器人。

常用命令（在仓库根目录运行）：
  1. 默认综合异常演示（低电回充 + 遇障停车 + 封路绕行 + 空载改派 + 载货人工回收补送）：
     .venv\\Scripts\\python.exe run_dispatch_sim.py

  2. 纯正常午高峰基线演示：
     .venv\\Scripts\\python.exe run_dispatch_sim.py --scenario normal

  3. 永久封路导致部分订单不可达归因演示：
     .venv\\Scripts\\python.exe run_dispatch_sim.py --scenario blocked_uncompleted

  4. 双策略对照评测（nearest_idle 基线 vs cost_aware 综合代价，为大创实验对比打底）：
     .venv\\Scripts\\python.exe run_dispatch_sim.py --scenario fault_demo --compare

  5. 五机演练断联核对、无人取件和补送：
     .venv\\Scripts\\python.exe run_dispatch_sim.py --scenario resilience --fleet 5
"""
from __future__ import annotations

import argparse
import json
from pathlib import Path

from stepreach_interfaces import CampusGraph

from dispatch.engine import run_simulation
from dispatch.models import SimConfig
from dispatch.reporter import (
    compute_metrics,
    export_orders_csv,
    export_replay_jsonl,
    export_summary_markdown,
    format_console_summary,
)
from dispatch.scenarios import SimulationScenario, build_scenario
from dispatch.visualizer import export_interactive_html, render_overview_png

ROOT = Path(__file__).resolve().parent


def _validate_scenario(graph: CampusGraph, scenario: SimulationScenario, config: SimConfig) -> None:
    """自定义路网必须包含本剧本要操作的边和站点，避免静默跳过故障。"""
    targets = {event.target_id for event in scenario.events
               if event.event_type in {"CLOSE_EDGE", "REOPEN_EDGE"}}
    missing_edges = targets - {edge.edge_id for edge in graph.edges}
    if missing_edges:
        raise ValueError(f"路网缺少场景 {scenario.name} 所需路段 {', '.join(sorted(missing_edges))}，"
                         "请补全路网或选择 --scenario normal")
    points = {config.depot_poi_id, config.pickup_poi_id}
    points.update(order.pickup_poi_id for order in scenario.orders)
    points.update(order.dropoff_poi_id for order in scenario.orders)
    missing_points = points - {poi.poi_id for poi in graph.pois}
    if missing_points:
        raise ValueError(f"路网缺少场景 {scenario.name} 所需站点 {', '.join(sorted(missing_points))}")


def _run_once(
    graph: CampusGraph,
    scenario_name: str,
    strategy: str,
    order_count: int,
    seed: int,
    out_root: Path,
    map_bounds: list[float],
    base_map_png: Path,
    fleet_size: int = 3,
) -> dict[str, object]:
    scenario = build_scenario(scenario_name, graph, order_count=order_count, seed=seed, fleet_size=fleet_size)
    # 与三维导出采用相同的上限，较小车队处理大批量订单时保留充分的返程时间。
    config = SimConfig(strategy=strategy, max_sim_time_sec=max(10800, order_count * 1500 // fleet_size))
    _validate_scenario(graph, scenario, config)
    result = run_simulation(graph, scenario, config=config)

    print(format_console_summary(result))

    out_dir = out_root / f"{scenario_name}_{strategy}"
    csv_path = export_orders_csv(result, out_dir / "orders_report.csv")
    md_path = export_summary_markdown(result, out_dir / "summary.md")
    jsonl_path = export_replay_jsonl(result, out_dir / "replay_frames.jsonl")
    png_path = render_overview_png(graph, result, base_map_png, map_bounds, out_dir / "sim_overview.png")
    html_path = export_interactive_html(graph, result, base_map_png, map_bounds, out_dir / "sim_replay.html")

    print(f"本次输出目录: {out_dir}")
    print(f"   - 订单明细表 (Excel): {csv_path.name}")
    print(f"   - 实验摘要 (Markdown): {md_path.name}")
    print(f"   - 3D 统一轨迹 (JSONL): {jsonl_path.name} ({len(result.replay_frames)} 帧)")
    print(f"   - 2D 轨迹总览图 (PNG): {png_path.name}")
    print(f"   - 交互式调度大屏 (HTML): {html_path.name}  <-- 双击用浏览器直接观看动画！\n")
    return compute_metrics(result)


def main() -> None:
    parser = argparse.ArgumentParser(description="StepReach 沙河校区二维调度模拟器")
    parser.add_argument(
        "--scenario",
        default="fault_demo",
        choices=["normal", "fault_demo", "resilience", "blocked_uncompleted"],
        help="默认 fault_demo 综合异常演练，resilience 额外模拟断联核对与无人取件",
    )
    parser.add_argument(
        "--strategy",
        default="nearest_idle",
        choices=["nearest_idle", "cost_aware", "paired", "pooled", "coordinated", "legacy_cost"],
        help="派单策略（nearest_idle 基线，cost_aware 单舱匹配，paired 同门双舱，pooled 顺路双舱，coordinated 协同双舱，legacy_cost 旧版）",
    )
    parser.add_argument("--compare", action="store_true", help="同场景同订单对照运行 nearest_idle 与 cost_aware")
    parser.add_argument("--fleet", type=int, choices=range(2, 6), default=3, help="模拟机器人数量（默认 3）")
    parser.add_argument("--orders", type=int, default=20, help="订单数量（默认 20）")
    parser.add_argument("--seed", type=int, default=42, help="固定随机种子（默认 42，可复现）")
    parser.add_argument("--graph", default=str(ROOT / "examples" / "campus_graph_sample.json"), help="共享语义路网路径")
    parser.add_argument("--out", default=str(ROOT / "outputs"), help="输出目录")
    args = parser.parse_args()

    if args.orders < 1:
        parser.error("--orders 需要正整数")
    try:
        graph = CampusGraph.load(args.graph)
    except (ValueError, OSError) as exc:
        parser.error(f"无法读取 --graph {args.graph}: {exc}")
    topdown_meta = json.loads((ROOT / "assets" / "shahe_topdown.json").read_text(encoding="utf-8"))
    map_bounds = topdown_meta["coordinate_system"]["bounds_xy_m"]
    base_map_png = ROOT / "assets" / "shahe_topdown.png"
    out_root = Path(args.out)

    strategies = ["nearest_idle", "cost_aware"] if args.compare else [args.strategy]
    try:
        all_metrics = [
            _run_once(graph, args.scenario, st, args.orders, args.seed, out_root, map_bounds,
                      base_map_png, fleet_size=args.fleet)
            for st in strategies
        ]
    except (KeyError, ValueError) as exc:
        parser.error(f"场景 {args.scenario} 或 --graph {args.graph} 参数错误: {exc}")

    if len(all_metrics) == 2:
        m1, m2 = all_metrics
        print("=" * 86)
        print(f"  双策略同图同单对照汇总（场景: {args.scenario}, 车队: {args.fleet}, 订单数: {args.orders}, seed={args.seed}）")
        print("=" * 86)
        print(f"  {'指标':<24} | {'nearest_idle (基线)':>22} | {'cost_aware (优化)':>22}")
        print("-" * 86)
        rows = [
            ("完成率 (%)", f"{m1['completed_orders']}/{m1['total_orders']} ({m1['completion_rate_pct']}%)", f"{m2['completed_orders']}/{m2['total_orders']} ({m2['completion_rate_pct']}%)"),
            ("平均等待时长 (s)", f"{m1['avg_wait_to_arrival_sec']:.1f}", f"{m2['avg_wait_to_arrival_sec']:.1f}"),
            ("最长等待时长 (s)", f"{m1['max_wait_to_arrival_sec']:.1f}", f"{m2['max_wait_to_arrival_sec']:.1f}"),
            ("总完工时间 (s)", f"{m1['total_sim_time_sec']:.0f}", f"{m2['total_sim_time_sec']:.0f}"),
            ("车队总行驶里程 (m)", f"{m1['total_distance_m']:.1f}", f"{m2['total_distance_m']:.1f}"),
            ("低电充电次数", f"{m1['total_charge_sessions']}", f"{m2['total_charge_sessions']}"),
            ("动态改派 / 封路绕行", f"{m1['total_reassigns']} / {m1['total_reroutes']}", f"{m2['total_reassigns']} / {m2['total_reroutes']}"),
        ]
        for label, v1, v2 in rows:
            print(f"  {label:<24} | {v1:>22} | {v2:>22}")
        print("=" * 86)


if __name__ == "__main__":
    main()
