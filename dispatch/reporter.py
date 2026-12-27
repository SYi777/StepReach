"""仿真报表与 3D 回放数据导出（终端统计、CSV、Markdown 报告、ReplayFrame JSONL）。"""
from __future__ import annotations

import csv
import math
from collections import Counter
from pathlib import Path
from typing import Any

from .models import OrderState
from .scheduler import SimulationRunResult


def _fmt_time(sec: float | None) -> str:
    if sec is None:
        return "-"
    m, s = divmod(int(round(sec)), 60)
    return f"{m:02d}:{s:02d}"


def compute_metrics(result: SimulationRunResult) -> dict[str, Any]:
    """计算调度与异常恢复核心定量指标（兼容大创论文对照评测）。"""
    total = len(result.orders)
    completed = [o for o in result.orders if o.state == OrderState.COMPLETED]
    uncompleted = [o for o in result.orders if o.state != OrderState.COMPLETED]

    waits = [o.wait_to_arrival_sec for o in completed if o.wait_to_arrival_sec is not None]
    fault_rec = [o.fault_to_delivery_sec for o in completed if o.fault_to_delivery_sec is not None]

    # 统计口径：仅完成订单，下单到最终到楼门。排队按首次派车，P95 取上整秩。
    queues = [o.assigned_time_sec - o.created_time_sec for o in completed if o.assigned_time_sec is not None]
    categories = Counter(e.category for e in result.timeline_logs)
    avg_wait = round(sum(waits) / len(waits), 1) if waits else 0.0
    max_wait = round(max(waits), 1) if waits else 0.0
    avg_fault_rec = round(sum(fault_rec) / len(fault_rec), 1) if fault_rec else None
    total_dist = round(sum(r.total_distance_m for r in result.robots), 1)
    total_reassigns = sum(o.reassign_count for o in result.orders)
    total_reroutes = sum(o.reroute_count for o in result.orders)
    total_charges = sum(r.charge_sessions for r in result.robots)

    return {
        "scenario": result.scenario_name,
        "strategy": result.strategy,
        "total_orders": total,
        "completed_orders": len(completed),
        "uncompleted_orders": len(uncompleted),
        "completion_rate_pct": round(100.0 * len(completed) / max(1, total), 1),
        "total_sim_time_sec": result.total_sim_time_sec,
        "avg_wait_to_arrival_sec": avg_wait,
        "p95_wait_to_arrival_sec": sorted(waits)[math.ceil(0.95 * len(waits)) - 1] if waits else 0.0,
        "avg_queue_sec": round(sum(queues) / len(queues), 1) if queues else 0.0,
        "total_offline_events": categories["OFFLINE"],
        "total_reconnections": categories["RECONNECTED"],
        "total_pickup_timeouts": categories["PICKUP_TIMEOUT"],
        "total_rejected_commands": categories["CMD_REJECTED"],
        "resolved_recovery_orders": sum(wo.resolved for wo in result.recovery_orders),
        "fleet_size": len(result.robots),
        **result.traffic_stats,
        "max_wait_to_arrival_sec": max_wait,
        "total_distance_m": total_dist,
        "total_reassigns": total_reassigns,
        "total_reroutes": total_reroutes,
        "delivery_trips": categories["DEPART_DROPOFF"],
        "paired_trips": categories["PAIRED_DEPART"],
        "multi_stop_trips": categories["MULTI_STOP"],
        "traffic_diversions": result.traffic_stats.get("narrow_detours", 0),
        "total_charge_sessions": total_charges,
        "recovery_work_orders": len(result.recovery_orders),
        "avg_fault_to_delivery_sec": avg_fault_rec,
        "replay_frame_count": len(result.replay_frames),
    }


def format_console_summary(result: SimulationRunResult) -> str:
    """生成适合终端直接展示的清晰报表。"""
    m = compute_metrics(result)
    lines: list[str] = []
    lines.append("=" * 98)
    lines.append(f"  StepReach 调度仿真报告 | 场景: {result.scenario_title} | 策略: {result.strategy}")
    lines.append("=" * 98)
    lines.append(
        f"  订单完成: {m['completed_orders']}/{m['total_orders']} ({m['completion_rate_pct']}%)  |  "
        f"未完成: {m['uncompleted_orders']}  |  总仿真耗时: {_fmt_time(m['total_sim_time_sec'])} ({m['total_sim_time_sec']:.0f}s)"
    )
    lines.append(
        f"  平均等待(下单->送达): {m['avg_wait_to_arrival_sec']:.1f}s (最长 {m['max_wait_to_arrival_sec']:.1f}s)  |  "
        f"车队总里程: {m['total_distance_m']:.1f}m"
    )
    lines.append(
        f"  发车 {m['delivery_trips']} 趟，双舱 {m['paired_trips']} 趟，其中双站 {m['multi_stop_trips']} 趟"
        f"  |  窄道主动避让 {m['traffic_diversions']} 次"
    )
    lines.append(
        f"  动态改派: {m['total_reassigns']} 次  |  封路绕行: {m['total_reroutes']} 次  |  "
        f"低电充电: {m['total_charge_sessions']} 次  |  载货回收工单: {m['recovery_work_orders']} 次"
        + (f" (故障->最终送达均耗时 {m['avg_fault_to_delivery_sec']:.1f}s)" if m["avg_fault_to_delivery_sec"] is not None else "")
    )
    lines.append(
        f"  首次派车平均等待: {m['avg_queue_sec']}s  |  到达等待 P95: {m['p95_wait_to_arrival_sec']}s"
        f"  |  单行路段排队: {m.get('narrow_waits', 0)} 次 / {m.get('narrow_wait_sec', 0)}s"
        f"  |  离线/恢复: {m['total_offline_events']}/{m['total_reconnections']}"
    )
    lines.append("-" * 98)
    lines.append(
        f"{'订单号':<8} {'目标楼门':<16} {'配送车':<10} {'状态':<12} {'下单':>6} {'取货':>6} {'到达':>6} {'等待(s)':>8} {'改/绕':>5}  备注/未完成原因"
    )
    lines.append("-" * 98)
    for o in result.orders:
        robots_str = "->".join(o.history_robot_ids) if o.history_robot_ids else "-"
        wait_str = f"{o.wait_to_arrival_sec:.0f}" if o.wait_to_arrival_sec is not None else "-"
        remark = o.uncompleted_reason if o.state != OrderState.COMPLETED else (
            f"故障恢复耗时{o.fault_to_delivery_sec:.0f}s" if o.fault_to_delivery_sec is not None
            else (o.notes[-1] if o.reroute_count > 0 or o.reassign_count > 0 else "")
        )
        lines.append(
            f"{o.order_id:<8} {o.dropoff_name[:14]:<14} {robots_str:<12} {o.state.value:<12} "
            f"{_fmt_time(o.created_time_sec):>6} {_fmt_time(o.pickup_time_sec):>6} {_fmt_time(o.arrived_time_sec):>6} "
            f"{wait_str:>8} {o.reassign_count}/{o.reroute_count:>3}  {remark}"
        )

    lines.append("-" * 98)
    lines.append(f"【{len(result.robots)} 台模拟机器人运营统计】")
    for r in result.robots:
        util = 100.0 * r.busy_time_sec / max(1.0, result.total_sim_time_sec)
        lines.append(
            f"  {r.robot_id:<8} | 完成单量: {r.completed_orders:2d} 单 | 行驶里程: {r.total_distance_m:7.1f}m | "
            f"结束电量: {r.battery_pct:5.1f}% | 充电: {r.charge_sessions} 次 | 故障: {r.fault_count} 次 | 任务利用率: {util:4.1f}%"
        )

    uncompleted = [o for o in result.orders if o.state != OrderState.COMPLETED]
    if uncompleted:
        lines.append("-" * 98)
        lines.append(f"【未完成订单明细 ({len(uncompleted)} 单)】")
        for o in uncompleted:
            lines.append(f"  - {o.order_id} ({o.dropoff_name}): {o.uncompleted_reason}")
    lines.append("=" * 98)
    return "\n".join(lines)


def export_orders_csv(result: SimulationRunResult, path: str | Path) -> Path:
    """导出 UTF-8-SIG CSV（Excel 直接双击打开无中文乱码）。"""
    out = Path(path)
    out.parent.mkdir(parents=True, exist_ok=True)
    fieldnames = [
        "order_id", "dropoff_poi_id", "dropoff_name", "payload_kg", "state",
        "assigned_robot_id", "robot_history", "created_time_sec", "assigned_time_sec",
        "pickup_time_sec", "arrived_time_sec", "completed_time_sec",
        "wait_to_arrival_sec", "reassign_count", "reroute_count",
        "fault_occurred_time_sec", "recovery_completed_time_sec", "fault_to_delivery_sec",
        "uncompleted_reason", "notes", "pickup_attempts", "queue_to_first_assignment_sec",
    ]
    with out.open("w", encoding="utf-8-sig", newline="") as f:
        writer = csv.DictWriter(f, fieldnames=fieldnames)
        writer.writeheader()
        for o in result.orders:
            writer.writerow({
                "order_id": o.order_id,
                "dropoff_poi_id": o.dropoff_poi_id,
                "dropoff_name": o.dropoff_name,
                "payload_kg": o.payload_kg,
                "state": o.state.value,
                "assigned_robot_id": o.assigned_robot_id or "",
                "robot_history": "->".join(o.history_robot_ids),
                "created_time_sec": o.created_time_sec,
                "assigned_time_sec": "" if o.assigned_time_sec is None else o.assigned_time_sec,
                "pickup_time_sec": "" if o.pickup_time_sec is None else o.pickup_time_sec,
                "arrived_time_sec": "" if o.arrived_time_sec is None else o.arrived_time_sec,
                "completed_time_sec": "" if o.completed_time_sec is None else o.completed_time_sec,
                "wait_to_arrival_sec": "" if o.wait_to_arrival_sec is None else o.wait_to_arrival_sec,
                "reassign_count": o.reassign_count,
                "reroute_count": o.reroute_count,
                "fault_occurred_time_sec": "" if o.fault_occurred_time_sec is None else o.fault_occurred_time_sec,
                "recovery_completed_time_sec": "" if o.recovery_completed_time_sec is None else o.recovery_completed_time_sec,
                "fault_to_delivery_sec": "" if o.fault_to_delivery_sec is None else o.fault_to_delivery_sec,
                "uncompleted_reason": o.uncompleted_reason,
                "notes": " | ".join(o.notes),
                "pickup_attempts": o.pickup_attempts,
                "queue_to_first_assignment_sec": (
                    round(o.assigned_time_sec - o.created_time_sec, 1) if o.assigned_time_sec is not None else ""
                ),
            })
    return out


def export_summary_markdown(result: SimulationRunResult, path: str | Path) -> Path:
    """导出 Markdown 格式实验摘要报告（可直接用于周报/答辩/PPT）。"""
    out = Path(path)
    out.parent.mkdir(parents=True, exist_ok=True)
    m = compute_metrics(result)

    md: list[str] = [
        f"# StepReach 调度模拟实验报告：{result.scenario_title}",
        "",
        f"- **场景代号**：`{result.scenario_name}`",
        f"- **派单策略**：`{result.strategy}`",
        f"- **订单完成率**：`{m['completed_orders']}/{m['total_orders']}`（**{m['completion_rate_pct']}%**）",
        f"- **总仿真耗时**：`{m['total_sim_time_sec']:.0f}s`（`{_fmt_time(m['total_sim_time_sec'])}`）",
        f"- **平均等待时长（下单→到达）**：`{m['avg_wait_to_arrival_sec']:.1f}s`（最长 `{m['max_wait_to_arrival_sec']:.1f}s`）",
        f"- **车队总行驶里程**：`{m['total_distance_m']:.1f}m`",
        f"- **异常处置统计**：改派 `{m['total_reassigns']}` 次 · 封路绕行 `{m['total_reroutes']}` 次 · 低电回充 `{m['total_charge_sessions']}` 次 · 载货人工回收工单 `{m['recovery_work_orders']}` 次",
        "",
        f"- 发车 {m['delivery_trips']} 趟，双舱 {m['paired_trips']} 趟，其中双站 {m['multi_stop_trips']} 趟。"
        f"窄道主动避让 {m['traffic_diversions']} 次。",
        f"- 等待仅统计完成订单，以下单至最终到楼门计。P95（上整秩）{m['p95_wait_to_arrival_sec']} 秒，"
        f"下单至首次派车平均 {m['avg_queue_sec']} 秒。",
        f"- 窄道及台阶排队 {m.get('narrow_waits', 0)} 次，累计 {m.get('narrow_wait_sec', 0)} 秒，"
        f"最长 {m.get('narrow_max_wait_sec', 0)} 秒。",
        f"- 断联 {m['total_offline_events']} 次，核对恢复 {m['total_reconnections']} 次，"
        f"指令被拒 {m['total_rejected_commands']} 次，无人取件 {m['total_pickup_timeouts']} 次，"
        f"已回收 {m['resolved_recovery_orders']}/{m['recovery_work_orders']}。",
        "",
        f"## 一、{len(result.robots)} 台机器人统计",
        "",
        "| 机器人 | 完成单量 | 总里程 (m) | 结束电量 (%) | 充电次数 | 故障次数 | 任务利用率 |",
        "| :--- | ---: | ---: | ---: | ---: | ---: | ---: |",
    ]
    for r in result.robots:
        util = 100.0 * r.busy_time_sec / max(1.0, result.total_sim_time_sec)
        md.append(
            f"| `{r.robot_id}` | {r.completed_orders} | {r.total_distance_m:.1f} | {r.battery_pct:.1f}% | "
            f"{r.charge_sessions} | {r.fault_count} | {util:.1f}% |"
        )

    md.extend([
        "",
        f"## 二、{len(result.orders)} 笔订单明细",
        "",
        "| 订单号 | 目标楼门 | 配送车轨迹 | 终态 | 下单 | 取货 | 到达 | 等待 (s) | 改派/绕行 | 备注/未完成原因 |",
        "| :--- | :--- | :--- | :--- | ---: | ---: | ---: | ---: | :---: | :--- |",
    ])
    for o in result.orders:
        r_hist = " → ".join(o.history_robot_ids) if o.history_robot_ids else "-"
        w_str = f"{o.wait_to_arrival_sec:.0f}" if o.wait_to_arrival_sec is not None else "-"
        note = o.uncompleted_reason if o.state != OrderState.COMPLETED else (
            f"故障到送达全流程 {o.fault_to_delivery_sec:.0f}s" if o.fault_to_delivery_sec is not None else ""
        )
        md.append(
            f"| `{o.order_id}` | {o.dropoff_name} | {r_hist} | `{o.state.value}` | "
            f"{_fmt_time(o.created_time_sec)} | {_fmt_time(o.pickup_time_sec)} | {_fmt_time(o.arrived_time_sec)} | "
            f"{w_str} | {o.reassign_count}/{o.reroute_count} | {note} |"
        )

    md.extend(["", "## 三、关键异常与调度事件日志", ""])
    key_logs = [e for e in result.timeline_logs if e.level in ("WARN", "FAULT", "RECOVERY") or e.category in ("CHARGE_DONE", "ROBOT_RECOVERED", "RECONNECTED")]
    if key_logs:
        for e in key_logs:
            md.append(f"- `{_fmt_time(e.time_sec)}` (`{e.category}`) {e.message}")
    else:
        md.append("- 本次正常基线场景全程无异常事件。")

    out.write_text("\n".join(md) + "\n", encoding="utf-8")
    return out


def export_replay_jsonl(result: SimulationRunResult, path: str | Path) -> Path:
    """导出标准 stepreach/v1 ReplayFrame JSONL 文件，供 MuJoCo 3D 场景直接播放同一批位置数据。"""
    out = Path(path)
    out.parent.mkdir(parents=True, exist_ok=True)
    with out.open("w", encoding="utf-8") as f:
        for frame in result.replay_frames:
            f.write(frame.to_json() + "\n")
    return out
