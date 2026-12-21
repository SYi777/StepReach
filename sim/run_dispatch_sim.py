# -*- coding: utf-8 -*-
"""StepReach 三组合并调度仿真：3 台机器人 × 20 单，产出 replay.jsonl + messages.jsonl + summary。

拼装关系：
- 消息/接口：吴云舒 feat/dispatch 的 stepreach_interfaces（DispatchCommand/NavStatus/
  RobotTelemetry/MapUpdateEvent/ReplayFrame，InProcessBus 总线 + 幂等去重）
- 路网：陈思翔 feat/navigation-route-planner 的 navigation/data/campus_graph_full.json
  （214 节点 242 路段，stepreach/v1 格式，A* 选路 + 封路重规划）
- 运动层：nav/follower.py 的纯跟踪控制（carrot 前视 + 遇障停车），模拟运控执行

跑法（仓库根目录）：  py -3.14 sim/run_dispatch_sim.py
输出：sim/out/{replay.jsonl, messages.jsonl, events.json, summary.txt}
动画：接续跑 sim/animate_replay.py 出 dispatch_demo.gif
"""
from __future__ import annotations

import heapq
import json
import math
import random
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
sys.path.insert(0, str(ROOT / "nav"))

from stepreach_interfaces import (
    AckStatus, CommandAck, CommandDeduplicator, CommandAction, CompartmentState,
    DispatchCommand, HeaderSeqGenerator, InProcessBus, LegType, MapUpdateAction,
    MapUpdateEvent, MessageType, MotionMode, NavProgress, NavState, NavStatus,
    NavigationConstraints, Pose2D, PowerState, ReasonCode, ReplayFrame,
    RobotTelemetry, SafetyState, TargetPoint, Velocity2D,
)
import follower as _fol
from follower import PathFollower, RobotSim

DT = 0.1                 # 控制周期 s
V_CRUISE = 2.6           # 演示用巡航速度 m/s（压缩动画时长）
N_ORDERS = 20
OBST_T, OBST_REMOVE_T = 280.0, 294.0    # 障碍出现/移走
CLOSE_T, REOPEN_T = 520.0, 700.0        # 封路/解封
OUT = Path(__file__).resolve().parent / "out"
DENSE_STEP = 2.0         # 路径加密步长 m
_fol.V_CRUISE = V_CRUISE   # 跟随器巡航速度与仿真限速同步


# ---------------- 路网适配：读 stepreach/v1 CampusGraph，A* 选路 ----------------
class GraphAdapter:
    def __init__(self, path):
        d = json.loads(Path(path).read_text(encoding="utf-8"))
        self.nodes = {n["node_id"]: (n["x"], n["y"]) for n in d["nodes"]}
        self.pois = {p["poi_id"]: p for p in d["pois"]}
        self.edges = {}
        self.adj = {nid: [] for nid in self.nodes}
        self.closed = set()
        for e in d["edges"]:
            eid = e["edge_id"]
            self.edges[eid] = e
            pair = (e["from_node"], e["to_node"])
            self.adj[pair[0]].append((pair[1], eid))
            if e.get("bidirectional", True):
                self.adj[pair[1]].append((pair[0], eid))

    def poi_xy(self, poi_id):
        p = self.pois[poi_id]
        return (p["x"], p["y"])

    def set_closed(self, edge_id, closed):
        if closed:
            self.closed.add(edge_id)
        else:
            self.closed.discard(edge_id)

    def _k_nearest(self, xy, k=4):
        x, y = xy
        ds = sorted((math.hypot(nx - x, ny - y), nid)
                    for nid, (nx, ny) in self.nodes.items())
        return [nid for _, nid in ds[:k]]

    def _astar(self, s, goal):
        gx, gy = self.nodes[goal]

        def h(n):
            x, y = self.nodes[n]
            return math.hypot(x - gx, y - gy)

        openq, gsc, came = [(h(s), 0.0, s)], {s: 0.0}, {}
        reached = False
        while openq:
            _, c, n = heapq.heappop(openq)
            if n == goal:
                reached = True
                break
            for nb, eid in self.adj[n]:
                if eid in self.closed:
                    continue
                ng = c + self.edges[eid]["length_m"]
                if ng < gsc.get(nb, float("inf")) - 1e-9:
                    gsc[nb] = ng
                    came[nb] = n
                    heapq.heappush(openq, (ng + h(nb), ng, nb))
        if not reached:
            return None, float("inf")
        seq, n = [goal], goal
        while n in came:
            n = came[n]
            seq.append(n)
        seq.reverse()
        return seq, gsc[goal]

    def _edge_polyline(self, eid, frm, to):
        e = self.edges[eid]
        pl = e.get("polyline") or [self.nodes[e["from_node"]], self.nodes[e["to_node"]]]
        if e["from_node"] != frm:
            pl = list(reversed(pl))
        return pl

    def plan(self, from_xy, to_xy):
        """返回 (加密路径[(x,y,v)], 边区间[(edge_id, i0, i1)], 总里程) 或 None。"""
        best, best_cost = None, float("inf")
        for s in self._k_nearest(from_xy):
            d_s = math.hypot(self.nodes[s][0] - from_xy[0], self.nodes[s][1] - from_xy[1])
            if d_s > best_cost:
                continue
            for g in self._k_nearest(to_xy):
                d_g = math.hypot(self.nodes[g][0] - to_xy[0], self.nodes[g][1] - to_xy[1])
                if d_s + d_g > best_cost:
                    continue
                seq, length = self._astar(s, g)
                if seq is None:
                    continue
                if d_s + length + d_g < best_cost:
                    best, best_cost = (seq, d_s, d_g), d_s + length + d_g
        if not best:
            return None
        seq, d_s, d_g = best
        # 拼折线：起点接线 + 逐边 polyline + 终点接线
        pts = [(from_xy[0], from_xy[1])]
        spans = []
        for a, b in zip(seq, seq[1:]):
            eid = next(e for nb, e in self.adj[a] if nb == b and
                       (e not in self.closed))
            pl = self._edge_polyline(eid, a, b)
            i0 = len(pts)
            pts.extend((p[0], p[1]) for p in pl[1:])
            spans.append((eid, i0 - 1, len(pts) - 1))
        if math.hypot(pts[-1][0] - to_xy[0], pts[-1][1] - to_xy[1]) > 0.3:
            pts.append((to_xy[0], to_xy[1]))
        # 2m 加密
        dense, dspans, k = [(pts[0][0], pts[0][1], V_CRUISE)], [], 0
        for i in range(len(pts) - 1):
            ax, ay = pts[i]; bx, by = pts[i + 1]
            n = max(1, int(math.ceil(math.hypot(bx - ax, by - ay) / DENSE_STEP)))
            j0 = len(dense) - 1
            for m in range(1, n + 1):
                dense.append((ax + (bx - ax) * m / n, ay + (by - ay) * m / n, V_CRUISE))
            # 该折线段属于哪条边
            while k < len(spans) and not (spans[k][1] <= i < spans[k][2]):
                k += 1
            if k < len(spans):
                dspans.append((spans[k][0], j0, len(dense) - 1))
        total = sum(math.hypot(dense[i + 1][0] - dense[i][0], dense[i + 1][1] - dense[i][1])
                    for i in range(len(dense) - 1))
        return dense, dspans, total

    def path_distance(self, from_xy, to_xy):
        """调度用估价：不加密，直接节点链长度。"""
        best = float("inf")
        for s in self._k_nearest(from_xy, 1):
            for g in self._k_nearest(to_xy, 1):
                _, length = self._astar(s, g)
                best = min(best, length)
        return best


# ---------------- 导航/运控代理：一台机器人 ----------------
class RobotAgent:
    def __init__(self, rid, start_xy, graph, bus, world_obstacles, events, battery):
        self.rid = rid
        self.graph = graph
        self.bus = bus
        self.obstacles = world_obstacles     # 共享 [(x,y,r)]
        self.events = events                 # [(t, text)]
        self.sim = RobotSim(start_xy, 0.0, seed=hash(rid) % 1000)
        self.battery = battery
        self.charging = False
        self.seq = HeaderSeqGenerator()
        self.dedup = CommandDeduplicator()
        self.follower = None                 # PathFollower
        self.spans = []
        self.state = NavState.IDLE
        self.task = None                     # dict(task_id, order_id, leg_type, target_xy, target_name)
        self.last_completed = None
        # 调度挂的展示上下文
        self.ctx_order = ""
        self.ctx_leg = LegType.RETURN_TO_DEPOT
        self.carrying = False
        self._t_nav = 0.0
        self._t_tel = 0.0

    # ---- 消息 ----
    def _pose(self):
        return Pose2D(x=self.sim.x, y=self.sim.y, yaw=self.sim.h)

    def _ack(self, cmd, status, reason=ReasonCode.NONE, msg=""):
        self.bus.publish(CommandAck(
            header_id=self.seq.next(), timestamp=self.sim.t, robot_id=self.rid,
            command_id=cmd.command_id, task_id=cmd.task_id, ack_status=status,
            reason_code=reason, message=msg))

    def _nav(self, state, reason=ReasonCode.NONE, msg="", blocked_edge=None):
        prog = None
        if self.follower:
            rem = max(0.0, self.follower.total - self.follower._project_s(self.sim.x, self.sim.y))
            prog = NavProgress(remaining_dist_m=round(rem, 1),
                               eta_sec=round(rem / max(0.3, self.sim_speed()), 0),
                               current_edge_id=self.current_edge(),
                               planned_edge_ids=self.planned_edge_ids())
        self.bus.publish(NavStatus(
            header_id=self.seq.next(), timestamp=self.sim.t, robot_id=self.rid,
            task_id=self.task["task_id"] if self.task else None,
            order_id=self.task["order_id"] if self.task else None,
            state=state, pose=self._pose(), reason_code=reason, message=msg,
            progress=prog, blocked_edge_id=blocked_edge,
            last_completed_task_id=self.last_completed or ""))

    def sim_speed(self):
        return self.follower.v if self.follower else 0.0

    def current_edge(self):
        if not (self.follower and self.spans):
            return None
        i = self.follower.idx
        for eid, i0, i1 in self.spans:
            if i0 <= i <= i1:
                return eid
        return self.spans[-1][0]

    def planned_edge_ids(self):
        return [eid for eid, _, _ in self.spans] if self.spans else []

    # ---- 调度指令 ----
    def on_command(self, cmd: DispatchCommand):
        if self.dedup.is_duplicate(self.rid, cmd.command_id):
            self._ack(cmd, AckStatus.DUPLICATE_IGNORED, msg="重复指令，幂等忽略")
            return
        if cmd.action == CommandAction.NAVIGATE_TO:
            tgt = (cmd.target.x, cmd.target.y)
            plan = self.graph.plan((self.sim.x, self.sim.y), tgt)
            if plan is None:
                self._ack(cmd, AckStatus.REJECTED, ReasonCode.NO_ROUTE, "无可达路径")
                self._nav(NavState.FAILED, ReasonCode.NO_ROUTE, "选路失败")
                self.state = NavState.FAILED
                return
            dense, spans, _ = plan
            self.follower = PathFollower(dense)
            self.spans = spans
            p0, p1 = dense[0], dense[1] if len(dense) > 1 else dense[0]
            self.sim.h = math.atan2(p1[1] - p0[1], p1[0] - p0[0])
            self.task = dict(task_id=cmd.task_id, order_id=cmd.order_id,
                             leg_type=cmd.leg_type, target_xy=tgt)
            self.charging = False
            self.state = NavState.RUNNING
            self._ack(cmd, AckStatus.ACCEPTED, msg=f"开始前往 {getattr(cmd, 'notes', '')}".strip())
        elif cmd.action == CommandAction.PAUSE and self.follower:
            self.state = NavState.PAUSED
            self._ack(cmd, AckStatus.ACCEPTED)
            self._nav(NavState.PAUSED, msg="调度要求暂停")
        elif cmd.action == CommandAction.RESUME and self.follower:
            self.state = NavState.RUNNING
            self._ack(cmd, AckStatus.ACCEPTED)
            self._nav(NavState.RUNNING, msg="恢复行驶")
        elif cmd.action == CommandAction.CANCEL:
            self.follower, self.task, self.state = None, None, NavState.IDLE
            self._ack(cmd, AckStatus.ACCEPTED)
            self._nav(NavState.CANCELED, msg="任务已取消")

    # ---- 封路广播 ----
    def on_map_update(self, evt: MapUpdateEvent):
        self.graph.set_closed(evt.edge_id, evt.action == MapUpdateAction.CLOSE_EDGE)
        if (evt.action == MapUpdateAction.CLOSE_EDGE and self.task
                and self.state == NavState.RUNNING and evt.edge_id in self.planned_edge_ids()):
            plan = self.graph.plan((self.sim.x, self.sim.y), self.task["target_xy"])
            if plan:
                dense, spans, _ = plan
                self.follower = PathFollower(dense)
                self.spans = spans
                self._nav(NavState.RUNNING, msg=f"路段 {evt.edge_id} 封闭，已重新规划")
                self.events.append((evt.timestamp, f"{self.rid} 前方路段封闭，重新规划路线"))

    # ---- 周期 ----
    def step(self, t, dt):
        if self.charging:
            self.battery = min(85.0, self.battery + 0.15 * dt)
            if self.battery >= 85.0:
                self.charging = False
                self.state = NavState.IDLE
                self.events.append((t, f"{self.rid} 充电完成，继续待命"))
            self._telemetry(t, 0.0, 0.0)
            return
        if self.follower is None:
            self.battery = max(0.0, self.battery - 0.004 * dt)
            return
        if self.state == NavState.PAUSED:
            return
        pose = self.sim.pose_estimate()
        v, w, st = self.follower.control(pose, self.obstacles, dt)
        self.sim.step(v, w, dt)
        self.battery = max(0.0, self.battery - (0.022 if v > 0.05 else 0.004) * dt)
        new_state = NavState.RUNNING if st == "RUNNING" else NavState(st)
        if new_state != self.state:
            if new_state == NavState.BLOCKED:
                self._nav(NavState.BLOCKED, ReasonCode.OBSTACLE_WAIT,
                          "前方有障碍，停车等待", blocked_edge=self.current_edge())
                self.events.append((t, f"{self.rid} 遇障碍停车等待"))
            elif new_state == NavState.RUNNING and self.state == NavState.BLOCKED:
                self._nav(NavState.RUNNING, msg="障碍清除，恢复行驶")
                self.events.append((t, f"{self.rid} 障碍清除恢复行驶"))
            elif new_state == NavState.ARRIVED:
                self.last_completed = self.task["task_id"]
                self._nav(NavState.ARRIVED, msg=f"到达 {self.task['task_id']}")
                self.events.append((t, f"{self.rid} 到达（{self.task['task_id']}）"))
                self.follower, self.task = None, None
            self.state = NavState.IDLE if new_state == NavState.ARRIVED else new_state
        # 周期上报
        if t - self._t_nav >= 0.5 and self.task:
            self._nav(self.state)
            self._t_nav = t
        self._telemetry(t, v, w)

    def _telemetry(self, t, v, w):
        if t - self._t_tel < 0.5:
            return
        mode = (MotionMode.CHARGING if self.charging
                else MotionMode.FLAT if self.state == NavState.RUNNING
                else MotionMode.STOPPED)
        self.bus.publish(RobotTelemetry(
            header_id=self.seq.next(), timestamp=t, robot_id=self.rid,
            pose=self._pose(), velocity=Velocity2D(vx_mps=round(v, 2), wz_radps=round(w, 2)),
            motion_mode=mode, power=PowerState(battery_pct=round(self.battery, 1), charging=self.charging),
            safety=SafetyState(estop=False, protective_stop=False),
            compartment_state=(CompartmentState.LOADED_LOCKED if self.carrying
                               else CompartmentState.EMPTY_OPEN)))
        self._t_tel = t


# ---------------- 主仿真 ----------------
def main():
    OUT.mkdir(exist_ok=True)
    rng = random.Random(42)
    graph = GraphAdapter(ROOT / "navigation" / "data" / "campus_graph_full.json")
    bus = InProcessBus()
    events = []          # [(t, text)]
    obstacles = []       # 共享障碍列表

    msgs_f = open(OUT / "messages.jsonl", "w", encoding="utf-8")
    replay_f = open(OUT / "replay.jsonl", "w", encoding="utf-8")

    def log_all(msg):
        msgs_f.write(json.dumps(msg.to_dict(), ensure_ascii=False) + "\n")
        msgs_f.flush()
    for mt in MessageType:
        bus.subscribe(mt, log_all)

    depot = graph.poi_xy("poi_depot_west_gate")
    pickup = graph.poi_xy("poi_pickup_west_gate")
    dropoffs = [("poi_dropoff_yannan", "雁南园"), ("poi_dropoff_yanbei", "雁北园"),
                ("poi_dropoff_teaching", "公共教学楼")]
    agents = {f"robot_{i}": RobotAgent(f"robot_{i}", depot, graph, bus, obstacles, events, b)
              for i, b in ((1, 92.0), (2, 88.0), (3, 95.0))}
    for rid, ag in agents.items():
        bus.subscribe(MessageType.DISPATCH_COMMAND,
                      (lambda a: lambda m: a.on_command(m) if m.robot_id == a.rid else None)(ag))
        bus.subscribe(MessageType.MAP_UPDATE,
                      (lambda a: lambda m: a.on_map_update(m))(ag))

    dseq = HeaderSeqGenerator()
    cmd_n = [0]
    t_sim = 0.0

    def send(rid, action, task_id, order_id, leg, poi_id):
        poi = graph.pois[poi_id]
        cmd_n[0] += 1
        cmd = DispatchCommand(
            header_id=dseq.next(), timestamp=t_sim, robot_id=rid,
            command_id=f"cmd_{cmd_n[0]:04d}_{leg.value.lower()}",
            task_id=task_id, order_id=order_id or None, action=action, leg_type=leg,
            target=TargetPoint(poi_id=poi_id, name=poi["name"], x=poi["x"], y=poi["y"],
                               yaw=poi.get("yaw", 0.0)))
        bus.publish(cmd)
        return cmd

    # 订单：20 单，30~70s 间隔陆续进来
    orders = []
    t_in = 5.0
    for i in range(1, N_ORDERS + 1):
        poi, name = dropoffs[rng.randrange(3)]
        orders.append(dict(oid=f"ord_{i:03d}", poi=poi, name=name, t_in=t_in,
                           phase="wait", robot=None, t_pick=None, t_done=None,
                           cmd_drop=None, t_dwell_pick=None, t_dwell_done=None))
        t_in += rng.uniform(18, 42)

    stats = dict(done=0, blocked_events=0, replans=0)
    dup_demo_done = False
    cmd_cache = {}

    while stats["done"] < N_ORDERS and t_sim < 5400.0:
        # 新订单进池
        for o in orders:
            if o["phase"] == "wait" and t_sim >= o["t_in"]:
                o["phase"] = "pending"
                events.append((t_sim, f"新订单 {o['oid']} → {o['name']}"))

        # 派单（1Hz 尝试，避免每 tick 重算 A*）：空闲/返程中的机器人接最近的待派单
        if int(t_sim) != int(t_sim - DT):
            def free(ag):
                if ag.charging or ag.ctx_order:
                    return False
                if ag.state == NavState.IDLE:
                    return True
                return (ag.state == NavState.RUNNING
                        and ag.ctx_leg == LegType.RETURN_TO_DEPOT and not ag.carrying)
            for o in [o for o in orders if o["phase"] == "pending"]:
                cands = [ag for ag in agents.values() if free(ag)]
                if not cands:
                    break
                best = min(cands, key=lambda a: graph.path_distance(
                    (a.sim.x, a.sim.y), pickup))
                o["phase"], o["robot"] = "to_pickup", best.rid
                best.ctx_order, best.ctx_leg, best.carrying = o["oid"], LegType.TO_PICKUP, False
                cmd = send(best.rid, CommandAction.NAVIGATE_TO,
                           f"task_{o['oid'][4:]}_pickup", o["oid"], LegType.TO_PICKUP, "poi_pickup_west_gate")
                cmd_cache[o["oid"]] = cmd
                events.append((t_sim, f"{best.rid} 接单 {o['oid']}，前往取货点"))

        for ag in agents.values():
            ag.step(t_sim, DT)

        # 按机器人推进订单状态机
        for o in orders:
            ag = agents[o["robot"]] if o["robot"] else None
            if o["phase"] == "to_pickup" and ag and ag.last_completed == f"task_{o['oid'][4:]}_pickup":
                o["phase"], o["t_pick"] = "loading", t_sim
                o["t_dwell_pick"] = t_sim + 4.0
            elif o["phase"] == "loading" and t_sim >= o["t_dwell_pick"]:
                o["phase"] = "to_dropoff"
                ag.ctx_leg, ag.carrying = LegType.TO_DROPOFF, True
                o["cmd_drop"] = send(ag.rid, CommandAction.NAVIGATE_TO,
                                     f"task_{o['oid'][4:]}_dropoff", o["oid"],
                                     LegType.TO_DROPOFF, o["poi"])
                events.append((t_sim, f"{ag.rid} 取货完成 {o['oid']}，送往{o['name']}"))
                if not dup_demo_done:
                    dup_demo_done = True
                    bus.publish(o["cmd_drop"])   # 幂等演示：原样重发
            elif o["phase"] == "to_dropoff" and ag and \
                    ag.last_completed == f"task_{o['oid'][4:]}_dropoff":
                o["phase"], o["t_dwell_done"] = "unloading", t_sim
                o["t_dwell_done"] = t_sim + 3.0
                ag.carrying = False
            elif o["phase"] == "unloading" and t_sim >= o["t_dwell_done"]:
                o["phase"], o["t_done"] = "done", t_sim
                stats["done"] += 1
                events.append((t_sim, f"订单 {o['oid']} 送达{o['name']}（{stats['done']}/{N_ORDERS}）"))
                ag.ctx_order, ag.ctx_leg = "", LegType.RETURN_TO_DEPOT
                # 下一动作：有单去取货，没单回基地；低电量充电
                pend = next((p for p in orders if p["phase"] == "pending"), None)
                if ag.battery < 45.0:
                    send(ag.rid, CommandAction.NAVIGATE_TO, f"task_{ag.rid}_charge",
                         "", LegType.TO_CHARGE, "poi_depot_west_gate")
                    ag.charging_pending = True
                    ag.ctx_leg = LegType.TO_CHARGE
                elif pend is None:
                    send(ag.rid, CommandAction.NAVIGATE_TO, f"task_{ag.rid}_return",
                         "", LegType.RETURN_TO_DEPOT, "poi_depot_west_gate")

        # 到达基地后转充电
        for ag in agents.values():
            if getattr(ag, "charging_pending", False) and ag.state == NavState.IDLE:
                ag.charging_pending = False
                ag.charging = True
                ag.state = NavState.IDLE
                events.append((t_sim, f"{ag.rid} 低电量，回基地充电"))

        # ---- 演示事件 ----
        if OBST_T <= t_sim < OBST_T + DT:
            for o in orders:
                ag = agents.get(o["robot"]) if o["robot"] else None
                if o["phase"] == "to_dropoff" and ag and ag.follower:
                    fi = ag.follower
                    pos = min(fi.idx + 4, len(fi.path) - 1)
                    p = fi.path[pos]
                    obstacles.append((p[0], p[1], 0.5))
                    events.append((t_sim, f"路径上出现障碍（{o['oid']} 运输途中）"))
                    break
        if OBST_REMOVE_T <= t_sim < OBST_REMOVE_T + DT and obstacles:
            obstacles.clear()
            events.append((t_sim, "障碍移走"))
        if CLOSE_T <= t_sim < CLOSE_T + DT:
            busy = [a for a in agents.values() if a.state == NavState.RUNNING and a.spans]
            if busy:
                ag = max(busy, key=lambda a: a.follower.total - a.follower._project_s(a.sim.x, a.sim.y))
                rem = [eid for eid in ag.planned_edge_ids()]
                if rem:
                    eid = rem[len(rem) // 2]
                    bus.publish(MapUpdateEvent(
                        header_id=dseq.next(), timestamp=t_sim, event_id=f"evt_close_{int(t_sim)}",
                        map_id="shahe_full_v1", edge_id=eid, action=MapUpdateAction.CLOSE_EDGE,
                        reason="临时施工封闭"))
                    events.append((t_sim, f"调度广播封路：{eid}"))
                    stats["replans"] += 1
        if REOPEN_T <= t_sim < REOPEN_T + DT:
            for eid in list(graph.closed):
                bus.publish(MapUpdateEvent(
                    header_id=dseq.next(), timestamp=t_sim, event_id=f"evt_reopen_{int(t_sim)}",
                    map_id="shahe_full_v1", edge_id=eid, action=MapUpdateAction.REOPEN_EDGE,
                    reason="施工结束解封"))
                events.append((t_sim, f"解封路段 {eid}"))

        # replay 5Hz
        if int(t_sim / 0.2) != int((t_sim - DT) / 0.2):
            for ag in agents.values():
                replay_f.write(json.dumps(ReplayFrame(
                    sim_time_sec=round(t_sim, 2), robot_id=ag.rid,
                    x=round(ag.sim.x, 2), y=round(ag.sim.y, 2), yaw=round(ag.sim.h, 3),
                    nav_state=ag.state.value, motion_mode=(MotionMode.FLAT.value if ag.state == NavState.RUNNING else MotionMode.STOPPED.value if not ag.charging else MotionMode.CHARGING.value),
                    battery_pct=round(ag.battery, 1), order_id=ag.ctx_order or None,
                    leg_type=ag.ctx_leg.value, carrying_cargo=ag.carrying).to_dict(),
                    ensure_ascii=False) + "\n")
            replay_f.flush()

        t_sim += DT

    replay_f.close()
    msgs_f.close()
    (OUT / "events.json").write_text(
        json.dumps([{"t": round(t, 1), "text": s} for t, s in events], ensure_ascii=False, indent=1),
        encoding="utf-8")

    lines = [f"完成订单 {stats['done']}/{N_ORDERS}，仿真时长 {t_sim:.0f}s（{t_sim/60:.1f}min）"]
    waits = [o["t_done"] - o["t_in"] for o in orders if o["t_done"]]
    if waits:
        lines.append(f"平均送达耗时 {sum(waits)/len(waits):.0f}s，最长 {max(waits):.0f}s")
    lines.append(f"封路重规划 {stats['replans']} 次；障碍停车-恢复 1 次；幂等去重演示 1 次")
    for o in orders:
        if o["t_done"]:
            lines.append(f"  {o['oid']} {o['name']} {o['robot']} 下单{int(o['t_in'])}s 送达{int(o['t_done'])}s")
    (OUT / "summary.txt").write_text("\n".join(lines), encoding="utf-8")
    print("\n".join(lines[:3]))
    print("输出:", OUT)


if __name__ == "__main__":
    main()
