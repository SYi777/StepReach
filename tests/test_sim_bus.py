"""本机仿真的高频消息仍需满足标准协议、独立快照和同一调度时序。"""
from itertools import count
from pathlib import Path
import unittest
from unittest.mock import patch

from dispatch import SimConfig, build_scenario, run_simulation
from dispatch.engine import _SimulationBus
from stepreach_interfaces import (
    CampusGraph, CompartmentState, FaultInfo, FaultSeverity, InProcessBus, MessageType,
    MotionMode, NavProgress, NavState, NavStatus, Pose2D, PowerState, ReasonCode,
    RobotTelemetry, SafetyState, ValidationError, Velocity2D, parse_message,
)


class TestSimulationBus(unittest.TestCase):
    def setUp(self):
        self.bus = _SimulationBus()
        self.addCleanup(self.bus.close)
        self.received = []
        for kind in (MessageType.ROBOT_TELEMETRY, MessageType.NAV_STATUS):
            self.bus.subscribe(kind, self.received.append)

    def test_telemetry_matches_protocol_without_aliases(self):
        frame = RobotTelemetry(
            robot_id="r1", pose=Pose2D(1, 2, 3), velocity=Velocity2D(),
            motion_mode=MotionMode.STOPPED, timestamp=4, power=PowerState(42),
            safety=SafetyState(protective_stop=True),
            fault=FaultInfo(True, FaultSeverity.CRITICAL, "BAD_POWER", "fault", False),
            compartment_state=CompartmentState.LOADED_LOCKED,
        )
        expected = parse_message(frame.to_dict())
        self.bus.publish(frame)
        frame.pose.x = 50
        frame.power.battery_pct = 0
        frame.velocity.vx_mps = 1
        frame.safety.protective_stop = False
        frame.fault.detail = "changed"
        self.assertEqual(self.received, [expected])
        actual = self.received[0]
        self.assertIs(actual.motion_mode, MotionMode.STOPPED)
        self.assertIs(actual.compartment_state, CompartmentState.LOADED_LOCKED)
        self.assertIs(actual.fault.severity, FaultSeverity.CRITICAL)
        self.assertIsInstance(actual.power.battery_pct, float)

    def test_navigation_matches_protocol_without_aliases(self):
        frame = NavStatus(
            robot_id="r1", state=NavState.RUNNING, task_id="t1", timestamp=2,
            pose=Pose2D(1, 2), progress=NavProgress(32, 15, "a", ["a", "b"]),
        )
        expected = parse_message(frame.to_dict())
        self.bus.publish(frame)
        frame.pose.y = 60
        frame.progress.planned_edge_ids.clear()
        self.assertEqual(self.received, [expected])
        actual = self.received[0]
        self.assertIs(actual.state, NavState.RUNNING)
        self.assertIs(actual.reason_code, ReasonCode.NONE)
        self.assertIsInstance(actual.timestamp, float)
        self.assertIsInstance(actual.progress.remaining_dist_m, float)

    def test_invalid_observations_never_reach_scheduler(self):
        for bad in (
            RobotTelemetry("r1", Pose2D(0, 1), Velocity2D(), MotionMode.STOPPED, PowerState(102), 0),
            RobotTelemetry("r1", Pose2D(0, 1), Velocity2D(), MotionMode.FAULT, PowerState(50), 2,
                           fault=FaultInfo(has_fault=True, severity=FaultSeverity.NONE)),
            NavStatus("r1", NavState.RUNNING, Pose2D(0, 1), 0),
            NavStatus("r1", NavState.IDLE, Pose2D(0, float("nan")), 0),
            NavStatus("r1", NavState.RUNNING, Pose2D(0, 1), 0, task_id="t1",
                      progress=NavProgress(planned_edge_ids=["a", ""])),
        ):
            with self.subTest(bad=bad), self.assertRaises(ValidationError):
                self.bus.publish(bad)
        self.assertEqual(self.received, [])

    def test_run_matches_full_bus(self):
        graph = CampusGraph.load(Path(__file__).resolve().parents[1] / "examples/shahe_delivery.json")
        scenario = build_scenario("fault_demo", graph, order_count=8, fleet_size=3)
        cfg = SimConfig(strategy="paired", max_sim_time_sec=1600)
        runs = []
        for bus in (InProcessBus, _SimulationBus):
            ids = count()
            with patch("dispatch.engine._SimulationBus", bus), \
                    patch("dispatch.scheduler.make_id", lambda prefix: f"{prefix}_{next(ids)}"):
                runs.append(run_simulation(graph, scenario, cfg))
        self.assertTrue(runs[0].replay_frames)
        self.assertEqual(runs[0], runs[1])
