"""StepReach 调度-导航-运控标准接口包 (stepreach/v1)。"""
from __future__ import annotations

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
from .graph import CampusGraph, GraphEdge, GraphNode, Poi
from .idempotency import CommandDeduplicator, HeaderSeqGenerator, HeartbeatMonitor, make_id
from .messages import (
    CommandAck,
    DispatchCommand,
    FaultInfo,
    MapUpdateEvent,
    NavProgress,
    NavStatus,
    NavigationConstraints,
    OutdoorToIndoorHandoff,
    Pose2D,
    PowerState,
    ReplayFrame,
    RobotTelemetry,
    SafetyState,
    StepReachMessage,
    TargetPoint,
    ValidationError,
    Velocity2D,
    parse_message,
)
from .schemas import build_all_schemas, export_schemas
from .transport import BaseTransport, InProcessBus, TcpJsonlBroker, TcpJsonlClient
from .version import (
    DEFAULT_ARRIVAL_RADIUS_M,
    DEFAULT_COORDINATE_ORIGIN_LAT_LON,
    DEFAULT_FRAME_ID,
    DEFAULT_HEARTBEAT_HZ,
    DEFAULT_HEARTBEAT_TIMEOUT_SEC,
    DEFAULT_LEVEL,
    DEFAULT_OBSTACLE_TIMEOUT_SEC,
    DEFAULT_TCP_HOST,
    DEFAULT_TCP_PORT,
    SCHEMA_VERSION,
)

__all__ = [
    # Version & constants
    "SCHEMA_VERSION",
    "DEFAULT_FRAME_ID",
    "DEFAULT_LEVEL",
    "DEFAULT_COORDINATE_ORIGIN_LAT_LON",
    "DEFAULT_ARRIVAL_RADIUS_M",
    "DEFAULT_HEARTBEAT_HZ",
    "DEFAULT_HEARTBEAT_TIMEOUT_SEC",
    "DEFAULT_OBSTACLE_TIMEOUT_SEC",
    "DEFAULT_TCP_HOST",
    "DEFAULT_TCP_PORT",
    # Enums
    "MessageType",
    "CommandAction",
    "LegType",
    "AckStatus",
    "NavState",
    "ReasonCode",
    "MotionMode",
    "FaultSeverity",
    "PoiType",
    "TerrainType",
    "CompartmentState",
    "HandoffState",
    "MapUpdateAction",
    # Value objects & messages
    "ValidationError",
    "Pose2D",
    "Velocity2D",
    "TargetPoint",
    "NavigationConstraints",
    "NavProgress",
    "SafetyState",
    "PowerState",
    "FaultInfo",
    "DispatchCommand",
    "CommandAck",
    "NavStatus",
    "RobotTelemetry",
    "MapUpdateEvent",
    "OutdoorToIndoorHandoff",
    "ReplayFrame",
    "StepReachMessage",
    "parse_message",
    # Graph
    "Poi",
    "GraphNode",
    "GraphEdge",
    "CampusGraph",
    # Reliability helpers
    "make_id",
    "HeaderSeqGenerator",
    "CommandDeduplicator",
    "HeartbeatMonitor",
    # Transport
    "BaseTransport",
    "InProcessBus",
    "TcpJsonlBroker",
    "TcpJsonlClient",
    # Schemas
    "build_all_schemas",
    "export_schemas",
]
