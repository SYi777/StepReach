"""高频快照与完整协议的可选字段、类型和可变对象隔离。"""
import unittest
from unittest.mock import patch

from dispatch import CampusSimWorld, EnergyModel, RobotStateRecord, ScheduledScenarioEvent
from dispatch.engine import _SimulationBus
from stepreach_interfaces import (
    CampusGraph, CommandAction, CompartmentState, DispatchCommand, FaultInfo, FaultSeverity,
    GraphEdge, GraphNode, InProcessBus, LegType, MessageType, Poi, PoiType,
    MotionMode, NavProgress, NavState, NavStatus, Pose2D, PowerState, ReasonCode,
    RobotTelemetry, SafetyState, ValidationError, Velocity2D,
)


class TestObservationSnapshots(unittest.TestCase):
    def snapshot(self, frame):
        expected = InProcessBus._round_trip(frame)
        with patch.object(type(frame), "to_dict", side_effect=AssertionError("不应构造中间字典")):
            result = _SimulationBus._round_trip(frame)
        self.assertEqual(result, expected)
        self.assertIs(type(result.timestamp), float)
        self.assertIs(type(result.pose.yaw), float)
        self.assertIsNot(result.pose, frame.pose)
        self.assertIs(result.msg_type, expected.msg_type)
        return result

    def test_telemetry_preserves_nondefault_power_safety_and_chassis(self):
        source = RobotTelemetry(
            robot_id="r5", chassis_type="ackermann", header_id=119, timestamp=12,
            pose=Pose2D(3, 4, 1, "building_map", "F3"), velocity=Velocity2D(1, -1),
            motion_mode="ESTOP", power=PowerState(65, False, 48),
            safety=SafetyState(True, True), fault=FaultInfo(True, "CRITICAL", "FAULT", "停机", False),
            compartment_state="LOADED_LOCKED", msg_type=MessageType.ROBOT_TELEMETRY.value,
        )
        result = self.snapshot(source)
        self.assertIs(result.motion_mode, MotionMode.ESTOP)
        self.assertIs(result.fault.severity, FaultSeverity.CRITICAL)
        self.assertIs(result.compartment_state, CompartmentState.LOADED_LOCKED)
        self.assertIs(type(result.power.voltage_v), float)
        self.assertIs(type(result.velocity.wz_radps), float)
        for key in ("power", "velocity", "safety", "fault"):
            self.assertIsNot(getattr(source, key), getattr(result, key))
        source.power.voltage_v = float("inf")
        with self.assertRaises(ValidationError):
            _SimulationBus._round_trip(source)

    def test_navigation_preserves_task_identity_and_failed_edge(self):
        source = NavStatus(
            robot_id="r2", header_id=173, timestamp=42, order_id="o8", task_id="t8",
            task_update_id=4, last_completed_task_id="t7", pose=Pose2D(5, 6, 1, "map", "F2"),
            state="FAILED", reason_code="ROAD_CLOSED", message="封路", blocked_edge_id="b",
            progress=NavProgress(0, None, "a", ["a", "b"]), msg_type=MessageType.NAV_STATUS.value,
        )
        result = self.snapshot(source)
        self.assertIs(result.state, NavState.FAILED)
        self.assertIs(result.reason_code, ReasonCode.ROAD_CLOSED)
        self.assertIs(type(result.progress.remaining_dist_m), float)
        self.assertIsNot(result.progress, source.progress)
        self.assertIsNot(result.progress.planned_edge_ids, source.progress.planned_edge_ids)
        source.reason_code = ReasonCode.NONE
        with self.assertRaises(ValidationError):
            _SimulationBus._round_trip(source)

    def test_failed_frame_distinguishes_position_from_blocked_road(self):
        graph = CampusGraph(
            map_id="corridor",
            nodes=[GraphNode("a", 0, 0), GraphNode("b", 20, 0), GraphNode("c", 40, 0)],
            edges=[GraphEdge(s + t, s, t, 20., width_m=2., max_speed_mps=1., travel_time_s=20.)
                   for s, t in (("a", "b"), ("b", "c"))],
            pois=[Poi("start", PoiType.DEPOT, "A", "a", 0, 0),
                  Poi("end", PoiType.DROPOFF, "C", "c", 40, 0)],
        )
        for offline in (False, True):
            with self.subTest(offline=offline):
                events = ([ScheduledScenarioEvent(3, "COMM_LOSS", "r", 5),
                           ScheduledScenarioEvent(4, "ROBOT_FAULT", "r", 20)] if offline
                          else [ScheduledScenarioEvent(3, "CLOSE_EDGE", "bc")])
                bus = _SimulationBus()
                self.addCleanup(bus.close)
                robot = RobotStateRecord("r", "wheel_legged", Pose2D(0., 0.), 100.)
                world = CampusSimWorld(graph, bus, [robot], EnergyModel(), depot_poi_id="start", events=events)
                states = []
                bus.subscribe(MessageType.NAV_STATUS, states.append)
                bus.publish(DispatchCommand(
                    robot_id="r", command_id="go", task_id="delivery", timestamp=0.,
                    action=CommandAction.NAVIGATE_TO, leg_type=LegType.TO_DROPOFF,
                    target=graph.to_target_point("end"),
                ))
                for t in range(9):
                    world.step(t, 1.)
                failed, = [state for state in states if state.state is NavState.FAILED]
                self.assertEqual(failed.timestamp, 8 if offline else 3)
                self.assertEqual(failed.pose.x, 3.)
                self.assertEqual(failed.progress.current_edge_id, "ab")
                self.assertEqual(failed.blocked_edge_id, None if offline else "bc")
