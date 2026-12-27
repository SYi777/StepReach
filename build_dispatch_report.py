"""Generate the offline report after running python benchmark_dispatch.py --full.

Usage: python build_dispatch_report.py [--csv docs/policy_trials.csv]
        [--out demo3d/dispatch_report.html] [--embed-image]
"""

from __future__ import annotations

import argparse
import base64
import csv
import json
import math
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent
WEB = ROOT / "demo3d"
SOURCE = ROOT / "docs" / "policy_trials.csv"
OUTPUT = WEB / "dispatch_report.html"
SCENES = {
    "normal": "正常午高峰",
    "fault_demo": "综合异常演练",
    "resilience": "断联与取件超时",
    "blocked_uncompleted": "封路不可达",
}
POLICIES = {
    "nearest_idle": "最近空闲",
    "legacy_cost": "旧综合代价",
    "cost_aware": "单舱匹配",
    "paired": "同门双舱",
    "pooled": "顺路双舱",
}
COUNTS = {
    "seed", "fleet", "orders", "completed_orders", "delivery_trips", "paired_trips",
    "total_charge_sessions", "total_reassigns", "total_reroutes", "narrow_peak_occupancy",
    "recovery_work_orders", "resolved_recovery_orders",
}
MEASURES = {
    "avg_wait_to_arrival_sec", "p95_wait_to_arrival_sec", "max_wait_to_arrival_sec",
    "total_sim_time_sec", "total_distance_m", "narrow_wait_sec",
}
NEW_COUNTS = {"multi_stop_trips", "traffic_diversions"}


def load_trials(source: Path) -> list[dict[str, str]]:
    """Reject partial, mismatched or invalid trials before replacing the report."""
    with source.open(encoding="utf-8-sig", newline="") as stream:
        reader = csv.DictReader(stream)
        columns = reader.fieldnames or []
        rows = list(reader)
    required = COUNTS | MEASURES | {"scene", "strategy"}
    if not rows or len(set(columns)) != len(columns) or not required <= set(columns):
        raise ValueError("实验表为空、含重复列或缺少必需字段")
    extended = bool(NEW_COUNTS.intersection(columns)) or any(r["strategy"] == "pooled" for r in rows)
    counts = COUNTS | NEW_COUNTS if extended else COUNTS
    policies = set(POLICIES) if extended else set(POLICIES) - {"pooled"}
    if not counts <= set(columns) or any(not re.fullmatch(r"[a-z][a-z0-9_]*", c) for c in columns):
        raise ValueError("列名错误或缺少双站与主动绕行字段")
    matched = {}
    plans = {}
    scenes = set()
    for line, row in enumerate(rows, 2):
        if None in row or row["scene"] not in SCENES or row["strategy"] not in policies:
            raise ValueError(f"第 {line} 行场景、策略或列数有误")
        for key in columns:
            if key in ("scene", "strategy"):
                continue
            value = row[key] or ""
            pattern = r"[0-9]+" if key in counts else r"[0-9]+(?:\.[0-9]+)?"
            if not re.fullmatch(pattern, value) or not math.isfinite(float(value)):
                raise ValueError(f"第 {line} 行的 {key} 不是有效数值")
        if not int(row["fleet"]) or not int(row["orders"]) or int(row["completed_orders"]) > int(row["orders"]):
            raise ValueError(f"第 {line} 行车队或订单数有误")
        plan = (row["fleet"], row["orders"])
        if plans.setdefault(row["seed"], plan) != plan:
            raise ValueError(f"第 {line} 行同一种子的车队或订单规模不一致")
        if int(row.get("multi_stop_trips", 0)) > int(row["paired_trips"]):
            raise ValueError(f"第 {line} 行双站趟数大于双舱趟数")
        scenes.add(row["scene"])
        key = (row["scene"], row["seed"])
        group = matched.setdefault(key, set())
        if row["strategy"] in group:
            raise ValueError(f"第 {line} 行策略重复，实验组 {key}")
        group.add(row["strategy"])
    for key, group in matched.items():
        if group != policies:
            raise ValueError(f"实验组 {key} 缺少策略 {sorted(policies - group)}")
    if len(matched) != len(scenes) * len(plans):
        raise ValueError("存在缺失的场景与种子组合")
    return rows


def render_report(source: Path = SOURCE, *, embed_image: bool = False) -> str:
    rows = load_trials(source)
    template = (WEB / "dispatch_report.template.html").read_text(encoding="utf-8")
    image = "StepReach-Go2W.png"
    if embed_image:
        image = "data:image/png;base64," + base64.b64encode((WEB / image).read_bytes()).decode("ascii")
    return (template.replace("__DOG_IMAGE__", image)
            .replace("__POLICIES__", json.dumps(POLICIES, ensure_ascii=False))
            .replace("__SCENES__", json.dumps(SCENES, ensure_ascii=False))
            .replace("__TRIALS__", "[\n" + ",\n".join(map(json.dumps, rows)) + "\n]"))


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--csv", type=Path, default=SOURCE)
    parser.add_argument("--out", type=Path, default=OUTPUT)
    parser.add_argument("--embed-image", action="store_true", help="导出时内嵌机器狗图片")
    args = parser.parse_args()
    if args.out.resolve() == args.csv.resolve():
        parser.error("请分别指定 CSV 输入文件和 HTML 输出文件")
    report = render_report(args.csv, embed_image=args.embed_image)
    args.out.parent.mkdir(parents=True, exist_ok=True)
    args.out.write_text(report, encoding="utf-8", newline="\n")
    print(args.out)


if __name__ == "__main__":
    main()
