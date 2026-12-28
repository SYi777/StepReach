"""派车前的仓态核对与途中封路后的剩余能耗复核。"""
import math
from pathlib import Path
import unittest

from dispatch import (
    DeliveryOrder, DispatchScheduler, EnergyModel, OrderState, RobotStateRecord, RobotWorkState,
    ScheduledScenarioEvent, SimConfig, SimulationScenario, build_scenario, run_simulation,
)
from stepreach_interfaces import (
    CampusGraph, CompartmentState, GraphEdge, GraphNode, InProcessBus, LegType,
    MessageType, MotionMode, NavState, NavStatus, Poi, PoiType, Pose2D, PowerState,
    ReasonCode, RobotTelemetry, Velocity2D,
)


class DispatchGuardrails(unittest.TestCase):
    def external_vehicle(self):
        graph = CampusGraph.load(Path(__file__).resolve().parents[1] / "examples/shahe_delivery.json")
        scenario = build_scenario("normal", graph, order_count=1, fleet_size=2)
        vehicle = scenario.robots[0]
        bus = InProcessBus()
        self.addCleanup(bus.close)
        commands = []
        bus.subscribe(MessageType.DISPATCH_COMMAND, commands.append)
        scheduler = DispatchScheduler(graph, bus, scenario.orders, [vehicle], EnergyModel(),
                                      SimConfig(strategy="pooled"))

        def report(t, state):
            scheduler.begin_step(t)
            bus.publish(RobotTelemetry(
                timestamp=t, robot_id=vehicle.robot_id, pose=vehicle.pose, velocity=Velocity2D(),
                motion_mode=MotionMode.STOPPED, power=PowerState(battery_pct=vehicle.battery_pct),
                compartment_state=state,
            ))
            scheduler.tick(t, 1.)

        def nav(t, state=NavState.ARRIVED, **details):
            scheduler.begin_step(t)
            cmd = commands[-1]
            bus.publish(NavStatus(
                timestamp=t, robot_id=vehicle.robot_id, pose=vehicle.pose, state=state,
                task_id=cmd.task_id, task_update_id=cmd.task_update_id, order_id=cmd.order_id, **details,
            ))

        return scheduler, scenario.orders[0], vehicle, commands, report, nav

    def test_only_an_empty_locked_or_legacy_vehicle_may_start_a_new_pickup(self):
        for reported in (CompartmentState.LOADED_LOCKED, CompartmentState.LOADED_OPEN,
                         CompartmentState.EMPTY_OPEN, CompartmentState.FAULT,
                         CompartmentState.EMPTY_LOCKED, CompartmentState.UNKNOWN):
            with self.subTest(reported=reported):
                _, order, _, commands, report, _ = self.external_vehicle()
                report(0., reported)
                if reported not in (CompartmentState.EMPTY_LOCKED, CompartmentState.UNKNOWN):
                    self.assertEqual(commands, [])
                    self.assertEqual(order.state, OrderState.PENDING)
                    report(1., CompartmentState.EMPTY_LOCKED)
                self.assertEqual([cmd.leg_type for cmd in commands], [LegType.TO_PICKUP])

    def test_external_compartment_report_blocks_premature_departure_and_receipt(self):
        _, order, _, commands, report, nav = self.external_vehicle()
        report(0., CompartmentState.EMPTY_LOCKED)
        nav(1.)
        report(26., CompartmentState.EMPTY_LOCKED)
        report(27., CompartmentState.LOADED_OPEN)
        self.assertEqual(order.state, OrderState.LOADING)
        self.assertEqual(len(commands), 1)
        report(28., CompartmentState.LOADED_LOCKED)
        self.assertEqual(commands[-1].leg_type, LegType.TO_DROPOFF)
        nav(29.)
        report(54., CompartmentState.LOADED_LOCKED)
        report(55., CompartmentState.EMPTY_OPEN)
        self.assertEqual(order.state, OrderState.WAITING_USER_PICKUP)
        self.assertIsNone(order.completed_time_sec)
        report(56., CompartmentState.EMPTY_LOCKED)
        self.assertEqual(order.completed_time_sec, 56.)

    def test_critical_failure_with_edge_id_never_reissues_navigation(self):
        for reason in (ReasonCode.ROBOT_FAULT, ReasonCode.ESTOP_TRIGGERED):
            with self.subTest(reason=reason):
                scheduler, order, vehicle, commands, report, nav = self.external_vehicle()
                report(0., CompartmentState.EMPTY_LOCKED)
                nav(1.)
                report(26., CompartmentState.LOADED_LOCKED)
                nav(27., NavState.FAILED, reason_code=reason, blocked_edge_id="edge_yannan_narrow_shortcut")
                self.assertEqual(len(commands), 2)
                self.assertFalse(scheduler.router.closed_edge_ids)
                self.assertEqual(vehicle.work_state, RobotWorkState.FAULT)
                self.assertEqual(order.state, OrderState.NEEDS_RECOVERY)
                self.assertEqual(len(scheduler.recovery_orders), 1)

    @staticmethod
    def reroute(height, with_partner=False, events=None):
        side = math.hypot(20., height)
        graph = CampusGraph(
            map_id="reroute_budget",
            nodes=[GraphNode("a", 0., 0.), GraphNode("b", 40., 0.), GraphNode("v", 20., height),
                   GraphNode("c", 120., 0.)],
            edges=[
                GraphEdge("ab", "a", "b", 40., 4., 40., max_speed_mps=1.),
                GraphEdge("av", "a", "v", side, 4., side, max_speed_mps=1.),
                GraphEdge("vb", "v", "b", side, 4., side, max_speed_mps=1.),
                GraphEdge("bc", "b", "c", 80., 4., 80., max_speed_mps=1.),
            ],
            pois=[
                Poi("depot", PoiType.DEPOT, "基地", "a", 0., 0.),
                Poi("pickup", PoiType.PICKUP, "取货", "a", 0., 0.),
                Poi("goal", PoiType.DROPOFF, "楼门", "b", 40., 0.),
                Poi("next", PoiType.DROPOFF, "第二站", "c", 120., 0.),
            ],
        )
        scenario = SimulationScenario(
            "reroute", "封路", "锁仓发车后近路关闭",
            orders=[DeliveryOrder("ord", 0., "pickup", "goal", "楼门", 2.5)],
            robots=[RobotStateRecord("r", "wheel_legged", Pose2D(0., 0.), 40.)],
            events=events or [ScheduledScenarioEvent(55. if with_partner else 30., "CLOSE_EDGE", "ab")],
        )
        if with_partner:
            scenario.orders.append(DeliveryOrder("later", 10., "pickup", "next", "第二站", 2.))
        return run_simulation(graph, scenario, SimConfig(
            strategy="pooled", pickup_poi_id="pickup", depot_poi_id="depot",
            max_sim_time_sec=700., auto_confirm_recovery=False,
        ))

    def test_closure_requires_enough_charge_for_delivery_and_return(self):
        # 绕行约 500 米时单程可达，但往返将侵入回充和安全余量。4 公里则单程也不够。
        for height in (250., 2000.):
            with self.subTest(height=height):
                run = self.reroute(height)
                self.assertFalse(any(e.category == "REROUTE" for e in run.timeline_logs))
                work, = run.recovery_orders
                self.assertEqual(work.order_id, run.orders[0].order_id)
                self.assertFalse(work.resolved)
                self.assertTrue(run.robots[0].carrying_cargo)
                self.assertIsNone(run.orders[0].arrived_time_sec)
                self.assertTrue(run.orders[0].uncompleted_reason.startswith("RECOVERY_PENDING"))

    def test_affordable_detour_still_delivers(self):
        run = self.reroute(80.)
        self.assertTrue(any(e.category == "REROUTE" for e in run.timeline_logs))
        self.assertEqual(run.orders[0].state, OrderState.COMPLETED)
        self.assertFalse(run.recovery_orders)
        self.assertGreater(run.robots[0].battery_pct, 30.)

    def test_detour_cannot_spend_second_stop_reserve(self):
        solo = self.reroute(120.)
        self.assertEqual(solo.orders[0].state, OrderState.COMPLETED)
        pair = self.reroute(120., with_partner=True)
        self.assertTrue(any(e.category == "MULTI_STOP" for e in pair.timeline_logs))
        self.assertFalse(any(e.category == "REROUTE" for e in pair.timeline_logs))
        work, = pair.recovery_orders
        self.assertEqual((work.order_id, work.companion_order_id), ("ord", "later"))
        self.assertTrue(all(o.arrived_time_sec is None for o in pair.orders))

    def test_road_closure_during_handoff_cannot_trigger_unaffordable_return(self):
        run = self.reroute(2000., events=[
            ScheduledScenarioEvent(80., "CLOSE_EDGE", "ab"),
            ScheduledScenarioEvent(160., "REOPEN_EDGE", "ab"),
        ])
        self.assertEqual(run.orders[0].state, OrderState.COMPLETED)
        self.assertEqual(sum(e.category == "RETURN_BLOCKED" for e in run.timeline_logs), 1)
        self.assertLess(run.robots[0].total_distance_m, 90.)
        self.assertEqual(run.robots[0].work_state, RobotWorkState.IDLE)
        self.assertGreater(run.robots[0].battery_pct, 30.)

    def test_unaffordable_empty_return_waits_for_reopening(self):
        run = self.reroute(2000., events=[
            ScheduledScenarioEvent(101., "CLOSE_EDGE", "ab"),
            ScheduledScenarioEvent(160., "REOPEN_EDGE", "ab"),
        ])
        self.assertEqual(run.orders[0].state, OrderState.COMPLETED)
        self.assertFalse(run.recovery_orders)
        self.assertEqual(sum(e.category == "RETURN_BLOCKED" for e in run.timeline_logs), 1)
        stopped = {(f.x, f.y) for f in run.replay_frames if 101. <= f.sim_time_sec < 160.}
        self.assertEqual(len(stopped), 1)
        self.assertEqual(run.robots[0].work_state, RobotWorkState.IDLE)
        self.assertLess(run.robots[0].total_distance_m, 90.)
        self.assertGreater(run.robots[0].battery_pct, 30.)
