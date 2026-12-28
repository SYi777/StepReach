"""虚拟校园物理执行器（SimWorld）：模拟导航 + 运控下层节点。

设计原则：
- 与调度层完全通过 stepreach_interfaces (InProcessBus) 对话，不直接共享私有状态；
- 严格遵循接口合同：收到 DispatchCommand 先查重并回 CommandAck，行驶中持续发 NavStatus 与 RobotTelemetry；
- 沿沙河路网真实 polyline 折线匀速推进，根据地形与载重扣减电量，在基地自动充电；
- 支持时间触发与条件触发的异常注入（行人遇障、道路临时封闭、机器人硬件故障与维修恢复）。
"""
from __future__ import annotations

from dataclasses import dataclass, field, replace
import math
from typing import Callable, Optional

from stepreach_interfaces import (
    AckStatus,
    BaseTransport,
    CampusGraph,
    CommandAction,
    CommandAck,
    CommandDeduplicator,
    CompartmentState,
    DEFAULT_OBSTACLE_TIMEOUT_SEC,
    DispatchCommand,
    FaultInfo,
    FaultSeverity,
    HeaderSeqGenerator,
    LegType,
    MapUpdateAction,
    MapUpdateEvent,
    MessageType,
    MotionMode,
    NavProgress,
    NavState,
    NavStatus,
    Pose2D,
    PowerState,
    ReasonCode,
    RobotTelemetry,
    SafetyState,
    TargetPoint,
    TerrainType,
    Velocity2D,
)

from .energy import EnergyModel
from .models import RobotStateRecord, ScheduledScenarioEvent, SimConfig, TimelineLogEntry
from .router import CampusRouter, Segment, single_file
from .scenarios import ConditionalFaultRule


def _terrain_to_motion_mode(terrain: TerrainType) -> MotionMode:
    if terrain == TerrainType.STEPS:
        return MotionMode.STEPS
    if terrain == TerrainType.RAMP:
        return MotionMode.RAMP
    if terrain == TerrainType.NARROW:
        return MotionMode.NARROW
    return MotionMode.FLAT


@dataclass
class _SimRobotAgent:
    """SimWorld 内部维护的单台机器人物理与导航执行态。"""

    robot_id: str
    chassis_type: str
    pose: Pose2D
    battery_pct: float
    avoid_terrains: tuple[TerrainType, ...] = ()
    max_payload_kg: float = 15.0

    # 导航任务态
    active_task_id: Optional[str] = None
    active_task_update_id: int = 0
    active_order_id: Optional[str] = None
    active_leg_type: Optional[LegType] = None
    active_target: Optional[TargetPoint] = None
    active_payload_kg: float = 0.0
    max_speed_override: Optional[float] = None
    blocked_edges: tuple[str, ...] = ()
    avoided_terrains: tuple[TerrainType, ...] = ()
    detour_retry_sec: float = 0.
    last_completed_task_id: Optional[str] = None

    # 折线轨迹执行进度
    planned_edge_ids: list[str] = field(default_factory=list)
    segments: list[Segment] = field(default_factory=list)
    # 第 i 个折线起点到终点的剩余路程与耗时。换任务和动态限速都会使它失效。
    suffix: list[tuple[float, float]] = field(default_factory=list)
    suffix_revision: int = -1
    checked_revision: int = -1
    seg_index: int = 0
    seg_offset_m: float = 0.0
    traveled_on_leg_m: float = 0.0
    current_edge_id: Optional[str] = None
    entry_node: Optional[str] = None
    retreat_edge: Optional[str] = None
    current_terrain: TerrainType = TerrainType.ASPHALT

    # 物理与异常状态
    paused: bool = False
    charging: bool = False
    has_fault: bool = False
    fault_code: str = "NONE"
    fault_detail: str = ""
    repair_at_sec: Optional[float] = None
    obstacle_until_sec: Optional[float] = None
    obstacle_start_sec: Optional[float] = None
    offline_until_sec: Optional[float] = None
    offline_failure: Optional[NavStatus] = None
    carrying_cargo: bool = False
    last_nav_reason: ReasonCode = ReasonCode.NONE
    last_feedback_sec: float = -1e9
    total_distance_m: float = 0.0
    last_nav_state: NavState = NavState.IDLE


class CampusSimWorld:
    """虚拟沙河校园与 3 机物理仿真执行器。"""

    def __init__(
        self,
        graph: CampusGraph,
        transport: BaseTransport,
        initial_robots: list[RobotStateRecord],
        energy: EnergyModel,
        events: list[ScheduledScenarioEvent] | None = None,
        conditional_faults: list[ConditionalFaultRule] | None = None,
        depot_poi_id: str = "poi_depot_west_gate",
        obstacle_timeout_sec: float = DEFAULT_OBSTACLE_TIMEOUT_SEC,
        traffic_config: Optional[SimConfig] = None,
    ) -> None:
        self.graph = graph
        self.transport = transport
        self.router = CampusRouter(graph)
        self.energy = energy
        self.depot_poi = graph.get_poi(depot_poi_id)
        self.obstacle_timeout_sec = obstacle_timeout_sec
        self._traffic_config = (traffic_config if traffic_config and traffic_config.strategy in
                                ("cost_aware", "paired", "pooled", "coordinated") else None)
        # Optional read-only manifest lookup for the in-process simulator.
        # With no manifest, conservatively protect a possible second leg.
        self.has_onward_stop: Optional[Callable[[str], bool]] = None
        self._detours = 0

        # 同一物理路段不分通行方向，只发一份通行权。每车先出旧段，再排下一段。
        self._lanes = {e.edge_id for e in graph.edges if single_file(e)}
        self._edges = {e.edge_id: e for e in graph.edges}
        self._junctions = {(n.x, n.y) for n in graph.nodes if n.kind == "intersection"}
        self._owners: dict[str, str] = {}
        self._queues: dict[str, dict[str, float]] = {eid: {} for eid in self._lanes}
        self._exited_at: dict[str, float] = {}
        self.traffic_events: list[TimelineLogEntry] = []
        self._entries = self._waits = self._releases = 0
        self._wait_total = self._wait_max = 0.0
        self._peak_occupancy = 0

        self.dedup = CommandDeduplicator()
        self.nav_seq = HeaderSeqGenerator()
        self.ctrl_seq = HeaderSeqGenerator()
        self.evt_seq = HeaderSeqGenerator()

        self.agents: dict[str, _SimRobotAgent] = {}
        for r in initial_robots:
            self.agents[r.robot_id] = _SimRobotAgent(
                robot_id=r.robot_id,
                chassis_type=r.chassis_type,
                pose=Pose2D(x=r.pose.x, y=r.pose.y, yaw=r.pose.yaw),
                battery_pct=r.battery_pct,
                avoid_terrains=r.avoid_terrains,
                max_payload_kg=r.max_payload_kg,
                carrying_cargo=r.carrying_cargo,
            )

        self._pending_events = sorted(list(events or []), key=lambda e: e.time_sec)
        self._cond_faults = list(conditional_faults or [])
        self._triggered_cond_ids: set[str] = set()
        self._sim_time: float = 0.0

        self.transport.subscribe(MessageType.DISPATCH_COMMAND, self._on_dispatch_command)  # type: ignore[arg-type]
        self.transport.subscribe(MessageType.MAP_UPDATE, self._on_map_update)  # type: ignore[arg-type]

    @property
    def has_pending_scenario_events(self) -> bool:
        # 条件故障依赖正在执行的运输任务。所有任务结束后，未命中的规则不能延长仿真。
        if self._pending_events:
            return True
        return any(a.repair_at_sec is not None or a.offline_until_sec is not None for a in self.agents.values())

    def get_total_distance(self, robot_id: str) -> float:
        return round(self.agents[robot_id].total_distance_m, 1)

    # ------------------------------------------------------------------
    # 处理来自调度层的标准接口消息
    # ------------------------------------------------------------------

    def _on_map_update(self, msg: MapUpdateEvent) -> None:
        if msg.map_id != self.graph.map_id:
            return
        if msg.action == MapUpdateAction.CLOSE_EDGE:
            self.router.close_edge(msg.edge_id)
        elif msg.action == MapUpdateAction.REOPEN_EDGE:
            self.router.reopen_edge(msg.edge_id)
        elif msg.action == MapUpdateAction.SET_SPEED_LIMIT and msg.speed_limit_mps is not None:
            self.router.set_speed_limit(msg.edge_id, msg.speed_limit_mps)

    def set_cargo(self, robot_id: str, loaded: bool) -> None:
        """接收仿真站点装货、用户取件或现场回收操作。到达楼门不等同于已取件。"""
        self.agents[robot_id].carrying_cargo = loaded

    @property
    def traffic_stats(self) -> dict[str, float | int]:
        pending = [self._sim_time - t for q in self._queues.values() for t in q.values()]
        return {
            "narrow_entries": self._entries,
            "narrow_detours": self._detours,
            "narrow_waits": self._waits,
            "narrow_wait_sec": round(self._wait_total + sum(pending), 2),
            "narrow_max_wait_sec": round(max([self._wait_max, *pending]), 2),
            "narrow_releases": self._releases,
            "narrow_pending": len(pending),
            "narrow_active": len(self._owners),
            "narrow_peak_occupancy": self._peak_occupancy,
        }

    def _traffic(self, category: str, rid: str, eid: str, detail: str) -> None:
        name = "台阶" if self._edges[eid].terrain == TerrainType.STEPS else "窄道"
        self.traffic_events.append(TimelineLogEntry(
            time_sec=round(self._sim_time, 2), level="WARN" if category == "NARROW_WAIT" else "INFO",
            category=category, message=f"{rid} {name} {eid} · {detail}",
        ))

    def _finish_wait(self, eid: str, rid: str) -> float:
        start = self._queues[eid].pop(rid, self._sim_time)
        duration = self._sim_time - start
        self._wait_total += duration
        self._wait_max = max(self._wait_max, duration)
        return duration

    def _release(self, eid: str, rid: str, reason: str, exited: bool = False) -> None:
        if self._owners.get(eid) != rid:
            return
        del self._owners[eid]
        self._exited_at[eid] = self._sim_time
        self._releases += 1
        self._traffic("NARROW_EXIT" if exited else "NARROW_RELEASE", rid, eid, reason)

    def _withdraw(self, agent: _SimRobotAgent, reason: str, keep_owner: bool = False) -> None:
        rid = agent.robot_id
        for eid, queue in self._queues.items():
            if rid in queue:
                waited = self._finish_wait(eid, rid)
                self._traffic("NARROW_RELEASE", rid, eid, f"{reason}，退出排队（已等 {waited:.1f} 秒）")
            if not keep_owner or agent.current_edge_id != eid:
                self._release(eid, rid, reason)

    def _try_enter(self, agent: _SimRobotAgent, eid: str) -> bool:
        rid = agent.robot_id
        owner = self._owners.get(eid)
        if owner == rid:
            return True
        queue = self._queues[eid]
        # 取消、故障会归还任务的预约，但停在路段中的实体仍阻断通行。
        # 原车恢复后可优先驶离，其他车必须等其实际离开，不能只依靠锁超时放行。
        physically_blocked = any(a.robot_id != rid and a.current_edge_id == eid for a in self.agents.values())
        exiting = agent.current_edge_id == eid
        # 在连接宽路的路口预留三秒，给驶出车辆腾出转弯空间。
        clearance = 3.0 if agent.current_edge_id else 1e-6
        clear = self._sim_time - self._exited_at.get(eid, -1e9) >= clearance
        if owner is None and not physically_blocked and (exiting or (clear and next(iter(queue), rid) == rid)):
            duration = self._finish_wait(eid, rid)
            self._owners[eid] = rid
            self._entries += 1
            # 同一步内可能已穿越整条短边，须在授权时和步进结束后均检查实际占用。
            self._peak_occupancy = max(1, self._peak_occupancy)
            self._traffic("NARROW_ENTER", rid, eid, f"获准进入，等待 {duration:.1f} 秒")
            return True
        if rid not in queue:
            queue[rid] = self._sim_time
            self._waits += 1
            self._traffic("NARROW_WAIT", rid, eid, f"入口让行，队列第 {len(queue)} 位")
        return False

    @staticmethod
    def _set_path(agent: _SimRobotAgent, segments: list[Segment]) -> None:
        agent.planned_edge_ids = list(dict.fromkeys(s[3] for s in segments if s[3] is not None))
        agent.segments = segments
        agent.suffix_revision = agent.checked_revision = -1
        agent.seg_index = 0
        agent.seg_offset_m = 0.0

    def _lane_window(self, agent: _SimRobotAgent, lane: str) -> tuple[float, float]:
        """从当前折线进度预测距入口的秒数和占用时长，包含动态限速及任务限速。"""
        eta = occupied = 0.
        for i in range(agent.seg_index, len(agent.segments)):
            seg = agent.segments[i]
            length = seg[2] - (agent.seg_offset_m if i == agent.seg_index else 0.)
            if seg[3] == lane:
                occupied += length / self._speed(agent, seg)
            elif occupied:
                break
            else:
                eta += length / self._speed(agent, seg)
        return eta, occupied

    def _predicted_wait(self, agent: _SimRobotAgent, lane: str) -> float:
        """只看已接任务，不读后续剧本或故障修复时间。失联停在通道内的车仍占道。"""
        arrival, _ = self._lane_window(agent, lane)
        slots = []
        for other in self.agents.values():
            if other is agent:
                continue
            if other.has_fault or other.paused or other.offline_until_sec is not None or not other.active_task_id:
                if other.current_edge_id == lane:
                    return math.inf
                continue
            if lane in other.planned_edge_ids:
                eta, duration = self._lane_window(other, lane)
                if eta <= arrival and duration > 0.:
                    slots.append((eta, duration))
        release = 0.
        for eta, duration in sorted(slots):
            release = max(release, eta) + duration + 3.  # 与 _try_enter 的路口清空时间一致
        return max(0., release - arrival)

    def _path_cost(self, agent: _SimRobotAgent, path: list[Segment], offset: float = 0.) -> tuple[float, float]:
        seconds = drain = 0.
        for i, seg in enumerate(path):
            length = seg[2] - (offset if i == 0 else 0.)
            seconds += length / self._speed(agent, seg)
            drain += self.energy.segment_drain_pct(length, seg[4], agent.active_payload_kg)
        return seconds, drain + seconds * self.energy.idle_pct_per_sec

    def _reroute_for_traffic(self, agent: _SimRobotAgent) -> bool:
        """只换后续折线，不重派订单、不解锁货仓。无安全宽路则维持原任务和排队顺序。"""
        cfg = self._traffic_config
        if cfg is None or agent.active_target is None or agent.current_edge_id in self._lanes:
            return False
        lane = next((eid for eid in agent.planned_edge_ids if eid in self._lanes), None)
        if lane is None or self._owners.get(lane) == agent.robot_id:
            return False
        wait = self._predicted_wait(agent, lane)
        if wait <= 3.:
            return False

        target = self.graph.get_poi(agent.active_target.poi_id)
        avoid = set(agent.avoid_terrains).union(agent.avoided_terrains)
        blocked = set(agent.blocked_edges) | {lane}
        alt = self.router.plan_from_pose(
            (agent.pose.x, agent.pose.y), agent.current_edge_id, agent.entry_node, target.node_id,
            payload_kg=agent.active_payload_kg, avoid_terrains=avoid, blocked_edges=blocked,
        )
        if not alt or any(seg[3] in self._lanes for seg in alt):
            return False
        end = (agent.active_target.x, agent.active_target.y)
        tail = math.dist(alt[-1][1], end)
        if tail > 1e-6:
            alt.append((alt[-1][1], end, tail, None, TerrainType.ASPHALT, 1.2))
        old_time, old_drain = self._path_cost(agent, agent.segments[agent.seg_index:], agent.seg_offset_m)
        new_time, new_drain = self._path_cost(agent, alt)
        # 故障占道的恢复时间未知，绕行代价仍不能超过原有排队超时预算。
        timeout = self._queue_timeout(lane)
        if new_time + 3. >= old_time + min(wait, timeout):
            return False

        need = new_drain + self.energy.safety_margin_pct
        if agent.active_leg_type not in (LegType.TO_CHARGE, LegType.RETURN_TO_DEPOT):
            need += self.energy.recharge_threshold_pct
            # 取货后的送货路径、拼单下一站对导航层不可见，不占用后续任务的电量预算。
            onward = cfg.strategy in ("pooled", "coordinated") and (
                self.has_onward_stop is None or self.has_onward_stop(agent.robot_id))
            if agent.active_leg_type == LegType.TO_PICKUP or onward:
                if new_drain > old_drain:
                    return False
            if agent.active_leg_type == LegType.TO_DROPOFF:
                home = self.router.shortest_path(target.node_id, self.depot_poi.node_id,
                                                 avoid_terrains=avoid, extra_blocked_edges=blocked)
                if home is None:
                    return False
                stop = max(cfg.pickup_timeout_sec, cfg.user_pickup_duration_sec) + 3 * cfg.dt_sec
                if cfg.strategy in ("paired", "pooled", "coordinated"):
                    stop += cfg.user_pickup_duration_sec
                need += self.energy.route_drain_pct(home, self.graph) + stop * self.energy.idle_pct_per_sec
        if agent.battery_pct < need:
            return False

        self._withdraw(agent, "改走宽路")
        self._set_path(agent, alt)
        self._detours += 1
        reason = "单通道有停车占道" if math.isinf(wait) else f"预计入口等待 {wait:.0f} 秒"
        self._traffic("NARROW_DIVERT", agent.robot_id, lane,
                      f"{reason}，改走宽路（行驶时间变化 {new_time-old_time:+.0f} 秒）")
        return True

    def _queue_timeout(self, lane: str) -> float:
        travel_s = self.router.effective_travel_time(self._edges[lane])
        return max(60., (len(self.agents)+1) * travel_s + self.obstacle_timeout_sec)


    def _on_dispatch_command(self, cmd: DispatchCommand) -> None:
        agent = self.agents.get(cmd.robot_id)
        if agent is None or agent.offline_until_sec is not None:
            return

        def ack(status: AckStatus, text: str, reason: ReasonCode = ReasonCode.NONE) -> None:
            self.transport.publish(CommandAck(
                header_id=self.nav_seq.next(), timestamp=self._sim_time, robot_id=cmd.robot_id,
                command_id=cmd.command_id, task_id=cmd.task_id, ack_status=status,
                reason_code=reason, message=text,
            ))

        if self.dedup.is_duplicate(cmd.robot_id, cmd.command_id):
            ack(AckStatus.DUPLICATE_IGNORED, "重复指令，幂等忽略")
            return
        if cmd.action != CommandAction.NAVIGATE_TO:
            if cmd.task_id != agent.active_task_id or cmd.task_update_id != agent.active_task_update_id:
                ack(AckStatus.REJECTED, "控制指令与当前任务或版本不符", ReasonCode.TASK_MISMATCH)
                return
            if cmd.action == CommandAction.CANCEL:
                self._withdraw(agent, "取消任务")
                agent.active_task_id = agent.active_order_id = None
                agent.active_leg_type = agent.active_target = None
                agent.segments.clear()
                agent.planned_edge_ids.clear()
                agent.paused = False
                agent.last_nav_state = NavState.CANCELED
                ack(AckStatus.ACCEPTED, "任务已取消")
            else:
                agent.paused = cmd.action == CommandAction.PAUSE
                if agent.paused:
                    self._withdraw(agent, "暂停", keep_owner=True)
                ack(AckStatus.ACCEPTED, "已暂停" if agent.paused else "已恢复行驶")
            return

        if agent.has_fault:
            ack(AckStatus.REJECTED, "机器人故障", ReasonCode.ROBOT_FAULT)
            return
        if (cmd.task_id == agent.last_completed_task_id or
                (cmd.task_id == agent.active_task_id and cmd.task_update_id <= agent.active_task_update_id)):
            ack(AckStatus.REJECTED, "已完成或过期的任务版本", ReasonCode.TASK_MISMATCH)
            return
        assert cmd.target is not None
        try:
            target = self.graph.get_poi(cmd.target.poi_id)
        except KeyError:
            ack(AckStatus.REJECTED, "未登记的目标点", ReasonCode.UNKNOWN_POI)
            return
        if (cmd.target.frame_id != self.graph.frame_id or cmd.target.level != target.level or
                math.hypot(cmd.target.x-target.x, cmd.target.y-target.y) > target.arrival_radius_m or
                cmd.constraints.payload_kg > agent.max_payload_kg):
            ack(AckStatus.REJECTED, "目标坐标、楼层或载荷不符合约束", ReasonCode.INVALID_TARGET)
            return

        segments = self.router.plan_from_pose(
            (agent.pose.x, agent.pose.y), agent.current_edge_id, agent.entry_node, target.node_id,
            payload_kg=cmd.constraints.payload_kg,
            avoid_terrains=set(agent.avoid_terrains) | set(cmd.constraints.avoid_terrains),
            blocked_edges=cmd.constraints.blocked_edge_ids,
        )
        if segments is None:
            ack(AckStatus.REJECTED, f"无法规划前往 {cmd.target.name} 的可行路径", ReasonCode.NO_ROUTE)
            return
        end_xy = segments[-1][1] if segments else (agent.pose.x, agent.pose.y)
        target_xy = (cmd.target.x, cmd.target.y)
        tail = math.dist(end_xy, target_xy)
        if tail > 1e-6:
            segments.append((end_xy, target_xy, tail, None, TerrainType.ASPHALT, 1.2))

        # 重派在途车辆时沿原路驶出，原路段内继续独占，不能给对向车发第二个许可。
        self._withdraw(agent, "任务更新", keep_owner=True)
        agent.retreat_edge = None
        if agent.current_edge_id and self.router.is_edge_closed(agent.current_edge_id):
            agent.retreat_edge = agent.current_edge_id
        agent.active_task_id = cmd.task_id
        agent.active_task_update_id = cmd.task_update_id
        agent.active_order_id = cmd.order_id
        agent.active_leg_type = cmd.leg_type
        agent.active_target = cmd.target
        agent.active_payload_kg = cmd.constraints.payload_kg
        if cmd.leg_type == LegType.TO_DROPOFF:
            agent.carrying_cargo = True
        agent.max_speed_override = cmd.constraints.max_speed_mps
        agent.avoided_terrains = tuple(cmd.constraints.avoid_terrains)
        agent.blocked_edges = tuple(cmd.constraints.blocked_edge_ids)
        agent.detour_retry_sec = 0.
        self._set_path(agent, segments)
        agent.traveled_on_leg_m = 0.0
        agent.paused = agent.charging = False
        agent.last_nav_state = NavState.RUNNING
        agent.last_feedback_sec = -1e9
        agent.obstacle_start_sec = None
        self._reroute_for_traffic(agent)
        ack(AckStatus.ACCEPTED, f"受理前往 {cmd.target.name}（预计 {sum(s[2] for s in agent.segments):.0f}m）")

    def step(self, sim_time: float, dt: float) -> None:
        """推进虚拟世界 dt 秒，触发剧本事件、移动机器人并广播标准接口消息。"""
        self._sim_time = sim_time
        self._apply_scheduled_events(sim_time)
        self._apply_conditional_faults(sim_time)

        for agent in self.agents.values():
            self._step_robot(agent, sim_time, dt)
        occupied: dict[str, str] = {}
        for agent in self.agents.values():
            eid = agent.current_edge_id
            if eid in self._lanes:
                if eid in occupied:
                    raise RuntimeError(f"单通道 {eid} 同时被 {occupied[eid]} 和 {agent.robot_id} 占用")
                occupied[eid] = agent.robot_id

    def _apply_scheduled_events(self, sim_time: float) -> None:
        while self._pending_events and self._pending_events[0].time_sec <= sim_time:
            ev = self._pending_events.pop(0)
            if ev.event_type == "CLOSE_EDGE":
                self.router.close_edge(ev.target_id)
                self.transport.publish(
                    MapUpdateEvent(
                        header_id=self.evt_seq.next(),
                        timestamp=sim_time,
                        event_id=f"evt_close_{ev.target_id}_{int(sim_time)}",
                        map_id=self.graph.map_id,
                        edge_id=ev.target_id,
                        action=MapUpdateAction.CLOSE_EDGE,
                        reason=ev.detail or f"路段 {ev.target_id} 封闭",
                        reported_by="sim_world",
                    )
                )
            elif ev.event_type == "REOPEN_EDGE":
                self.router.reopen_edge(ev.target_id)
                self.transport.publish(
                    MapUpdateEvent(
                        header_id=self.evt_seq.next(),
                        timestamp=sim_time,
                        event_id=f"evt_reopen_{ev.target_id}_{int(sim_time)}",
                        map_id=self.graph.map_id,
                        edge_id=ev.target_id,
                        action=MapUpdateAction.REOPEN_EDGE,
                        reason=ev.detail or f"路段 {ev.target_id} 恢复通行",
                        reported_by="sim_world",
                    )
                )
            elif ev.event_type == "OBSTACLE_BLOCK":
                agent = self.agents.get(ev.target_id)
                if agent is not None and not agent.has_fault:
                    agent.obstacle_until_sec = max(agent.obstacle_until_sec or 0., sim_time + max(1.0, ev.duration_sec))
            elif ev.event_type == "COMM_LOSS":
                agent = self.agents.get(ev.target_id)
                if agent is not None:
                    agent.offline_until_sec = max(agent.offline_until_sec or 0., sim_time + max(1.0, ev.duration_sec))
                    self._withdraw(agent, "通信中断", keep_owner=True)
            elif ev.event_type == "ROBOT_FAULT":
                agent = self.agents.get(ev.target_id)
                if agent is not None:
                    self._inject_fault(agent, sim_time, ev.detail or "注入硬件故障", ev.duration_sec)
            elif ev.event_type == "ROBOT_REPAIR":
                agent = self.agents.get(ev.target_id)
                if agent is not None and agent.has_fault:
                    self._clear_fault(agent)

    def _apply_conditional_faults(self, sim_time: float) -> None:
        for rule in self._cond_faults:
            if rule.rule_id in self._triggered_cond_ids:
                continue
            if sim_time < rule.after_time_sec:
                continue
            agent = self.agents.get(rule.robot_id)
            if agent is None or agent.has_fault:
                continue
            if agent.active_task_id is not None and agent.active_leg_type == rule.required_leg:
                # 确认车已驶出 >= 150m 且距终点 >= 80m，确保在校园道路中段直观触发途中故障
                rem_d, _ = self._remaining_distance_and_eta(agent)
                if agent.traveled_on_leg_m < 150.0 or rem_d < 80.0:
                    continue
                self._triggered_cond_ids.add(rule.rule_id)
                self._inject_fault(agent, sim_time, rule.detail, rule.repair_after_sec)

    def _inject_fault(self, agent: _SimRobotAgent, sim_time: float, detail: str, repair_after_sec: float) -> None:
        agent.has_fault = True
        agent.charging = False
        agent.fault_code = "MOTOR_OVERHEAT" if agent.active_leg_type == LegType.TO_DROPOFF else "DRIVE_COMM_LOSS"
        agent.fault_detail = detail
        agent.repair_at_sec = (sim_time + repair_after_sec) if repair_after_sec > 0 else None
        self._fail(agent, ReasonCode.ROBOT_FAULT, detail)

    def _clear_fault(self, agent: _SimRobotAgent) -> None:
        agent.has_fault = False
        agent.fault_code = "NONE"
        agent.fault_detail = ""
        agent.repair_at_sec = None
        agent.last_nav_state = NavState.IDLE
        # 重连时若故障仍在，调度端会先冻结货物。修复后需要新的空闲快照，
        # 不能指望重连当时的导航帧仍在心跳时限内。
        if agent.offline_until_sec is None and agent.active_task_id is None:
            self._feedback(agent, NavState.IDLE, message="故障解除，核对最近完成任务", force=True)

    def _fail(self, agent: _SimRobotAgent, reason: ReasonCode, message: str, edge_id: Optional[str] = None) -> None:
        # 发布失败消息可能立刻触发调度回调重派，必须先撤销旧任务。
        self._withdraw(agent, message)
        task, order = agent.active_task_id, agent.active_order_id
        agent.active_task_id = agent.active_order_id = None
        agent.active_leg_type = agent.active_target = None
        agent.segments.clear()
        agent.planned_edge_ids.clear()
        agent.last_nav_state = NavState.FAILED
        if task is not None:
            failed = NavStatus(
                header_id=self.nav_seq.next(), timestamp=self._sim_time,
                robot_id=agent.robot_id, task_id=task, task_update_id=agent.active_task_update_id,
                order_id=order, state=NavState.FAILED, reason_code=reason, message=message,
                pose=agent.pose, blocked_edge_id=edge_id, last_completed_task_id=agent.last_completed_task_id,
                # 受阻道路可能在前方。重派时从车实际所在路段核算退出距离与电量。
                progress=NavProgress(current_edge_id=agent.current_edge_id),
            )
            if agent.offline_until_sec is None:
                self.transport.publish(failed)
            else:
                # 离线期间不能接收新任务，最多有一个未上报的终态。
                # 即使硬件先修好，也要保留原任务版本，不能用 IDLE 代替失败凭据。
                agent.offline_failure = failed

    def _speed(self, agent: _SimRobotAgent, segment: Segment) -> float:
        # 运行中接到动态限速，应从下一个仿真时间步生效。
        eid = segment[3]
        limit = self.router.effective_speed(self._edges[eid]) if eid else segment[5]
        return min(limit, agent.max_speed_override) if agent.max_speed_override else limit

    def _remaining_distance_and_eta(self, agent: _SimRobotAgent) -> tuple[float, float]:
        i = agent.seg_index
        if i >= len(agent.segments):
            return 0., 0.
        if agent.suffix_revision != self.router.revision:
            # 同一条路径仅在收到新任务或路况更新后遍历一次，其余进度查询为常数时间。
            suffix = [(0., 0.)] * (len(agent.segments) + 1)
            d = t = 0.
            for j in range(len(agent.segments) - 1, i, -1):
                seg = agent.segments[j]
                d += seg[2]
                t += seg[2] / self._speed(agent, seg)
                suffix[j] = (d, t)
            agent.suffix = suffix
            agent.suffix_revision = self.router.revision
        seg = agent.segments[i]
        left = max(0., seg[2] - agent.seg_offset_m)
        current_t = left / self._speed(agent, seg)
        tail_d, tail_t = agent.suffix[i + 1]
        rem_d, rem_t = left + tail_d, current_t + tail_t
        # 仅在 0.1 的舍入分界附近恢复原来的累加顺序，避免浮点尾差改变遥测末位。
        if abs(rem_d * 10 % 1 - .5) < 1e-8 or abs(rem_t * 10 % 1 - .5) < 1e-8:
            rem_d, rem_t = left, current_t
            for seg in agent.segments[i + 1:]:
                rem_d += seg[2]
                rem_t += seg[2] / self._speed(agent, seg)
        return round(rem_d, 1), round(rem_t, 1)

    def _feedback(self, agent: _SimRobotAgent, state: NavState, reason: ReasonCode = ReasonCode.NONE,
                  message: str = "", force: bool = False) -> None:
        if (not force and (state, reason) == (agent.last_nav_state, agent.last_nav_reason)
                and self._sim_time - agent.last_feedback_sec < .5 - 1e-6):
            return
        agent.last_feedback_sec = self._sim_time
        agent.last_nav_state, agent.last_nav_reason = state, reason
        d, eta = self._remaining_distance_and_eta(agent)
        self.transport.publish(NavStatus(
            header_id=self.nav_seq.next(), timestamp=self._sim_time,
            robot_id=agent.robot_id, task_id=agent.active_task_id, task_update_id=agent.active_task_update_id,
            order_id=agent.active_order_id, state=state, reason_code=reason,
            pose=agent.pose, progress=NavProgress(
                remaining_dist_m=d, eta_sec=eta if state == NavState.RUNNING else None,
                current_edge_id=agent.current_edge_id,
                planned_edge_ids=agent.planned_edge_ids.copy(),
            ),
            last_completed_task_id=agent.last_completed_task_id, message=message,
        ))

    def _available_gap(self, agent: _SimRobotAgent, eid: str, yaw: float) -> float:
        """同方向车辆保留 2.5 米中心间距，前车故障停车时，后车同样停车。"""
        ux, uy = math.cos(yaw), math.sin(yaw)
        gap = math.inf
        for other in self.agents.values():
            if other is agent or other.current_edge_id != eid:
                continue
            dx, dy = other.pose.x - agent.pose.x, other.pose.y - agent.pose.y
            along = dx * ux + dy * uy
            if (along > 0 and abs(dx * uy - dy * ux) < 1.4 and
                    math.cos(yaw - other.pose.yaw) > 0.3):
                gap = min(gap, max(0., along-2.5))
        return gap

    def _arrive(self, agent: _SimRobotAgent) -> None:
        target = agent.active_target
        assert target is not None
        task, order = agent.active_task_id, agent.active_order_id
        agent.pose = Pose2D(x=target.x, y=target.y, yaw=target.yaw)
        agent.last_completed_task_id = task
        agent.charging = agent.active_leg_type == LegType.TO_CHARGE
        agent.active_task_id = agent.active_order_id = None
        agent.active_target = agent.active_leg_type = None
        agent.current_edge_id = agent.entry_node = None
        agent.segments.clear()
        agent.planned_edge_ids.clear()
        agent.last_nav_state = NavState.ARRIVED
        self.transport.publish(NavStatus(
            header_id=self.nav_seq.next(), timestamp=self._sim_time, robot_id=agent.robot_id,
            task_id=task, task_update_id=agent.active_task_update_id, order_id=order,
            state=NavState.ARRIVED, pose=agent.pose, progress=NavProgress(remaining_dist_m=0., eta_sec=0.),
            last_completed_task_id=task, message=f"已到达 {target.name}",
        ))

    def _advance(self, agent: _SimRobotAgent, dt: float) -> tuple[MotionMode, float]:
        remaining = dt
        speed = 0.
        while remaining > 1e-8 and agent.seg_index < len(agent.segments):
            segment = agent.segments[agent.seg_index]
            a, b, length, eid, terrain, _ = segment
            yaw = math.atan2(b[1]-a[1], b[0]-a[0])
            speed = self._speed(agent, segment)
            gap = math.inf
            request = eid if eid in self._lanes else None
            left = max(0., length-agent.seg_offset_m)
            if eid and request is None:
                gap = self._available_gap(agent, eid, yaw)
                # 路口内车辆优先清空交叉区域。等待线在路口半径之外，避免双方互锁。
                if b in self._junctions and 3.2 < left <= 3.2 + speed*remaining:
                    if any(other is not agent and math.hypot(other.pose.x-b[0], other.pose.y-b[1]) <= 3.2
                           for other in self.agents.values()):
                        gap = min(gap, max(0., left - 3.21))
                # 入口外的停止线。等候者停在来向车道上，为对向驶出的车留出转弯空间。
                if agent.seg_index + 1 < len(agent.segments):
                    next_edge = agent.segments[agent.seg_index+1][3]
                    if next_edge in self._lanes and self._owners.get(next_edge) != agent.robot_id:
                        to_line = left - min(3.4, length * .92)
                        if to_line > 1e-5:
                            gap = min(gap, to_line)
                        elif gap >= 1e-5:
                            request = next_edge
            if request and not self._try_enter(agent, request):
                # 避免停在通道内的故障车导致排队任务无限等待。
                age = self._sim_time - self._queues[request][agent.robot_id]
                if self._traffic_config and self._sim_time >= agent.detour_retry_sec:
                    if self._reroute_for_traffic(agent):
                        continue
                    agent.detour_retry_sec = self._sim_time + 5.
                if age > self._queue_timeout(request):
                    self._fail(agent, ReasonCode.OBSTACLE_TIMEOUT, f"单通道 {request} 超时未清空", request)
                    return MotionMode.STOPPED, 0.
                gap = 0.
            if gap < 1e-5:
                self._feedback(agent, NavState.BLOCKED, ReasonCode.TRAFFIC_WAIT,
                               f"等待 {request} 的通行权" if request else "与前车保持安全间距")
                agent.battery_pct = max(0., agent.battery_pct - self.energy.idle_pct_per_sec * remaining)
                return MotionMode.STOPPED, 0.

            if eid and agent.current_edge_id != eid:
                agent.entry_node = self.router.nearest_node_id(*a)
            agent.current_edge_id = eid
            agent.current_terrain = terrain
            moved = min(left, speed*remaining, gap)
            remaining -= moved / speed
            agent.seg_offset_m += moved
            ratio = min(1., agent.seg_offset_m/length)
            agent.pose = Pose2D(x=a[0] + (b[0]-a[0])*ratio, y=a[1] + (b[1]-a[1])*ratio, yaw=yaw)
            agent.total_distance_m += moved
            agent.traveled_on_leg_m += moved
            drain = self.energy.segment_drain_pct(moved, terrain, payload_kg=agent.active_payload_kg)
            agent.battery_pct = max(0., agent.battery_pct - drain)
            if left - moved < 1e-8:
                agent.seg_index += 1
                agent.seg_offset_m = 0.
                if agent.seg_index == len(agent.segments) or agent.segments[agent.seg_index][3] != eid:
                    if eid:
                        agent.planned_edge_ids.pop(0)
                    if eid in self._lanes:
                        self._release(eid, agent.robot_id, "驶离通道，归还通行权", exited=True)
                    agent.current_edge_id = agent.entry_node = agent.retreat_edge = None
                    if self._traffic_config and not self._lanes.isdisjoint(agent.planned_edge_ids):
                        self._reroute_for_traffic(agent)

        if agent.seg_index >= len(agent.segments):
            self._arrive(agent)
            return (MotionMode.CHARGING if agent.charging else MotionMode.STOPPED), 0.
        self._feedback(agent, NavState.RUNNING, message="正常行驶中")
        return _terrain_to_motion_mode(agent.current_terrain), speed

    def _navigate(self, agent: _SimRobotAgent, dt: float) -> tuple[MotionMode, float]:
        # 刚刚封闭的当前路段只允许原路退出。新的任务不允许进入该路段。
        closed = None
        if agent.checked_revision != self.router.revision:
            closed = next((eid for eid in agent.planned_edge_ids
                           if eid != agent.retreat_edge and self.router.is_edge_closed(eid)), None)
            agent.checked_revision = self.router.revision
        if closed:
            self._fail(agent, ReasonCode.ROAD_CLOSED, f"计划路段 {closed} 已临时封闭，请求重算", closed)
        elif agent.paused:
            self._feedback(agent, NavState.PAUSED, message="按调度要求暂停")
        elif agent.obstacle_until_sec is not None and (
                agent.obstacle_start_sec is not None and
                min(self._sim_time, agent.obstacle_until_sec) - agent.obstacle_start_sec > self.obstacle_timeout_sec):
            edge = agent.current_edge_id or next((s[3] for s in agent.segments[agent.seg_index:] if s[3]), None)
            agent.obstacle_start_sec = None
            self._fail(agent, ReasonCode.OBSTACLE_TIMEOUT, f"行人阻塞超过 {self.obstacle_timeout_sec:g} 秒", edge)
        elif agent.obstacle_until_sec is not None and self._sim_time < agent.obstacle_until_sec:
            if agent.obstacle_start_sec is None:
                agent.obstacle_start_sec = self._sim_time
                self._withdraw(agent, "遇障暂停", keep_owner=True)
            self._feedback(agent, NavState.BLOCKED, ReasonCode.OBSTACLE_WAIT, "行人障碍，停车等待")
        else:
            agent.obstacle_start_sec = agent.obstacle_until_sec = None
            return self._advance(agent, dt)
        agent.battery_pct = max(0., agent.battery_pct - self.energy.idle_pct_per_sec * dt)
        return MotionMode.STOPPED, 0.

    def _step_robot(self, agent: _SimRobotAgent, sim_time: float, dt: float) -> None:
        if agent.has_fault and agent.repair_at_sec is not None and sim_time >= agent.repair_at_sec:
            self._clear_fault(agent)
        reconnecting = agent.offline_until_sec is not None
        if agent.offline_until_sec is not None:
            if sim_time < agent.offline_until_sec:
                # 失联期间假设底层触发本地停车保护，车辆留在原处，既不发状态也不执行新任务。
                agent.battery_pct = max(0., agent.battery_pct - self.energy.idle_pct_per_sec * dt)
                return
            agent.offline_until_sec = None
            if agent.offline_failure is not None:
                failed, agent.offline_failure = agent.offline_failure, None
                self.transport.publish(replace(
                    failed, timestamp=sim_time, header_id=self.nav_seq.next(),
                    message=f"通信恢复，补报 t={failed.timestamp:g}s 任务中止：{failed.message}",
                ))
            else:
                state = NavState.IDLE if not agent.active_task_id else (
                    NavState.PAUSED if agent.paused else NavState.RUNNING)
                self._feedback(agent, state, message="通信恢复，核对在途任务和最近完成任务", force=True)

        mode, vx = MotionMode.STOPPED, 0.
        if agent.has_fault:
            mode = MotionMode.FAULT
        elif reconnecting:
            # 对账帧先静止，确保同一时间戳下导航与运控报告相同位姿。
            agent.battery_pct = max(0., agent.battery_pct - self.energy.idle_pct_per_sec * dt)
        elif agent.charging:
            agent.battery_pct = min(100., agent.battery_pct + self.energy.charge_pct_per_sec * dt)
            mode = MotionMode.CHARGING
        elif agent.active_task_id is not None:
            mode, vx = self._navigate(agent, dt)
        else:
            agent.battery_pct = max(0., agent.battery_pct - self.energy.idle_pct_per_sec * dt)

        self.transport.publish(RobotTelemetry(
            header_id=self.ctrl_seq.next(), timestamp=sim_time,
            robot_id=agent.robot_id, chassis_type=agent.chassis_type, pose=agent.pose,
            velocity=Velocity2D(vx_mps=round(vx, 2), wz_radps=0.), motion_mode=mode,
            power=PowerState(battery_pct=round(agent.battery_pct, 2), charging=agent.charging),
            safety=SafetyState(estop=False, protective_stop=agent.has_fault or agent.last_nav_state == NavState.BLOCKED),
            fault=FaultInfo(
                has_fault=agent.has_fault, severity=FaultSeverity.CRITICAL if agent.has_fault else FaultSeverity.NONE,
                fault_code=agent.fault_code if agent.has_fault else "NONE",
                detail=agent.fault_detail if agent.has_fault else "", recoverable=True,
            ),
            compartment_state=CompartmentState.LOADED_LOCKED if agent.carrying_cargo else CompartmentState.EMPTY_LOCKED,
        ))
