# -*- coding: utf-8 -*-
"""把 replay.jsonl 渲染成调度演示动画 dispatch_demo.gif。

用法（仓库根目录）：  py -3.14 sim/animate_replay.py [stride]
stride = 每隔多少个回放帧取一帧（默认 50，即 10 秒仿真/帧，8fps 播放）。
"""
from __future__ import annotations

import json
import sys
from pathlib import Path

import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
from matplotlib.patches import Circle, Polygon as MplPolygon

plt.rcParams["font.sans-serif"] = ["Microsoft YaHei"]
plt.rcParams["axes.unicode_minus"] = False

ROOT = Path(__file__).resolve().parents[1]
OUT = Path(__file__).resolve().parent / "out"
COLORS = {"robot_1": "#1f77b4", "robot_2": "#2ca02c", "robot_3": "#ff7f0e"}
LEG_CN = {"TO_PICKUP": "去取货", "TO_DROPOFF": "送货中", "RETURN_TO_DEPOT": "返基地",
          "TO_CHARGE": "去充电"}


def mmss(t):
    return f"{int(t)//60:02d}:{int(t)%60:02d}"


def main():
    stride = int(sys.argv[1]) if len(sys.argv) > 1 else 50
    frames_raw = [json.loads(l) for l in (OUT / "replay.jsonl").read_text(encoding="utf-8").splitlines()]
    events = json.loads((OUT / "events.json").read_text(encoding="utf-8"))
    topo = json.loads((ROOT / "assets" / "shahe_topdown.json").read_text(encoding="utf-8"))
    graph = json.loads((ROOT / "navigation" / "data" / "campus_graph_full.json").read_text(encoding="utf-8"))
    pois = {p["poi_id"]: p for p in graph["pois"]}

    # 预处理：按时间排序的帧（每帧含三机状态）
    by_t = {}
    for f in frames_raw:
        by_t.setdefault(round(f["sim_time_sec"], 2), {})[f["robot_id"]] = f
    times = sorted(by_t)
    key_times = times[::stride]
    print(f"回放 {len(times)} 帧 -> 动画 {len(key_times)} 帧")

    fig = plt.figure(figsize=(12.6, 6.6), dpi=100)
    ax = fig.add_axes([0.015, 0.02, 0.60, 0.96])
    ax.set_aspect("equal"); ax.axis("off")
    panel = fig.add_axes([0.63, 0.02, 0.36, 0.96])
    panel.axis("off")

    # 底图（画一次）
    for b in topo["buildings"]:
        ax.add_patch(MplPolygon(b["polygon"], closed=True, fc="#d9d9d4", ec="#90908a", lw=0.4, zorder=2))
    for road in topo["roads"]:
        pts = road["points"]
        ax.plot([p[0] for p in pts], [p[1] for p in pts],
                color="#b9b9b2" if road["kind"] == "footway" else "#7b7b74",
                lw=0.9 if road["kind"] == "footway" else 1.8, zorder=3)
    for pid, mark, cc, name in [
            ("poi_depot_west_gate", "s", "#16324F", "基地/充电"),
            ("poi_pickup_west_gate", "s", "#2ca02c", "取货点"),
            ("poi_dropoff_yannan", "*", "#d62728", "雁南园"),
            ("poi_dropoff_yanbei", "*", "#d62728", "雁北园"),
            ("poi_dropoff_teaching", "*", "#d62728", "公共教学楼")]:
        p = pois[pid]
        ax.plot(p["x"], p["y"], marker=mark, color=cc, ms=11, zorder=5)
        ax.text(p["x"] + 5, p["y"] + 5, name, fontsize=7.5, color=cc, zorder=5)
    ax.set_xlim(-560, 420); ax.set_ylim(-160, 380)

    robot_dots, trail_lines, head_lines = {}, {}, {}
    for rid, cc in COLORS.items():
        (dot,) = ax.plot([], [], "o", color=cc, ms=10, mec="white", mew=1.2, zorder=8)
        (line,) = ax.plot([], [], "-", color=cc, lw=1.2, alpha=0.45, zorder=6)
        (head,) = ax.plot([], [], "-", color=cc, lw=2.0, zorder=8)
        robot_dots[rid], trail_lines[rid], head_lines[rid] = dot, line, head
    ax.set_title("StepReach 调度仿真：3 机 × 20 单（西门取货 → 宿舍楼门 → 返基地）", fontsize=11)

    clock = panel.text(0.02, 0.97, "", fontsize=16, fontweight="bold", color="#16324F",
                       transform=panel.transAxes, va="top")
    done_txt = panel.text(0.02, 0.905, "", fontsize=12, color="#0E7C99",
                          transform=panel.transAxes, va="top", fontweight="bold")
    robot_txts = {rid: panel.text(0.02, 0.815 - i * 0.058, "", fontsize=9,
                                  color=COLORS[rid], transform=panel.transAxes, va="top")
                  for i, rid in enumerate(COLORS)}
    ev_title = panel.text(0.02, 0.34, "事件流", fontsize=10, fontweight="bold",
                          color="#16324F", transform=panel.transAxes, va="top")
    ev_txt = panel.text(0.02, 0.295, "", fontsize=8.5, color="#44506A",
                        transform=panel.transAxes, va="top")
    foot = panel.text(0.02, 0.03,
                      "调度: stepreach_interfaces 派单/状态/遥测  ·  路网: campus_graph_full A*\n"
                      "运动: pure pursuit 跟踪  ·  演示: 遇障停车 / 封路重规划 / 幂等去重 / 低电量回充",
                      fontsize=7.5, color="#8A8F98", transform=panel.transAxes, va="bottom")

    hist = {rid: [] for rid in COLORS}

    def find_frame(t_target):
        fs = by_t.get(t_target)
        if fs:
            return fs
        # 取 <=t_target 的最近帧
        lo, hi = 0, len(times) - 1
        while lo < hi:
            mid = (lo + hi + 1) // 2
            if times[mid] <= t_target:
                lo = mid
            else:
                hi = mid - 1
        return by_t[times[lo]]

    def draw(i):
        t = key_times[i]
        fs = find_frame(t)
        done = sum(1 for e in events if e["t"] <= t and "送达" in e["text"] and "/" in e["text"])
        clock.set_text(f"仿真时间 {mmss(t)}")
        done_txt.set_text(f"已完成订单  {done} / 20")
        for rid, cc in COLORS.items():
            f = fs.get(rid)
            if not f:
                continue
            hist[rid].append((f["x"], f["y"]))
            robot_dots[rid].set_data([f["x"]], [f["y"]])
            hx, hy = f["x"] + 6 * __import__("math").cos(f["yaw"]), f["y"] + 6 * __import__("math").sin(f["yaw"])
            head_lines[rid].set_data([f["x"], hx], [f["y"], hy])
            tr = hist[rid][-25:]
            trail_lines[rid].set_data([p[0] for p in tr], [p[1] for p in tr])
            state_cn = {"RUNNING": "行驶", "IDLE": "待命", "ARRIVED": "到达", "BLOCKED": "受阻停车",
                        "PAUSED": "暂停"}.get(f["nav_state"], f["nav_state"])
            leg = LEG_CN.get(f["leg_type"], f["leg_type"])
            cargo = "📦载货" if f["carrying_cargo"] else "空载"
            robot_txts[rid].set_text(
                f"● {rid}  {state_cn} · {leg} {cargo}\n"
                f"   电量 {f['battery_pct']:.0f}%   订单 {f.get('order_id') or '—'}")
        recent = [e for e in events if e["t"] <= t][-5:]
        ev_txt.set_text("\n".join(f"[{mmss(e['t'])}] {e['text']}" for e in recent))
        return []

    from matplotlib.animation import FuncAnimation, PillowWriter
    ani = FuncAnimation(fig, draw, frames=len(key_times), interval=125, blit=False)
    ani.save(OUT / "dispatch_demo.gif", writer=PillowWriter(fps=8))
    # 另存 8 张快照供检查
    snap = OUT / "snapshots"
    snap.mkdir(exist_ok=True)
    import math
    for k, i in enumerate([0, len(key_times)//8, len(key_times)//4, 3*len(key_times)//8,
                           len(key_times)//2, 5*len(key_times)//8, 3*len(key_times)//4, len(key_times)-1]):
        draw(i)
        fig.savefig(snap / f"snap_{k+1:02d}_t{int(key_times[i])}.png", dpi=72)
    print("saved:", OUT / "dispatch_demo.gif")


if __name__ == "__main__":
    main()
