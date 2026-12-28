"""调度系统核心业务模型：订单状态机、机器人状态机、人工回收工单与事件日志。

体现 StepReach 立项书核心创新点：
- 严格区分“空载阶段故障（直接改派）”与“载货途中故障（冻结货物 -> 人工现场回收 -> 确认后补送）”
- 全链路追踪每单从下单、派单、取货、到达、故障到最终交付的完整时间线。
"""
from __future__ import annotations

import math
from dataclasses import dataclass, field
from enum import Enum
from typing import Optional

from stepreach_interfaces import DEFAULT_HEARTBEAT_TIMEOUT_SEC, LegType, MotionMode, NavState, Pose2D, TerrainType


class OrderState(str, Enum):
    """订单生命周期有限状态机。"""

    PENDING = "PENDING"                            # 已下单，等待派车
    ASSIGNED_TO_PICKUP = "ASSIGNED_TO_PICKUP"      # 已指派机器人前往校门取货点
    LOADING = "LOADING"                            # 机器人已到达取货点，专员装货中
    DELIVERING = "DELIVERING"                      # 已装货锁定，正在运往目标楼门
    WAITING_USER_PICKUP = "WAITING_USER_PICKUP"    # 已到达楼门，等待用户凭码取件
    PENDING_VERIFICATION = "PENDING_VERIFICATION"  # 断联后冻结原任务，核对状态后再恢复
    NEEDS_RECOVERY = "NEEDS_RECOVERY"              # 载货途中车故障！货物冻结，待专员现场回收
    PENDING_REDELIVERY = "PENDING_REDELIVERY"      # 已确认物理回收，等待备用车补送
    COMPLETED = "COMPLETED"                        # 用户已取件，订单闭环完成
    UNCOMPLETED = "UNCOMPLETED"                    # 不可达或仿真结束仍未完成（记录明确原因）


class RobotWorkState(str, Enum):
    """机器人运营工作状态机。"""

    IDLE = "IDLE"                    # 空闲可接单（在基地或楼门附近）
    TO_PICKUP = "TO_PICKUP"          # 空载前往校门口取货点
    LOADING = "LOADING"              # 在取货点等待专员装货
    TO_DROPOFF = "TO_DROPOFF"        # 载货前往目标楼门
    WAITING_USER = "WAITING_USER"    # 在楼门等待用户取件
    RETURNING = "RETURNING"          # 空载返回基地待命（可被新单中途拦截改派）
    TO_CHARGE = "TO_CHARGE"          # 电量低，返回基地充电中
    CHARGING = "CHARGING"            # 在基地充电桩充电，充至目标电量恢复 IDLE
    RECOVERY_HOLD = "RECOVERY_HOLD"  # 保持货物位置，等待取回
    FAULT = "FAULT"                  # 硬件故障停机（待人工处理/维修）


# 合法订单状态跳转表（用于运行时不变量检查，确保绝不会出现乱跳状态或丢货）
VALID_ORDER_TRANSITIONS: dict[OrderState, set[OrderState]] = {
    OrderState.PENDING: {
        OrderState.ASSIGNED_TO_PICKUP,
        OrderState.UNCOMPLETED,
    },
    OrderState.ASSIGNED_TO_PICKUP: {
        OrderState.LOADING,
        OrderState.PENDING_REDELIVERY,
        OrderState.PENDING,        # 装货前车故障/改派，车是空的，安全回队列
        OrderState.UNCOMPLETED,
    },
    OrderState.LOADING: {
        OrderState.DELIVERING,
        OrderState.PENDING_REDELIVERY,
        OrderState.PENDING,        # 装货未出发前故障换车
        OrderState.UNCOMPLETED,
    },
    OrderState.DELIVERING: {
        OrderState.WAITING_USER_PICKUP,
        OrderState.NEEDS_RECOVERY, # 载货途中故障：绝不能直接回 PENDING，必须先进入回收！
        OrderState.UNCOMPLETED,
    },
    OrderState.WAITING_USER_PICKUP: {
        OrderState.NEEDS_RECOVERY,
        OrderState.COMPLETED,
        OrderState.UNCOMPLETED,
    },
    OrderState.NEEDS_RECOVERY: {
        OrderState.PENDING_REDELIVERY,  # 人工确认回收货物后才允许补送
        OrderState.UNCOMPLETED,
    },
    OrderState.PENDING_REDELIVERY: {
        OrderState.ASSIGNED_TO_PICKUP,
        OrderState.UNCOMPLETED,
    },
    OrderState.COMPLETED: set(),
    OrderState.UNCOMPLETED: set(),
}


# 断联只暂停原状态，不放弃订单或货物所有权。调度器按原状态恢复。
_SUSPENDABLE = {
    OrderState.ASSIGNED_TO_PICKUP, OrderState.LOADING,
    OrderState.DELIVERING, OrderState.WAITING_USER_PICKUP,
}
for _state in _SUSPENDABLE:
    VALID_ORDER_TRANSITIONS[_state].add(OrderState.PENDING_VERIFICATION)
VALID_ORDER_TRANSITIONS[OrderState.PENDING_VERIFICATION] = _SUSPENDABLE | {OrderState.UNCOMPLETED}


@dataclass
class DeliveryOrder:
    """一笔校园末端配送订单及其完整追踪记录。"""

    order_id: str
    created_time_sec: float
    pickup_poi_id: str
    dropoff_poi_id: str
    dropoff_name: str
    payload_kg: float = 2.5
    state: OrderState = OrderState.PENDING
    assigned_robot_id: Optional[str] = None
    history_robot_ids: list[str] = field(default_factory=list)

    # 关键时间里程碑（供 README 报表与论文指标统计）
    assigned_time_sec: Optional[float] = None
    pickup_time_sec: Optional[float] = None      # 装货完成、发车时间
    arrived_time_sec: Optional[float] = None     # 机器人到达楼门时间
    completed_time_sec: Optional[float] = None   # 用户取件完成时间

    # 异常与一致性追溯字段
    reassign_count: int = 0
    reroute_count: int = 0
    fault_occurred_time_sec: Optional[float] = None
    recovery_completed_time_sec: Optional[float] = None
    uncompleted_reason: str = ""
    notes: list[str] = field(default_factory=list)
    missed_pickups: int = 0  # 仿真时前 N 次到达无人取件
    pickup_attempts: int = 0
    suspended_from: Optional[OrderState] = field(default=None, init=False)

    def transition_to(self, new_state: OrderState, note: str = "") -> None:
        """按有限状态机规则执行严格跳转，非法跳转直接抛错防止丢货。"""
        if new_state == self.state:
            return
        allowed = VALID_ORDER_TRANSITIONS[self.state]
        if new_state not in allowed:
            raise ValueError(
                f"订单 {self.order_id} 非法状态跳转: {self.state.value} -> {new_state.value}"
            )
        if self.state == OrderState.PENDING_VERIFICATION and new_state not in (
            self.suspended_from, OrderState.UNCOMPLETED
        ):
            raise ValueError(f"订单 {self.order_id} 断联核对不能跳过冻结前的状态")
        self.suspended_from = self.state if new_state == OrderState.PENDING_VERIFICATION else None
        self.state = new_state
        if note:
            self.notes.append(note)

    @property
    def wait_to_arrival_sec(self) -> Optional[float]:
        """用户从下单到机器人抵达楼门的总等待时长（秒）。"""
        if self.arrived_time_sec is None:
            return None
        return round(self.arrived_time_sec - self.created_time_sec, 1)

    @property
    def fault_to_delivery_sec(self) -> Optional[float]:
        """立项书核心指标：从故障发生到货物最终送达楼门的全流程恢复时间（秒）。"""
        if (self.fault_occurred_time_sec is None or self.arrived_time_sec is None
                or self.fault_occurred_time_sec > self.arrived_time_sec):
            return None
        return round(self.arrived_time_sec - self.fault_occurred_time_sec, 1)


@dataclass
class RecoveryWorkOrder:
    """载货途中故障触发的现场人工回收工单。"""

    work_order_id: str
    order_id: str
    faulty_robot_id: str
    fault_x: float
    fault_y: float
    created_time_sec: float
    ready_time_sec: float  # 模拟运维专员抵达故障车并把外卖带回取货点的完成时刻
    resolved: bool = False
    resolved_time_sec: Optional[float] = None
    reason: str = ""
    companion_order_id: Optional[str] = None


@dataclass
class RobotStateRecord:
    """调度侧维护的单台机器人实时档案。"""

    robot_id: str
    chassis_type: str
    pose: Pose2D
    battery_pct: float
    work_state: RobotWorkState = RobotWorkState.IDLE
    nav_state: NavState = NavState.IDLE
    motion_mode: MotionMode = MotionMode.STOPPED
    current_order_id: Optional[str] = None
    current_task_id: Optional[str] = None
    current_leg_type: Optional[LegType] = None
    current_target_poi_id: Optional[str] = None
    task_update_id: int = 0
    carrying_cargo: bool = False
    state_until_sec: Optional[float] = None  # LOADING / WAITING_USER 倒计时结束时刻
    avoid_terrains: tuple[TerrainType, ...] = ()
    max_payload_kg: float = 20.0
    total_distance_m: float = 0.0
    completed_orders: int = 0
    charge_sessions: int = 0
    fault_count: int = 0
    busy_time_sec: float = 0.0
    online: bool = True
    retry_after_sec: float = 0.0
    last_completed_task_id: Optional[str] = None


@dataclass(frozen=True)
class ScheduledScenarioEvent:
    """可复现仿真剧本事件（封路 / 解封 / 故障 / 维修恢复 / 动态障碍）。"""

    time_sec: float
    event_type: str  # CLOSE_EDGE / REOPEN_EDGE / ROBOT_FAULT / ROBOT_REPAIR / OBSTACLE_BLOCK / COMM_LOSS
    target_id: str   # edge_id 或 robot_id
    duration_sec: float = 0.0
    detail: str = ""


@dataclass
class TimelineLogEntry:
    """供报告与交互式前端大屏展示的关键事件时间线。"""

    time_sec: float
    level: str   # INFO / WARN / FAULT / RECOVERY / SUCCESS
    category: str
    message: str


@dataclass(frozen=True)
class SimConfig:
    """模拟器全局运行参数。"""

    dt_sec: float = 1.0
    max_sim_time_sec: float = 10800.0  # 最长仿真 3 小时（正常 20 单约 1.5 小时完结）
    loading_duration_sec: float = 25.0
    user_pickup_duration_sec: float = 25.0
    recovery_duration_sec: float = 120.0  # 载货故障后人工现场回收耗时
    replay_sample_interval_sec: float = 2.0
    strategy: str = "nearest_idle"  # cost_aware 单舱滚动匹配，paired 同门双舱，pooled 顺路双舱，coordinated 协同双舱，legacy_cost 旧版对照
    depot_poi_id: str = "poi_depot_west_gate"
    pickup_poi_id: str = "poi_pickup_west_gate"

    heartbeat_timeout_sec: float = DEFAULT_HEARTBEAT_TIMEOUT_SEC
    pickup_timeout_sec: float = 120.0
    auto_confirm_recovery: bool = True  # 仅模拟器使用，关闭后需 confirm_recovery()

    def __post_init__(self) -> None:
        if self.strategy not in {"nearest_idle", "cost_aware", "paired", "pooled", "coordinated", "legacy_cost"}:
            raise ValueError("未知调度策略")
        for key in ("dt_sec", "max_sim_time_sec", "replay_sample_interval_sec",
                    "heartbeat_timeout_sec", "pickup_timeout_sec"):
            value = getattr(self, key)
            if not math.isfinite(value) or value < 0.001:
                raise ValueError(f"{key} 必须不小于 0.001 秒")
        for key in ("loading_duration_sec", "user_pickup_duration_sec", "recovery_duration_sec"):
            value = getattr(self, key)
            if not math.isfinite(value) or value < 0:
                raise ValueError(f"{key} 不能为负")
