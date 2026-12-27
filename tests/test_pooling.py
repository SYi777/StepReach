"""Two-stop tours under changing reachability, connectivity and custody."""
from dataclasses import replace
from pathlib import Path
import unittest

from dispatch import (OrderState, ScheduledScenarioEvent as Event, SimConfig, build_scenario,
                      compute_metrics, run_simulation)
from stepreach_interfaces import CampusGraph


class PooledTrip(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.graph = CampusGraph.load(Path(__file__).resolve().parents[1] / 'examples/shahe_delivery.json')
        cls.cfg = SimConfig(strategy="pooled")
        cls.scene = build_scenario("normal", cls.graph, fleet_size=2, order_count=2)
        cls.scene.robots[1].max_payload_kg = .5
        cls.scene.robots[0].max_payload_kg = 6.5
        for i, name in enumerate(("yannan", "yannan_2")):
            door = cls.graph.get_poi("poi_dropoff_" + name)
            order = cls.scene.orders[i]
            order.dropoff_poi_id, order.dropoff_name = door.poi_id, door.name
            order.payload_kg, order.created_time_sec = 2. + i, 10. * i
        cls.run0 = run_simulation(cls.graph, cls.scene, cls.cfg)
        cls.a, cls.b = cls.run0.orders

    def simulate(self, *events, orders=None, robots=None, cfg=None):
        scene = replace(self.scene, events=list(events), orders=orders or self.scene.orders,
                        robots=robots or self.scene.robots)
        return run_simulation(self.graph, scene, cfg or self.cfg)

    def check_signed(self, run):
        for order in run.orders:
            self.assertEqual(order.state, OrderState.COMPLETED)
            self.assertEqual(sum(e["state"] == "COMPLETED" and e["oid"] == order.order_id
                                 for e in run.order_events), 1)
        self.assertEqual(sum(r.completed_orders for r in run.robots), len(run.orders))
        self.assertFalse(any(r.carrying_cargo for r in run.robots))

    def test_distinct_arrivals_and_one_departure(self):
        self.check_signed(self.run0)
        a, b = self.a, self.b
        self.assertEqual(a.pickup_time_sec, b.pickup_time_sec)
        self.assertLess(a.completed_time_sec, b.arrived_time_sec)
        self.assertEqual((a.pickup_attempts, b.pickup_attempts), (1, 1))
        m = compute_metrics(self.run0)
        self.assertEqual((m["delivery_trips"], m["paired_trips"], m["multi_stop_trips"]), (1, 1, 1))
        self.assertTrue(self.run0.decisions[1]["multi"])
        self.assertGreater(self.run0.decisions[1]["saved_m"], 0)
        self.assertLessEqual(self.run0.decisions[1]["extra_s"], 240)
        self.assertEqual([l.category for l in self.run0.timeline_logs
                          if l.category in ("MULTI_STOP", "NEXT_STOP")], ["MULTI_STOP", "NEXT_STOP"])
        transit = [f for f in self.run0.replay_frames if f.robot_id == a.assigned_robot_id
                   and a.completed_time_sec <= f.sim_time_sec < b.arrived_time_sec]
        self.assertTrue(transit)
        self.assertTrue(all(f.carrying_cargo and f.order_id == b.order_id for f in transit))
        self.assertTrue(any(e["onlyB"] and e["oid"] == b.order_id for e in self.run0.robot_events))
        separate = self.simulate(cfg=SimConfig(strategy="paired"))
        self.assertEqual(compute_metrics(separate)["delivery_trips"], 2)
        self.assertLess(m["total_distance_m"], compute_metrics(separate)["total_distance_m"])

    def test_no_forced_delay_or_future_orders(self):
        a, b = self.scene.orders
        solo = self.simulate(orders=[a])
        t = solo.orders[0].pickup_time_sec + 1
        run = self.simulate(orders=[a, replace(b, created_time_sec=t)])
        self.assertEqual([d for d in run.decisions if d["t"] < t], solo.decisions)
        self.assertEqual(run.orders[0].pickup_time_sec, solo.orders[0].pickup_time_sec)
        self.assertEqual(compute_metrics(run)["multi_stop_trips"], 0)

    def test_excessive_detour_payload_and_energy(self):
        a, b = self.scene.orders
        door = self.graph.get_poi("poi_dropoff_yanxi_5")
        low, spare = self.scene.robots
        floors = [next(b["min_battery"] for b in d["bids"] if b["rid"] == d["rid"])
                  for d in self.run0.decisions]
        self.assertGreater(floors[1], floors[0])
        for case, second, robots in [
            ("detour", replace(b, dropoff_poi_id=door.poi_id, dropoff_name=door.name), None),
            ("payload", replace(b, payload_kg=4.6), None),
            ("battery", b, [replace(low, battery_pct=sum(floors) / 2), spare]),
        ]:
            with self.subTest(case=case):
                run = self.simulate(orders=[a, second], robots=robots)
                self.check_signed(run)
                self.assertEqual(compute_metrics(run)["multi_stop_trips"], 0)
                self.assertGreater(run.orders[1].pickup_time_sec, run.orders[0].completed_time_sec)

    def test_second_door_closes_before_lock(self):
        t = self.b.assigned_time_sec + 3
        run = self.simulate(Event(t, "CLOSE_EDGE", "edge_yannan_entry_2"),
                            Event(t + 140, "REOPEN_EDGE", "edge_yannan_entry_2"))
        self.check_signed(run)
        self.assertFalse(run.recovery_orders)
        self.assertEqual(compute_metrics(run)["multi_stop_trips"], 0)
        self.assertLess(run.orders[0].pickup_time_sec, t + 140)
        self.assertGreater(run.orders[1].pickup_time_sec, t + 140)
        self.assertTrue(any(l.category == 'STATION_HOLD' for l in run.timeline_logs))

    def test_after_first_receipt_only_second_is_recovered(self):
        t = self.a.completed_time_sec
        for events in [
            [Event(t - 5, "CLOSE_EDGE", "edge_yannan_entry_2"),
             Event(t + 90, "REOPEN_EDGE", "edge_yannan_entry_2")],
            [Event(t + 10, "ROBOT_FAULT", "robot_1", 20)],
        ]:
            with self.subTest(events=events):
                run = self.simulate(*events)
                self.check_signed(run)
                a, b = run.orders
                work, = run.recovery_orders
                self.assertTrue(work.resolved)
                self.assertIsNone(work.companion_order_id)
                self.assertEqual(work.order_id, b.order_id)
                self.assertEqual(a.completed_time_sec, t)
                self.assertGreaterEqual(b.pickup_time_sec, work.resolved_time_sec)
                self.assertEqual((a.reassign_count, b.reassign_count), (0, 1))

    def test_missed_pickup_never_fakes_a_second_arrival(self):
        a, b = self.scene.orders
        for i in (0, 1):
            orders = [a, b]
            orders[i] = replace(orders[i], missed_pickups=1)
            run = self.simulate(orders=orders)
            self.check_signed(run)
            work, = run.recovery_orders
            self.assertTrue(work.resolved)
            self.assertEqual(work.order_id, orders[i].order_id)
            self.assertEqual(work.companion_order_id, b.order_id if i == 0 else None)
            self.assertEqual(run.orders[1-i].pickup_attempts, 1)
            self.assertEqual(run.orders[i].pickup_attempts, 2)
            if i == 0:
                self.assertFalse(any(e['state'] == 'WAITING_USER_PICKUP' and e['oid'] == b.order_id
                                     and e['t'] < work.resolved_time_sec for e in run.order_events))

    def test_disconnect_during_first_handoff_and_between_stops(self):
        for t in (self.a.arrived_time_sec + 1, self.a.completed_time_sec + 1):
            with self.subTest(t=t):
                run = self.simulate(Event(t, "COMM_LOSS", "robot_1", 48))
                self.check_signed(run)
                a, b = run.orders
                self.assertEqual(compute_metrics(run)["total_reconnections"], 1)
                self.assertLess(a.completed_time_sec, b.arrived_time_sec)
                self.assertEqual((a.pickup_attempts, b.pickup_attempts), (1, 1))
                self.assertFalse(any(e['state'] == 'WAITING_USER_PICKUP' and e['oid'] == b.order_id
                                     and e['t'] <= a.completed_time_sec for e in run.order_events))
