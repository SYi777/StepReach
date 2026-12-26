"""调度异常回归与回放一致性。所有场景只使用内存消息和仿真时钟。"""
from pathlib import Path
import unittest

from dispatch import (
    DispatchScheduler, EnergyModel, OrderState, RobotWorkState,
    ScheduledScenarioEvent as Event, SimConfig, build_scenario, run_simulation, compute_metrics,
)
from stepreach_interfaces import (
    AckStatus, CampusGraph, CommandAck, CompartmentState, InProcessBus, MessageType, MotionMode, NavState,
    NavStatus, Pose2D, PowerState, ReasonCode, RobotTelemetry, Velocity2D,
)

ROOT = Path(__file__).resolve().parents[1]


class TestRecovery(unittest.TestCase):
    def setUp(self):
        self.graph = CampusGraph.load(ROOT / "examples" / "campus_graph_sample.json")
        self.sc = build_scenario("normal", self.graph, order_count=1, seed=42)

    def simulate(self, *events, **args):
        self.sc.events = list(events)
        return run_simulation(self.graph, self.sc, SimConfig(**args))

    def test_waiting_user_hardware_failure_retains_parcel_and_resends(self):
        arrival = self.simulate().orders[0].arrived_time_sec
        start = arrival + 8
        result = self.simulate(Event(start, "ROBOT_FAULT", "robot_1", 30))
        self.assertEqual(len(result.recovery_orders), 1)
        work = result.recovery_orders[0]
        self.assertEqual(work.resolved_time_sec, start + 120)
        held = [f for f in result.replay_frames if f.robot_id == "robot_1"
                and start <= f.sim_time_sec < work.resolved_time_sec]
        self.assertTrue(held)
        self.assertTrue(all(f.carrying_cargo and f.order_id == "ord_001" for f in held))
        self.assertEqual(result.orders[0].state, OrderState.COMPLETED)
        self.assertEqual(result.orders[0].pickup_attempts, 2)

    def test_no_detour_never_drops_cargo(self):
        result = self.simulate(
            Event(70, "CLOSE_EDGE", "edge_yannan_narrow_shortcut"),
            Event(70, "CLOSE_EDGE", "edge_yannan_east_footway"),
        )
        self.assertEqual(len(result.recovery_orders), 1)
        self.assertTrue(result.recovery_orders[0].resolved)
        self.assertIn("NO_ROUTE", result.orders[0].uncompleted_reason)
        states = [e["state"] for e in result.order_events]
        self.assertLess(states.index("NEEDS_RECOVERY"), states.index("PENDING_REDELIVERY"))
        self.assertEqual(states[-1], "UNCOMPLETED")
        self.assertEqual(result.edge_closure_history[0]["time_sec"], 70)

    def test_recovery_needs_confirmation_when_automation_disabled(self):
        result = self.simulate(Event(70, "ROBOT_FAULT", "robot_1", 10),
                               auto_confirm_recovery=False, max_sim_time_sec=260.125)
        self.assertFalse(result.recovery_orders[0].resolved)
        self.assertTrue(result.robots[0].carrying_cargo)
        self.assertIn("RECOVERY_PENDING", result.orders[0].uncompleted_reason)
        self.assertEqual(result.total_sim_time_sec, 260.125)
        self.assertEqual(result.replay_frames[-1].sim_time_sec, result.total_sim_time_sec)

    def test_transient_obstacle_does_not_permanently_close_only_road(self):
        result = self.simulate(Event(75, "OBSTACLE_BLOCK", "robot_1", 40))
        self.assertEqual(result.edge_closure_history, [])
        self.assertTrue(result.recovery_orders[0].resolved)
        self.assertEqual(result.orders[0].state, OrderState.COMPLETED)

    def test_resilience_has_one_freeze_one_pickup_timeout(self):
        self.sc = build_scenario("resilience", self.graph, order_count=1, fleet_size=5)
        result = run_simulation(self.graph, self.sc)
        metrics = compute_metrics(result)
        self.assertEqual(metrics["total_offline_events"], 1)
        self.assertEqual(metrics["total_reconnections"], 1)
        self.assertEqual(metrics["total_pickup_timeouts"], 1)
        self.assertEqual(metrics["fleet_size"], 5)
        self.assertEqual(metrics["completed_orders"], 1)
        self.assertEqual(metrics["p95_wait_to_arrival_sec"], result.orders[0].wait_to_arrival_sec)
        events = result.order_events
        freeze = next(i for i, e in enumerate(events) if e["state"] == "PENDING_VERIFICATION")
        self.assertTrue(events[freeze]["cargo"])
        self.assertEqual(events[freeze+1]["state"], "DELIVERING")
        self.assertEqual(events[freeze+1]["rid"], events[freeze]["rid"])
        self.assertEqual([e["state"] for e in events].count("WAITING_USER_PICKUP"), 2)
        self.assertLess(result.total_sim_time_sec, 10800)

    def test_rejoin_during_loading_and_during_wait(self):
        arrival = self.simulate().orders[0].arrived_time_sec
        for t in (10, arrival + 10):
            with self.subTest(t=t):
                result = self.simulate(Event(t, "COMM_LOSS", "robot_1", 50))
                self.assertEqual(result.orders[0].state, OrderState.COMPLETED)
                self.assertEqual(result.orders[0].history_robot_ids, ["robot_1"])
                self.assertEqual(compute_metrics(result)["total_reconnections"], 1)
                self.assertFalse(any(t <= e["t"] < t+50 and e["state"] in ("COMPLETED", "DELIVERING")
                                     for e in result.order_events))

    def test_radio_gap_straddling_loading_or_handoff_never_loses_command(self):
        # 首个事件在装货前两秒开始，第二个仅丢发车那一帧，最后一个跨过签收时刻。
        for start, duration in [(25, 30), (27, 1), (455, 50)]:
            with self.subTest(start=start, duration=duration):
                result = self.simulate(Event(start, "COMM_LOSS", "robot_1", duration), strategy="cost_aware")
                self.assertLess(result.total_sim_time_sec, 1800)
                self.assertTrue(result.robots[0].online)
                self.assertEqual(result.orders[0].state, OrderState.COMPLETED)
                self.assertEqual(result.orders[0].history_robot_ids, ["robot_1"])
                self.assertFalse(any(start <= e["t"] < start+duration and e["state"] in
                                     ("DELIVERING", "COMPLETED") for e in result.order_events))

    def test_closure_during_loading_holds_order_at_station_until_reopen(self):
        for strategy in ("cost_aware", "nearest_idle"):
            with self.subTest(strategy=strategy):
                result = self.simulate(Event(10, "CLOSE_EDGE", "edge_hongyan_west"),
                                       Event(90, "REOPEN_EDGE", "edge_hongyan_west"), strategy=strategy)
                self.assertEqual(result.orders[0].state, OrderState.COMPLETED)
                self.assertGreaterEqual(result.orders[0].pickup_time_sec, 90)
                self.assertFalse(result.recovery_orders)
                self.assertTrue(any(e.category == "STATION_HOLD" for e in result.timeline_logs))
                self.assertFalse(any(f.carrying_cargo for f in result.replay_frames if f.sim_time_sec < 90))

    def test_blocked_return_waits_for_reopen_instead_of_spamming_commands(self):
        result = self.simulate(Event(500, "CLOSE_EDGE", "edge_hongyan_west"),
                               Event(620, "REOPEN_EDGE", "edge_hongyan_west"))
        self.assertEqual(result.orders[0].state, OrderState.COMPLETED)
        self.assertEqual(result.robots[0].work_state, RobotWorkState.IDLE)
        self.assertLessEqual(compute_metrics(result)["total_rejected_commands"], 1)
        self.assertEqual(sum(e.category == "RETURN_BLOCKED" for e in result.timeline_logs), 1)
        self.assertTrue(620 < result.total_sim_time_sec < 1500)

    def test_config_and_order_count_validation(self):
        for key in ("dt_sec", "heartbeat_timeout_sec", "replay_sample_interval_sec"):
            with self.assertRaises(ValueError):
                SimConfig(**{key: 0})
        with self.assertRaises(ValueError):
            build_scenario("normal", self.graph, order_count=0)
        with self.assertRaises(ValueError):
            build_scenario("normal", self.graph, fleet_size=6)


class TestMessageRecovery(unittest.TestCase):
    def setUp(self):
        graph = CampusGraph.load(ROOT / "examples" / "campus_graph_sample.json")
        sc = build_scenario("normal", graph, order_count=1, fleet_size=2)
        self.bus = InProcessBus()
        self.addCleanup(self.bus.close)
        self.commands = []
        self.bus.subscribe(MessageType.DISPATCH_COMMAND, self.commands.append)
        self.order = sc.orders[0]
        self.r1 = sc.robots[0]
        self.scheduler = DispatchScheduler(graph, self.bus, sc.orders, sc.robots, EnergyModel(), SimConfig())
        for robot in sc.robots:
            self.ping(robot, 0)
        self.scheduler.tick(0, 1)
        self.cmd = self.commands[-1]

    def ping(self, robot, t, compartment=CompartmentState.UNKNOWN):
        self.bus.publish(RobotTelemetry(
            robot_id=robot.robot_id, pose=robot.pose, timestamp=t, velocity=Velocity2D(),
            motion_mode=MotionMode.STOPPED, power=PowerState(battery_pct=robot.battery_pct),
            compartment_state=compartment,
        ))

    def reject(self, cmd):
        self.bus.publish(CommandAck(
            robot_id=cmd.robot_id, command_id=cmd.command_id, task_id=cmd.task_id, timestamp=cmd.timestamp,
            ack_status=AckStatus.REJECTED, reason_code=ReasonCode.NO_ROUTE,
        ))

    def test_rejected_assignment_is_retried_once_and_stale_events_ignored(self):
        self.reject(self.cmd)
        self.reject(self.cmd)
        self.assertEqual(self.order.state, OrderState.PENDING)
        self.assertEqual(self.order.reassign_count, 1)
        self.scheduler.tick(1, 1)
        self.assertEqual(self.order.assigned_robot_id, "robot_2")
        pose = self.r1.pose
        self.bus.publish(NavStatus(
            robot_id="robot_1", task_id=self.cmd.task_id, timestamp=2, pose=Pose2D(2, 3),
            state=NavState.ARRIVED, order_id=self.order.order_id,
        ))
        self.assertEqual(self.r1.pose, pose)
        self.assertEqual(self.order.state, OrderState.ASSIGNED_TO_PICKUP)

    def test_offline_wrong_snapshot_then_last_completed_task(self):
        self.scheduler.tick(6, 1)
        self.assertFalse(self.r1.online)
        self.assertEqual(self.order.state, OrderState.PENDING_VERIFICATION)
        self.scheduler.begin_step(7)
        self.ping(self.r1, 7)
        for last in ("wrong_task", self.cmd.task_id):
            self.bus.publish(NavStatus(
                robot_id="robot_1", timestamp=7, pose=self.r1.pose, state=NavState.IDLE,
                last_completed_task_id=last,
            ))
            self.assertEqual(self.r1.online, last == self.cmd.task_id)
        self.assertEqual(self.order.state, OrderState.LOADING)
        self.assertEqual(self.r1.work_state, RobotWorkState.LOADING)
        self.assertEqual(len(self.commands), 1)

    def test_rejoin_conflicting_compartment_cannot_resume(self):
        self.scheduler.tick(6, 1)
        self.scheduler.begin_step(7)
        self.ping(self.r1, 7, CompartmentState.LOADED_LOCKED)
        self.bus.publish(NavStatus(
            robot_id="robot_1", timestamp=7, pose=self.r1.pose, state=NavState.IDLE,
            last_completed_task_id=self.cmd.task_id,
        ))
        self.assertFalse(self.r1.online)
        with self.assertRaises(ValueError):
            self.order.transition_to(OrderState.DELIVERING)
        self.scheduler.begin_step(8)
        self.ping(self.r1, 8, CompartmentState.EMPTY_LOCKED)
        self.assertTrue(self.r1.online)
        self.assertEqual(self.order.state, OrderState.LOADING)

    def test_loaded_rejection_holds_until_exactly_one_confirmation(self):
        self.bus.publish(NavStatus(
            robot_id="robot_1", task_id=self.cmd.task_id, timestamp=0, pose=self.r1.pose,
            state=NavState.ARRIVED, order_id=self.order.order_id,
        ))
        self.ping(self.r1, 25)
        self.scheduler.tick(25, 1)
        self.reject(self.commands[-1])
        self.assertEqual(self.order.state, OrderState.NEEDS_RECOVERY)
        self.assertTrue(self.r1.carrying_cargo)
        work = self.scheduler.recovery_orders[0]
        self.assertFalse(self.scheduler.confirm_recovery("wrong"))
        self.assertTrue(self.scheduler.confirm_recovery(work.work_order_id))
        self.assertFalse(self.scheduler.confirm_recovery(work.work_order_id))
        self.assertEqual(self.order.state, OrderState.PENDING_REDELIVERY)
        self.assertFalse(self.r1.carrying_cargo)


if __name__ == "__main__":
    unittest.main()
