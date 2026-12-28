"""StepReach 调度大脑（DispatchScheduler）—— 第一阶段与 12.14 联调共用同一套核心代码！

核心能力：
1. 100% 通过 stepreach_interfaces (BaseTransport) 收发标准消息，与底层模拟/真机彻底解耦；
2. 内置以下派单策略：
   - nearest_idle : README 基线策略（最近空闲机器人接单 + 基本电量检查）
   - cost_aware   : 在线批次匹配，回站重排、有限等待和按需充电
   - coordinated  : 评估双向访问次序，联合选择不冲突的双舱行程与机器狗
   - pooled       : 同站取件，按路网和能耗约束顺序送两站
   - paired       : 在单舱策略上增加同门双舱和独立签收
   - legacy_cost  : 参考 Open-RMF Bidding 思路（地形载重硬过滤 + 全程续航前瞻校验
                    + 时效/电量综合代价打分 + 空载返程车就近拦截复用）
3. 严格执行订单-货物-机器人双重一致性状态机：
   - 装货前故障 -> 空载直接改派；
   - 载货途中故障 -> 冻结货物生成人工回收工单，确认回收后再补送并记录 fault_to_delivery_sec；
   - 低电量自动注入回基地充电任务（参考 Open-RMF ChargeBattery 任务注入）；
   - 道路封闭动态广播 + 在途车辆重算绕行路线；彻底无路时清晰归因为 UNCOMPLETED。
"""
from __future__ import annotations

from dataclasses import dataclass, field
from typing import Optional

from stepreach_interfaces import (
    AckStatus,
    BaseTransport,
    CampusGraph,
    CommandAction,
    CommandAck,
    CompartmentState,
    DispatchCommand,
    FaultSeverity,
    HeaderSeqGenerator,
    HeartbeatMonitor,
    LegType,
    MapUpdateAction,
    MapUpdateEvent,
    MessageType,
    MotionMode,
    NavState,
    NavStatus,
    NavigationConstraints,
    ReplayFrame,
    ReasonCode,
    RobotTelemetry,
    make_id,
)

from .energy import EnergyModel
from .models import (
    DeliveryOrder,
    OrderState,
    RecoveryWorkOrder,
    RobotStateRecord,
    RobotWorkState,
    SimConfig,
    TimelineLogEntry,
)
from .router import CampusRouter
from .matching import Matcher, assign, minimum_charge
from .pooling import plan_pair
from .coordination import coordinate
from .reroute import reroute_charge, travel_charge


@dataclass
class SimulationRunResult:
    """多机调度仿真结果、变更事件、交通统计与回放数据。"""

    scenario_name: str
    scenario_title: str
    strategy: str
    total_sim_time_sec: float
    orders: list[DeliveryOrder]
    robots: list[RobotStateRecord]
    recovery_orders: list[RecoveryWorkOrder]
    timeline_logs: list[TimelineLogEntry]
    replay_frames: list[ReplayFrame]
    edge_closure_history: list[dict[str, object]] = field(default_factory=list)
    order_events: list[dict[str, object]] = field(default_factory=list)
    robot_events: list[dict[str, object]] = field(default_factory=list)
    traffic_stats: dict[str, float] = field(default_factory=dict)
    decisions: list[dict[str, object]] = field(default_factory=list)


class DispatchScheduler:
    """园区复杂地形轮足机器人多机调度核心。"""

    def __init__(
        self,
        graph: CampusGraph,
        transport: BaseTransport,
        orders: list[DeliveryOrder],
        initial_robots: list[RobotStateRecord],
        energy: EnergyModel,
        config: SimConfig,
        *,
        synchronous_telemetry: bool = False,
        record_replay: bool = True,
    ) -> None:
        self.graph = graph
        self.transport = transport
        self.router = CampusRouter(graph)
        self.energy = energy
        self.config = config
        self._synchronous_telemetry = synchronous_telemetry
        self._record_replay = record_replay
        self.matcher = Matcher(self.router, energy, config)
        self._rolling = config.strategy in ('cost_aware', 'paired', 'pooled', 'coordinated')
        self._dual = config.strategy in ('paired', 'pooled', 'coordinated')
        self._coordinated = config.strategy == 'coordinated'
        self._preferred: dict[str, str] = {}
        self._last_review = None
        self._review_after = 0.
        self._charge_floor: dict[str, float] = {}
        self._partners: dict[str, DeliveryOrder] = {}
        self._second_slots: dict[str, str] = {}
        self._reach_key = None
        self._reachable: list[tuple[DeliveryOrder, float]] = []
        self._waiting_for_reopen: set[str] = set()
        self._stopped_on: dict[str, str] = {}

        self.seq = HeaderSeqGenerator()
        self.heartbeat = HeartbeatMonitor(timeout_sec=config.heartbeat_timeout_sec)
        self._telemetry_stamp: dict[str, tuple[float, int]] = {}
        self._nav_stamp: dict[str, tuple[float, int]] = {}
        self._pending_cmd: dict[str, str] = {}
        self._intercepted: dict[str, tuple[str, LegType, str]] = {}
        self._offline_since: dict[str, float] = {
            r.robot_id: 0.0 for r in initial_robots if not r.online
        }
        self._compartment: dict[str, CompartmentState] = {}
        self._reconnect_nav: dict[str, NavStatus] = {}
        self._obstacle_wait: set[str] = set()
        self.order_events: list[dict[str, object]] = []
        self.robot_events: list[dict[str, object]] = []
        self.decisions: list[dict[str, object]] = []
        self._last_robot_state: dict[str, tuple] = {}

        self.all_orders: dict[str, DeliveryOrder] = {o.order_id: o for o in orders}
        self._unreleased_orders: list[DeliveryOrder] = sorted(orders, key=lambda o: o.created_time_sec)
        self.released_order_ids: list[str] = []

        self.robots: dict[str, RobotStateRecord] = {r.robot_id: r for r in initial_robots}
        self.recovery_orders: list[RecoveryWorkOrder] = []
        self.timeline_logs: list[TimelineLogEntry] = []
        self.replay_frames: list[ReplayFrame] = []
        self.edge_closure_history: list[dict[str, object]] = []

        self._sim_time: float = 0.0
        self._last_replay_sample: float = -1e9
        self._unreachable_since: dict[str, float] = {}

        # 订阅来自导航层与运控层的标准接口消息
        self.transport.subscribe(MessageType.COMMAND_ACK, self._on_command_ack)  # type: ignore[arg-type]
        self.transport.subscribe(MessageType.NAV_STATUS, self._on_nav_status)  # type: ignore[arg-type]
        self.transport.subscribe(MessageType.ROBOT_TELEMETRY, self._on_telemetry)  # type: ignore[arg-type]
        self.transport.subscribe(MessageType.MAP_UPDATE, self._on_map_update)  # type: ignore[arg-type]

    def _log(self, level: str, category: str, message: str) -> None:
        self.timeline_logs.append(
            TimelineLogEntry(
                time_sec=self._sim_time,
                level=level,
                category=category,
                message=message,
            )
        )

    # ------------------------------------------------------------------
    # 接收下层接口回调
    # ------------------------------------------------------------------

    def _on_map_update(self, msg: MapUpdateEvent) -> None:
        if msg.map_id != self.graph.map_id:
            return
        if msg.action == MapUpdateAction.SET_SPEED_LIMIT and msg.speed_limit_mps is not None:
            self.router.set_speed_limit(msg.edge_id, msg.speed_limit_mps)
        elif msg.action == MapUpdateAction.CLOSE_EDGE:
            if not self.router.is_edge_closed(msg.edge_id):
                self.router.close_edge(msg.edge_id)
                self.edge_closure_history.append(
                    {"time_sec": self._sim_time, "edge_id": msg.edge_id, "closed": True, "reason": msg.reason}
                )
                self._log("WARN", "ROAD_CLOSED", f"路段 {msg.edge_id} 封闭：{msg.reason}")
        elif msg.action == MapUpdateAction.REOPEN_EDGE:
            if self.router.is_edge_closed(msg.edge_id):
                self.router.reopen_edge(msg.edge_id)
                self._unreachable_since.clear()
                self._waiting_for_reopen.clear()
                self.edge_closure_history.append(
                    {"time_sec": self._sim_time, "edge_id": msg.edge_id, "closed": False, "reason": msg.reason}
                )
                self._log("INFO", "ROAD_REOPEN", f"路段 {msg.edge_id} 恢复通行：{msg.reason}")

    def begin_step(self, now: float) -> None:
        """在网络回调和 tick 之前同步时钟，保证事件、订单和回放一致。"""
        self._sim_time = now

    def _transition(self, order: DeliveryOrder, state: OrderState, note: str = "") -> None:
        partner = self._partners.get(order.order_id)
        order.transition_to(state, note)
        self._record_order(order)
        if partner is not None:
            # Two compartments share the same navigation leg until first
            # handoff. Only the primary id is sent over the v1 transport.
            partner.assigned_robot_id = order.assigned_robot_id
            if (state == OrderState.WAITING_USER_PICKUP
                    and partner.dropoff_poi_id != order.dropoff_poi_id):
                # A has arrived. B remains locked in transit, even on reconnect.
                if partner.suspended_from is not None:
                    partner.transition_to(partner.suspended_from, "恢复第二站的在途状态")
                    self._record_order(partner)
                return
            if state == OrderState.DELIVERING and partner.suspended_from is None:
                partner.pickup_time_sec = self._sim_time
            if state == OrderState.WAITING_USER_PICKUP and partner.suspended_from is None:
                partner.arrived_time_sec = self._sim_time
                partner.pickup_attempts += 1
            if state == OrderState.NEEDS_RECOVERY and partner.fault_occurred_time_sec is None:
                partner.fault_occurred_time_sec = self._sim_time
            if state in (OrderState.PENDING, OrderState.PENDING_REDELIVERY):
                self._partners.pop(order.order_id)
                if partner.state == OrderState.NEEDS_RECOVERY:
                    partner.recovery_completed_time_sec = self._sim_time
                    partner.reassign_count += 1
                state = (OrderState.PENDING_REDELIVERY if partner.recovery_completed_time_sec is not None
                         else OrderState.PENDING)
            partner.transition_to(state, note)
            self._record_order(partner)

    def _record_order(self, order: DeliveryOrder) -> None:
        robot = self.robots.get(order.assigned_robot_id or "")
        cargo = order.state in (
            OrderState.DELIVERING, OrderState.WAITING_USER_PICKUP, OrderState.NEEDS_RECOVERY
        ) or (order.state == OrderState.PENDING_VERIFICATION and bool(robot and robot.carrying_cargo))
        self.order_events.append({
            "t": self._sim_time, "oid": order.order_id, "state": order.state.value,
            "rid": order.assigned_robot_id, "cargo": cargo or bool(
                robot and robot.carrying_cargo
                and order.state == OrderState.UNCOMPLETED
            ),
        })

    def _record_robots(self) -> None:
        for robot in self.robots.values():
            partner = self._partners.get(robot.current_order_id)
            second = self._second_slots.get(robot.robot_id)
            key = (robot.work_state.value, robot.current_order_id, robot.online, robot.carrying_cargo,
                   partner.order_id if partner else None, second == robot.current_order_id and bool(second))
            if key != self._last_robot_state.get(robot.robot_id):
                self._last_robot_state[robot.robot_id] = key
                self.robot_events.append({
                    "t": self._sim_time, "rid": robot.robot_id, "state": key[0], "oid": key[1],
                    "online": key[2], "cargo": key[3], "partner": key[4], "onlyB": key[5],
                })

    def _check_connections(self) -> None:
        for robot in self.robots.values():
            rid = robot.robot_id
            if not robot.online:
                continue
            last = self.heartbeat.last_seen(rid)
            if self._sim_time - (last if last is not None else 0.0) <= self.heartbeat.timeout_sec:
                continue
            self._offline_since[rid] = self._sim_time
            robot.online = False
            order = self.all_orders.get(robot.current_order_id or "")
            if order and order.state != OrderState.NEEDS_RECOVERY:
                self._transition(order, OrderState.PENDING_VERIFICATION, "通信中断，冻结订单待核对")
            self._log("FAULT", "OFFLINE", f"{rid} 心跳超时，停止派单，保留当前任务和货物")

    def _resume_order(self, robot: RobotStateRecord) -> None:
        order = self.all_orders.get(robot.current_order_id or "")
        if order is not None and order.suspended_from is not None:
            self._transition(order, order.suspended_from, "恢复冻结前的任务状态")

    def _try_reconnect(self, robot: RobotStateRecord) -> None:
        """只有新鲜遥测和匹配的导航快照都到达后才恢复，不能凭超时改派。"""
        rid = robot.robot_id
        since = self._offline_since[rid]
        msg = self._reconnect_nav.get(rid)
        last = self.heartbeat.last_seen(rid)
        if (last is None or last < since or msg is None or msg.timestamp < since
                or not self.heartbeat.is_online(rid, self._sim_time)
                or self._sim_time - msg.timestamp > self.heartbeat.timeout_sec):
            return
        completed = robot.current_task_id is not None and (
            msg.last_completed_task_id == robot.current_task_id and msg.state == NavState.IDLE
        )
        if robot.current_task_id is not None:
            if not completed and (not self._matches_task(robot, msg) or msg.state == NavState.IDLE):
                return
        elif msg.state != NavState.IDLE or (
            robot.last_completed_task_id is not None
            and msg.last_completed_task_id != robot.last_completed_task_id
        ):
            return
        compartment = self._compartment.get(rid, CompartmentState.UNKNOWN)
        expected = CompartmentState.LOADED_LOCKED if robot.carrying_cargo else CompartmentState.EMPTY_LOCKED
        if compartment not in (CompartmentState.UNKNOWN, expected):
            # 旧设备可能不报仓态。有明确冲突时不可凭任务完成消息再次装货。
            return
        robot.online = True
        del self._offline_since[rid]
        del self._reconnect_nav[rid]
        if robot.state_until_sec is not None:
            robot.state_until_sec += self._sim_time - since
        self._resume_order(robot)
        self._log("SUCCESS", "RECONNECTED", f"{rid} 已恢复通信，任务核对通过")
        if completed:
            robot.nav_state = NavState.ARRIVED
            self._handle_nav_arrived(robot)
        elif robot.current_task_id is not None:
            self._apply_nav(robot, msg)

    @staticmethod
    def _matches_task(robot: RobotStateRecord, msg: NavStatus) -> bool:
        return (
            msg.task_id == robot.current_task_id
            and (msg.task_id is None or msg.task_update_id == robot.task_update_id)
            and (msg.order_id is None or msg.order_id == robot.current_order_id)
        )

    def _clear_task(self, robot: RobotStateRecord) -> None:
        robot.current_task_id = None
        robot.current_leg_type = None
        robot.current_target_poi_id = None
        robot.state_until_sec = None
        self._obstacle_wait.discard(robot.robot_id)
        self._pending_cmd.pop(robot.robot_id, None)
        self._intercepted.pop(robot.robot_id, None)

    def _on_command_ack(self, msg: CommandAck) -> None:
        rid = msg.robot_id
        robot = self.robots.get(rid)
        if (robot is None or robot.current_task_id != msg.task_id
                or self._pending_cmd.get(rid) != msg.command_id):
            return
        self._pending_cmd.pop(rid)
        interrupted = self._intercepted.pop(rid, None)
        if msg.ack_status != AckStatus.REJECTED:
            return
        self._log(
            "WARN", "CMD_REJECTED",
            f"{rid} 拒绝任务 {msg.task_id} ({msg.reason_code.value})：{msg.message}",
        )
        if (msg.reason_code == ReasonCode.NO_ROUTE and self.router.closed_edge_ids
                and robot.current_leg_type in (LegType.RETURN_TO_DEPOT, LegType.TO_CHARGE)):
            self._wait_for_reopen(robot)
        self._abort_leg(robot, f"指令被拒绝 {msg.reason_code.value}")
        if interrupted:
            # 拦截返程车的新任务被拒时，原返程任务仍在执行。
            robot.current_task_id, robot.current_leg_type, robot.current_target_poi_id = interrupted
            robot.work_state = RobotWorkState.RETURNING

    def _on_telemetry(self, msg: RobotTelemetry) -> None:
        robot = self.robots.get(msg.robot_id)
        if robot is None:
            return
        stamp = (msg.timestamp, msg.header_id)
        if stamp <= self._telemetry_stamp.get(msg.robot_id, (-1.0, -1)):
            return
        self._telemetry_stamp[msg.robot_id] = stamp
        self._compartment[msg.robot_id] = msg.compartment_state
        self.heartbeat.touch(msg.robot_id, msg.timestamp, source="telemetry")
        robot.pose = msg.pose
        robot.battery_pct = msg.power.battery_pct
        robot.motion_mode = msg.motion_mode

        is_critical = msg.safety.estop or (msg.fault.has_fault and msg.fault.severity == FaultSeverity.CRITICAL)
        if is_critical:
            if robot.work_state != RobotWorkState.FAULT:
                self._handle_robot_critical_fault(robot, msg.fault.detail or msg.fault.fault_code)
            return
        if not robot.online:
            self._try_reconnect(robot)
            if not robot.online:
                return
        if robot.work_state == RobotWorkState.FAULT:
            # 硬件先修复也不能离开未回收货物。
            robot.work_state = RobotWorkState.RECOVERY_HOLD if robot.carrying_cargo else RobotWorkState.IDLE
            robot.nav_state = NavState.IDLE
            self._log("SUCCESS", "ROBOT_RECOVERED", f"{robot.robot_id} 故障已修复，{robot.work_state.value}")
        if robot.work_state == RobotWorkState.CHARGING and robot.battery_pct >= self.energy.charge_target_pct:
            robot.work_state = RobotWorkState.IDLE
            robot.nav_state = NavState.IDLE
            self._log(
                "SUCCESS", "CHARGE_DONE",
                f"{robot.robot_id} 充电完成（当前电量 {robot.battery_pct:.1f}%），重新上线待命",
            )

    def _on_nav_status(self, msg: NavStatus) -> None:
        robot = self.robots.get(msg.robot_id)
        if robot is None:
            return
        rid = robot.robot_id
        stamp = (msg.timestamp, msg.header_id)
        if stamp <= self._nav_stamp.get(rid, (-1.0, -1)):
            return
        if not robot.online:
            # 恢复时 IDLE 可能携带最后完成的任务，先核对再处理到达。
            if msg.state != NavState.IDLE and not self._matches_task(robot, msg):
                return
            pending = self._reconnect_nav.get(rid)
            if pending and stamp < (pending.timestamp, pending.header_id):
                return
            self._reconnect_nav[rid] = msg
            self._try_reconnect(robot)
            return
        if not self._matches_task(robot, msg):
            return
        self._apply_nav(robot, msg)

    def _apply_nav(self, robot: RobotStateRecord, msg: NavStatus) -> None:
        rid = robot.robot_id
        self._nav_stamp[rid] = (msg.timestamp, msg.header_id)
        if msg.state in (NavState.RUNNING, NavState.ARRIVED):
            self._stopped_on.pop(rid, None)
        elif msg.state == NavState.FAILED and msg.progress.current_edge_id:
            self._stopped_on[rid] = msg.progress.current_edge_id
        if msg.state == NavState.RUNNING and msg.progress.current_edge_id:
            self.matcher.active_edges[rid] = msg.progress.current_edge_id
        else:
            self.matcher.active_edges.pop(rid, None)
        self.heartbeat.touch(rid, msg.timestamp, source="nav")
        if msg.task_id:
            self._pending_cmd.pop(rid, None)
            self._intercepted.pop(rid, None)
        last = self.heartbeat.last_seen(rid)
        if last is None or msg.timestamp >= last:
            robot.pose = msg.pose
        prev_nav = robot.nav_state
        robot.nav_state = msg.state
        if msg.state == NavState.BLOCKED and msg.reason_code == ReasonCode.OBSTACLE_WAIT:
            if prev_nav != NavState.BLOCKED:
                self._obstacle_wait.add(rid)
                self._log("WARN", "OBSTACLE", f"{rid} 遇障停车等待：{msg.message}")
        elif msg.state != NavState.BLOCKED and rid in self._obstacle_wait:
            self._obstacle_wait.discard(rid)
            if msg.state == NavState.RUNNING:
                self._log("INFO", "OBSTACLE_CLEAR", f"{rid} 障碍已清除，恢复行驶")
        if msg.state == NavState.ARRIVED:
            self._handle_nav_arrived(robot)
        elif msg.state == NavState.FAILED:
            self._handle_nav_failed(robot, msg)
        elif msg.state == NavState.CANCELED:
            self._abort_leg(robot, "导航取消任务")
        elif msg.state == NavState.LOCALIZATION_LOST:
            self._log("FAULT", "LOCALIZATION_LOST", f"{rid} 定位丢失，保持原任务，等待导航恢复")

    def _handle_nav_arrived(self, robot: RobotStateRecord) -> None:
        leg = robot.current_leg_type
        order = self.all_orders.get(robot.current_order_id) if robot.current_order_id else None
        robot.last_completed_task_id = robot.current_task_id
        self._clear_task(robot)

        if leg == LegType.TO_PICKUP and order is not None:
            self._transition(order, OrderState.LOADING, note=f"t={self._sim_time:.0f}s {robot.robot_id}抵达取货点")
            robot.work_state = RobotWorkState.LOADING
            robot.state_until_sec = self._sim_time + self.config.loading_duration_sec
            self._log("INFO", "ARRIVED_PICKUP", f"{robot.robot_id} 到达取货点，开始装货 {order.order_id}")

        elif leg == LegType.TO_DROPOFF and order is not None:
            order.arrived_time_sec = self._sim_time
            order.pickup_attempts += 1
            self._transition(
                order,
                OrderState.WAITING_USER_PICKUP,
                note=f"t={self._sim_time:.0f}s {robot.robot_id}送达{order.dropoff_name}",
            )
            robot.work_state = RobotWorkState.WAITING_USER
            other = self._partners.get(order.order_id)
            no_show = (order.pickup_attempts <= order.missed_pickups
                       and (other is None or other.dropoff_poi_id != order.dropoff_poi_id
                            or other.pickup_attempts <= other.missed_pickups))
            robot.state_until_sec = self._sim_time + (
                self.config.pickup_timeout_sec if no_show else self.config.user_pickup_duration_sec
            )
            self._log(
                "SUCCESS",
                "ARRIVED_DROPOFF",
                f"{robot.robot_id} 送达 {order.order_id} 至 {order.dropoff_name}（等待用户取件，总耗时 {order.wait_to_arrival_sec:.0f}s）",
            )

        elif leg == LegType.TO_CHARGE:
            robot.work_state = RobotWorkState.CHARGING
            robot.charge_sessions += 1
            self._log(
                "INFO",
                "CHARGING_START",
                f"{robot.robot_id} 抵达基地开始充电（当前电量 {robot.battery_pct:.1f}% -> 目标 {self.energy.charge_target_pct:.0f}%）",
            )

        elif leg == LegType.RETURN_TO_DEPOT:
            robot.work_state = RobotWorkState.IDLE
            robot.nav_state = NavState.IDLE

    def _handle_nav_failed(self, robot: RobotStateRecord, msg: NavStatus) -> None:
        # 严重故障上报可附带所在道路，不能把急停误判为可重试的封路。
        if msg.reason_code in (ReasonCode.ROBOT_FAULT, ReasonCode.ESTOP_TRIGGERED):
            self._handle_robot_critical_fault(robot, msg.message or msg.reason_code.value)
            return
        # 情况 1：前方道路临时封闭 -> 立即同步封路并尝试动态重算绕行路线
        if msg.blocked_edge_id is not None:
            transient = msg.reason_code == ReasonCode.OBSTACLE_TIMEOUT
            avoid_now = [msg.blocked_edge_id] if transient else []
            if not transient and not self.router.is_edge_closed(msg.blocked_edge_id):
                self.router.close_edge(msg.blocked_edge_id)
                self.edge_closure_history.append(
                    {
                        "time_sec": self._sim_time,
                        "edge_id": msg.blocked_edge_id,
                        "closed": True,
                        "reason": msg.message,
                    }
                )
            target_poi_id = robot.current_target_poi_id
            leg = robot.current_leg_type
            order = self.all_orders.get(robot.current_order_id) if robot.current_order_id else None

            if target_poi_id is not None and leg is not None:
                start_node = self.router.nearest_node_id(robot.pose.x, robot.pose.y)
                goal_node = self.graph.get_poi(target_poi_id).node_id
                payload = self._payload(order) if (order and robot.carrying_cargo) else 0.0
                detour = self.router.shortest_path(
                    start_node, goal_node, payload_kg=payload, avoid_terrains=robot.avoid_terrains,
                    extra_blocked_edges=avoid_now,
                )
                if detour is not None:
                    partner = self._partners.get(order.order_id) if order else None
                    need = reroute_charge(self.matcher, robot, msg.progress.current_edge_id,
                                          avoid_now, order, partner, payload)
                    if robot.battery_pct < need:
                        reason = ("剩余路段或返程不可达" if need == float("inf") else
                                  f"绕行需电量 {need:.2f}%，当前仅 {robot.battery_pct:.2f}%")
                        self._log("WARN", "REROUTE_BLOCKED", f"{robot.robot_id} 暂停绕行，{reason}")
                        # 返站路本身已不安全时，不要在 5 秒重试期后绕过本次复核。
                        # 临时障碍不产生解封消息，保留普通重试流程。
                        if (not transient and (leg in (LegType.RETURN_TO_DEPOT, LegType.TO_CHARGE)
                                               or (leg == LegType.TO_PICKUP and goal_node == self.matcher.depot
                                                   and self._rolling))):
                            self._wait_for_reopen(robot)
                        self._abort_leg(robot, reason)
                        return
                    robot.task_update_id += 1
                    if order is not None:
                        order.reroute_count += 1
                        order.notes.append(f"t={self._sim_time:.0f}s 因{msg.blocked_edge_id}封闭动态绕行")
                    self._log(
                        "WARN",
                        "REROUTE",
                        f"{robot.robot_id} 因路段 {msg.blocked_edge_id} 封闭触发动态绕行 -> {target_poi_id}（新路长 {detour.total_length_m:.0f}m）",
                    )
                    self._send_navigate_command(
                        robot=robot,
                        leg_type=leg,
                        target_poi_id=target_poi_id,
                        order=order,
                        payload_kg=payload,
                        suggested_edges=list(detour.edge_ids), extra_blocked_edges=avoid_now,
                    )
                    return

                # 没有任何绕行路线！
                self._log(
                    "FAULT",
                    "NO_DETOUR",
                    f"{robot.robot_id} 前往 {target_poi_id} 无任何可用绕行路线（封路：{msg.blocked_edge_id}）",
                )
                if not transient and leg in (LegType.RETURN_TO_DEPOT, LegType.TO_CHARGE):
                    self._wait_for_reopen(robot)
                self._abort_leg(robot, f"{msg.reason_code.value} ({msg.blocked_edge_id})")
                return

        self._abort_leg(robot, msg.reason_code.value)

    def _handle_robot_critical_fault(self, robot: RobotStateRecord, detail: str) -> None:
        if robot.work_state == RobotWorkState.FAULT:
            return
        robot.fault_count += 1
        self._abort_leg(robot, detail, critical=True)

    def _abort_leg(self, robot: RobotStateRecord, detail: str, critical: bool = False) -> None:
        """仅处理已明确停止的任务。空车释放订单，载货车须保持绑定直到回收。"""
        self._resume_order(robot)
        order = self.all_orders.get(robot.current_order_id or "")
        self._clear_task(robot)
        robot.work_state = RobotWorkState.FAULT if critical else RobotWorkState.IDLE
        if not critical:
            robot.retry_after_sec = self._sim_time + 5.0  # 拒绝后本轮不再派给同一车辆
        if not order:
            self._log("FAULT" if critical else "WARN", "ROBOT_FAULT" if critical else "LEG_FAILED",
                      f"{robot.robot_id} 无货任务中止：{detail}")
            return
        if robot.carrying_cargo:
            if not critical:
                robot.work_state = RobotWorkState.RECOVERY_HOLD
            if order.state == OrderState.NEEDS_RECOVERY:
                return
            if order.fault_occurred_time_sec is None:
                order.fault_occurred_time_sec = self._sim_time
            self._transition(order, OrderState.NEEDS_RECOVERY,
                             f"t={self._sim_time:.0f}s {robot.robot_id} 现场待回收，{detail}")
            companion = self._partners.get(order.order_id)
            manifest = order.order_id + (" + " + companion.order_id if companion else "")
            wo = RecoveryWorkOrder(
                companion_order_id=companion.order_id if companion else None,
                work_order_id=make_id("rec"), order_id=order.order_id, faulty_robot_id=robot.robot_id,
                fault_x=robot.pose.x, fault_y=robot.pose.y, created_time_sec=self._sim_time,
                ready_time_sec=self._sim_time + self.config.recovery_duration_sec, reason=detail,
            )
            self.recovery_orders.append(wo)
            self._log("FAULT", "CARGO_RECOVERY",
                      f"{robot.robot_id} 保留货物 {manifest} 于 ({robot.pose.x:.1f}, {robot.pose.y:.1f})，"
                      f"生成回收工单 {wo.work_order_id}（{detail}）")
        elif order.state in (OrderState.ASSIGNED_TO_PICKUP, OrderState.LOADING):
            if order.fault_occurred_time_sec is None:
                order.fault_occurred_time_sec = self._sim_time
            order.reassign_count += 1
            partner = self._partners.get(order.order_id)
            if partner:
                partner.reassign_count += 1
                if partner.fault_occurred_time_sec is None:
                    partner.fault_occurred_time_sec = self._sim_time
            robot.current_order_id = None
            order.assigned_robot_id = None
            target = OrderState.PENDING_REDELIVERY if order.recovery_completed_time_sec is not None else OrderState.PENDING
            self._transition(order, target, f"t={self._sim_time:.0f}s 空车任务中止，{detail}")
            self._log("FAULT", "DIRECT_REASSIGN",
                      f"{robot.robot_id} 未装货，{order.order_id} 回到队列重新派单（{detail}）")

    def confirm_recovery(self, work_order_id: str) -> bool:
        """确认货物已经带回站点。重复确认或设备与订单不匹配均不允许补送。"""
        wo = next((w for w in self.recovery_orders if w.work_order_id == work_order_id), None)
        if wo is None or wo.resolved:
            return False
        robot = self.robots[wo.faulty_robot_id]
        order = self.all_orders[wo.order_id]
        if (order.state != OrderState.NEEDS_RECOVERY or not robot.carrying_cargo
                or robot.current_order_id != order.order_id or order.assigned_robot_id != robot.robot_id):
            return False
        companion = self._partners.get(order.order_id)
        if (wo.companion_order_id != (companion.order_id if companion else None)
                or (companion and (companion.state != OrderState.NEEDS_RECOVERY
                                   or companion.assigned_robot_id != robot.robot_id))):
            return False
        wo.resolved = True
        wo.resolved_time_sec = self._sim_time
        robot.current_order_id = None
        robot.carrying_cargo = False
        if robot.work_state == RobotWorkState.RECOVERY_HOLD:
            robot.work_state = RobotWorkState.IDLE
        order.recovery_completed_time_sec = self._sim_time
        order.reassign_count += 1
        order.assigned_robot_id = None
        self._transition(order, OrderState.PENDING_REDELIVERY,
                         f"t={self._sim_time:.0f}s 确认回收到站，进入优先补送")
        manifest = order.order_id + (" + " + companion.order_id if companion else "")
        self._log("RECOVERY", "RECOVERY_DONE",
                  f"工单 {wo.work_order_id} 已回收 {manifest}，进入优先补送队列")
        return True

    def _wait_for_reopen(self, robot: RobotStateRecord) -> None:
        # 返站被封死时不要每隔几秒重复向导航发送相同的不可达目标。
        self._waiting_for_reopen.add(robot.robot_id)
        self._log("WARN", "RETURN_BLOCKED", f"{robot.robot_id} 暂无返站路径，停车等待道路重新开放")

    def _has_feedback(self, robot: RobotStateRecord) -> bool:
        if not robot.online:
            return False
        # SimWorld 在每步开始时上报。即使尚未达到断联判据，本步无反馈也
        # 不允许装卸、确认签收或下发新指令。异步传输仍采用心跳时间窗。
        if self._synchronous_telemetry:
            return self.heartbeat.last_seen(robot.robot_id) == self._sim_time
        return self.heartbeat.is_online(robot.robot_id, self._sim_time)

    def _cargo_matches(self, robot: RobotStateRecord, loaded: bool) -> bool:
        # 同步仿真先报上一帧的仓态，再在本帧装卸。外部设备若显式报仓态，要求锁闭且内容相符。
        if self._synchronous_telemetry:
            return True
        observed = self._compartment.get(robot.robot_id, CompartmentState.UNKNOWN)
        expected = CompartmentState.LOADED_LOCKED if loaded else CompartmentState.EMPTY_LOCKED
        return observed in (CompartmentState.UNKNOWN, expected)

    def _available(self, robot: RobotStateRecord) -> bool:
        return (self._has_feedback(robot) and robot.robot_id not in self._waiting_for_reopen
                and not robot.carrying_cargo and self._sim_time >= robot.retry_after_sec
                and self._cargo_matches(robot, loaded=False))

    def tick(self, sim_time: float, dt: float) -> None:
        self._sim_time = sim_time

        self._check_connections()
        # 统计机器人忙碌时长
        for r in self.robots.values():
            if r.work_state in (
                RobotWorkState.TO_PICKUP,
                RobotWorkState.LOADING,
                RobotWorkState.TO_DROPOFF,
                RobotWorkState.WAITING_USER,
            ):
                r.busy_time_sec += dt

        # 1. 释放到达下单时间的新订单
        while self._unreleased_orders and self._unreleased_orders[0].created_time_sec <= sim_time:
            order = self._unreleased_orders.pop(0)
            self.released_order_ids.append(order.order_id)
            self._record_order(order)
            self._log(
                "INFO",
                "NEW_ORDER",
                f"新订单 {order.order_id} 下单 -> {order.dropoff_name}（载重 {order.payload_kg:.1f}kg）",
            )

        # 2. 模拟现场回收，独立部署时可禁用自动确认。
        if self.config.auto_confirm_recovery:
            for wo in self.recovery_orders:
                if not wo.resolved and sim_time >= wo.ready_time_sec:
                    self.confirm_recovery(wo.work_order_id)

        # 3. 推进取货装货倒计时 & 用户取件倒计时
        for robot in self.robots.values():
            if robot.state_until_sec is None or sim_time < robot.state_until_sec or not self._has_feedback(robot):
                continue

            if robot.work_state == RobotWorkState.LOADING:
                if not self._cargo_matches(robot, loaded=True):
                    continue
                robot.state_until_sec = None
                order = self.all_orders.get(robot.current_order_id or "")
                if order is not None and order.state == OrderState.LOADING:
                    if self._load_partner(robot, order):
                        continue
                    self._depart_for_dropoff(robot, order)

            elif robot.work_state == RobotWorkState.WAITING_USER:
                order = self.all_orders.get(robot.current_order_id or "")
                if order is not None and order.state == OrderState.WAITING_USER_PICKUP:
                    still_loaded = order.order_id in self._partners or order.pickup_attempts <= order.missed_pickups
                    if not self._cargo_matches(robot, loaded=still_loaded):
                        continue
                    robot.state_until_sec = None
                    self._finish_pickup(robot, order)

        # 4. 为低电量空闲车注入回基地充电任务（Open-RMF ChargeBattery 思路）
        for robot in self.robots.values():
            if self._available(robot) and robot.work_state == RobotWorkState.IDLE and robot.battery_pct <= self.energy.recharge_threshold_pct:
                self._send_to_charge(robot, reason=f"电量低至 {robot.battery_pct:.1f}%")

        # 5. 执行派单匹配（优先补送 PENDING_REDELIVERY，再派 PENDING）
        self._dispatch_waiting_orders()

        # 6. 仍空闲且不在基地的机器人返回基地待命
        for robot in self.robots.values():
            if self._available(robot) and robot.work_state == RobotWorkState.IDLE and not self._is_at_poi(robot, self.config.depot_poi_id):
                self._send_return_or_charge(robot)

        # 7. 按固定周期采样记录 3D/2D 统一回放帧 (ReplayFrame)
        self._record_robots()
        self.sample_replay()

    def sample_replay(self, force: bool = False) -> None:
        if not self._record_replay:
            return
        sim_time = self._sim_time
        if force and self._last_replay_sample == sim_time:
            return
        if force or sim_time - self._last_replay_sample >= self.config.replay_sample_interval_sec - 1e-6:
            self._last_replay_sample = sim_time
            for robot in self.robots.values():
                self.replay_frames.append(
                    ReplayFrame(
                        sim_time_sec=sim_time,
                        robot_id=robot.robot_id,
                        x=round(robot.pose.x, 3),
                        y=round(robot.pose.y, 3),
                        yaw=round(robot.pose.yaw, 3),
                        nav_state=robot.nav_state,
                        motion_mode=robot.motion_mode,
                        battery_pct=round(robot.battery_pct, 2),
                        order_id=robot.current_order_id,
                        leg_type=robot.current_leg_type,
                        carrying_cargo=robot.carrying_cargo,
                    )
                )

    def has_onward_stop(self, rid: str) -> bool:
        order = self.all_orders.get(self.robots[rid].current_order_id or "")
        partner = self._partners.get(order.order_id) if order else None
        return bool(partner and partner.dropoff_poi_id != order.dropoff_poi_id)

    def _payload(self, order: DeliveryOrder) -> float:
        other = self._partners.get(order.order_id)
        return order.payload_kg + (other.payload_kg if other else 0.)

    def _depart_for_dropoff(self, robot: RobotStateRecord, order: DeliveryOrder) -> None:
        other = self._partners.get(order.order_id)
        if other and other.dropoff_poi_id != order.dropoff_poi_id:
            # A closure during the second loading interval may invalidate only B.
            if not plan_pair(self.matcher, robot, order, other, before_loading=False):
                self._partners.pop(order.order_id)
                self._second_slots.pop(robot.robot_id, None)
                other.assigned_robot_id = None
                state = (OrderState.PENDING_REDELIVERY if other.recovery_completed_time_sec is not None
                         else OrderState.PENDING)
                self._transition(other, state, "锁仓前复核未通过，第二单留站")
                self._log("WARN", "STATION_HOLD", f"{other.order_id} 顺路条件变化，第二单留站待派")
        start_node = self.router.nearest_node_id(robot.pose.x, robot.pose.y)
        goal_node = self.graph.get_poi(order.dropoff_poi_id).node_id
        route = self.router.shortest_path(
            start_node, goal_node, payload_kg=self._payload(order), avoid_terrains=robot.avoid_terrains
        )
        reason = "去程道路封闭" if route is None else ""
        if self._rolling and route is not None:
            home = self.router.shortest_path(goal_node, self.matcher.depot, avoid_terrains=robot.avoid_terrains)
            if home is None:
                reason = "返程不可达"
            elif self._payload(order) > robot.max_payload_kg:
                reason = "超出载荷"
            elif robot.battery_pct < minimum_charge(self.energy, self.graph, self.config, None, route,
                                                     home, self._payload(order), before_loading=False):
                reason = "往返电量不足"
        if reason:
            # 此时尚未锁仓，货物仍由站点保管。保留原优先级等待解封，
            # 只有确定没有后续重开事件，才由 finalize 归为不可达。
            robot.current_order_id = None
            robot.work_state = RobotWorkState.IDLE
            order.assigned_robot_id = None
            state = (OrderState.PENDING_REDELIVERY if order.recovery_completed_time_sec is not None
                     else OrderState.PENDING)
            self._transition(order, state, note=f"t={self._sim_time:.0f}s 锁仓前{reason}，留站待派")
            self._log("WARN", "STATION_HOLD", f"{order.order_id} {reason}，货物暂留站点，等待恢复")
            return

        self.matcher.reserve(robot.robot_id, route, self._sim_time)
        order.pickup_time_sec = self._sim_time
        self._transition(order, OrderState.DELIVERING, note=f"t={self._sim_time:.0f}s {robot.robot_id}装货完毕发车")
        robot.carrying_cargo = True
        robot.work_state = RobotWorkState.TO_DROPOFF
        self._send_navigate_command(
            robot=robot,
            leg_type=LegType.TO_DROPOFF,
            target_poi_id=order.dropoff_poi_id,
            order=order,
            payload_kg=self._payload(order),
            suggested_edges=list(route.edge_ids),
        )
        if robot.work_state != RobotWorkState.TO_DROPOFF:
            return  # 同步拒绝，不能记录发车成功
        other = self._partners.get(order.order_id)
        if other is not None:
            stops = order.dropoff_name
            if other.dropoff_poi_id != order.dropoff_poi_id:
                stops += " → " + other.dropoff_name
                self._log("INFO", "MULTI_STOP", f"{robot.robot_id} 两站配送 {stops}，逐站独立签收")
            self._log("INFO", "PAIRED_DEPART", f"{robot.robot_id} 双舱发车，配送 {order.order_id} 与 "
                      f"{other.order_id} 至 {stops}")
        self._log(
            "INFO",
            "DEPART_DROPOFF",
            f"{robot.robot_id} 装货完成，运送 {order.order_id} 前往 {order.dropoff_name}（路长 {route.total_length_m:.0f}m，预计 {route.total_time_s:.0f}s）",
        )

    def _dispatch_waiting_orders(self) -> None:
        waiting = [
            self.all_orders[oid]
            for oid in self.released_order_ids
            if self.all_orders[oid].state in (OrderState.PENDING_REDELIVERY, OrderState.PENDING)
        ]
        if not waiting:
            return

        # 筛选当前可参与派单的候选池
        depot_node = self.graph.get_poi(self.config.depot_poi_id).node_id

        # 先检查每笔待派订单在当前路网下是否存在物理可达路径
        key = (self.router.revision, tuple((o.order_id, o.pickup_poi_id, o.dropoff_poi_id,
                                            o.payload_kg) for o in waiting))
        if key != self._reach_key:
            self._reach_key = key
            reachable_orders: list[tuple[DeliveryOrder, float]] = []
            for order in waiting:
                pickup_node = self.graph.get_poi(order.pickup_poi_id).node_id
                dropoff_node = self.graph.get_poi(order.dropoff_poi_id).node_id
                base_delivery = self.router.shortest_path(pickup_node, dropoff_node, payload_kg=order.payload_kg)
                if base_delivery is None:
                    if order.order_id not in self._unreachable_since:
                        self._unreachable_since[order.order_id] = self._sim_time
                        self._log(
                            "WARN",
                            "ROUTE_BLOCKED",
                            f"订单 {order.order_id} 目标 {order.dropoff_name} 当前因封路暂不可达，暂留队列观察",
                        )
                    continue
                self._unreachable_since.pop(order.order_id, None)
                reachable_orders.append((order, base_delivery.total_time_s))

            self._reachable = reachable_orders
        reachable_orders = self._reachable.copy()
        if not reachable_orders:
            return

        if self._rolling:
            self._rolling_dispatch([o for o, _ in reachable_orders])
            return
        if self.config.strategy == "legacy_cost":
            # 【优化策略】结合 Open-RMF 代价思想与最短加工时间+超时风险权衡 (SPT + Waiting-Age):
            # 1. 已回收的补送单最高优先（最小化 fault_to_delivery_sec）；
            # 2. 对普通排队单，综合“预计配送耗时”与“已等待超时惩罚”，避免长单堵死队列导致集体超时；
            # 3. 允许中途拦截空载返程车 (RETURNING) 就近接单，减少空跑。
            def _order_priority(item: tuple[DeliveryOrder, float]) -> tuple[int, float]:
                o, est_t = item
                if o.state == OrderState.PENDING_REDELIVERY:
                    return (0, o.created_time_sec)
                age = max(0.0, self._sim_time - o.created_time_sec)
                # 短程单优先提升吞吐，同时以排队时长的 35% 抵扣预计时长
                score = est_t - 0.35 * age
                return (1, score)

            reachable_orders.sort(key=_order_priority)
        else:
            # 【README 基线】严格按先下单先服务（补送单优先）
            reachable_orders.sort(
                key=lambda item: (0 if item[0].state == OrderState.PENDING_REDELIVERY else 1, item[0].created_time_sec)
            )

        for order, _ in reachable_orders:
            pickup_node = self.graph.get_poi(order.pickup_poi_id).node_id
            dropoff_node = self.graph.get_poi(order.dropoff_poi_id).node_id

            if self.config.strategy == "legacy_cost":
                candidates = [
                    r for r in self.robots.values()
                    if self._available(r) and r.work_state in (RobotWorkState.IDLE, RobotWorkState.RETURNING)
                ]
            else:
                candidates = [r for r in self.robots.values() if self._available(r) and r.work_state == RobotWorkState.IDLE]

            if not candidates:
                break

            best_robot: Optional[RobotStateRecord] = None
            best_score = float("inf")
            best_to_pickup_edges: list[str] = []
            low_bat_robots: list[RobotStateRecord] = []
            # Capture evidence before charging or assigning a robot changes its state.
            bids = {
                r.robot_id: dict(rid=r.robot_id, state=r.work_state.value,
                                 battery=round(r.battery_pct, 2), reason="UNAVAILABLE")
                for r in self.robots.values()
            }

            for r in candidates:
                bid = bids[r.robot_id]
                if order.payload_kg > r.max_payload_kg:
                    bid["reason"] = "PAYLOAD"
                    continue
                r_node = self.router.nearest_node_id(r.pose.x, r.pose.y)
                to_pickup = self.router.shortest_path(r_node, pickup_node, avoid_terrains=r.avoid_terrains)
                to_dropoff = self.router.shortest_path(
                    pickup_node, dropoff_node, payload_kg=order.payload_kg, avoid_terrains=r.avoid_terrains
                )
                to_depot = self.router.shortest_path(dropoff_node, depot_node, avoid_terrains=r.avoid_terrains)
                if to_pickup is None or to_dropoff is None or to_depot is None:
                    bid["reason"] = "ROUTE"
                    continue

                affordable, _need_pct = self.energy.can_afford_round_trip(
                    r.battery_pct, to_pickup, to_dropoff, to_depot, self.graph, payload_kg=order.payload_kg
                )
                bid.update(pickup_m=round(to_pickup.total_length_m, 2),
                           travel_s=round(to_pickup.total_time_s + to_dropoff.total_time_s, 2),
                           min_battery=round(_need_pct + self.energy.recharge_threshold_pct, 2))
                if not affordable:
                    bid["reason"] = "BATTERY"
                    low_bat_robots.append(r)
                    continue

                if self.config.strategy == "legacy_cost":
                    score = to_pickup.total_time_s + to_dropoff.total_time_s + 0.5 * (100.0 - r.battery_pct)
                else:
                    score = to_pickup.total_length_m - 0.01 * r.battery_pct

                bid.update(reason="ELIGIBLE", score=score)
                if score < best_score:
                    best_score = score
                    best_robot = r
                    best_to_pickup_edges = list(to_pickup.edge_ids)

            for lr in low_bat_robots:
                if lr is not best_robot and lr.work_state == RobotWorkState.IDLE:
                    self._send_to_charge(lr, reason=f"剩余电量 {lr.battery_pct:.1f}% 不足完成往返任务")

            if best_robot is None:
                continue

            self._assign(order, best_robot, best_to_pickup_edges, bids)

    def _rolling_dispatch(self, waiting: list[DeliveryOrder]) -> None:
        now = self._sim_time
        candidates = [r for r in self.robots.values()
                      if (r.work_state == RobotWorkState.IDLE or
                          (r.work_state == RobotWorkState.RETURNING and r.nav_state == NavState.RUNNING
                           and r.robot_id in self.matcher.active_edges) or
                          (r.work_state == RobotWorkState.CHARGING and
                           (len(waiting) <= len(self.robots) or
                            any(o.state == OrderState.PENDING_REDELIVERY for o in waiting))))
                      and self._available(r) and r.current_order_id is None]
        if not candidates:
            return
        # Reconsider a standing queue only after a release, change of fleet,
        # road revision or reaching the next useful state of charge.
        stamp = (self.router.revision, tuple(o.order_id for o in waiting),
                 tuple((r.robot_id, r.work_state, r.max_payload_kg, r.avoid_terrains,
                        r.pose.x if r.work_state != RobotWorkState.RETURNING else self.matcher.active_edges.get(r.robot_id),
                        r.pose.y if r.work_state != RobotWorkState.RETURNING else None) for r in candidates))
        if stamp == self._last_review and now < self._review_after:
            if not any(r.battery_pct >= self._charge_floor.get(r.robot_id, float('inf')) for r in candidates):
                return
        self._last_review, self._review_after = stamp, now + 30
        self._charge_floor.clear()
        waiting = self._reserve_second_slots(waiting)
        if not waiting:
            return
        rows, evidence = [], {}
        self.matcher.windows = {rid: slots for rid, slots in self.matcher.windows.items()
                                if any(b > now for _, _, b in slots)}
        for order in waiting:
            row = []
            bids = {r.robot_id: dict(rid=r.robot_id, state=r.work_state.value,
                                     battery=round(r.battery_pct, 2), reason="UNAVAILABLE")
                    for r in self.robots.values()}
            evidence[order.order_id] = bids
            for r in candidates:
                bid = bids[r.robot_id]
                partner = (self._dual and not self._coordinated and any(
                    self._compatible(order, other, r) for other in waiting))
                def second_stop(approach_drain, robot=r, primary=order):
                    return any(other.dropoff_poi_id != primary.dropoff_poi_id
                               and (plan := plan_pair(self.matcher, robot, primary, other))
                               and robot.battery_pct >= plan.need + approach_drain for other in waiting)

                offer = self.matcher.bid(now, r, order, bid, has_partner=partner, pending=len(waiting),
                                         has_second_stop=second_stop if self.config.strategy == 'pooled' else None)
                if offer:
                    row.append(offer)
                elif bid['reason'] == 'BATTERY':
                    previous = self._charge_floor.get(r.robot_id, float('inf'))
                    self._charge_floor[r.robot_id] = min(previous, bid['min_battery'])
            if row:
                rows.append(row)

        preferred = {}
        if self._coordinated:
            rows, preferred = coordinate(self.matcher, self.robots, rows, evidence)
        selected = assign(rows, [r.robot_id for r in candidates])
        # If two idle vehicles would take the same two parcels from the hub,
        # keep one parcel for the next locker and match the freed robot again.
        if self._dual and not self._coordinated and len(selected) > 1:
            kept, held = [], set()
            for offer in sorted(selected, key=lambda x: (x.priority != "recovery", x.order.created_time_sec)):
                if any(self._compatible(prev.order, offer.order, self.robots[prev.rid])
                       and self._is_at_poi(self.robots[prev.rid], prev.order.pickup_poi_id)
                       and plan_pair(self.matcher, self.robots[prev.rid], prev.order, offer.order)
                       for prev in kept):
                    held.add(offer.order.order_id)
                    kept = [prev for prev in kept if not self._compatible(
                        prev.order, offer.order, self.robots[prev.rid])]
                else:
                    kept.append(offer)
            if held:
                selected = assign([row for row in rows if row[0].order.order_id not in held],
                                  [r.robot_id for r in candidates])
        chosen = {item.rid: item.order.order_id for item in selected}
        for offer in selected:
            bids = evidence[offer.order.order_id]
            for rid, bid in bids.items():
                if rid != offer.rid and rid in chosen and bid['reason'] == 'ELIGIBLE':
                    bid.update(reason='MATCHED', other=chosen[rid])
            primary = offer.order.order_id
            self._preferred.pop(primary, None)
            if primary in preferred:
                self._preferred[primary] = preferred[primary]
            self._assign(offer.order, self.robots[offer.rid], list(offer.approach.edge_ids), bids,
                         priority=offer.priority, waiting=len(waiting), simultaneous=len(selected),
                         age=offer.age, eta=offer.eta, conflict=offer.conflict)
        # Charge only after considering *all* assignments. A robot with enough
        # energy for a near door must not be removed by the first long job.
        for r in candidates:
            floor = self._charge_floor.get(r.robot_id)
            if (r.robot_id not in chosen and floor is not None and r.work_state == RobotWorkState.IDLE
                    and r.battery_pct < min(floor, self.energy.charge_target_pct)):
                self._send_to_charge(r, reason=f"待派任务往返至少需 {floor:.1f}%")

    @staticmethod
    def _compatible(first: DeliveryOrder, second: DeliveryOrder, robot: RobotStateRecord) -> bool:
        return (second is not first and second.pickup_poi_id == first.pickup_poi_id
                and second.dropoff_poi_id == first.dropoff_poi_id
                and first.payload_kg + second.payload_kg <= robot.max_payload_kg)

    def _reserve_second_slots(self, waiting: list[DeliveryOrder]) -> list[DeliveryOrder]:
        """Avoid sending two robots while an eligible partner is already loading.

        A reservation is not a dispatch. It disappears as soon as loading ends
        or a fault, battery, route or communication check fails.
        """
        if not self._dual:
            return waiting
        remaining = waiting.copy()
        for r in self.robots.values():
            if (r.work_state not in (RobotWorkState.LOADING, RobotWorkState.TO_PICKUP)
                    or not self._has_feedback(r)
                    or r.current_order_id in self._partners or not r.current_order_id):
                continue
            primary = self.all_orders[r.current_order_id]
            if self._coordinated and primary.order_id in self._preferred:
                reserved = self._preferred[primary.order_id]
                other = next((o for o in remaining if o.order_id == reserved), None)
                if other and plan_pair(self.matcher, r, primary, other):
                    remaining.remove(other)
                    continue
            if not self._is_at_poi(r, primary.pickup_poi_id):
                continue
            match = self._find_partner(r, primary, remaining)
            if match:
                remaining.remove(match[0])
        return remaining

    def _find_partner(self, robot, first, pool):
        """No forced batching delay. Protect recovery jobs and prefer the same door."""
        best = None
        for second in pool:
            if not self._compatible(first, second, robot) and self.config.strategy == 'paired':
                continue
            plan = plan_pair(self.matcher, robot, first, second)
            if plan is None:
                continue
            age = self._sim_time - second.created_time_sec
            rank = (second.state != OrderState.PENDING_REDELIVERY, plan.via is not None,
                    plan.extra_s - .15 * age, second.created_time_sec)
            if self._coordinated:
                rank = (rank[0], rank[1], second.order_id != self._preferred.get(first.order_id), *rank[2:])
            if best is None or rank < best[0]:
                best = (rank, second, plan)
        return best[1:] if best else None

    def _load_partner(self, robot: RobotStateRecord, first: DeliveryOrder) -> bool:
        if not self._dual or first.order_id in self._partners:
            return False
        pool = [self.all_orders[key] for key in self.released_order_ids
                if self.all_orders[key].state in (OrderState.PENDING, OrderState.PENDING_REDELIVERY)]
        if self._coordinated:
            # A second compartment promised to a different healthy courier should
            # not be taken at a simultaneous load. Failed journeys release it.
            protected = {self._preferred[r.current_order_id] for r in self.robots.values()
                         if r is not robot and r.work_state in (RobotWorkState.TO_PICKUP, RobotWorkState.LOADING)
                         and self._has_feedback(r) and r.current_order_id in self._preferred}
            pool = [other for other in pool if other.order_id not in protected]
        match = self._find_partner(robot, first, pool)
        self._preferred.pop(first.order_id, None)
        if not match:
            return False
        second, plan = match
        kind = '顺路' if plan.via else '同门'
        second.assigned_robot_id = robot.robot_id
        second.history_robot_ids.append(robot.robot_id)
        if second.assigned_time_sec is None:
            second.assigned_time_sec = self._sim_time
        self._transition(second, OrderState.ASSIGNED_TO_PICKUP, f"{kind}同车，第二舱 {robot.robot_id}")
        self._transition(second, OrderState.LOADING, "取货站分舱装货")
        self._partners[first.order_id] = second
        self._second_slots[robot.robot_id] = second.order_id
        robot.state_until_sec = self._sim_time + self.config.loading_duration_sec
        bids = [dict(rid=r.robot_id, battery=round(r.battery_pct, 2), state=r.work_state.value,
                     reason='UNAVAILABLE') for r in self.robots.values()]
        slot = next(b for b in bids if b['rid'] == robot.robot_id)
        travel = plan.path.total_time_s + (plan.via.total_time_s if plan.via else 0)
        slot.update(reason='ELIGIBLE', score=0., pickup_m=0., travel_s=round(travel, 2), min_battery=plan.need)
        eta = travel + self.config.loading_duration_sec + (self.config.user_pickup_duration_sec if plan.via else 0)
        self.decisions.append(dict(t=self._sim_time, oid=second.order_id, rid=robot.robot_id,
                                   bids=bids, partner=first.order_id, kg=round(plan.kg, 2), eta=round(eta, 1),
                                   priority='paired', multi=bool(plan.via), saved_m=round(plan.saved_m, 1),
                                   extra_s=round(plan.extra_s, 1)))
        self._log('INFO', 'DISPATCH', f"派单 [{self.config.strategy}]：{second.order_id} {kind}加入 {robot.robot_id} 第二舱")
        self._log('INFO', 'BATCH', f"{robot.robot_id} {kind}双舱 {first.order_id} + {second.order_id}，合计 {plan.kg:.1f} kg")
        return True

    def _continue_to_next(self, robot: RobotStateRecord, order: DeliveryOrder) -> None:
        """A is complete. Only B is still on board and eligible for recovery."""
        start = self.router.nearest_node_id(robot.pose.x, robot.pose.y)
        goal = self.graph.get_poi(order.dropoff_poi_id).node_id
        route = self.router.shortest_path(start, goal, payload_kg=order.payload_kg,
                                          avoid_terrains=robot.avoid_terrains)
        home = self.router.shortest_path(goal, self.matcher.depot, avoid_terrains=robot.avoid_terrains)
        if not route or not home:
            self._abort_leg(robot, "第二站或返程不可达")
            return
        need = minimum_charge(self.energy, self.graph, self.config, None, route, home, order.payload_kg,
                              before_loading=False)
        if robot.battery_pct < need:
            self._abort_leg(robot, "第二站往返电量不足")
            return
        robot.work_state = RobotWorkState.TO_DROPOFF
        robot.state_until_sec = None
        self.matcher.reserve(robot.robot_id, route, self._sim_time)
        self._send_navigate_command(robot=robot, leg_type=LegType.TO_DROPOFF,
                                    target_poi_id=order.dropoff_poi_id, order=order,
                                    payload_kg=order.payload_kg, suggested_edges=list(route.edge_ids))
        if robot.work_state == RobotWorkState.TO_DROPOFF:
            self._log("INFO", "NEXT_STOP", f"{robot.robot_id} 首站已签收，携 {order.order_id} 继续前往"
                      f"{order.dropoff_name}（{route.total_length_m:.0f}m，预计 {route.total_time_s:.0f}s）")

    def _finish_pickup(self, robot: RobotStateRecord, order: DeliveryOrder) -> None:
        # Independent codes: a missed pickup must not freeze the other user.
        other = self._partners.pop(order.order_id, None)
        if other is not None and order.pickup_attempts <= order.missed_pickups:
            if (other.dropoff_poi_id != order.dropoff_poi_id
                    or other.pickup_attempts <= other.missed_pickups):
                self._partners[order.order_id] = other
            else:
                order, other = other, order
        if order.pickup_attempts <= order.missed_pickups:
            self._log("WARN", "PICKUP_TIMEOUT", f"{order.order_id} 无人取件，保持锁仓并通知回收")
            self._abort_leg(robot, "到达后无人取件")
            return
        order.completed_time_sec = self._sim_time
        self._transition(order, OrderState.COMPLETED, note=f"t={self._sim_time:.0f}s 用户凭码取件完成")
        robot.completed_orders += 1
        self._log("SUCCESS", "ORDER_COMPLETED", f"订单 {order.order_id} 完成交付 ✅（配送车：{robot.robot_id}）")
        if other is not None:
            robot.current_order_id = other.order_id
            if other.dropoff_poi_id != order.dropoff_poi_id:
                self._continue_to_next(robot, other)
                return
            timeout = other.pickup_attempts <= other.missed_pickups
            robot.state_until_sec = self._sim_time + (self.config.pickup_timeout_sec if timeout
                                                       else self.config.user_pickup_duration_sec)
            return
        robot.current_order_id = None
        robot.carrying_cargo = False
        robot.work_state = RobotWorkState.IDLE
        robot.nav_state = NavState.IDLE

    def _assign(self, order, best_robot, best_to_pickup_edges, bids, **explanation) -> None:
        intercepted = best_robot.work_state == RobotWorkState.RETURNING
        self._second_slots.pop(best_robot.robot_id, None)
        order.assigned_robot_id = best_robot.robot_id
        order.history_robot_ids.append(best_robot.robot_id)
        if intercepted and best_robot.current_task_id and best_robot.current_target_poi_id:
            self._intercepted[best_robot.robot_id] = (
                best_robot.current_task_id, LegType.RETURN_TO_DEPOT, best_robot.current_target_poi_id
            )
        if order.assigned_time_sec is None:
            order.assigned_time_sec = self._sim_time
        self._transition(
            order,
            OrderState.ASSIGNED_TO_PICKUP,
            note=f"t={self._sim_time:.0f}s 派单给{best_robot.robot_id}" + ("(返程拦截)" if intercepted else ""),
        )

        best_robot.current_order_id = order.order_id
        best_robot.work_state = RobotWorkState.TO_PICKUP
        self._send_navigate_command(
            robot=best_robot,
            leg_type=LegType.TO_PICKUP,
            target_poi_id=order.pickup_poi_id,
            order=order,
            payload_kg=0.0,
            suggested_edges=best_to_pickup_edges,
        )
        if best_robot.current_order_id != order.order_id:
            return  # 同步拒绝，新任务未生效
        self.decisions.append(dict(t=self._sim_time, oid=order.order_id,
                                   rid=best_robot.robot_id, bids=list(bids.values()), **explanation))
        self._log(
            "INFO",
            "DISPATCH",
            f"派单 [{self.config.strategy}]：{order.order_id} ({order.dropoff_name}) -> {best_robot.robot_id}（电量 {best_robot.battery_pct:.1f}%）",
        )

    def _send_navigate_command(
        self,
        robot: RobotStateRecord,
        leg_type: LegType,
        target_poi_id: str,
        order: Optional[DeliveryOrder],
        payload_kg: float,
        suggested_edges: list[str] | None = None,
        extra_blocked_edges: list[str] | None = None,
    ) -> None:
        task_id = make_id(f"task_{leg_type.value.lower()}")
        self.matcher.active_edges.pop(robot.robot_id, None)
        robot.current_task_id = task_id
        robot.current_leg_type = leg_type
        robot.current_target_poi_id = target_poi_id
        cmd = DispatchCommand(
            header_id=self.seq.next(),
            timestamp=self._sim_time,
            robot_id=robot.robot_id,
            command_id=make_id("cmd"),
            task_id=task_id,
            task_update_id=robot.task_update_id,
            order_id=order.order_id if order is not None else None,
            action=CommandAction.NAVIGATE_TO,
            leg_type=leg_type,
            target=self.graph.to_target_point(target_poi_id),
            constraints=NavigationConstraints(
                payload_kg=payload_kg,
                blocked_edge_ids=sorted(set(self.router.closed_edge_ids).union(extra_blocked_edges or [])),
                avoid_terrains=list(robot.avoid_terrains),
                suggested_edge_ids=list(suggested_edges or []),
            ),
        )
        self._pending_cmd[robot.robot_id] = cmd.command_id
        self.transport.publish(cmd)

    def _return_feasible(self, robot: RobotStateRecord) -> bool:
        """Roads may change while waiting for a receipt or a manual recovery."""
        if self._is_at_poi(robot, self.config.depot_poi_id):
            return True
        cost = travel_charge(self.matcher, robot, self._stopped_on.get(robot.robot_id),
                             [], self.config.depot_poi_id, 0.)
        if robot.battery_pct >= cost + self.energy.safety_margin_pct:
            return True
        self._waiting_for_reopen.add(robot.robot_id)
        reason = '道路不可达' if cost == float('inf') else '返站电量不足'
        self._log('WARN', 'RETURN_BLOCKED', f'{robot.robot_id} {reason}，等待道路恢复或人工协助')
        return False

    def _send_to_charge(self, robot: RobotStateRecord, reason: str) -> None:
        if not self._return_feasible(robot):
            return
        robot.work_state = RobotWorkState.TO_CHARGE
        self._log("WARN", "LOW_BATTERY", f"{robot.robot_id} 触发低电回充：{reason}")
        self._send_navigate_command(
            robot=robot,
            leg_type=LegType.TO_CHARGE,
            target_poi_id=self.config.depot_poi_id,
            order=None,
            payload_kg=0.0,
        )

    def _send_return_or_charge(self, robot: RobotStateRecord) -> None:
        if robot.battery_pct <= self.energy.recharge_threshold_pct + 15.0:
            self._send_to_charge(robot, reason=f"送单完毕且电量 {robot.battery_pct:.1f}% 偏低，顺路回基地充电")
            return
        if not self._return_feasible(robot):
            return
        robot.work_state = RobotWorkState.RETURNING
        self._send_navigate_command(
            robot=robot,
            leg_type=LegType.RETURN_TO_DEPOT,
            target_poi_id=self.config.depot_poi_id,
            order=None,
            payload_kg=0.0,
        )

    def _is_at_poi(self, robot: RobotStateRecord, poi_id: str) -> bool:
        poi = self.graph.get_poi(poi_id)
        dx = robot.pose.x - poi.x
        dy = robot.pose.y - poi.y
        return (dx * dx + dy * dy) <= (poi.arrival_radius_m + 3.0) ** 2

    def is_finished(self, has_future_world_events: bool) -> bool:
        """判断是否所有订单均已终态（或仅剩永久不可达订单且无后续解封事件）且车辆回基地。"""
        if self._unreleased_orders or has_future_world_events:
            return False

        # 检查是否所有未完成订单均处于长期不可达状态
        active_reachable = False
        for order in self.all_orders.values():
            if order.state in (OrderState.COMPLETED, OrderState.UNCOMPLETED):
                continue
            if order.state in (OrderState.PENDING, OrderState.PENDING_REDELIVERY):
                if all(order.payload_kg > r.max_payload_kg for r in self.robots.values()):
                    continue
                since = self._unreachable_since.get(order.order_id)
                if since is not None and (self._sim_time - since) >= 120.0:
                    continue
            active_reachable = True
            break

        if active_reachable:
            return False

        # 确认所有健康车均已空闲在基地或正在充电
        for r in self.robots.values():
            if r.work_state in (
                RobotWorkState.TO_PICKUP,
                RobotWorkState.LOADING,
                RobotWorkState.TO_DROPOFF,
                RobotWorkState.WAITING_USER,
                RobotWorkState.TO_CHARGE,
                RobotWorkState.RECOVERY_HOLD,
                RobotWorkState.RETURNING,
            ):
                return False
        return True

    def finalize_uncompleted_orders(self) -> None:
        """仿真结束时将任何仍滞留的订单正式归因标记为 UNCOMPLETED。"""
        self._partners.clear()  # 每笔未完成订单独立归因。
        for order in self.all_orders.values():
            if order.state in (OrderState.COMPLETED, OrderState.UNCOMPLETED):
                continue
            if (order.state in (OrderState.PENDING, OrderState.PENDING_REDELIVERY)
                    and all(order.payload_kg > r.max_payload_kg for r in self.robots.values())):
                order.uncompleted_reason = "PAYLOAD_EXCEEDED (超出全队单车载重)"
            elif order.state == OrderState.PENDING_VERIFICATION:
                order.uncompleted_reason = "OFFLINE_UNVERIFIED (设备断联，原任务未核实)"
            elif order.state == OrderState.NEEDS_RECOVERY:
                order.uncompleted_reason = "RECOVERY_PENDING (已冻结，货物未确认回站)"
            elif order.order_id in self._unreachable_since:
                order.uncompleted_reason = "NO_ROUTE_ROAD_CLOSED (目标楼门道路封闭无可达路径)"
            else:
                order.uncompleted_reason = f"SIM_TIME_EXCEEDED (结束时仍处于 {order.state.value})"
            self._transition(order, OrderState.UNCOMPLETED, note=f"t={self._sim_time:.0f}s 仿真结束归因")
