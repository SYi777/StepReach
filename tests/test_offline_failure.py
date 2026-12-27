"""通信中断期间硬件故障，核对原任务后只回收尚未签收的舱。"""
from dataclasses import replace
from pathlib import Path
import unittest

from dispatch import OrderState, ScheduledScenarioEvent as Event, SimConfig, build_scenario, compute_metrics, run_simulation
from stepreach_interfaces import CampusGraph


class TestOfflineFailure(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.graph = CampusGraph.load(Path(__file__).resolve().parents[1] / "examples" / "shahe_delivery.json")
        cls.scenario = build_scenario("normal", cls.graph, order_count=2, fleet_size=2)
        a, b = cls.scenario.robots
        a.max_payload_kg, a.battery_pct = 6.5, 95.
        b.max_payload_kg = .5  # 备用车无法承运，必须证明原车确实恢复
        for i, suffix in enumerate(("yannan", "yannan_2")):
            door = cls.graph.get_poi("poi_dropoff_" + suffix)
            order = cls.scenario.orders[i]
            order.dropoff_poi_id, order.dropoff_name = door.poi_id, door.name
            order.payload_kg, order.created_time_sec = 2. + i, 10. * i
        cls.cfg = SimConfig(strategy="pooled", max_sim_time_sec=3000.)
        cls.normal = run_simulation(cls.graph, cls.scenario, cls.cfg)

    def simulate(self, start, duration, **changes):
        events = [Event(start, "COMM_LOSS", "robot_1", 20.),
                  Event(start + 2., "ROBOT_FAULT", "robot_1", duration)]
        return run_simulation(self.graph, replace(self.scenario, events=events), replace(self.cfg, **changes))

    def test_repair_before_reconnect_and_after_navigation_snapshot_expires(self):
        first, second = self.normal.orders
        self.assertEqual(compute_metrics(self.normal)["multi_stop_trips"], 1)
        for before_handoff, start in ((True, first.pickup_time_sec + 10.), (False, first.completed_time_sec + 10.)):
            for repair in (8., 65., 180.):
                with self.subTest(before_handoff=before_handoff, repair=repair):
                    run = self.simulate(start, repair)
                    metrics = compute_metrics(run)
                    self.assertEqual((metrics["total_offline_events"], metrics["total_reconnections"]), (1, 1))
                    self.assertTrue(run.robots[0].online)
                    work, = run.recovery_orders
                    self.assertGreaterEqual(work.created_time_sec, start + 20.)
                    self.assertTrue(work.resolved)
                    expected = (first.order_id, second.order_id) if before_handoff else (second.order_id, None)
                    self.assertEqual((work.order_id, work.companion_order_id), expected)
                    for order in run.orders:
                        self.assertEqual(order.state, OrderState.COMPLETED)
                        events = [e for e in run.order_events if e["oid"] == order.order_id]
                        self.assertEqual(sum(e["state"] == "COMPLETED" for e in events), 1)
                        if order.order_id in expected:
                            self.assertGreaterEqual(order.pickup_time_sec, work.resolved_time_sec)
                            self.assertEqual(order.reassign_count, 1)
                        else:
                            self.assertEqual(order.completed_time_sec, first.completed_time_sec)
                            self.assertEqual(order.reassign_count, 0)

    def test_restored_radio_and_hardware_do_not_authorize_unverified_redelivery(self):
        start = self.normal.orders[0].pickup_time_sec + 10.
        run = self.simulate(start, 8., auto_confirm_recovery=False, max_sim_time_sec=start + 300.)
        work, = run.recovery_orders
        self.assertFalse(work.resolved)
        self.assertTrue(run.robots[0].online)
        self.assertTrue(run.robots[0].carrying_cargo)
        self.assertEqual(len(run.decisions), 2)
        self.assertTrue(all(o.uncompleted_reason.startswith("RECOVERY_PENDING") for o in run.orders))
