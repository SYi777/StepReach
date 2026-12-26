"""沙河校区静态总览和离线 HTML 调度回放。按仿真时间重建状态，支持任意跳转。"""
from __future__ import annotations

import base64
from collections import defaultdict
from html import escape
import json
from pathlib import Path
from typing import Sequence

from PIL import Image, ImageDraw, ImageFont

from stepreach_interfaces import CampusGraph, PoiType

from .reporter import compute_metrics
from .scheduler import SimulationRunResult


ROBOT_COLORS_HEX = {
    "robot_1": "#3b82f6",
    "robot_2": "#10b981",
    "robot_3": "#f59e0b",
    "robot_4": "#e85b9d",
    "robot_5": "#06b6d4",
}
ROBOT_COLORS_RGB = {rid: tuple(bytes.fromhex(color[1:])) for rid, color in ROBOT_COLORS_HEX.items()}


def render_overview_png(
    graph: CampusGraph,
    result: SimulationRunResult,
    base_map_png: str | Path,
    map_bounds: Sequence[float],
    output_path: str | Path,
) -> Path:
    """生成高清沙河调度轨迹总览图 (PNG)。"""
    im = Image.open(base_map_png).convert("RGB")
    W, H = im.size
    bx0, by0, bx1, by1 = map_bounds
    sx = W / (bx1 - bx0)
    sy = H / (by1 - by0)

    def pix(x: float, y: float) -> tuple[int, int]:
        return (round((x - bx0) * sx), round((by1 - y) * sy))

    draw = ImageDraw.Draw(im)
    font_sm = font_md = None
    for fp in [r"C:\Windows\Fonts\msyh.ttc", r"C:\Windows\Fonts\simhei.ttf"]:
        try:
            font_sm = ImageFont.truetype(fp, 13)
            font_md = ImageFont.truetype(fp, 16)
            break
        except Exception:
            pass

    closed_ever = {e.edge_id for e in graph.edges if e.closed}
    closed_ever.update(item["edge_id"] for item in result.edge_closure_history if item.get("closed"))
    node_map = {n.node_id: n for n in graph.nodes}

    # 1. 绘制语义路网底边（曾封闭的路段用红色高亮）
    for e in graph.edges:
        pts = e.polyline if len(e.polyline) >= 2 else [
            [node_map[e.from_node].x, node_map[e.from_node].y],
            [node_map[e.to_node].x, node_map[e.to_node].y],
        ]
        px_pts = [pix(p[0], p[1]) for p in pts]
        if e.edge_id in closed_ever:
            draw.line(px_pts, fill=(220, 38, 38), width=6)
        elif e.terrain.value == "steps":
            draw.line(px_pts, fill=(168, 85, 247), width=5)
        else:
            draw.line(px_pts, fill=(71, 85, 105), width=3)

    # 2. 按机器人分组绘制微偏移轨迹线，区分重合的往返路径
    traces: dict[str, list[tuple[int, int]]] = defaultdict(list)
    offsets = {r.robot_id: 2*i + 1 - len(result.robots) for i, r in enumerate(result.robots)}
    for f in result.replay_frames:
        u, v = pix(f.x, f.y)
        offset = offsets.get(f.robot_id, 0)
        traces[f.robot_id].append((u + offset, v + offset))

    for rid, pts in traces.items():
        if len(pts) >= 2:
            draw.line(pts, fill=ROBOT_COLORS_RGB.get(rid, (30, 120, 220)), width=3)

    # 3. 绘制人工回收故障点
    for wo in result.recovery_orders:
        u, v = pix(wo.fault_x, wo.fault_y)
        draw.ellipse((u - 11, v - 11, u + 11, v + 11), fill=(239, 68, 68), outline=(255, 255, 255), width=2)
        draw.text((u + 14, v - 10), f"载货故障回收点 ({wo.order_id})", fill=(185, 28, 28), font=font_sm)

    # 4. 绘制关键 POI
    drawn_coords: set[tuple[int, int]] = set()
    for poi in graph.pois:
        if poi.poi_type == PoiType.HANDOFF:
            continue
        u, v = pix(poi.x, poi.y)
        if (u, v) in drawn_coords:
            continue
        drawn_coords.add((u, v))
        is_depot = poi.poi_type in (PoiType.DEPOT, PoiType.PICKUP)
        col = (220, 38, 38) if is_depot else (29, 78, 216)
        draw.ellipse((u - 9, v - 9, u + 9, v + 9), fill=col, outline=(255, 255, 255), width=2)
        label = "西门基地/取货点" if is_depot else poi.name
        bbox = draw.textbbox((0, 0), label, font=font_sm)
        tw, th = bbox[2] - bbox[0], bbox[3] - bbox[1]
        draw.rectangle((u + 11, v - th // 2 - 3, u + 17 + tw, v + th // 2 + 4), fill=col, outline=(255, 255, 255))
        draw.text((u + 14, v - th // 2 - 1), label, fill=(255, 255, 255), font=font_sm)

    # 5. 顶部指标摘要横幅
    m = compute_metrics(result)
    draw.rectangle((14, 14, 700, 118), fill=(15, 23, 42), outline=(148, 163, 184), width=2)
    draw.text(
        (28, 22),
        f"StepReach 调度轨迹总览 | {result.scenario_title} [{result.strategy}]",
        fill=(248, 250, 252),
        font=font_md,
    )
    draw.text(
        (28, 52),
        f"完成: {m['completed_orders']}/{m['total_orders']} ({m['completion_rate_pct']}%)  |  平均等待: {m['avg_wait_to_arrival_sec']:.0f}s  |  总里程: {m['total_distance_m']:.0f}m  |  改派:{m['total_reassigns']} 绕行:{m['total_reroutes']} 充电:{m['total_charge_sessions']}",
        fill=(186, 230, 253),
        font=font_sm,
    )
    for i, robot in enumerate(result.robots):
        x = 28 + 87*i
        draw.line((x, 90, x + 16, 90), fill=ROBOT_COLORS_RGB.get(robot.robot_id, (30, 120, 220)), width=4)
        draw.text((x + 21, 80), robot.robot_id, fill=(224, 231, 240), font=font_sm)
    draw.text((468, 80), "红线：曾封闭路段   紫线：台阶路段", fill=(203, 213, 225), font=font_sm)

    out = Path(output_path)
    out.parent.mkdir(parents=True, exist_ok=True)
    im.save(out)
    return out


def export_interactive_html(
    graph: CampusGraph,
    result: SimulationRunResult,
    base_map_png: str | Path,
    map_bounds: Sequence[float],
    output_path: str | Path,
) -> Path:
    """导出零依赖独立交互式 HTML5 调度指挥大屏（双击即可在浏览器播放）。"""
    img_bytes = Path(base_map_png).read_bytes()
    img_b64 = base64.b64encode(img_bytes).decode("ascii")
    with Image.open(base_map_png) as im:
        img_w, img_h = im.size

    # 按时间步聚合回放帧，大幅减小体积并让前端 O(1) 渲染
    by_time: dict[float, list[dict[str, object]]] = defaultdict(list)
    for f in result.replay_frames:
        by_time[f.sim_time_sec].append({
            "id": f.robot_id,
            "x": f.x,
            "y": f.y,
            "yaw": f.yaw,
            "ns": f.nav_state.value,
            "mm": f.motion_mode.value,
            "bat": f.battery_pct,
            "oid": f.order_id,
            "leg": f.leg_type.value if f.leg_type else None,
            "cargo": f.carrying_cargo,
        })

    timeline = [{"t": t, "robots": by_time[t]} for t in sorted(by_time.keys())]
    if not timeline:
        raise ValueError("没有可回放的仿真帧")
    fleet_size, order_count = len(result.robots), len(result.orders)
    colors = {r.robot_id: ROBOT_COLORS_HEX.get(r.robot_id, "#38bdf8") for r in result.robots}
    legend = "".join(f'<span><i class="dot" style="background:{color}"></i>{escape(rid)}</span>'
                     for rid, color in colors.items())
    node_map = {n.node_id: n for n in graph.nodes}

    # 每次跳转只查询时间不晚于当前时刻的状态，绝不把终态或派单全历史当作实时状态。
    order_events: dict[str, list[dict[str, object]]] = defaultdict(list)
    robot_events: dict[str, list[dict[str, object]]] = defaultdict(list)
    for event in sorted(result.order_events, key=lambda e: e["t"]):
        order_events[event["oid"]].append(event)
    for event in sorted(result.robot_events, key=lambda e: e["t"]):
        robot_events[event["rid"]].append(event)

    payload = {
        "meta": {
            "scenario_name": result.scenario_name,
            "scenario_title": result.scenario_title,
            "strategy": result.strategy,
            "total_sim_time_sec": result.total_sim_time_sec,
            "metrics": compute_metrics(result),
            "bounds": list(map_bounds),
            "img_w": img_w,
            "img_h": img_h,
        },
        "pois": [
            {
                "id": p.poi_id,
                "type": p.poi_type.value,
                "name": p.name,
                "x": p.x,
                "y": p.y,
            }
            for p in graph.pois
            if p.poi_type != PoiType.HANDOFF
        ],
        "edges": [
            {
                "id": e.edge_id,
                "terrain": e.terrain.value,
                "closed": e.closed,
                "narrow": e.narrow_single_lane,
                "pts": e.polyline if len(e.polyline) >= 2 else [
                    [node_map[e.from_node].x, node_map[e.from_node].y],
                    [node_map[e.to_node].x, node_map[e.to_node].y],
                ],
            }
            for e in graph.edges
        ],
        "closures": sorted(result.edge_closure_history, key=lambda c: c["time_sec"]),
        "robotEvents": robot_events,
        "recoveries": [
            {
                "id": w.work_order_id,
                "oid": w.order_id,
                "rid": w.faulty_robot_id,
                "x": w.fault_x,
                "y": w.fault_y,
                "t0": w.created_time_sec,
                "t1": w.resolved_time_sec,
            }
            for w in result.recovery_orders
        ],
        "orders": [
            {
                "id": o.order_id,
                "dest": o.dropoff_name,
                "poi": o.dropoff_poi_id,
                "events": order_events[o.order_id],
                "t_create": o.created_time_sec,
                "wait": o.wait_to_arrival_sec,
                "reason": o.uncompleted_reason,
            }
            for o in result.orders
        ],
        "logs": [
            {"t": e.time_sec, "lv": e.level, "cat": e.category, "msg": e.message}
            for e in sorted(result.timeline_logs, key=lambda entry: entry.time_sec)
        ],
        "timeline": timeline,
        "colors": colors,
    }

    # 路网名称等由用户提供，防止数据中出现的 HTML 结束标签破坏内联脚本。
    data_json = json.dumps(payload, ensure_ascii=False, allow_nan=False,
                           separators=(",", ":")).replace("<", "\\u003c")
    html = f"""<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>StepReach 调度仿真回放大屏 - {escape(result.scenario_title)}</title>
<style>
  :root {{
    --bg: #0b1120; --panel: #111827; --card: #1e293b; --border: #334155;
    --text: #f1f5f9; --muted: #94a3b8; --blue: #3b82f6; --green: #10b981;
    --amber: #f59e0b; --red: #ef4444; --purple: #a855f7;
  }}
  * {{ box-sizing: border-box; margin: 0; padding: 0; }}
  body {{ font-family: "Microsoft YaHei", "Segoe UI", system-ui, sans-serif; background: var(--bg); color: var(--text); height: 100vh; display: flex; flex-direction: column; overflow: hidden; }}
  header {{ display: flex; justify-content: space-between; align-items: center; padding: 10px 18px; background: var(--panel); border-bottom: 1px solid var(--border); gap: 12px; }}
  header h1 {{ font-size: 16px; font-weight: 700; letter-spacing: 0.3px; }}
  header .sub {{ font-size: 12px; color: var(--muted); margin-top: 2px; }}
  .kpi-row {{ display: flex; gap: 10px; flex-wrap: wrap; }}
  .kpi {{ background: var(--card); border: 1px solid var(--border); border-radius: 8px; padding: 5px 11px; text-align: center; min-width: 82px; }}
  .kpi .val {{ font-size: 15px; font-weight: 700; }}
  .kpi .lbl {{ font-size: 11px; color: var(--muted); }}
  main {{ flex: 1; display: grid; grid-template-columns: 1fr 410px; min-height: 0; }}
  .map-wrap {{ position: relative; background: #0f172a; display: flex; align-items: center; justify-content: center; padding: 10px; overflow: hidden; }}
  canvas {{ max-width: 100%; max-height: 100%; border-radius: 10px; border: 1px solid var(--border); box-shadow: 0 8px 30px rgba(0,0,0,0.45); }}
  .legend {{ position: absolute; left: 20px; bottom: 18px; background: rgba(15,23,42,0.88); border: 1px solid var(--border); border-radius: 8px; padding: 8px 12px; font-size: 12px; display: flex; gap: 14px; flex-wrap: wrap; backdrop-filter: blur(4px); }}
  .dot {{ display: inline-block; width: 10px; height: 10px; border-radius: 50%; margin-right: 5px; vertical-align: middle; }}
  aside {{ background: var(--panel); border-left: 1px solid var(--border); display: flex; flex-direction: column; min-height: 0; }}
  .sec-title {{ font-size: 12px; font-weight: 700; color: var(--muted); text-transform: uppercase; padding: 9px 12px 6px; border-bottom: 1px solid var(--border); display: flex; justify-content: space-between; }}
  .robots-grid {{ display: grid; grid-template-columns: 1fr; gap: 6px; padding: 8px 10px; border-bottom: 1px solid var(--border); overflow-y: auto; max-height: 45%; }}
  .rcard {{ background: var(--card); border: 1px solid var(--border); border-radius: 8px; padding: 7px 10px; font-size: 12px; }}
  .rcard-top {{ display: flex; justify-content: space-between; align-items: center; margin-bottom: 4px; }}
  .badge {{ padding: 2px 7px; border-radius: 99px; font-size: 11px; font-weight: 600; }}
  .bat-bar {{ height: 6px; background: #0f172a; border-radius: 4px; overflow: hidden; margin-top: 4px; }}
  .bat-fill {{ height: 100%; transition: width 0.15s; }}
  .scroll-box {{ overflow-y: auto; padding: 6px 10px; font-size: 12px; }}
  .orders-box {{ flex: 1.15; border-bottom: 1px solid var(--border); }}
  .logs-box {{ flex: 1; }}
  table {{ width: 100%; border-collapse: collapse; font-size: 11.5px; }}
  th, td {{ padding: 4px 5px; border-bottom: 1px solid #1e293b; text-align: left; }}
  th {{ color: var(--muted); position: sticky; top: 0; background: var(--panel); }}
  .log-item {{ padding: 4px 6px; border-left: 3px solid var(--border); margin-bottom: 4px; background: rgba(30,41,59,0.55); border-radius: 0 5px 5px 0; line-height: 1.35; }}
  .log-FAULT {{ border-color: var(--red); background: rgba(239,68,68,0.14); }}
  .log-WARN {{ border-color: var(--amber); background: rgba(245,158,11,0.12); }}
  .log-RECOVERY {{ border-color: var(--purple); background: rgba(168,85,247,0.14); }}
  .log-SUCCESS {{ border-color: var(--green); }}
  footer {{ background: var(--panel); border-top: 1px solid var(--border); padding: 9px 16px; display: flex; align-items: center; gap: 12px; }}
  button {{ background: var(--blue); color: white; border: none; border-radius: 6px; padding: 6px 14px; font-size: 13px; cursor: pointer; font-weight: 600; }}
  button.sec {{ background: var(--card); border: 1px solid var(--border); color: var(--text); }}
  button.active-spd {{ background: var(--green); border-color: var(--green); color: #052e16; }}
  input[type=range] {{ flex: 1; accent-color: var(--blue); cursor: pointer; }}
  .clock {{ font-family: Consolas, monospace; font-size: 14px; font-weight: 700; min-width: 118px; text-align: right; }}
  @media (max-width: 900px) {{
    body {{ height: auto; overflow: auto; }}
    header, footer {{ flex-wrap: wrap; }}
    main {{ display: block; }}
    .map-wrap {{ height: 60vh; }}
    .legend {{ font-size: 10px; bottom: 6px; left: 8px; right: 8px; gap: 5px; }}
    aside {{ height: 740px; }}
    footer {{ position: sticky; bottom: 0; }}
    input[type=range] {{ min-width: 130px; }}
  }}
</style>
</head>
<body>
<header>
  <div>
    <h1>越达 StepReach · 沙河校区 {fleet_size} 机 {order_count} 单调度仿真指挥大屏</h1>
    <div class="sub" id="subTitle"></div>
  </div>
  <div class="kpi-row">
    <div class="kpi"><div class="val" id="kDone" style="color:var(--green)">0/{order_count}</div><div class="lbl">已完成订单</div></div>
    <div class="kpi"><div class="val" id="kActive" style="color:var(--blue)">0</div><div class="lbl">配送/排队中</div></div>
    <div class="kpi"><div class="val" id="kRec" style="color:var(--purple)">0</div><div class="lbl">待回收补送</div></div>
    <div class="kpi"><div class="val" id="kUncomp" style="color:var(--red)">0</div><div class="lbl">未完成</div></div>
    <div class="kpi"><div class="val" id="kClosed" style="color:var(--amber)">0</div><div class="lbl">当前封路</div></div>
  </div>
</header>

<main>
  <div class="map-wrap">
    <canvas id="mapCanvas"></canvas>
    <div class="legend">
      {legend}
      <span><i class="dot" style="background:#ef4444"></i>基地/取货点 & 封路</span>
      <span><i class="dot" style="background:#a855f7"></i>台阶路段/回收点</span>
      <span>📦 = 载货中 &nbsp; ⚡ = 充电中 &nbsp; ⚠️ = 故障/遇障</span>
    </div>
  </div>
  <aside>
    <div class="sec-title"><span>{fleet_size} 台模拟机器人实时状态</span><span id="strategyTag"></span></div>
    <div class="robots-grid" id="robotsPanel"></div>

    <div class="sec-title"><span>{order_count} 单全流程实时状态</span><span id="orderSummaryTag"></span></div>
    <div class="scroll-box orders-box">
      <table>
        <thead><tr><th>单号</th><th>目标楼门</th><th>车</th><th>当前状态</th><th>等待</th></tr></thead>
        <tbody id="ordersBody"></tbody>
      </table>
    </div>

    <div class="sec-title"><span>异常与调度实时日志</span><span id="logCountTag">0 条</span></div>
    <div class="scroll-box logs-box" id="logsPanel"></div>
  </aside>
</main>

<footer>
  <button id="btnPlay">⏸ 暂停</button>
  <button class="sec" id="btnReset">⏮ 重播</button>
  <div style="display:flex;gap:5px" id="speedBtns">
    <button class="sec" data-spd="5">5x</button>
    <button class="sec active-spd" data-spd="20">20x</button>
    <button class="sec" data-spd="50">50x</button>
    <button class="sec" data-spd="100">100x</button>
  </div>
  <input type="range" id="scrubber" min="0" step="0.001" value="0" aria-label="回放时间（秒）" />
  <div class="clock" id="clockText">00:00 / 00:00</div>
</footer>

<script>
const DATA = {data_json};
const BG_SRC = "data:image/png;base64,{img_b64}";

const canvas = document.getElementById("mapCanvas");
const ctx = canvas.getContext("2d");
canvas.width = DATA.meta.img_w;
canvas.height = DATA.meta.img_h;

const bgImg = new Image();

const [bx0, by0, bx1, by1] = DATA.meta.bounds;
const sx = canvas.width / (bx1 - bx0);
const sy = canvas.height / (by1 - by0);
function toPx(x, y) {{ return [(x - bx0) * sx, (by1 - y) * sy]; }}
function fmtT(s) {{
  const sec = Math.max(0, Math.floor(s));
  const m = Math.floor(sec / 60), r = sec % 60;
  return String(m).padStart(2, "0") + ":" + String(r).padStart(2, "0");
}}

const subTitle = document.getElementById("subTitle");
const baseTitle = DATA.meta.scenario_title + " | 策略 " + DATA.meta.strategy;
document.getElementById("strategyTag").textContent = DATA.meta.strategy;

const timeline = DATA.timeline;
const duration = DATA.meta.total_sim_time_sec;
const scrubber = document.getElementById("scrubber");
scrubber.max = duration;

let playTime = 0, playing = true, speed = 20;
let lastTs = null, lastUpdate = -1;
const trails = Object.create(null);

function html(value) {{
  return String(value).replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;").replaceAll("'", "&#39;");
}}

// 包含非均匀采样、帧间业务事件与最后一帧之后的结算。二分查找在同一时刻取最后一次更新。
const updates = Array.from(new Set([
  0, duration, ...timeline.map(f => f.t), ...DATA.logs.map(l => l.t),
  ...DATA.orders.map(o => o.t_create), ...DATA.orders.flatMap(o => o.events.map(e => e.t)),
  ...Object.values(DATA.robotEvents).flatMap(events => events.map(e => e.t)),
  ...DATA.closures.map(c => c.time_sec), ...DATA.recoveries.flatMap(w => [w.t0, w.t1])
].filter(Number.isFinite))).sort((a, b) => a - b).map(t => ({{t}}));

function lastIndexAt(items, t) {{
  let lo = 0, hi = items.length;
  while (lo < hi) {{
    const mid = (lo + hi) >>> 1;
    if (items[mid].t <= t) lo = mid + 1;
    else hi = mid;
  }}
  return lo - 1;
}}

function getClosedEdgesAt(t) {{
  const closed = new Set(DATA.edges.filter(e => e.closed).map(e => e.id));
  for (const c of DATA.closures) {{
    if (c.time_sec > t) break;
    if (c.closed) closed.add(c.edge_id);
    else closed.delete(c.edge_id);
  }}
  return closed;
}}

const orderLabels = {{
  PENDING: ["排队中", "#94a3b8"],
  ASSIGNED_TO_PICKUP: ["去取货", "#f59e0b"],
  LOADING: ["装货中", "#f59e0b"],
  DELIVERING: ["配送中", "#3b82f6"],
  WAITING_USER_PICKUP: ["待取件", "#38bdf8"],
  PENDING_VERIFICATION: ["断联待核实", "#f59e0b"],
  NEEDS_RECOVERY: ["待回收", "#c084fc"],
  PENDING_REDELIVERY: ["待补送", "#c084fc"],
  COMPLETED: ["已完成", "#10b981"],
  UNCOMPLETED: ["未完成", "#ef4444"]
}};

function orderStateAt(o, t) {{
  if (t < o.t_create) return null;
  const event = o.events[lastIndexAt(o.events, t)];
  const state = event?.state || "PENDING";
  const [label, color] = orderLabels[state] || [state, "#94a3b8"];
  const robot = event?.rid || "-";
  // 首次到达可能无人取件，补送完成前不能使用最终到达时间。
  const wait = state === "COMPLETED" ? o.wait :
    state === "WAITING_USER_PICKUP" ? event.t - o.t_create : null;
  return {{state, robot, label, color, wait}};
}}

const workLabels = {{
  IDLE: "空闲待命", TO_PICKUP: "前往取货", LOADING: "正在装货",
  TO_DROPOFF: "前往楼门", WAITING_USER: "等待取件", RETURNING: "空载返程",
  TO_CHARGE: "回站充电", CHARGING: "基地充电", RECOVERY_HOLD: "等待回收", FAULT: "故障停机"
}};

function robotStateAt(frame, t) {{
  const events = DATA.robotEvents[frame.id] || [];
  const event = events[lastIndexAt(events, t)];
  if (!event) return frame;
  // 设备姿态和电量按采样帧显示，业务状态以最新调度事件为准。
  return {{...frame, work: event.state, oid: event.oid, cargo: event.cargo, online: event.online}};
}}

function workLabel(r) {{
  if (r.online === false) return "断联待核实";
  if (r.work === "FAULT" || r.work === "RECOVERY_HOLD" || r.work === "CHARGING") return workLabels[r.work];
  if (r.ns === "BLOCKED") return "通行等待";
  return workLabels[r.work] || r.leg || "空闲待命";
}}

function rebuildTrailsUpTo(idx) {{
  for (const k of Object.keys(trails)) trails[k] = [];
  const start = Math.max(0, idx - 120);
  for (let i = start; i <= idx; i++) {{
    for (const r of timeline[i].robots) {{
      if (!trails[r.id]) trails[r.id] = [];
      trails[r.id].push(toPx(r.x, r.y));
    }}
  }}
}}

function renderFrame(t) {{
  const idx = lastIndexAt(timeline, t);
  const snap = timeline[idx];
  const robots = snap ? snap.robots.map(frame => robotStateAt(frame, t)) : [];
  rebuildTrailsUpTo(idx);
  const closedEdges = getClosedEdgesAt(t);

  ctx.clearRect(0, 0, canvas.width, canvas.height);
  if (bgImg.complete) ctx.drawImage(bgImg, 0, 0, canvas.width, canvas.height);

  // 1. 画语义路网
  for (const e of DATA.edges) {{
    ctx.beginPath();
    e.pts.forEach((p, i) => {{
      const [u, v] = toPx(p[0], p[1]);
      if (i === 0) ctx.moveTo(u, v); else ctx.lineTo(u, v);
    }});
    if (closedEdges.has(e.id)) {{
      ctx.strokeStyle = "#ef4444";
      ctx.lineWidth = 7;
      ctx.setLineDash([10, 6]);
    }} else if (e.terrain === "steps") {{
      ctx.strokeStyle = "#a855f7";
      ctx.lineWidth = 5;
      ctx.setLineDash([]);
    }} else if (e.narrow) {{
      ctx.strokeStyle = "#f59e0b";
      ctx.lineWidth = 4;
      ctx.setLineDash([6, 4]);
    }} else {{
      ctx.strokeStyle = "rgba(30,41,59,0.55)";
      ctx.lineWidth = 4;
      ctx.setLineDash([]);
    }}
    ctx.stroke();
    ctx.setLineDash([]);
  }}

  // 2. 画关键点 POI
  const seenPoi = new Set();
  for (const p of DATA.pois) {{
    const key = `${{p.x.toFixed(1)}},${{p.y.toFixed(1)}}`;
    if (seenPoi.has(key)) continue;
    seenPoi.add(key);
    const [u, v] = toPx(p.x, p.y);
    const isDepot = p.type === "DEPOT" || p.type === "PICKUP";
    ctx.beginPath();
    ctx.arc(u, v, 9, 0, Math.PI * 2);
    ctx.fillStyle = isDepot ? "#dc2626" : "#2563eb";
    ctx.fill();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = "#ffffff";
    ctx.stroke();

    const label = isDepot ? "西门基地/取货点" : p.name;
    ctx.font = "bold 14px Microsoft YaHei";
    const tw = ctx.measureText(label).width;
    ctx.fillStyle = "rgba(15,23,42,0.84)";
    ctx.fillRect(u + 12, v - 12, tw + 10, 22);
    ctx.fillStyle = "#f8fafc";
    ctx.fillText(label, u + 17, v + 4);
  }}

  // 3. 画活跃中的人工回收点
  for (const rec of DATA.recoveries) {{
    if (t >= rec.t0 && (rec.t1 === null || t < rec.t1)) {{
      const [u, v] = toPx(rec.x, rec.y);
      ctx.beginPath();
      ctx.arc(u, v, 18 + 4 * Math.sin(t * 0.5), 0, Math.PI * 2);
      ctx.strokeStyle = "#a855f7";
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.font = "bold 13px Microsoft YaHei";
      ctx.fillStyle = "#a855f7";
      ctx.fillText(`🚑 人工回收中 (${{rec.oid}})`, u + 20, v - 6);
    }}
  }}

  // 4. 画机器人尾迹与实时图标
  const tagBoxes = [];
  for (const r of robots) {{
    const col = DATA.colors[r.id] || "#38bdf8";
    const tr = trails[r.id] || [];
    if (tr.length >= 2) {{
      ctx.beginPath();
      tr.forEach((pt, i) => i === 0 ? ctx.moveTo(pt[0], pt[1]) : ctx.lineTo(pt[0], pt[1]));
      ctx.strokeStyle = col;
      ctx.globalAlpha = 0.55;
      ctx.lineWidth = 4;
      ctx.stroke();
      ctx.globalAlpha = 1.0;
    }}
    const [u, v] = toPx(r.x, r.y);
    const isFault = r.work ? r.work === "FAULT" : r.mm === "FAULT";
    const isBlocked = r.ns === "BLOCKED";
    const isCharging = r.work ? r.work === "CHARGING" : r.mm === "CHARGING";

    // 光晕
    ctx.beginPath();
    ctx.arc(u, v, 16, 0, Math.PI * 2);
    ctx.fillStyle = isFault ? "rgba(239,68,68,0.35)" : isBlocked ? "rgba(245,158,11,0.35)" : "rgba(59,130,246,0.22)";
    ctx.fill();

    // 机身圆点
    ctx.beginPath();
    ctx.arc(u, v, 11, 0, Math.PI * 2);
    ctx.fillStyle = isFault ? "#ef4444" : col;
    ctx.fill();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = "#ffffff";
    ctx.stroke();

    // 航向箭头
    const hx = u + Math.cos(r.yaw) * 14;
    const hy = v - Math.sin(r.yaw) * 14;
    ctx.beginPath();
    ctx.moveTo(u, v);
    ctx.lineTo(hx, hy);
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 2.5;
    ctx.stroke();

    // 电量条与标签
    const tag = `${{r.id}} ${{Math.round(r.bat)}}%${{r.cargo ? " 📦" : ""}}${{isCharging ? " ⚡" : ""}}${{isFault ? " ⚠️故障" : ""}}${{isBlocked ? " 🛑等待" : ""}}${{r.online === false ? " 断联" : ""}}`;
    ctx.font = "bold 13px Microsoft YaHei";
    const tw = ctx.measureText(tag).width;
    // 多车共用取货点时只错开文字，保持轮迹与车位原始坐标。
    const left = Math.max(2, Math.min(canvas.width - tw - 15, u - tw/2 - 6));
    let top = v - 34;
    while (tagBoxes.some(b => b.left < left + tw + 12 && b.right > left && Math.abs(top - b.top) < 21))
      top -= 22;
    tagBoxes.push({{left, right: left + tw + 12, top}});
    ctx.fillStyle = "rgba(15,23,42,0.88)";
    ctx.fillRect(left, top, tw + 12, 19);
    ctx.fillStyle = col;
    ctx.fillRect(left, top, 3, 19);
    ctx.fillStyle = "#ffffff";
    ctx.fillText(tag, left + 7, top + 14);
  }}

  // 5. 更新右侧机器人卡片
  const rPanel = document.getElementById("robotsPanel");
  rPanel.innerHTML = robots.map(r => {{
    const col = DATA.colors[r.id] || "#3b82f6";
    const batCol = r.bat < 25 ? "#ef4444" : r.bat < 50 ? "#f59e0b" : "#10b981";
    const stateTxt = html(workLabel(r)) + (r.cargo ? " 📦" : "");
    const badge = r.online === false || r.work === "FAULT" ? "#7f1d1d" : r.work === "CHARGING" ? "#064e3b" : "#1e3a8a";
    return `<div class="rcard">
      <div class="rcard-top">
        <strong><i class="dot" style="background:${{col}}"></i>${{html(r.id)}}</strong>
        <span class="badge" style="background:${{badge}}">${{stateTxt}}</span>
      </div>
      <div style="display:flex;justify-content:space-between;color:var(--muted)">
        <span>当前单: ${{html(r.oid || "-")}}</span>
        <span>电量: <b style="color:${{batCol}}">${{r.bat.toFixed(1)}}%</b></span>
      </div>
      <div class="bat-bar"><div class="bat-fill" style="width:${{r.bat}}%;background:${{batCol}}"></div></div>
    </div>`;
  }}).join("");

  // 6. 更新订单表与顶部 KPI
  let done = 0, active = 0, rec = 0, uncomp = 0;
  const rows = [];
  for (const o of DATA.orders) {{
    const st = orderStateAt(o, t);
    if (!st) continue;
    if (st.state === "COMPLETED") done++;
    else if (st.state === "NEEDS_RECOVERY" || st.state === "PENDING_REDELIVERY") rec++;
    else if (st.state === "UNCOMPLETED") uncomp++;
    else active++;
    rows.push(`<tr>
      <td><b>${{html(o.id)}}</b></td>
      <td>${{html(o.dest.replace("宿舍楼门","").replace("(含台阶)","(阶)"))}}</td>
      <td>${{html(st.robot)}}</td>
      <td style="color:${{st.color}};font-weight:600" title="${{st.state === 'UNCOMPLETED' ? html(o.reason) : ''}}">${{html(st.label)}}</td>
      <td>${{st.wait !== null ? Math.round(st.wait) + "s" : "-"}}</td>
    </tr>`);
  }}
  document.getElementById("ordersBody").innerHTML = rows.join("");
  document.getElementById("kDone").textContent = `${{done}}/${{DATA.orders.length}}`;
  document.getElementById("kActive").textContent = active;
  document.getElementById("kRec").textContent = rec;
  document.getElementById("kUncomp").textContent = uncomp;
  document.getElementById("kClosed").textContent = closedEdges.size;
  document.getElementById("orderSummaryTag").textContent = `已下单 ${{done + active + rec + uncomp}} / ${{DATA.orders.length}}`;

  // 7. 更新实时事件日志（最新在前）
  const logCount = lastIndexAt(DATA.logs, t) + 1;
  document.getElementById("logCountTag").textContent = `${{logCount}} 条`;
  const logsPanel = document.getElementById("logsPanel");
  const recent = DATA.logs.slice(Math.max(0, logCount - 30), logCount).reverse();
  logsPanel.innerHTML = recent.map(l =>
    `<div class="log-item log-${{html(l.lv)}}"><b>[${{fmtT(l.t)}}]</b> <span style="color:var(--muted)">[${{html(l.cat)}}]</span> ${{html(l.msg)}}</div>`
  ).join("");

  const metrics = DATA.meta.metrics;
  subTitle.textContent = t < duration ? baseTitle :
    baseTitle + " | 完成 " + metrics.completion_rate_pct + "% | 平均等待 " + metrics.avg_wait_to_arrival_sec + "s";
}}

function seekTo(t) {{
  playTime = Math.max(0, Math.min(duration, t));
  const current = lastIndexAt(updates, playTime);
  if (current !== lastUpdate) {{
    lastUpdate = current;
    renderFrame(playTime);
  }}
  scrubber.value = playTime;
  document.getElementById("clockText").textContent = fmtT(playTime) + " / " + fmtT(duration);
}}

const playButton = document.getElementById("btnPlay");
function setPlaying(value) {{
  playing = value;
  lastTs = null;
  playButton.textContent = playing ? "⏸ 暂停" : "▶ 播放";
}}

function tick(ts) {{
  if (lastTs === null) lastTs = ts;
  const dtReal = (ts - lastTs) / 1000;
  lastTs = ts;
  if (playing) {{
    seekTo(playTime + dtReal * speed);
    if (playTime >= duration) setPlaying(false);
  }}
  requestAnimationFrame(tick);
}}

playButton.onclick = () => {{
  if (playTime >= duration) {{
    seekTo(0);
    setPlaying(true);
  }} else setPlaying(!playing);
}};
document.getElementById("btnReset").onclick = () => {{
  seekTo(0);
  setPlaying(true);
}};
scrubber.oninput = (e) => {{
  setPlaying(false);
  seekTo(Number(e.target.value));
}};
document.querySelectorAll("#speedBtns button").forEach(btn => {{
  btn.onclick = () => {{
    speed = Number(btn.dataset.spd);
    document.querySelectorAll("#speedBtns button").forEach(b => b.classList.remove("active-spd"));
    btn.classList.add("active-spd");
  }};
}});

bgImg.onload = () => {{ lastUpdate = -1; seekTo(playTime); requestAnimationFrame(tick); }};
bgImg.src = BG_SRC;
</script>
</body>
</html>
"""
    out = Path(output_path)
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(html, encoding="utf-8")
    return out
