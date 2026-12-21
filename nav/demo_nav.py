# -*- coding: utf-8 -*-
"""一键演示：固定取货点 -> 雁南园楼门 -> 返回取货点。

跑法：
    py -3.14 nav/demo_nav.py            # 出静态图 + 日志
    py -3.14 nav/demo_nav.py --gif      # 额外输出动画 demo_run.gif

演示要点（对应 12/7 要求"二维算路和速度输出"）：
1. A* 在路网上算出"当前位置 -> 楼门"的路线（楼梯=禁行不选）；
2. 途中放上障碍 -> 前方感知范围内停车(BLOCKED)、向调度报"受阻"；
3. 障碍移走 -> 继续走到楼门(ARRIVED)，再返程回取货点；
4. 全程输出期望速度 v 和转向角速度 w（给运控），并按路段类型限速。
输出在 nav/out/：demo_map.png、demo_curves.png、nav_log.jsonl、summary.txt。
"""
import json
import math
import sys
from pathlib import Path

import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
from matplotlib.patches import Circle, Polygon as MplPolygon

plt.rcParams["font.sans-serif"] = ["Microsoft YaHei"]
plt.rcParams["axes.unicode_minus"] = False

sys.path.insert(0, str(Path(__file__).resolve().parent))
from roadmap import RoadMap
from engine import NavEngine
import waypoints as wp

ROOT = Path(__file__).resolve().parents[1]
OUT = Path(__file__).resolve().parent / "out"
DT = 0.1


def draw_campus(ax, data, rm):
    for a in data["areas"]:
        ax.add_patch(MplPolygon(a["polygon"], closed=True, fc="#e8efe6", ec="none", zorder=1))
    for b in data["buildings"]:
        ax.add_patch(MplPolygon(b["polygon"], closed=True, fc="#d6d6d1", ec="#8a8a85",
                                lw=0.4, zorder=2))
        xs = [p[0] for p in b["polygon"]]; ys = [p[1] for p in b["polygon"]]
        name = b.get("name", "")
        if name and name != "建筑":
            ax.text(sum(xs) / len(xs), sum(ys) / len(ys), name, fontsize=6,
                    ha="center", va="center", color="#333", zorder=6)
    for road in data["roads"]:
        pts = road["points"]
        xs = [p[0] for p in pts]; ys = [p[1] for p in pts]
        if road["kind"] == "steps":
            ax.plot(xs, ys, color="#d9534f", lw=0.8, ls=(0, (2, 2)), zorder=3)
        elif road["kind"] == "footway":
            ax.plot(xs, ys, color="#b0b0aa", lw=1.0, zorder=3)
        else:
            ax.plot(xs, ys, color="#66665f", lw=2.2, zorder=4)
    ax.add_patch(MplPolygon(data["campus_boundary"], closed=True, fill=False,
                            ec="#999", lw=0.7, ls=":", zorder=2))
    ax.set_aspect("equal")
    ax.axis("off")
    # 比例尺(100m) + 指北针
    bx, by = -540, -420
    ax.plot([bx, bx + 100], [by, by], color="k", lw=2, zorder=8)
    ax.text(bx + 50, by + 10, "100 m", fontsize=7, ha="center", zorder=8)
    ax.text(540, 430, "北↑", fontsize=10, ha="center", zorder=8)


def run():
    OUT.mkdir(exist_ok=True)
    rm, data = RoadMap.from_json(ROOT / "assets" / "shahe_topdown.json")
    pickup = wp.pickup_xy()
    door = wp.door_xy("雁南园")

    log_path = OUT / "nav_log.jsonl"
    log_path.write_text("", encoding="utf-8")
    eng = NavEngine(rm, pickup, robot_id=1, log_path=log_path)

    legs = [("去程", pickup, door, "雁南园"), ("返程", door, pickup, "取货点")]
    events = []      # (t, 文本)
    obstacles_seen = []   # 出现过的障碍位置，画图用
    leg_ranges = []  # 每条腿在 history 里的下标区间
    order_id = 0

    for leg_name, src, dst, tname in legs:
        order_id += 1
        ok = eng.assign(dst, order_id=order_id, target_name=tname)
        eng.emit({"type": "assign", "order": order_id, "target": tname,
                  "from": [round(src[0], 1), round(src[1], 1)],
                  "result": "ok" if ok else "PLAN_FAILED", "t": round(eng.sim.t, 1)})
        events.append((eng.sim.t, f"接单{order_id} -> {tname}，选路{'成功' if ok else '失败'}"))
        if not ok:
            continue

        obs_on, obs_off = False, False
        t_obs = 8.0 if leg_name == "去程" else 12.0
        obs_last = 20.0     # 障碍放置后持续 20s 再移走，保证有完整的受阻-恢复过程
        leg_t0, tick = eng.sim.t, 0
        h0 = len(eng.history)
        while eng.status in ("RUNNING", "BLOCKED"):
            t = eng.sim.t
            if t - leg_t0 > 1200:      # 仿真超时保护
                eng.status = "FAILED"
                break
            if not obs_on and t - leg_t0 > t_obs:
                # 在跟踪索引前方约 10m 的路径点上放一个 0.4m 障碍
                fi = eng.follower
                pos = min(fi.idx + 4, len(fi.path) - 1)
                ahead = fi.path[pos]
                eng.obstacles = [(ahead[0], ahead[1], 0.4)]
                obstacles_seen.append((ahead[0], ahead[1], 0.4, t))
                obs_on = True
                eng.emit({"type": "obstacle", "event": "placed",
                          "xy": [round(ahead[0], 1), round(ahead[1], 1)], "t": round(t, 1)})
                events.append((t, "路上出现障碍"))
            if obs_on and not obs_off and t - leg_t0 > t_obs + obs_last:
                eng.obstacles = []
                obs_off = True
                eng.emit({"type": "obstacle", "event": "removed", "t": round(t, 1)})
                events.append((t, "障碍移走，继续"))
            cmd = eng.step(DT)
            tick += 1
            if tick % 10 == 0:      # 状态 1Hz 上报调度
                eng.emit(eng.report())
        eng.emit(eng.report())
        leg_ranges.append((leg_name, h0, len(eng.history)))
        events.append((eng.sim.t, f"单{order_id} {eng.status}（{tname}）"))
        if leg_name == "去程" and eng.status == "ARRIVED":
            eng.sim.t += 5.0    # 模拟取货 5s
            events.append((eng.sim.t, "取货完成，开始返程"))

    # ---------- 图1：地图 + 路线 + 轨迹 ----------
    fig, ax = plt.subplots(figsize=(11, 9))
    draw_campus(ax, data, rm)
    if eng.path:
        px = [p[0] for p in eng.path]; py = [p[1] for p in eng.path]
        ax.plot(px, py, color="#1f77b4", lw=2.2, alpha=0.9, zorder=5, label="规划路线(A*)")
    hist = eng.history
    styles = {"去程": dict(color="#ff7f0e", lw=1.6, ls="-", label="去程轨迹"),
              "返程": dict(color="#2ca02c", lw=1.6, ls="--", label="返程轨迹")}
    for leg_name, i0, i1 in leg_ranges:
        seg = hist[i0:i1] if i1 > i0 else []
        if not seg:
            continue
        st = styles[leg_name]
        ax.plot([r["x"] for r in seg], [r["y"] for r in seg], zorder=6, **st)
    for x, y, r, t_obs_on in obstacles_seen:
        ax.add_patch(Circle((x, y), r, fc="#d9534f", ec="k", zorder=7))
        ax.text(x + 2, y - 3.5, "障碍", fontsize=7.5, color="#d9534f", ha="left", zorder=7)
    ax.plot(*pickup, marker="s", color="#2ca02c", ms=10, zorder=8)
    ax.text(pickup[0] + 6, pickup[1] + 8, f"取货点（{wp.PICKUP}）", fontsize=9, color="#2ca02c")
    ax.plot(*door, marker="*", color="#d62728", ms=15, zorder=8)
    ax.text(door[0] + 6, door[1] + 8, "雁南园楼门", fontsize=9, color="#d62728")
    ax.legend(loc="upper left", fontsize=9, framealpha=0.95)
    ax.set_title("StepReach 室外导航演示：取货点 → 雁南园楼门 → 返回（二维路网 A* + 速度/转向输出）",
                 fontsize=11)
    fig.tight_layout()
    fig.savefig(OUT / "demo_map.png", dpi=160)
    plt.close(fig)

    # ---------- 图2：速度 / 转向曲线 ----------
    fig, (a1, a2) = plt.subplots(2, 1, figsize=(10, 5.5), sharex=True)
    ts = [r["t"] for r in hist]; vs = [r["v"] for r in hist]; ws = [r["w"] for r in hist]
    a1.plot(ts, vs, color="#1f77b4", lw=1.2)
    a1.set_ylabel("期望速度 v (m/s)")
    a1.set_ylim(-0.05, 1.15)
    a2.plot(ts, ws, color="#ff7f0e", lw=1.0)
    a2.set_ylabel("转向角速度 ω (rad/s)")
    a2.set_xlabel("时间 (s)")
    # 连续 BLOCKED 区间着色
    i = 0
    while i < len(hist):
        if hist[i]["status"] == "BLOCKED":
            j = i
            while j < len(hist) and hist[j]["status"] == "BLOCKED":
                j += 1
            a1.axvspan(hist[i]["t"], hist[j - 1]["t"], color="#d9534f", alpha=0.18)
            a1.text((hist[i]["t"] + hist[j - 1]["t"]) / 2, 1.02, "受阻停车",
                    fontsize=8, color="#d9534f", ha="center")
            i = j
        else:
            i += 1
    for t_ev, txt in events:
        if "接单" in txt or "ARRIVED" in txt or "取货完成" in txt:
            a1.axvline(t_ev, color="#888", lw=0.6, ls=":")
    fig.suptitle("导航输出给运控的期望速度与转向（按路段限速，遇障停车，移走后继续）", fontsize=11)
    fig.tight_layout()
    fig.savefig(OUT / "demo_curves.png", dpi=160)
    plt.close(fig)

    # ---------- 汇总 ----------
    dist = sum(math.hypot(hist[i + 1]["x"] - hist[i]["x"], hist[i + 1]["y"] - hist[i]["y"])
               for i in range(len(hist) - 1))
    blk = [r["t"] for r in hist if r["status"] == "BLOCKED"]
    summary = [
        f"任务：{wp.PICKUP}(取货点) -> 雁南园楼门 -> 返回",
        f"结果：{eng.status}（返程到达）",
        f"行驶里程 {dist:.0f} m，用时 {hist[-1]['t']:.0f} s（含取货 5s、受阻 {len(blk)*DT:.0f} s）",
        f"平均速度 {dist / hist[-1]['t']:.2f} m/s，最高速度 {max(vs):.2f} m/s",
    ]
    (OUT / "summary.txt").write_text("\n".join(summary), encoding="utf-8")
    print("\n".join(summary))
    print("输出目录:", OUT)
    for t_ev, txt in events:
        print(f"  [{t_ev:6.1f}s] {txt}")


if __name__ == "__main__":
    run()
