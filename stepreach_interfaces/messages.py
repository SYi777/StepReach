"""StepReach 核心消息数据模型、运行时严格校验与 JSON 编解码。

设计原则：
1. 所有物理量均采用 SI 国际单位并在字段名中显式标出单位（_m / _sec / _mps / _radps / _kg / _pct）。
2. 所有数值字段严格拦截 NaN / Inf / bool 误传。
3. 所有顶层消息均支持 to_dict() / to_json() / from_dict() / from_json() / validate()。
4. 第一阶段必填字段保持极简，第二阶段字段（载重、窄道令牌、配送仓、室外转室内）全部提供安全默认值。
"""
from __future__ import annotations

from dataclasses import dataclass, field
import json
import math
from typing import Any, Optional, Type, TypeVar

from .enums import (
    AckStatus,
    CommandAction,
    CompartmentState,
    FaultSeverity,
    HandoffState,
    LegType,
    MapUpdateAction,
    MessageType,
    MotionMode,
    NavState,
    ReasonCode,
    TerrainType,
)
from .version import (
    DEFAULT_ARRIVAL_RADIUS_M,
    DEFAULT_FRAME_ID,
    DEFAULT_LEVEL,
    SCHEMA_VERSION,
)

T = TypeVar("T")


class ValidationError(ValueError):
    """消息字段缺失、类型错误或业务约束不满足时抛出的校验异常。"""


# ---------------------------------------------------------------------------
# 内部校验辅助函数
# ---------------------------------------------------------------------------

def _require_non_empty_str(value: Any, name: str) -> str:
    if not isinstance(value, str) or not value.strip():
        raise ValidationError(f"字段 '{name}' 必须为非空字符串，实际收到: {value!r}")
    return value


def _require_str(value: Any, name: str) -> str:
    if not isinstance(value, str):
        raise ValidationError(f"字段 '{name}' 必须为字符串，实际收到: {type(value).__name__}")
    return value


def _require_optional_str(value: Any, name: str) -> Optional[str]:
    if value is None:
        return None
    return _require_non_empty_str(value, name)


def _require_bool(value: Any, name: str) -> bool:
    if not isinstance(value, bool):
        raise ValidationError(f"字段 '{name}' 必须为布尔值 (bool)，实际收到: {value!r}")
    return value


def _require_int(value: Any, name: str, min_value: Optional[int] = None) -> int:
    if isinstance(value, bool) or not isinstance(value, int):
        raise ValidationError(f"字段 '{name}' 必须为整数 (int)，实际收到: {value!r}")
    if min_value is not None and value < min_value:
        raise ValidationError(f"字段 '{name}' 不能小于 {min_value}，实际收到: {value}")
    return value


def _require_float(
    value: Any,
    name: str,
    min_value: Optional[float] = None,
    max_value: Optional[float] = None,
) -> float:
    if isinstance(value, bool) or not isinstance(value, (int, float)):
        raise ValidationError(f"字段 '{name}' 必须为数值 (float/int)，实际收到: {value!r}")
    fval = float(value)
    if not math.isfinite(fval):
        raise ValidationError(f"字段 '{name}' 不能为 NaN 或 Inf，实际收到: {value!r}")
    if min_value is not None and fval < min_value:
        raise ValidationError(f"字段 '{name}' 不能小于 {min_value}，实际收到: {fval}")
    if max_value is not None and fval > max_value:
        raise ValidationError(f"字段 '{name}' 不能大于 {max_value}，实际收到: {fval}")
    return fval


def _require_optional_float(
    value: Any,
    name: str,
    min_value: Optional[float] = None,
    max_value: Optional[float] = None,
) -> Optional[float]:
    if value is None:
        return None
    return _require_float(value, name, min_value=min_value, max_value=max_value)


def _require_enum(value: Any, enum_cls: Type[T], name: str) -> T:
    if isinstance(value, enum_cls):
        return value
    try:
        return enum_cls(value)  # type: ignore[call-arg]
    except Exception as exc:
        allowed = [e.value for e in enum_cls]  # type: ignore[attr-defined]
        raise ValidationError(
            f"字段 '{name}' 值非法: {value!r}，允许值为: {allowed}"
        ) from exc


def _require_str_list(value: Any, name: str) -> list[str]:
    if not isinstance(value, list):
        raise ValidationError(f"字段 '{name}' 必须为字符串列表，实际收到: {type(value).__name__}")
    return [_require_non_empty_str(item, f"{name}[{i}]") for i, item in enumerate(value)]


def _check_envelope(
    schema_version: Any,
    msg_type: Any,
    expected_type: MessageType,
    header_id: Any,
    timestamp: Any,
) -> None:
    if schema_version != SCHEMA_VERSION:
        raise ValidationError(
            f"schema_version 不匹配：期望 {SCHEMA_VERSION!r}，实际收到 {schema_version!r}"
        )
    parsed_type = _require_enum(msg_type, MessageType, "msg_type")
    if parsed_type != expected_type:
        raise ValidationError(
            f"msg_type 不匹配：期望 {expected_type.value!r}，实际收到 {parsed_type.value!r}"
        )
    _require_int(header_id, "header_id", min_value=0)
    _require_float(timestamp, "timestamp", min_value=0.0)


# ---------------------------------------------------------------------------
# 基础复用子结构
# ---------------------------------------------------------------------------

@dataclass
class Pose2D:
    """二维平面位姿（对齐 shahe_topdown.json，ENU 坐标系，单位：m / rad）。"""

    x: float
    y: float
    yaw: float = 0.0
    frame_id: str = DEFAULT_FRAME_ID
    level: str = DEFAULT_LEVEL  # 预留楼层/区域名（如 outdoor_ground / building_a_f1）

    def validate(self, prefix: str = "pose") -> None:
        _require_float(self.x, f"{prefix}.x")
        _require_float(self.y, f"{prefix}.y")
        _require_float(self.yaw, f"{prefix}.yaw")
        _require_non_empty_str(self.frame_id, f"{prefix}.frame_id")
        _require_non_empty_str(self.level, f"{prefix}.level")

    def to_dict(self) -> dict[str, Any]:
        return {
            "x": float(self.x),
            "y": float(self.y),
            "yaw": float(self.yaw),
            "frame_id": self.frame_id,
            "level": self.level,
        }

    @classmethod
    def from_dict(cls, data: dict[str, Any], prefix: str = "pose") -> "Pose2D":
        if not isinstance(data, dict):
            raise ValidationError(f"字段 '{prefix}' 必须为对象 (dict)")
        obj = cls(
            x=_require_float(data.get("x"), f"{prefix}.x"),
            y=_require_float(data.get("y"), f"{prefix}.y"),
            yaw=_require_float(data.get("yaw", 0.0), f"{prefix}.yaw"),
            frame_id=_require_non_empty_str(data.get("frame_id", DEFAULT_FRAME_ID), f"{prefix}.frame_id"),
            level=_require_non_empty_str(data.get("level", DEFAULT_LEVEL), f"{prefix}.level"),
        )
        obj.validate(prefix)
        return obj


@dataclass
class Velocity2D:
    """平面速度反馈（线速度 m/s，角速度 rad/s）。"""

    vx_mps: float = 0.0
    wz_radps: float = 0.0

    def validate(self, prefix: str = "velocity") -> None:
        _require_float(self.vx_mps, f"{prefix}.vx_mps")
        _require_float(self.wz_radps, f"{prefix}.wz_radps")

    def to_dict(self) -> dict[str, Any]:
        return {
            "vx_mps": float(self.vx_mps),
            "wz_radps": float(self.wz_radps),
        }

    @classmethod
    def from_dict(cls, data: dict[str, Any], prefix: str = "velocity") -> "Velocity2D":
        if not isinstance(data, dict):
            raise ValidationError(f"字段 '{prefix}' 必须为对象 (dict)")
        obj = cls(
            vx_mps=_require_float(data.get("vx_mps", 0.0), f"{prefix}.vx_mps"),
            wz_radps=_require_float(data.get("wz_radps", 0.0), f"{prefix}.wz_radps"),
        )
        obj.validate(prefix)
        return obj


@dataclass
class TargetPoint:
    """导航目标点（同时携带语义 poi_id 与精确米制坐标，兼顾室外配送与楼门交接）。"""

    poi_id: str
    name: str
    x: float
    y: float
    yaw: float = 0.0
    arrival_radius_m: float = DEFAULT_ARRIVAL_RADIUS_M
    frame_id: str = DEFAULT_FRAME_ID
    level: str = DEFAULT_LEVEL

    def validate(self, prefix: str = "target") -> None:
        _require_non_empty_str(self.poi_id, f"{prefix}.poi_id")
        _require_non_empty_str(self.name, f"{prefix}.name")
        _require_float(self.x, f"{prefix}.x")
        _require_float(self.y, f"{prefix}.y")
        _require_float(self.yaw, f"{prefix}.yaw")
        _require_float(self.arrival_radius_m, f"{prefix}.arrival_radius_m", min_value=0.05, max_value=20.0)
        _require_non_empty_str(self.frame_id, f"{prefix}.frame_id")
        _require_non_empty_str(self.level, f"{prefix}.level")

    def to_dict(self) -> dict[str, Any]:
        return {
            "poi_id": self.poi_id,
            "name": self.name,
            "x": float(self.x),
            "y": float(self.y),
            "yaw": float(self.yaw),
            "arrival_radius_m": float(self.arrival_radius_m),
            "frame_id": self.frame_id,
            "level": self.level,
        }

    @classmethod
    def from_dict(cls, data: dict[str, Any], prefix: str = "target") -> "TargetPoint":
        if not isinstance(data, dict):
            raise ValidationError(f"字段 '{prefix}' 必须为对象 (dict)")
        obj = cls(
            poi_id=_require_non_empty_str(data.get("poi_id"), f"{prefix}.poi_id"),
            name=_require_non_empty_str(data.get("name"), f"{prefix}.name"),
            x=_require_float(data.get("x"), f"{prefix}.x"),
            y=_require_float(data.get("y"), f"{prefix}.y"),
            yaw=_require_float(data.get("yaw", 0.0), f"{prefix}.yaw"),
            arrival_radius_m=_require_float(
                data.get("arrival_radius_m", DEFAULT_ARRIVAL_RADIUS_M),
                f"{prefix}.arrival_radius_m",
                min_value=0.05,
                max_value=20.0,
            ),
            frame_id=_require_non_empty_str(data.get("frame_id", DEFAULT_FRAME_ID), f"{prefix}.frame_id"),
            level=_require_non_empty_str(data.get("level", DEFAULT_LEVEL), f"{prefix}.level"),
        )
        obj.validate(prefix)
        return obj


@dataclass
class NavigationConstraints:
    """任务执行约束（第一阶段可全走默认，第二阶段无缝启用载重/地形/窄道预约）。"""

    payload_kg: float = 0.0
    max_speed_mps: Optional[float] = None
    blocked_edge_ids: list[str] = field(default_factory=list)
    avoid_terrains: list[TerrainType] = field(default_factory=list)
    suggested_edge_ids: list[str] = field(default_factory=list)
    reserved_edge_tokens: dict[str, str] = field(default_factory=dict)

    def validate(self, prefix: str = "constraints") -> None:
        _require_float(self.payload_kg, f"{prefix}.payload_kg", min_value=0.0, max_value=200.0)
        _require_optional_float(self.max_speed_mps, f"{prefix}.max_speed_mps", min_value=0.05, max_value=10.0)
        _require_str_list(self.blocked_edge_ids, f"{prefix}.blocked_edge_ids")
        if not isinstance(self.avoid_terrains, list):
            raise ValidationError(f"字段 '{prefix}.avoid_terrains' 必须为列表")
        for i, t in enumerate(self.avoid_terrains):
            _require_enum(t, TerrainType, f"{prefix}.avoid_terrains[{i}]")
        _require_str_list(self.suggested_edge_ids, f"{prefix}.suggested_edge_ids")
        if not isinstance(self.reserved_edge_tokens, dict):
            raise ValidationError(f"字段 '{prefix}.reserved_edge_tokens' 必须为字典 (edge_id -> token_id)")
        for k, v in self.reserved_edge_tokens.items():
            _require_non_empty_str(k, f"{prefix}.reserved_edge_tokens.key")
            _require_non_empty_str(v, f"{prefix}.reserved_edge_tokens[{k!r}]")

    def to_dict(self) -> dict[str, Any]:
        return {
            "payload_kg": float(self.payload_kg),
            "max_speed_mps": None if self.max_speed_mps is None else float(self.max_speed_mps),
            "blocked_edge_ids": list(self.blocked_edge_ids),
            "avoid_terrains": [
                t.value if isinstance(t, TerrainType) else TerrainType(t).value
                for t in self.avoid_terrains
            ],
            "suggested_edge_ids": list(self.suggested_edge_ids),
            "reserved_edge_tokens": dict(self.reserved_edge_tokens),
        }

    @classmethod
    def from_dict(cls, data: Optional[dict[str, Any]], prefix: str = "constraints") -> "NavigationConstraints":
        if data is None:
            return cls()
        if not isinstance(data, dict):
            raise ValidationError(f"字段 '{prefix}' 必须为对象 (dict)")
        raw_terrains = data.get("avoid_terrains", [])
        if not isinstance(raw_terrains, list):
            raise ValidationError(f"字段 '{prefix}.avoid_terrains' 必须为列表")
        obj = cls(
            payload_kg=_require_float(data.get("payload_kg", 0.0), f"{prefix}.payload_kg", min_value=0.0, max_value=200.0),
            max_speed_mps=_require_optional_float(data.get("max_speed_mps"), f"{prefix}.max_speed_mps", min_value=0.05, max_value=10.0),
            blocked_edge_ids=_require_str_list(data.get("blocked_edge_ids", []), f"{prefix}.blocked_edge_ids"),
            avoid_terrains=[_require_enum(t, TerrainType, f"{prefix}.avoid_terrains[{i}]") for i, t in enumerate(raw_terrains)],
            suggested_edge_ids=_require_str_list(data.get("suggested_edge_ids", []), f"{prefix}.suggested_edge_ids"),
            reserved_edge_tokens=dict(data.get("reserved_edge_tokens", {})),
        )
        obj.validate(prefix)
        return obj


@dataclass
class NavProgress:
    """导航执行进度反馈（参考 ROS 2 Nav2 NavigateToPose Feedback）。"""

    remaining_dist_m: Optional[float] = None
    eta_sec: Optional[float] = None
    current_edge_id: Optional[str] = None
    planned_edge_ids: list[str] = field(default_factory=list)

    def validate(self, prefix: str = "progress") -> None:
        _require_optional_float(self.remaining_dist_m, f"{prefix}.remaining_dist_m", min_value=0.0)
        _require_optional_float(self.eta_sec, f"{prefix}.eta_sec", min_value=0.0)
        _require_optional_str(self.current_edge_id, f"{prefix}.current_edge_id")
        _require_str_list(self.planned_edge_ids, f"{prefix}.planned_edge_ids")

    def to_dict(self) -> dict[str, Any]:
        return {
            "remaining_dist_m": None if self.remaining_dist_m is None else float(self.remaining_dist_m),
            "eta_sec": None if self.eta_sec is None else float(self.eta_sec),
            "current_edge_id": self.current_edge_id,
            "planned_edge_ids": list(self.planned_edge_ids),
        }

    @classmethod
    def from_dict(cls, data: Optional[dict[str, Any]], prefix: str = "progress") -> "NavProgress":
        if data is None:
            return cls()
        if not isinstance(data, dict):
            raise ValidationError(f"字段 '{prefix}' 必须为对象 (dict)")
        obj = cls(
            remaining_dist_m=_require_optional_float(data.get("remaining_dist_m"), f"{prefix}.remaining_dist_m", min_value=0.0),
            eta_sec=_require_optional_float(data.get("eta_sec"), f"{prefix}.eta_sec", min_value=0.0),
            current_edge_id=_require_optional_str(data.get("current_edge_id"), f"{prefix}.current_edge_id"),
            planned_edge_ids=_require_str_list(data.get("planned_edge_ids", []), f"{prefix}.planned_edge_ids"),
        )
        obj.validate(prefix)
        return obj


@dataclass
class SafetyState:
    """安全状态（参考 VDA 5050 safetyState）。"""

    estop: bool = False
    protective_stop: bool = False  # 传感器近距保护停车

    def validate(self, prefix: str = "safety") -> None:
        _require_bool(self.estop, f"{prefix}.estop")
        _require_bool(self.protective_stop, f"{prefix}.protective_stop")

    def to_dict(self) -> dict[str, Any]:
        return {
            "estop": self.estop,
            "protective_stop": self.protective_stop,
        }

    @classmethod
    def from_dict(cls, data: Optional[dict[str, Any]], prefix: str = "safety") -> "SafetyState":
        if data is None:
            return cls()
        if not isinstance(data, dict):
            raise ValidationError(f"字段 '{prefix}' 必须为对象 (dict)")
        obj = cls(
            estop=_require_bool(data.get("estop", False), f"{prefix}.estop"),
            protective_stop=_require_bool(data.get("protective_stop", False), f"{prefix}.protective_stop"),
        )
        obj.validate(prefix)
        return obj


@dataclass
class PowerState:
    """电池与电源状态（参考 VDA 5050 v3 powerSupply）。"""

    battery_pct: float = 100.0
    charging: bool = False
    voltage_v: Optional[float] = None

    def validate(self, prefix: str = "power") -> None:
        _require_float(self.battery_pct, f"{prefix}.battery_pct", min_value=0.0, max_value=100.0)
        _require_bool(self.charging, f"{prefix}.charging")
        _require_optional_float(self.voltage_v, f"{prefix}.voltage_v", min_value=0.0, max_value=200.0)

    def to_dict(self) -> dict[str, Any]:
        return {
            "battery_pct": float(self.battery_pct),
            "charging": self.charging,
            "voltage_v": None if self.voltage_v is None else float(self.voltage_v),
        }

    @classmethod
    def from_dict(cls, data: dict[str, Any], prefix: str = "power") -> "PowerState":
        if not isinstance(data, dict):
            raise ValidationError(f"字段 '{prefix}' 必须为对象 (dict)")
        obj = cls(
            battery_pct=_require_float(data.get("battery_pct", 100.0), f"{prefix}.battery_pct", min_value=0.0, max_value=100.0),
            charging=_require_bool(data.get("charging", False), f"{prefix}.charging"),
            voltage_v=_require_optional_float(data.get("voltage_v"), f"{prefix}.voltage_v", min_value=0.0, max_value=200.0),
        )
        obj.validate(prefix)
        return obj


@dataclass
class FaultInfo:
    """机器人硬件/控制层故障信息。"""

    has_fault: bool = False
    severity: FaultSeverity = FaultSeverity.NONE
    fault_code: str = "NONE"
    detail: str = ""
    recoverable: bool = True

    def validate(self, prefix: str = "fault") -> None:
        _require_bool(self.has_fault, f"{prefix}.has_fault")
        sev = _require_enum(self.severity, FaultSeverity, f"{prefix}.severity")
        _require_non_empty_str(self.fault_code, f"{prefix}.fault_code")
        _require_str(self.detail, f"{prefix}.detail")
        _require_bool(self.recoverable, f"{prefix}.recoverable")
        if self.has_fault and sev == FaultSeverity.NONE:
            raise ValidationError(f"'{prefix}.has_fault' 为 True 时，severity 不能为 'NONE'")
        if not self.has_fault and sev != FaultSeverity.NONE:
            raise ValidationError(f"'{prefix}.has_fault' 为 False 时，severity 必须为 'NONE'")

    def to_dict(self) -> dict[str, Any]:
        sev = self.severity if isinstance(self.severity, FaultSeverity) else FaultSeverity(self.severity)
        return {
            "has_fault": self.has_fault,
            "severity": sev.value,
            "fault_code": self.fault_code,
            "detail": self.detail,
            "recoverable": self.recoverable,
        }

    @classmethod
    def from_dict(cls, data: Optional[dict[str, Any]], prefix: str = "fault") -> "FaultInfo":
        if data is None:
            return cls()
        if not isinstance(data, dict):
            raise ValidationError(f"字段 '{prefix}' 必须为对象 (dict)")
        obj = cls(
            has_fault=_require_bool(data.get("has_fault", False), f"{prefix}.has_fault"),
            severity=_require_enum(data.get("severity", FaultSeverity.NONE), FaultSeverity, f"{prefix}.severity"),
            fault_code=_require_non_empty_str(data.get("fault_code", "NONE"), f"{prefix}.fault_code"),
            detail=_require_str(data.get("detail", ""), f"{prefix}.detail"),
            recoverable=_require_bool(data.get("recoverable", True), f"{prefix}.recoverable"),
        )
        obj.validate(prefix)
        return obj


# ---------------------------------------------------------------------------
# 七大标准顶层消息
# ---------------------------------------------------------------------------

@dataclass
class DispatchCommand:
    """【接口 1：调度 -> 导航】任务下发与即时控制指令。

    规则：
    - action == NAVIGATE_TO 时，target 与 leg_type 为必填项。
    - action 为 PAUSE / RESUME / CANCEL 时，target 可为 None，task_id 指定要控制的任务。
    - command_id 全局唯一；下层收到重复 command_id 必须幂等忽略并返回 DUPLICATE_IGNORED。
    """

    robot_id: str
    command_id: str
    task_id: str
    action: CommandAction
    timestamp: float
    header_id: int = 0
    task_update_id: int = 0
    order_id: Optional[str] = None
    leg_type: Optional[LegType] = None
    target: Optional[TargetPoint] = None
    constraints: NavigationConstraints = field(default_factory=NavigationConstraints)
    schema_version: str = SCHEMA_VERSION
    msg_type: MessageType = MessageType.DISPATCH_COMMAND

    def validate(self) -> None:
        _check_envelope(self.schema_version, self.msg_type, MessageType.DISPATCH_COMMAND, self.header_id, self.timestamp)
        _require_non_empty_str(self.robot_id, "robot_id")
        _require_non_empty_str(self.command_id, "command_id")
        _require_non_empty_str(self.task_id, "task_id")
        _require_int(self.task_update_id, "task_update_id", min_value=0)
        _require_optional_str(self.order_id, "order_id")
        action = _require_enum(self.action, CommandAction, "action")
        if self.leg_type is not None:
            _require_enum(self.leg_type, LegType, "leg_type")
        if action == CommandAction.NAVIGATE_TO:
            if self.target is None:
                raise ValidationError("action 为 'NAVIGATE_TO' 时，target 不能为空")
            if self.leg_type is None:
                raise ValidationError("action 为 'NAVIGATE_TO' 时，leg_type 不能为空")
        if self.target is not None:
            self.target.validate("target")
        self.constraints.validate("constraints")

    def to_dict(self) -> dict[str, Any]:
        self.validate()
        action = self.action if isinstance(self.action, CommandAction) else CommandAction(self.action)
        leg = None if self.leg_type is None else (
            self.leg_type.value if isinstance(self.leg_type, LegType) else LegType(self.leg_type).value
        )
        return {
            "schema_version": self.schema_version,
            "msg_type": MessageType.DISPATCH_COMMAND.value,
            "header_id": self.header_id,
            "timestamp": float(self.timestamp),
            "robot_id": self.robot_id,
            "command_id": self.command_id,
            "task_id": self.task_id,
            "task_update_id": self.task_update_id,
            "order_id": self.order_id,
            "action": action.value,
            "leg_type": leg,
            "target": None if self.target is None else self.target.to_dict(),
            "constraints": self.constraints.to_dict(),
        }

    def to_json(self, indent: Optional[int] = None) -> str:
        return json.dumps(self.to_dict(), ensure_ascii=False, indent=indent)

    @classmethod
    def from_dict(cls, data: dict[str, Any]) -> "DispatchCommand":
        if not isinstance(data, dict):
            raise ValidationError("DispatchCommand 必须为 JSON 对象")
        raw_target = data.get("target")
        raw_leg = data.get("leg_type")
        obj = cls(
            schema_version=data.get("schema_version", SCHEMA_VERSION),
            msg_type=_require_enum(data.get("msg_type", MessageType.DISPATCH_COMMAND), MessageType, "msg_type"),
            header_id=_require_int(data.get("header_id", 0), "header_id", min_value=0),
            timestamp=_require_float(data.get("timestamp"), "timestamp", min_value=0.0),
            robot_id=_require_non_empty_str(data.get("robot_id"), "robot_id"),
            command_id=_require_non_empty_str(data.get("command_id"), "command_id"),
            task_id=_require_non_empty_str(data.get("task_id"), "task_id"),
            task_update_id=_require_int(data.get("task_update_id", 0), "task_update_id", min_value=0),
            order_id=_require_optional_str(data.get("order_id"), "order_id"),
            action=_require_enum(data.get("action"), CommandAction, "action"),
            leg_type=None if raw_leg is None else _require_enum(raw_leg, LegType, "leg_type"),
            target=None if raw_target is None else TargetPoint.from_dict(raw_target, "target"),
            constraints=NavigationConstraints.from_dict(data.get("constraints"), "constraints"),
        )
        obj.validate()
        return obj

    @classmethod
    def from_json(cls, text: str) -> "DispatchCommand":
        return cls.from_dict(json.loads(text))


@dataclass
class CommandAck:
    """【接口 1b：导航 -> 调度】指令即时回执（确认已受理、已拒绝或幂等去重）。"""

    robot_id: str
    command_id: str
    task_id: str
    ack_status: AckStatus
    timestamp: float
    header_id: int = 0
    reason_code: ReasonCode = ReasonCode.NONE
    message: str = ""
    schema_version: str = SCHEMA_VERSION
    msg_type: MessageType = MessageType.COMMAND_ACK

    def validate(self) -> None:
        _check_envelope(self.schema_version, self.msg_type, MessageType.COMMAND_ACK, self.header_id, self.timestamp)
        _require_non_empty_str(self.robot_id, "robot_id")
        _require_non_empty_str(self.command_id, "command_id")
        _require_non_empty_str(self.task_id, "task_id")
        status = _require_enum(self.ack_status, AckStatus, "ack_status")
        reason = _require_enum(self.reason_code, ReasonCode, "reason_code")
        _require_str(self.message, "message")
        if status == AckStatus.REJECTED and reason == ReasonCode.NONE:
            raise ValidationError("ack_status 为 'REJECTED' 时，reason_code 不能为 'NONE'")

    def to_dict(self) -> dict[str, Any]:
        self.validate()
        status = self.ack_status if isinstance(self.ack_status, AckStatus) else AckStatus(self.ack_status)
        reason = self.reason_code if isinstance(self.reason_code, ReasonCode) else ReasonCode(self.reason_code)
        return {
            "schema_version": self.schema_version,
            "msg_type": MessageType.COMMAND_ACK.value,
            "header_id": self.header_id,
            "timestamp": float(self.timestamp),
            "robot_id": self.robot_id,
            "command_id": self.command_id,
            "task_id": self.task_id,
            "ack_status": status.value,
            "reason_code": reason.value,
            "message": self.message,
        }

    def to_json(self, indent: Optional[int] = None) -> str:
        return json.dumps(self.to_dict(), ensure_ascii=False, indent=indent)

    @classmethod
    def from_dict(cls, data: dict[str, Any]) -> "CommandAck":
        if not isinstance(data, dict):
            raise ValidationError("CommandAck 必须为 JSON 对象")
        obj = cls(
            schema_version=data.get("schema_version", SCHEMA_VERSION),
            msg_type=_require_enum(data.get("msg_type", MessageType.COMMAND_ACK), MessageType, "msg_type"),
            header_id=_require_int(data.get("header_id", 0), "header_id", min_value=0),
            timestamp=_require_float(data.get("timestamp"), "timestamp", min_value=0.0),
            robot_id=_require_non_empty_str(data.get("robot_id"), "robot_id"),
            command_id=_require_non_empty_str(data.get("command_id"), "command_id"),
            task_id=_require_non_empty_str(data.get("task_id"), "task_id"),
            ack_status=_require_enum(data.get("ack_status"), AckStatus, "ack_status"),
            reason_code=_require_enum(data.get("reason_code", ReasonCode.NONE), ReasonCode, "reason_code"),
            message=_require_str(data.get("message", ""), "message"),
        )
        obj.validate()
        return obj

    @classmethod
    def from_json(cls, text: str) -> "CommandAck":
        return cls.from_dict(json.loads(text))


@dataclass
class NavStatus:
    """【接口 2：导航 -> 调度】导航任务执行反馈与异常上报。

    建议以 2~5 Hz 周期上报，并在 state 变化时立即上报一次。
    """

    robot_id: str
    state: NavState
    pose: Pose2D
    timestamp: float
    header_id: int = 0
    task_id: Optional[str] = None
    task_update_id: int = 0
    order_id: Optional[str] = None
    reason_code: ReasonCode = ReasonCode.NONE
    message: str = ""
    progress: NavProgress = field(default_factory=NavProgress)
    blocked_edge_id: Optional[str] = None
    last_completed_task_id: Optional[str] = None  # 断网恢复后用于双方日志核对
    schema_version: str = SCHEMA_VERSION
    msg_type: MessageType = MessageType.NAV_STATUS

    def validate(self) -> None:
        _check_envelope(self.schema_version, self.msg_type, MessageType.NAV_STATUS, self.header_id, self.timestamp)
        _require_non_empty_str(self.robot_id, "robot_id")
        state = _require_enum(self.state, NavState, "state")
        self.pose.validate("pose")
        _require_optional_str(self.task_id, "task_id")
        _require_int(self.task_update_id, "task_update_id", min_value=0)
        _require_optional_str(self.order_id, "order_id")
        reason = _require_enum(self.reason_code, ReasonCode, "reason_code")
        _require_str(self.message, "message")
        self.progress.validate("progress")
        _require_optional_str(self.blocked_edge_id, "blocked_edge_id")
        _require_optional_str(self.last_completed_task_id, "last_completed_task_id")

        if state in (NavState.RUNNING, NavState.PAUSED, NavState.ARRIVED, NavState.BLOCKED, NavState.FAILED, NavState.CANCELED):
            if self.task_id is None:
                raise ValidationError(f"state 为 {state.value!r} 时，task_id 不能为空")
        if state == NavState.FAILED and reason == ReasonCode.NONE:
            raise ValidationError("state 为 'FAILED' 时，必须提供具体的 reason_code（不能为 'NONE'）")

    def to_dict(self) -> dict[str, Any]:
        self.validate()
        state = self.state if isinstance(self.state, NavState) else NavState(self.state)
        reason = self.reason_code if isinstance(self.reason_code, ReasonCode) else ReasonCode(self.reason_code)
        return {
            "schema_version": self.schema_version,
            "msg_type": MessageType.NAV_STATUS.value,
            "header_id": self.header_id,
            "timestamp": float(self.timestamp),
            "robot_id": self.robot_id,
            "task_id": self.task_id,
            "task_update_id": self.task_update_id,
            "order_id": self.order_id,
            "state": state.value,
            "reason_code": reason.value,
            "message": self.message,
            "pose": self.pose.to_dict(),
            "progress": self.progress.to_dict(),
            "blocked_edge_id": self.blocked_edge_id,
            "last_completed_task_id": self.last_completed_task_id,
        }

    def to_json(self, indent: Optional[int] = None) -> str:
        return json.dumps(self.to_dict(), ensure_ascii=False, indent=indent)

    @classmethod
    def from_dict(cls, data: dict[str, Any]) -> "NavStatus":
        if not isinstance(data, dict):
            raise ValidationError("NavStatus 必须为 JSON 对象")
        obj = cls(
            schema_version=data.get("schema_version", SCHEMA_VERSION),
            msg_type=_require_enum(data.get("msg_type", MessageType.NAV_STATUS), MessageType, "msg_type"),
            header_id=_require_int(data.get("header_id", 0), "header_id", min_value=0),
            timestamp=_require_float(data.get("timestamp"), "timestamp", min_value=0.0),
            robot_id=_require_non_empty_str(data.get("robot_id"), "robot_id"),
            task_id=_require_optional_str(data.get("task_id"), "task_id"),
            task_update_id=_require_int(data.get("task_update_id", 0), "task_update_id", min_value=0),
            order_id=_require_optional_str(data.get("order_id"), "order_id"),
            state=_require_enum(data.get("state"), NavState, "state"),
            reason_code=_require_enum(data.get("reason_code", ReasonCode.NONE), ReasonCode, "reason_code"),
            message=_require_str(data.get("message", ""), "message"),
            pose=Pose2D.from_dict(data.get("pose"), "pose"),
            progress=NavProgress.from_dict(data.get("progress"), "progress"),
            blocked_edge_id=_require_optional_str(data.get("blocked_edge_id"), "blocked_edge_id"),
            last_completed_task_id=_require_optional_str(data.get("last_completed_task_id"), "last_completed_task_id"),
        )
        obj.validate()
        return obj

    @classmethod
    def from_json(cls, text: str) -> "NavStatus":
        return cls.from_dict(json.loads(text))


@dataclass
class RobotTelemetry:
    """【接口 3：运控 -> 调度 & 导航】机器本体状态与心跳遥测。

    建议以 2~10 Hz 稳定广播，即使机器人静止也要持续发送，用于调度层断网看门狗判定。
    """

    robot_id: str
    pose: Pose2D
    velocity: Velocity2D
    motion_mode: MotionMode
    power: PowerState
    timestamp: float
    header_id: int = 0
    safety: SafetyState = field(default_factory=SafetyState)
    fault: FaultInfo = field(default_factory=FaultInfo)
    chassis_type: str = "wheel_legged"  # 区分 wheel_legged / ackermann / diff_drive
    compartment_state: CompartmentState = CompartmentState.UNKNOWN  # 第二阶段预留：配送仓状态
    schema_version: str = SCHEMA_VERSION
    msg_type: MessageType = MessageType.ROBOT_TELEMETRY

    def validate(self) -> None:
        _check_envelope(self.schema_version, self.msg_type, MessageType.ROBOT_TELEMETRY, self.header_id, self.timestamp)
        _require_non_empty_str(self.robot_id, "robot_id")
        self.pose.validate("pose")
        self.velocity.validate("velocity")
        _require_enum(self.motion_mode, MotionMode, "motion_mode")
        self.power.validate("power")
        self.safety.validate("safety")
        self.fault.validate("fault")
        _require_non_empty_str(self.chassis_type, "chassis_type")
        _require_enum(self.compartment_state, CompartmentState, "compartment_state")

    def to_dict(self) -> dict[str, Any]:
        self.validate()
        mode = self.motion_mode if isinstance(self.motion_mode, MotionMode) else MotionMode(self.motion_mode)
        comp = self.compartment_state if isinstance(self.compartment_state, CompartmentState) else CompartmentState(self.compartment_state)
        return {
            "schema_version": self.schema_version,
            "msg_type": MessageType.ROBOT_TELEMETRY.value,
            "header_id": self.header_id,
            "timestamp": float(self.timestamp),
            "robot_id": self.robot_id,
            "chassis_type": self.chassis_type,
            "pose": self.pose.to_dict(),
            "velocity": self.velocity.to_dict(),
            "motion_mode": mode.value,
            "power": self.power.to_dict(),
            "safety": self.safety.to_dict(),
            "fault": self.fault.to_dict(),
            "compartment_state": comp.value,
        }

    def to_json(self, indent: Optional[int] = None) -> str:
        return json.dumps(self.to_dict(), ensure_ascii=False, indent=indent)

    @classmethod
    def from_dict(cls, data: dict[str, Any]) -> "RobotTelemetry":
        if not isinstance(data, dict):
            raise ValidationError("RobotTelemetry 必须为 JSON 对象")
        # 进程内构造器允许便捷赋默认值，来自网络的帧必须携带关键观测。
        # 否则缺失遥测会被误判成满电、未急停、无故障，甚至触发故障车恢复。
        for group, keys in (
            ("velocity", ("vx_mps", "wz_radps")),
            ("power", ("battery_pct", "charging")),
            ("safety", ("estop", "protective_stop")),
            ("fault", ("has_fault", "severity")),
        ):
            value = data.get(group)
            if not isinstance(value, dict) or any(key not in value for key in keys):
                raise ValidationError(f"RobotTelemetry 缺少 {group} 的关键观测值：{', '.join(keys)}")
        obj = cls(
            schema_version=data.get("schema_version", SCHEMA_VERSION),
            msg_type=_require_enum(data.get("msg_type", MessageType.ROBOT_TELEMETRY), MessageType, "msg_type"),
            header_id=_require_int(data.get("header_id", 0), "header_id", min_value=0),
            timestamp=_require_float(data.get("timestamp"), "timestamp", min_value=0.0),
            robot_id=_require_non_empty_str(data.get("robot_id"), "robot_id"),
            chassis_type=_require_non_empty_str(data.get("chassis_type", "wheel_legged"), "chassis_type"),
            pose=Pose2D.from_dict(data.get("pose"), "pose"),
            velocity=Velocity2D.from_dict(data["velocity"], "velocity"),
            motion_mode=_require_enum(data.get("motion_mode"), MotionMode, "motion_mode"),
            power=PowerState.from_dict(data["power"], "power"),
            safety=SafetyState.from_dict(data["safety"], "safety"),
            fault=FaultInfo.from_dict(data["fault"], "fault"),
            compartment_state=_require_enum(
                data.get("compartment_state", CompartmentState.UNKNOWN),
                CompartmentState,
                "compartment_state",
            ),
        )
        obj.validate()
        return obj

    @classmethod
    def from_json(cls, text: str) -> "RobotTelemetry":
        return cls.from_dict(json.loads(text))


@dataclass
class MapUpdateEvent:
    """【接口 4：调度 <-> 导航】运行期动态路网更新（封路 / 解封 / 临时限速）。"""

    event_id: str
    map_id: str
    edge_id: str
    action: MapUpdateAction
    timestamp: float
    header_id: int = 0
    speed_limit_mps: Optional[float] = None
    reason: str = ""
    reported_by: str = "dispatch"
    schema_version: str = SCHEMA_VERSION
    msg_type: MessageType = MessageType.MAP_UPDATE

    def validate(self) -> None:
        _check_envelope(self.schema_version, self.msg_type, MessageType.MAP_UPDATE, self.header_id, self.timestamp)
        _require_non_empty_str(self.event_id, "event_id")
        _require_non_empty_str(self.map_id, "map_id")
        _require_non_empty_str(self.edge_id, "edge_id")
        act = _require_enum(self.action, MapUpdateAction, "action")
        _require_optional_float(self.speed_limit_mps, "speed_limit_mps", min_value=0.05, max_value=10.0)
        if act == MapUpdateAction.SET_SPEED_LIMIT and self.speed_limit_mps is None:
            raise ValidationError("action 为 'SET_SPEED_LIMIT' 时，speed_limit_mps 不能为空")
        _require_str(self.reason, "reason")
        _require_non_empty_str(self.reported_by, "reported_by")

    def to_dict(self) -> dict[str, Any]:
        self.validate()
        act = self.action if isinstance(self.action, MapUpdateAction) else MapUpdateAction(self.action)
        return {
            "schema_version": self.schema_version,
            "msg_type": MessageType.MAP_UPDATE.value,
            "header_id": self.header_id,
            "timestamp": float(self.timestamp),
            "event_id": self.event_id,
            "map_id": self.map_id,
            "edge_id": self.edge_id,
            "action": act.value,
            "speed_limit_mps": None if self.speed_limit_mps is None else float(self.speed_limit_mps),
            "reason": self.reason,
            "reported_by": self.reported_by,
        }

    def to_json(self, indent: Optional[int] = None) -> str:
        return json.dumps(self.to_dict(), ensure_ascii=False, indent=indent)

    @classmethod
    def from_dict(cls, data: dict[str, Any]) -> "MapUpdateEvent":
        if not isinstance(data, dict):
            raise ValidationError("MapUpdateEvent 必须为 JSON 对象")
        obj = cls(
            schema_version=data.get("schema_version", SCHEMA_VERSION),
            msg_type=_require_enum(data.get("msg_type", MessageType.MAP_UPDATE), MessageType, "msg_type"),
            header_id=_require_int(data.get("header_id", 0), "header_id", min_value=0),
            timestamp=_require_float(data.get("timestamp"), "timestamp", min_value=0.0),
            event_id=_require_non_empty_str(data.get("event_id"), "event_id"),
            map_id=_require_non_empty_str(data.get("map_id"), "map_id"),
            edge_id=_require_non_empty_str(data.get("edge_id"), "edge_id"),
            action=_require_enum(data.get("action"), MapUpdateAction, "action"),
            speed_limit_mps=_require_optional_float(data.get("speed_limit_mps"), "speed_limit_mps", min_value=0.05, max_value=10.0),
            reason=_require_str(data.get("reason", ""), "reason"),
            reported_by=_require_non_empty_str(data.get("reported_by", "dispatch"), "reported_by"),
        )
        obj.validate()
        return obj

    @classmethod
    def from_json(cls, text: str) -> "MapUpdateEvent":
        return cls.from_dict(json.loads(text))


@dataclass
class OutdoorToIndoorHandoff:
    """【接口 5（预留）：室外到室内交接】对齐 README 中楼门位置、地图切换结果与定位状态。"""

    robot_id: str
    poi_id: str
    door_pose: Pose2D
    handoff_state: HandoffState
    map_switch_ok: bool
    localization_ok: bool
    timestamp: float
    header_id: int = 0
    order_id: Optional[str] = None
    indoor_map_id: Optional[str] = None
    message: str = ""
    schema_version: str = SCHEMA_VERSION
    msg_type: MessageType = MessageType.OUTDOOR_TO_INDOOR_HANDOFF

    def validate(self) -> None:
        _check_envelope(
            self.schema_version, self.msg_type, MessageType.OUTDOOR_TO_INDOOR_HANDOFF, self.header_id, self.timestamp
        )
        _require_non_empty_str(self.robot_id, "robot_id")
        _require_non_empty_str(self.poi_id, "poi_id")
        self.door_pose.validate("door_pose")
        _require_enum(self.handoff_state, HandoffState, "handoff_state")
        _require_bool(self.map_switch_ok, "map_switch_ok")
        _require_bool(self.localization_ok, "localization_ok")
        _require_optional_str(self.order_id, "order_id")
        _require_optional_str(self.indoor_map_id, "indoor_map_id")
        _require_str(self.message, "message")

    def to_dict(self) -> dict[str, Any]:
        self.validate()
        st = self.handoff_state if isinstance(self.handoff_state, HandoffState) else HandoffState(self.handoff_state)
        return {
            "schema_version": self.schema_version,
            "msg_type": MessageType.OUTDOOR_TO_INDOOR_HANDOFF.value,
            "header_id": self.header_id,
            "timestamp": float(self.timestamp),
            "robot_id": self.robot_id,
            "order_id": self.order_id,
            "poi_id": self.poi_id,
            "door_pose": self.door_pose.to_dict(),
            "indoor_map_id": self.indoor_map_id,
            "handoff_state": st.value,
            "map_switch_ok": self.map_switch_ok,
            "localization_ok": self.localization_ok,
            "message": self.message,
        }

    def to_json(self, indent: Optional[int] = None) -> str:
        return json.dumps(self.to_dict(), ensure_ascii=False, indent=indent)

    @classmethod
    def from_dict(cls, data: dict[str, Any]) -> "OutdoorToIndoorHandoff":
        if not isinstance(data, dict):
            raise ValidationError("OutdoorToIndoorHandoff 必须为 JSON 对象")
        obj = cls(
            schema_version=data.get("schema_version", SCHEMA_VERSION),
            msg_type=_require_enum(
                data.get("msg_type", MessageType.OUTDOOR_TO_INDOOR_HANDOFF), MessageType, "msg_type"
            ),
            header_id=_require_int(data.get("header_id", 0), "header_id", min_value=0),
            timestamp=_require_float(data.get("timestamp"), "timestamp", min_value=0.0),
            robot_id=_require_non_empty_str(data.get("robot_id"), "robot_id"),
            order_id=_require_optional_str(data.get("order_id"), "order_id"),
            poi_id=_require_non_empty_str(data.get("poi_id"), "poi_id"),
            door_pose=Pose2D.from_dict(data.get("door_pose"), "door_pose"),
            indoor_map_id=_require_optional_str(data.get("indoor_map_id"), "indoor_map_id"),
            handoff_state=_require_enum(data.get("handoff_state"), HandoffState, "handoff_state"),
            map_switch_ok=_require_bool(data.get("map_switch_ok", False), "map_switch_ok"),
            localization_ok=_require_bool(data.get("localization_ok", False), "localization_ok"),
            message=_require_str(data.get("message", ""), "message"),
        )
        obj.validate()
        return obj

    @classmethod
    def from_json(cls, text: str) -> "OutdoorToIndoorHandoff":
        return cls.from_dict(json.loads(text))


@dataclass
class ReplayFrame:
    """【接口 6：2D/3D 统一轨迹回放帧】供 MuJoCo 三维场景与 2D 动画回放同一批位置数据。"""

    sim_time_sec: float
    robot_id: str
    x: float
    y: float
    yaw: float
    nav_state: NavState
    motion_mode: MotionMode
    battery_pct: float
    order_id: Optional[str] = None
    leg_type: Optional[LegType] = None
    carrying_cargo: bool = False
    schema_version: str = SCHEMA_VERSION
    msg_type: MessageType = MessageType.REPLAY_FRAME

    def validate(self) -> None:
        if self.schema_version != SCHEMA_VERSION:
            raise ValidationError(f"schema_version 不匹配: {self.schema_version!r}")
        _require_enum(self.msg_type, MessageType, "msg_type")
        _require_float(self.sim_time_sec, "sim_time_sec", min_value=0.0)
        _require_non_empty_str(self.robot_id, "robot_id")
        _require_float(self.x, "x")
        _require_float(self.y, "y")
        _require_float(self.yaw, "yaw")
        _require_enum(self.nav_state, NavState, "nav_state")
        _require_enum(self.motion_mode, MotionMode, "motion_mode")
        _require_float(self.battery_pct, "battery_pct", min_value=0.0, max_value=100.0)
        _require_optional_str(self.order_id, "order_id")
        if self.leg_type is not None:
            _require_enum(self.leg_type, LegType, "leg_type")
        _require_bool(self.carrying_cargo, "carrying_cargo")

    def to_dict(self) -> dict[str, Any]:
        self.validate()
        ns = self.nav_state if isinstance(self.nav_state, NavState) else NavState(self.nav_state)
        mm = self.motion_mode if isinstance(self.motion_mode, MotionMode) else MotionMode(self.motion_mode)
        lt = None if self.leg_type is None else (
            self.leg_type.value if isinstance(self.leg_type, LegType) else LegType(self.leg_type).value
        )
        return {
            "schema_version": self.schema_version,
            "msg_type": MessageType.REPLAY_FRAME.value,
            "sim_time_sec": float(self.sim_time_sec),
            "robot_id": self.robot_id,
            "x": float(self.x),
            "y": float(self.y),
            "yaw": float(self.yaw),
            "nav_state": ns.value,
            "motion_mode": mm.value,
            "battery_pct": float(self.battery_pct),
            "order_id": self.order_id,
            "leg_type": lt,
            "carrying_cargo": self.carrying_cargo,
        }

    def to_json(self, indent: Optional[int] = None) -> str:
        return json.dumps(self.to_dict(), ensure_ascii=False, indent=indent)

    @classmethod
    def from_dict(cls, data: dict[str, Any]) -> "ReplayFrame":
        if not isinstance(data, dict):
            raise ValidationError("ReplayFrame 必须为 JSON 对象")
        raw_leg = data.get("leg_type")
        obj = cls(
            schema_version=data.get("schema_version", SCHEMA_VERSION),
            msg_type=_require_enum(data.get("msg_type", MessageType.REPLAY_FRAME), MessageType, "msg_type"),
            sim_time_sec=_require_float(data.get("sim_time_sec"), "sim_time_sec", min_value=0.0),
            robot_id=_require_non_empty_str(data.get("robot_id"), "robot_id"),
            x=_require_float(data.get("x"), "x"),
            y=_require_float(data.get("y"), "y"),
            yaw=_require_float(data.get("yaw", 0.0), "yaw"),
            nav_state=_require_enum(data.get("nav_state"), NavState, "nav_state"),
            motion_mode=_require_enum(data.get("motion_mode"), MotionMode, "motion_mode"),
            battery_pct=_require_float(data.get("battery_pct", 100.0), "battery_pct", min_value=0.0, max_value=100.0),
            order_id=_require_optional_str(data.get("order_id"), "order_id"),
            leg_type=None if raw_leg is None else _require_enum(raw_leg, LegType, "leg_type"),
            carrying_cargo=_require_bool(data.get("carrying_cargo", False), "carrying_cargo"),
        )
        obj.validate()
        return obj

    @classmethod
    def from_json(cls, text: str) -> "ReplayFrame":
        return cls.from_dict(json.loads(text))


StepReachMessage = (
    DispatchCommand
    | CommandAck
    | NavStatus
    | RobotTelemetry
    | MapUpdateEvent
    | OutdoorToIndoorHandoff
    | ReplayFrame
)

_MESSAGE_REGISTRY: dict[MessageType, type] = {
    MessageType.DISPATCH_COMMAND: DispatchCommand,
    MessageType.COMMAND_ACK: CommandAck,
    MessageType.NAV_STATUS: NavStatus,
    MessageType.ROBOT_TELEMETRY: RobotTelemetry,
    MessageType.MAP_UPDATE: MapUpdateEvent,
    MessageType.OUTDOOR_TO_INDOOR_HANDOFF: OutdoorToIndoorHandoff,
    MessageType.REPLAY_FRAME: ReplayFrame,
}


def parse_message(raw: str | dict[str, Any]) -> StepReachMessage:
    """根据 msg_type 自动解析并严格校验任意 StepReach JSON/dict 消息。"""
    data = json.loads(raw) if isinstance(raw, str) else raw
    if not isinstance(data, dict):
        raise ValidationError("消息必须是 JSON 对象 (dict)")
    mtype = _require_enum(data.get("msg_type"), MessageType, "msg_type")
    cls = _MESSAGE_REGISTRY[mtype]
    return cls.from_dict(data)
