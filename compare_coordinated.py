"""从头对照顺路双舱与协同双舱。按场景配对，不把复测或留出组混入主实验。"""
from __future__ import annotations

import argparse
import csv
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path
from statistics import mean
import sys

from benchmark_dispatch import FIELDS, GRAPH, SCENES
from dispatch import OrderState, SimConfig, build_scenario, compute_metrics, run_simulation
from stepreach_interfaces import CampusGraph


# (随机种子, 车辆数, 订单数)。前两组与 benchmark_dispatch.py 一致。
GROUPS = {
    "main": ((42, 3, 20), (11, 2, 12), (73, 3, 20), (101, 4, 30), (2026, 5, 40)),
    "validation": ((17, 2, 12), (66, 3, 18), (108, 4, 24), (500, 5, 30)),
    "holdout": ((311, 2, 14), (719, 3, 24), (1427, 4, 32), (9091, 5, 45)),
}
POLICIES = ("pooled", "coordinated")
METRICS = FIELDS + (
    "avg_queue_sec", "narrow_entries", "narrow_waits", "narrow_max_wait_sec",
    "avg_fault_to_delivery_sec", "total_offline_events", "total_reconnections",
    "total_pickup_timeouts", "total_rejected_commands",
)


def cases(group: str):
    return [(group, scene, seed, fleet, count)
            for seed, fleet, count in GROUPS[group] for scene in SCENES]


def trial(case):
    group, scene, seed, fleet, count = case
    graph = CampusGraph.load(GRAPH)
    scenario = build_scenario(scene, graph, order_count=count, seed=seed, fleet_size=fleet)
    rows = []
    for strategy in POLICIES:
        cfg = SimConfig(strategy=strategy, max_sim_time_sec=max(10800, count * 1500 // fleet))
        result = run_simulation(graph, scenario, cfg, record_replay=False)
        metrics = compute_metrics(result)
        if metrics["narrow_peak_occupancy"] > 1:
            raise RuntimeError(f"单车道冲突 {case} {strategy}")
        signed = [o for o in result.orders if o.state == OrderState.COMPLETED]
        if any(o.assigned_time_sec is None or o.arrived_time_sec is None for o in signed):
            raise RuntimeError(f"已签收订单缺少首次派单或到门时刻 {case} {strategy}")
        rows.append(dict(group=group, scene=scene, seed=seed, fleet=fleet, orders=count,
                         strategy=strategy, **{key: metrics[key] for key in METRICS},
                         completed_ids=" ".join(sorted(o.order_id for o in signed))))
    return rows


def summarize(rows):
    """先逐场校验签收集合，再等权汇总场均值。返回终端文字，也能检查 CSV 读回的行。"""
    pairs = {}
    for row in rows:
        key = tuple(row[k] for k in ("group", "scene", "seed", "fleet", "orders"))
        pair = pairs.setdefault(key, {})
        strategy = row["strategy"]
        if strategy not in POLICIES or strategy in pair:
            raise ValueError(f"{key} 重复或未知策略 {strategy}")
        ids = row["completed_ids"].split()
        if not ids or len(ids) != len(set(ids)) or len(ids) != int(row["completed_orders"]):
            raise ValueError(f"{key} {strategy} 签收 ID 为空、重复或与签收量不符")
        pair[strategy] = row

    if len({key[0] for key in pairs}) != 1:
        raise ValueError("每次汇总须提供一个非空实验组")
    for key, pair in pairs.items():
        if len(pair) != 2:
            raise ValueError(f"{key} 缺少对照策略")
        old, new = (set(pair[p]["completed_ids"].split()) for p in POLICIES)
        if old != new:
            raise ValueError(f"{key} 签收 ID 不一致，仅 pooled {sorted(old-new)}，"
                             f"仅 coordinated {sorted(new-old)}")

    lines = [f"[{rows[0]['group']}] {len(pairs)} 组，逐组签收 ID 一致"]
    for strategy in POLICIES:
        subset = [pair[strategy] for pair in pairs.values()]
        def avg(field):
            return mean(float(r[field]) for r in subset)

        def total(field):
            return sum(int(r[field]) for r in subset)

        lines.append(
            f"{strategy} 签收 {total('completed_orders')}/{total('orders')}，"
            f"场均首次派车等待 {avg('avg_queue_sec'):.2f} 秒，"
            f"场均到门等待 {avg('avg_wait_to_arrival_sec'):.2f} 秒，"
            f"场均 P95 {avg('p95_wait_to_arrival_sec'):.2f} 秒，"
            f"总里程 {sum(float(r['total_distance_m']) for r in subset) / 1000:.3f} 公里，"
            f"发车 {total('delivery_trips')} 趟，回充 {total('total_charge_sessions')} 次，"
            f"窄道等待合计 {sum(float(r['narrow_wait_sec']) for r in subset):.1f} 秒，"
            f"回收已确认 {total('resolved_recovery_orders')}/{total('recovery_work_orders')}"
        )
    for metric, name in (("avg_wait_to_arrival_sec", "平均到门等待"),
                         ("p95_wait_to_arrival_sec", "P95"), ("total_distance_m", "里程")):
        changes = [float(pair["coordinated"][metric]) - float(pair["pooled"][metric])
                   for pair in pairs.values()]
        lines.append(f"coordinated {name} 减少 {sum(x < 0 for x in changes)} 场，"
                     f"持平 {changes.count(0)} 场，增加 {sum(x > 0 for x in changes)} 场")
    return "\n".join(lines)


def main(argv=None):
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("--group", choices=("all", *GROUPS), default="all")
    cli.add_argument("--workers", type=int, default=4)
    cli.add_argument("--out", type=Path, help="默认写入 outputs/coordinated_<组名>.csv")
    args = cli.parse_args(argv)
    if args.workers < 1:
        cli.error("--workers 必须为正整数")
    groups = list(GROUPS) if args.group == "all" else [args.group]
    tasks = [case for group in groups for case in cases(group)]
    path = args.out or Path(f"outputs/coordinated_{args.group}.csv")
    with ProcessPoolExecutor(args.workers) as pool:
        # map 按输入次序输出，工作进程数量不会影响 CSV 行顺序。
        rows = [row for pair in pool.map(trial, tasks) for row in pair]
    path.parent.mkdir(parents=True, exist_ok=True)
    with path.open("w", encoding="utf-8-sig", newline="") as stream:
        writer = csv.DictWriter(stream, fieldnames=list(rows[0]), lineterminator="\n")
        writer.writeheader()
        writer.writerows(rows)
    print(f"已保存 {len(rows)} 次仿真明细至 {path}")
    status = 0
    for group in groups:
        try:
            print(summarize([r for r in rows if r["group"] == group]))
        except ValueError as exc:
            print(f"[{group}] 暂不比较，{exc}", file=sys.stderr)
            status = 1
    return status


if __name__ == "__main__":
    raise SystemExit(main())
