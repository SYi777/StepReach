"""StepReach 校园配送调度模拟器，为二维和三维回放提供同一套仿真数据。"""
from __future__ import annotations

from .energy import EnergyModel
from .engine import run_simulation
from .models import (
    DeliveryOrder,
    OrderState,
    RecoveryWorkOrder,
    RobotStateRecord,
    RobotWorkState,
    ScheduledScenarioEvent,
    SimConfig,
    TimelineLogEntry,
)
from .reporter import (
    compute_metrics,
    export_orders_csv,
    export_replay_jsonl,
    export_summary_markdown,
    format_console_summary,
)
from .router import CampusRouter, RouteResult
from .scenarios import ConditionalFaultRule, SimulationScenario, build_scenario, create_default_fleet, generate_orders
from .scheduler import DispatchScheduler, SimulationRunResult
from .sim_world import CampusSimWorld
from .visualizer import export_interactive_html, render_overview_png

__all__ = [
    "CampusRouter",
    "RouteResult",
    "EnergyModel",
    "OrderState",
    "RobotWorkState",
    "DeliveryOrder",
    "RecoveryWorkOrder",
    "RobotStateRecord",
    "ScheduledScenarioEvent",
    "SimConfig",
    "TimelineLogEntry",
    "ConditionalFaultRule",
    "SimulationScenario",
    "generate_orders",
    "create_default_fleet",
    "build_scenario",
    "CampusSimWorld",
    "DispatchScheduler",
    "SimulationRunResult",
    "run_simulation",
    "compute_metrics",
    "format_console_summary",
    "export_orders_csv",
    "export_summary_markdown",
    "export_replay_jsonl",
    "render_overview_png",
    "export_interactive_html",
]
