"""沙河配送双舱回归。用一台可承载的车制造稳定的排队，不窥探未下单的请求。"""
from dataclasses import replace
from pathlib import Path
import unittest

from dispatch import (
    OrderState, ScheduledScenarioEvent as Event, SimConfig, build_scenario,
    compute_metrics, run_simulation,
)
from stepreach_interfaces import CampusGraph


ROOT = Path(__file__).resolve().parents[1]


class TestPairedDelivery(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.graph = CampusGraph.load(ROOT / "examples" / "shahe_delivery.json")
        cls.config = SimConfig(strategy="paired")
        cls.base = build_scenario("normal", cls.graph, order_count=2, fleet_size=2)
        cls.base.robots[0].max_payload_kg = 6.5
        cls.base.robots[1].max_payload_kg = 0.5
        door = cls.graph.get_poi("poi_dropoff_yanbei")
        for i, order in enumerate(cls.base.orders):
            order.dropoff_poi_id, order.dropoff_name = door.poi_id, door.name
            order.payload_kg = 2.0 + i
            order.created_time_sec = 10.0 * i
        cls.normal = run_simulation(cls.graph, cls.base, cls.config)
        cls.first, cls.second = cls.normal.orders

    def simulate(self, *events, orders=None, graph=None, **params):
        scenario = replace(self.base, events=list(events),
                           orders=self.base.orders if orders is None else orders)
        return run_simulation(graph or self.graph, scenario, replace(self.config, **params))

    @staticmethod
    def history(result, order):
        return [e for e in result.order_events if e["oid"] == order.order_id]

    def assert_completed_once(self, result):
        for order in result.orders:
            self.assertEqual(order.state, OrderState.COMPLETED)
            states = [e["state"] for e in self.history(result, order)]
            self.assertEqual(states.count("COMPLETED"), 1)
        self.assertEqual(sum(r.completed_orders for r in result.robots), len(result.orders))
        self.assertFalse(any(r.carrying_cargo for r in result.robots))

    def test_shared_trip_has_independent_loading_receipts_and_metrics(self):
        result = self.normal
        self.assert_completed_once(result)
        a, b = result.orders
        extra, = [d for d in result.decisions if d.get("partner")]
        self.assertEqual((extra["partner"], extra["oid"], extra["kg"]), (a.order_id, b.order_id, 5.0))
        self.assertEqual(a.assigned_robot_id, b.assigned_robot_id)
        self.assertEqual(a.pickup_time_sec, b.pickup_time_sec)
        self.assertEqual(b.pickup_time_sec - b.assigned_time_sec, self.config.loading_duration_sec)
        self.assertEqual(a.arrived_time_sec, b.arrived_time_sec)
        self.assertEqual(a.completed_time_sec - a.arrived_time_sec, self.config.user_pickup_duration_sec)
        self.assertEqual(b.completed_time_sec - a.completed_time_sec, self.config.user_pickup_duration_sec)
        held = [f for f in result.replay_frames if f.robot_id == a.assigned_robot_id
                and a.completed_time_sec <= f.sim_time_sec < b.completed_time_sec]
        self.assertTrue(held)
        self.assertTrue(all(f.carrying_cargo and f.order_id == b.order_id for f in held))
        metrics = compute_metrics(result)
        self.assertEqual(metrics["completed_orders"], 2)
        self.assertEqual(metrics["avg_wait_to_arrival_sec"], (a.wait_to_arrival_sec + b.wait_to_arrival_sec) / 2)
        self.assertEqual(metrics["p95_wait_to_arrival_sec"], max(a.wait_to_arrival_sec, b.wait_to_arrival_sec))
        separate = self.simulate(strategy="cost_aware")
        self.assert_completed_once(separate)
        self.assertLess(metrics["total_distance_m"], compute_metrics(separate)["total_distance_m"])
        self.assertFalse(any(d.get("partner") for d in separate.decisions))

    def test_no_prebooking_or_holding_for_a_future_order(self):
        a, b = self.base.orders
        solo = self.simulate(orders=[a])
        release = solo.orders[0].pickup_time_sec + 1
        result = self.simulate(orders=[a, replace(b, created_time_sec=release)])
        self.assert_completed_once(result)
        self.assertEqual(result.orders[0].pickup_time_sec, solo.orders[0].pickup_time_sec)
        self.assertEqual([d for d in result.decisions if d["t"] < release], solo.decisions)
        self.assertTrue(all(e["t"] >= release for e in self.history(result, b)))
        self.assertFalse(any(d.get("partner") for d in result.decisions))

    def test_vehicle_route_and_station_restrictions(self):
        a, b = self.base.orders
        other = self.graph.get_poi("poi_dropoff_yannan")
        other_station = replace(self.graph.get_poi(a.pickup_poi_id), poi_id="poi_aux_pickup", name="西门第二取货站")
        two_stations = replace(self.graph, pois=[*self.graph.pois, other_station])
        restricted = replace(self.graph, edges=[
            replace(edge, max_payload_kg=4.) if edge.edge_id == "edge_yanbei_entry_4" else edge
            for edge in self.graph.edges
        ])
        for label, second, graph in [
            ("vehicle", replace(b, payload_kg=4.6), self.graph),
            ("road", b, restricted),
            ("door", replace(b, dropoff_poi_id=other.poi_id, dropoff_name=other.name), self.graph),
            # 两站共用路网节点，但包裹归属的取货站不同。
            ("pickup", replace(b, pickup_poi_id=other_station.poi_id), two_stations),
        ]:
            with self.subTest(label=label):
                result = self.simulate(orders=[a, second], graph=graph)
                self.assert_completed_once(result)
                self.assertFalse(any(d.get("partner") for d in result.decisions))
                self.assertGreater(result.orders[1].pickup_time_sec, result.orders[0].completed_time_sec)
        limit = self.simulate(orders=[a, replace(b, payload_kg=4.5)])
        self.assertEqual(limit.decisions[1]["kg"], 6.5)

    def test_second_compartment_needs_enough_energy_for_combined_weight(self):
        # 电量在单件和合舱的往返要求之间，允许第一单正常发车，第二单应等回充。
        floors = [next(b["min_battery"] for b in d["bids"] if b["rid"] == d["rid"])
                  for d in self.normal.decisions]
        self.assertGreater(floors[1], floors[0])
        primary = replace(self.base.robots[0], battery_pct=sum(floors) / 2)
        scenario = replace(self.base, robots=[primary, self.base.robots[1]])
        result = run_simulation(self.graph, scenario, self.config)
        self.assert_completed_once(result)
        self.assertEqual(result.orders[0].assigned_time_sec, 0)
        self.assertFalse(any(d.get("partner") for d in result.decisions))
        self.assertGreater(result.orders[1].pickup_time_sec, result.orders[0].completed_time_sec)
        self.assertGreaterEqual(result.robots[0].charge_sessions, 1)

    def test_third_order_never_occupies_an_already_paired_vehicle(self):
        a, b = self.base.orders
        c = replace(b, order_id="ord_003", payload_kg=1., created_time_sec=15.)
        result = self.simulate(orders=[a, b, c])
        self.assert_completed_once(result)
        self.assertEqual(sum(bool(d.get("partner")) for d in result.decisions), 1)
        self.assertGreater(result.orders[2].pickup_time_sec, result.orders[1].completed_time_sec)

    def test_one_no_show_never_blocks_or_resends_the_other_compartment(self):
        for missing in (0, 1):
            with self.subTest(missing=missing):
                orders = list(self.base.orders)
                orders[missing] = replace(orders[missing], missed_pickups=1)
                result = self.simulate(orders=orders)
                self.assert_completed_once(result)
                absent, present = result.orders[missing], result.orders[1-missing]
                self.assertEqual(result.decisions[:2], self.normal.decisions)
                work, = result.recovery_orders
                self.assertEqual(work.order_id, absent.order_id)
                self.assertTrue(work.resolved)
                self.assertLess(present.completed_time_sec, work.created_time_sec)
                self.assertEqual((present.pickup_attempts, present.reassign_count), (1, 0))
                self.assertEqual((absent.pickup_attempts, absent.reassign_count), (2, 1))
                self.assertGreaterEqual(absent.pickup_time_sec, work.resolved_time_sec)
                held = [f for f in result.replay_frames if f.robot_id == work.faulty_robot_id
                        and present.completed_time_sec <= f.sim_time_sec < work.resolved_time_sec]
                self.assertTrue(held)
                self.assertTrue(all(f.carrying_cargo and f.order_id == absent.order_id for f in held))
                self.assertEqual(compute_metrics(result)["total_pickup_timeouts"], 1)

    def test_both_no_shows_recover_together_and_each_signs_once(self):
        result = self.simulate(orders=[replace(o, missed_pickups=1) for o in self.base.orders])
        self.assert_completed_once(result)
        work, = result.recovery_orders
        for order in result.orders:
            self.assertEqual(order.recovery_completed_time_sec, work.resolved_time_sec)
            self.assertEqual(order.pickup_attempts, 2)
        self.assertNotEqual(result.orders[0].completed_time_sec, result.orders[1].completed_time_sec)

    def test_fault_during_second_loading_releases_both_unlocked_orders(self):
        t = self.second.assigned_time_sec + 4
        result = self.simulate(Event(t, "ROBOT_FAULT", "robot_1", 30))
        self.assert_completed_once(result)
        self.assertFalse(result.recovery_orders)
        for order in result.orders:
            released, = [e for e in self.history(result, order) if e["t"] == t]
            self.assertEqual((released["state"], released["cargo"], released["rid"]), ("PENDING", False, None))
            self.assertEqual(order.reassign_count, 1)
            self.assertGreater(order.pickup_time_sec, t + 30)

    def test_road_closed_during_loading_leaves_both_at_station(self):
        t = self.second.assigned_time_sec + 4
        result = self.simulate(Event(t, "CLOSE_EDGE", "edge_hongyan_west"),
                               Event(t + 90, "REOPEN_EDGE", "edge_hongyan_west"))
        self.assert_completed_once(result)
        self.assertFalse(result.recovery_orders)
        self.assertFalse(any(e["cargo"] for e in result.order_events if e["t"] < t + 90))
        self.assertTrue(all(o.pickup_time_sec >= t + 90 for o in result.orders))

    def test_disconnect_freezes_both_without_restarting_loading_or_pickup(self):
        for t, phase, locked in [
            (self.second.assigned_time_sec + 4, "LOADING", False),
            (self.first.pickup_time_sec + 20, "DELIVERING", True),
            (self.first.arrived_time_sec + 4, "WAITING_USER_PICKUP", True),
        ]:
            with self.subTest(phase=phase):
                result = self.simulate(Event(t, "COMM_LOSS", "robot_1", 50))
                self.assert_completed_once(result)
                self.assertEqual(compute_metrics(result)["total_reconnections"], 1)
                for order in result.orders:
                    history = self.history(result, order)
                    frozen, = [e for e in history if e["state"] == "PENDING_VERIFICATION"]
                    resumed = history[history.index(frozen) + 1]
                    self.assertEqual(frozen["cargo"], locked)
                    self.assertEqual(resumed["state"], phase)
                    self.assertGreaterEqual(resumed["t"], t + 50)
                    self.assertEqual(order.history_robot_ids, ["robot_1"])
                    self.assertEqual(order.pickup_attempts, 1)
                    if locked:
                        self.assertEqual(order.pickup_time_sec, self.first.pickup_time_sec)

    def test_loaded_fault_blocks_both_until_one_confirmed_recovery(self):
        t = self.first.pickup_time_sec + 20
        result = self.simulate(Event(t, "ROBOT_FAULT", "robot_1", 10))
        self.assert_completed_once(result)
        work, = result.recovery_orders
        self.assertEqual(work.resolved_time_sec, t + self.config.recovery_duration_sec)
        for order in result.orders:
            self.assertEqual(order.recovery_completed_time_sec, work.resolved_time_sec)
            self.assertEqual(order.fault_occurred_time_sec, t)
            self.assertEqual(order.reassign_count, 1)
            held = [e for e in self.history(result, order) if t <= e["t"] < work.resolved_time_sec]
            self.assertEqual([(e["state"], e["cargo"]) for e in held], [("NEEDS_RECOVERY", True)])
            self.assertGreaterEqual(order.pickup_time_sec, work.resolved_time_sec)
        metrics = compute_metrics(result)
        self.assertEqual(metrics["resolved_recovery_orders"], 1)
        self.assertEqual(metrics["total_reassigns"], 2)

    def test_unconfirmed_cargo_is_held_in_both_compartments_at_cutoff(self):
        t = self.first.pickup_time_sec + 20
        result = self.simulate(Event(t, "ROBOT_FAULT", "robot_1", 10),
                               auto_confirm_recovery=False, max_sim_time_sec=t + 180)
        self.assertEqual(compute_metrics(result)["completed_orders"], 0)
        self.assertFalse(result.recovery_orders[0].resolved)
        self.assertTrue(result.robots[0].carrying_cargo)
        for order in result.orders:
            self.assertIn("RECOVERY_PENDING", order.uncompleted_reason)
            self.assertEqual(order.history_robot_ids, ["robot_1"])
            self.assertTrue(self.history(result, order)[-1]["cargo"])

    def test_hardware_fault_after_first_receipt_recovers_only_the_remaining_order(self):
        t = self.first.completed_time_sec + 4
        result = self.simulate(Event(t, "ROBOT_FAULT", "robot_1", 10))
        self.assert_completed_once(result)
        work, = result.recovery_orders
        self.assertEqual(work.order_id, self.second.order_id)
        self.assertEqual(result.orders[0].completed_time_sec, self.first.completed_time_sec)
        self.assertEqual(result.orders[0].reassign_count, 0)
        self.assertEqual(result.orders[1].reassign_count, 1)


if __name__ == "__main__":
    unittest.main()
