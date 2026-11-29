"""自动导出标准 JSON Schema (Draft 2020-12) 文件。

方便使用任意语言（Python / C++ / TypeScript / ROS 2）或 VS Code 的队友
直接进行编辑期补全与自动化 JSON 格式校验。
"""
from __future__ import annotations

import json
from pathlib import Path
from typing import Any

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
    PoiType,
    ReasonCode,
    TerrainType,
)
from .version import SCHEMA_VERSION

SCHEMA_DRAFT = "https://json-schema.org/draft/2020-12/schema"


def _enum_vals(enum_cls: type) -> list[str]:
    return [e.value for e in enum_cls]  # type: ignore[attr-defined]


def _nullable(schema: dict[str, Any]) -> dict[str, Any]:
    return {"anyOf": [schema, {"type": "null"}]}


def _pose_schema() -> dict[str, Any]:
    return {
        "type": "object",
        "required": ["x", "y", "yaw", "frame_id", "level"],
        "additionalProperties": False,
        "properties": {
            "x": {"type": "number", "description": "东向坐标 (m)"},
            "y": {"type": "number", "description": "北向坐标 (m)"},
            "yaw": {"type": "number", "description": "航向角，东向为 0、逆时针为正 (rad)"},
            "frame_id": {"type": "string", "minLength": 1, "default": "map"},
            "level": {"type": "string", "minLength": 1, "default": "outdoor_ground"},
        },
    }


def _target_schema() -> dict[str, Any]:
    return {
        "type": "object",
        "required": ["poi_id", "name", "x", "y", "yaw", "arrival_radius_m", "frame_id", "level"],
        "additionalProperties": False,
        "properties": {
            "poi_id": {"type": "string", "minLength": 1},
            "name": {"type": "string", "minLength": 1},
            "x": {"type": "number"},
            "y": {"type": "number"},
            "yaw": {"type": "number"},
            "arrival_radius_m": {"type": "number", "minimum": 0.05, "maximum": 20.0},
            "frame_id": {"type": "string", "minLength": 1},
            "level": {"type": "string", "minLength": 1},
        },
    }


def _envelope_props(msg_type: MessageType) -> dict[str, Any]:
    return {
        "schema_version": {"const": SCHEMA_VERSION},
        "msg_type": {"const": msg_type.value},
        "header_id": {"type": "integer", "minimum": 0},
        "timestamp": {"type": "number", "minimum": 0},
    }


def build_all_schemas() -> dict[str, dict[str, Any]]:
    """构造全部 8 份标准 JSON Schema 字典。"""
    return {
        "dispatch_command.schema.json": {
            "$schema": SCHEMA_DRAFT,
            "title": "StepReach DispatchCommand (调度 -> 导航)",
            "type": "object",
            "required": [
                "schema_version", "msg_type", "header_id", "timestamp",
                "robot_id", "command_id", "task_id", "task_update_id", "action",
            ],
            "additionalProperties": False,
            "properties": {
                **_envelope_props(MessageType.DISPATCH_COMMAND),
                "robot_id": {"type": "string", "minLength": 1},
                "command_id": {"type": "string", "minLength": 1, "description": "幂等去重唯一指令号"},
                "task_id": {"type": "string", "minLength": 1, "description": "当前原子移动段任务号"},
                "task_update_id": {"type": "integer", "minimum": 0},
                "order_id": _nullable({"type": "string", "minLength": 1}),
                "action": {"type": "string", "enum": _enum_vals(CommandAction)},
                "leg_type": _nullable({"type": "string", "enum": _enum_vals(LegType)}),
                "target": _nullable(_target_schema()),
                "constraints": {
                    "type": "object",
                    "additionalProperties": False,
                    "properties": {
                        "payload_kg": {"type": "number", "minimum": 0, "maximum": 200},
                        "max_speed_mps": _nullable({"type": "number", "minimum": 0.05, "maximum": 10.0}),
                        "blocked_edge_ids": {"type": "array", "items": {"type": "string", "minLength": 1}},
                        "avoid_terrains": {"type": "array", "items": {"type": "string", "enum": _enum_vals(TerrainType)}},
                        "suggested_edge_ids": {"type": "array", "items": {"type": "string", "minLength": 1}},
                        "reserved_edge_tokens": {"type": "object", "additionalProperties": {"type": "string", "minLength": 1}},
                    },
                },
            },
        },
        "command_ack.schema.json": {
            "$schema": SCHEMA_DRAFT,
            "title": "StepReach CommandAck (导航 -> 调度 指令回执)",
            "type": "object",
            "required": [
                "schema_version", "msg_type", "header_id", "timestamp",
                "robot_id", "command_id", "task_id", "ack_status", "reason_code", "message",
            ],
            "additionalProperties": False,
            "properties": {
                **_envelope_props(MessageType.COMMAND_ACK),
                "robot_id": {"type": "string", "minLength": 1},
                "command_id": {"type": "string", "minLength": 1},
                "task_id": {"type": "string", "minLength": 1},
                "ack_status": {"type": "string", "enum": _enum_vals(AckStatus)},
                "reason_code": {"type": "string", "enum": _enum_vals(ReasonCode)},
                "message": {"type": "string"},
            },
        },
        "nav_status.schema.json": {
            "$schema": SCHEMA_DRAFT,
            "title": "StepReach NavStatus (导航 -> 调度 执行状态反馈)",
            "type": "object",
            "required": [
                "schema_version", "msg_type", "header_id", "timestamp",
                "robot_id", "task_id", "task_update_id", "order_id",
                "state", "reason_code", "message", "pose", "progress",
                "blocked_edge_id", "last_completed_task_id",
            ],
            "additionalProperties": False,
            "properties": {
                **_envelope_props(MessageType.NAV_STATUS),
                "robot_id": {"type": "string", "minLength": 1},
                "task_id": _nullable({"type": "string", "minLength": 1}),
                "task_update_id": {"type": "integer", "minimum": 0},
                "order_id": _nullable({"type": "string", "minLength": 1}),
                "state": {"type": "string", "enum": _enum_vals(NavState)},
                "reason_code": {"type": "string", "enum": _enum_vals(ReasonCode)},
                "message": {"type": "string"},
                "pose": _pose_schema(),
                "progress": {
                    "type": "object",
                    "additionalProperties": False,
                    "properties": {
                        "remaining_dist_m": _nullable({"type": "number", "minimum": 0}),
                        "eta_sec": _nullable({"type": "number", "minimum": 0}),
                        "current_edge_id": _nullable({"type": "string", "minLength": 1}),
                        "planned_edge_ids": {"type": "array", "items": {"type": "string", "minLength": 1}},
                    },
                },
                "blocked_edge_id": _nullable({"type": "string", "minLength": 1}),
                "last_completed_task_id": _nullable({"type": "string", "minLength": 1}),
            },
        },
        "robot_telemetry.schema.json": {
            "$schema": SCHEMA_DRAFT,
            "title": "StepReach RobotTelemetry (运控 -> 调度 & 导航 车辆遥测)",
            "type": "object",
            "required": [
                "schema_version", "msg_type", "header_id", "timestamp",
                "robot_id", "chassis_type", "pose", "velocity",
                "motion_mode", "power", "safety", "fault", "compartment_state",
            ],
            "additionalProperties": False,
            "properties": {
                **_envelope_props(MessageType.ROBOT_TELEMETRY),
                "robot_id": {"type": "string", "minLength": 1},
                "chassis_type": {"type": "string", "minLength": 1},
                "pose": _pose_schema(),
                "velocity": {
                    "type": "object",
                    "required": ["vx_mps", "wz_radps"],
                    "additionalProperties": False,
                    "properties": {
                        "vx_mps": {"type": "number"},
                        "wz_radps": {"type": "number"},
                    },
                },
                "motion_mode": {"type": "string", "enum": _enum_vals(MotionMode)},
                "power": {
                    "type": "object",
                    "required": ["battery_pct", "charging", "voltage_v"],
                    "additionalProperties": False,
                    "properties": {
                        "battery_pct": {"type": "number", "minimum": 0, "maximum": 100},
                        "charging": {"type": "boolean"},
                        "voltage_v": _nullable({"type": "number", "minimum": 0, "maximum": 200}),
                    },
                },
                "safety": {
                    "type": "object",
                    "required": ["estop", "protective_stop"],
                    "additionalProperties": False,
                    "properties": {
                        "estop": {"type": "boolean"},
                        "protective_stop": {"type": "boolean"},
                    },
                },
                "fault": {
                    "type": "object",
                    "required": ["has_fault", "severity", "fault_code", "detail", "recoverable"],
                    "additionalProperties": False,
                    "properties": {
                        "has_fault": {"type": "boolean"},
                        "severity": {"type": "string", "enum": _enum_vals(FaultSeverity)},
                        "fault_code": {"type": "string", "minLength": 1},
                        "detail": {"type": "string"},
                        "recoverable": {"type": "boolean"},
                    },
                },
                "compartment_state": {"type": "string", "enum": _enum_vals(CompartmentState)},
            },
        },
        "map_update_event.schema.json": {
            "$schema": SCHEMA_DRAFT,
            "title": "StepReach MapUpdateEvent (动态封路/解封/限速事件)",
            "type": "object",
            "required": [
                "schema_version", "msg_type", "header_id", "timestamp",
                "event_id", "map_id", "edge_id", "action", "speed_limit_mps", "reason", "reported_by",
            ],
            "additionalProperties": False,
            "properties": {
                **_envelope_props(MessageType.MAP_UPDATE),
                "event_id": {"type": "string", "minLength": 1},
                "map_id": {"type": "string", "minLength": 1},
                "edge_id": {"type": "string", "minLength": 1},
                "action": {"type": "string", "enum": _enum_vals(MapUpdateAction)},
                "speed_limit_mps": _nullable({"type": "number", "minimum": 0.05, "maximum": 10.0}),
                "reason": {"type": "string"},
                "reported_by": {"type": "string", "minLength": 1},
            },
        },
        "outdoor_to_indoor_handoff.schema.json": {
            "$schema": SCHEMA_DRAFT,
            "title": "StepReach OutdoorToIndoorHandoff (预留：室外到室内交接)",
            "type": "object",
            "required": [
                "schema_version", "msg_type", "header_id", "timestamp",
                "robot_id", "order_id", "poi_id", "door_pose", "indoor_map_id",
                "handoff_state", "map_switch_ok", "localization_ok", "message",
            ],
            "additionalProperties": False,
            "properties": {
                **_envelope_props(MessageType.OUTDOOR_TO_INDOOR_HANDOFF),
                "robot_id": {"type": "string", "minLength": 1},
                "order_id": _nullable({"type": "string", "minLength": 1}),
                "poi_id": {"type": "string", "minLength": 1},
                "door_pose": _pose_schema(),
                "indoor_map_id": _nullable({"type": "string", "minLength": 1}),
                "handoff_state": {"type": "string", "enum": _enum_vals(HandoffState)},
                "map_switch_ok": {"type": "boolean"},
                "localization_ok": {"type": "boolean"},
                "message": {"type": "string"},
            },
        },
        "replay_frame.schema.json": {
            "$schema": SCHEMA_DRAFT,
            "title": "StepReach ReplayFrame (2D/3D 统一轨迹回放帧)",
            "type": "object",
            "required": [
                "schema_version", "msg_type", "sim_time_sec", "robot_id",
                "x", "y", "yaw", "nav_state", "motion_mode", "battery_pct",
                "order_id", "leg_type", "carrying_cargo",
            ],
            "additionalProperties": False,
            "properties": {
                "schema_version": {"const": SCHEMA_VERSION},
                "msg_type": {"const": MessageType.REPLAY_FRAME.value},
                "sim_time_sec": {"type": "number", "minimum": 0},
                "robot_id": {"type": "string", "minLength": 1},
                "x": {"type": "number"},
                "y": {"type": "number"},
                "yaw": {"type": "number"},
                "nav_state": {"type": "string", "enum": _enum_vals(NavState)},
                "motion_mode": {"type": "string", "enum": _enum_vals(MotionMode)},
                "battery_pct": {"type": "number", "minimum": 0, "maximum": 100},
                "order_id": _nullable({"type": "string", "minLength": 1}),
                "leg_type": _nullable({"type": "string", "enum": _enum_vals(LegType)}),
                "carrying_cargo": {"type": "boolean"},
            },
        },
        "campus_graph.schema.json": {
            "$schema": SCHEMA_DRAFT,
            "title": "StepReach CampusGraph (调度与导航共享二维语义路网)",
            "type": "object",
            "required": ["schema_version", "map_id", "frame_id", "pois", "nodes", "edges"],
            "additionalProperties": False,
            "properties": {
                "schema_version": {"const": SCHEMA_VERSION},
                "map_id": {"type": "string", "minLength": 1},
                "frame_id": {"type": "string", "minLength": 1},
                "description": {"type": "string"},
                "pois": {
                    "type": "array",
                    "items": {
                        "type": "object",
                        "required": ["poi_id", "poi_type", "name", "node_id", "x", "y", "yaw", "arrival_radius_m"],
                        "properties": {
                            "poi_id": {"type": "string", "minLength": 1},
                            "poi_type": {"type": "string", "enum": _enum_vals(PoiType)},
                            "name": {"type": "string", "minLength": 1},
                            "node_id": {"type": "string", "minLength": 1},
                            "x": {"type": "number"},
                            "y": {"type": "number"},
                            "yaw": {"type": "number"},
                            "arrival_radius_m": {"type": "number", "minimum": 0.05, "maximum": 20.0},
                            "building_id": _nullable({"type": "string", "minLength": 1}),
                            "level": {"type": "string", "minLength": 1},
                            "notes": {"type": "string"},
                        },
                    },
                },
                "nodes": {
                    "type": "array",
                    "items": {
                        "type": "object",
                        "required": ["node_id", "x", "y", "kind"],
                        "properties": {
                            "node_id": {"type": "string", "minLength": 1},
                            "x": {"type": "number"},
                            "y": {"type": "number"},
                            "kind": {"type": "string", "minLength": 1},
                        },
                    },
                },
                "edges": {
                    "type": "array",
                    "items": {
                        "type": "object",
                        "required": [
                            "edge_id", "from_node", "to_node", "bidirectional",
                            "length_m", "width_m", "slope_deg", "terrain",
                            "travel_time_s", "closed",
                        ],
                        "properties": {
                            "edge_id": {"type": "string", "minLength": 1},
                            "from_node": {"type": "string", "minLength": 1},
                            "to_node": {"type": "string", "minLength": 1},
                            "bidirectional": {"type": "boolean"},
                            "length_m": {"type": "number", "minimum": 0.1},
                            "width_m": {"type": "number", "minimum": 0.2, "maximum": 50.0},
                            "slope_deg": {"type": "number", "minimum": 0, "maximum": 45.0},
                            "terrain": {"type": "string", "enum": _enum_vals(TerrainType)},
                            "step_height_m": {"type": "number", "minimum": 0, "maximum": 1.0},
                            "travel_time_s": {"type": "number", "minimum": 0.1},
                            "closed": {"type": "boolean"},
                            "narrow_single_lane": {"type": "boolean"},
                            "max_speed_mps": {"type": "number", "minimum": 0.05, "maximum": 10.0},
                            "max_payload_kg": _nullable({"type": "number", "minimum": 0, "maximum": 200.0}),
                            "verified_for_real_robot": {"type": "boolean"},
                            "source_way_id": _nullable({"type": "string", "minLength": 1}),
                            "polyline": {
                                "type": "array",
                                "items": {
                                    "type": "array",
                                    "minItems": 2,
                                    "maxItems": 2,
                                    "items": {"type": "number"},
                                },
                            },
                        },
                    },
                },
            },
        },
    }


def export_schemas(output_dir: str | Path) -> list[Path]:
    """将全部 JSON Schema 导出到指定目录。"""
    out = Path(output_dir)
    out.mkdir(parents=True, exist_ok=True)
    written: list[Path] = []
    for filename, schema in build_all_schemas().items():
        path = out / filename
        path.write_text(json.dumps(schema, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
        written.append(path)
    return written


if __name__ == "__main__":
    root = Path(__file__).resolve().parent.parent
    paths = export_schemas(root / "schemas")
    print(f"已导出 {len(paths)} 份 JSON Schema 到 {root / 'schemas'}")
