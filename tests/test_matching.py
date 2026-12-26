"""Dispatch choices for heterogeneous couriers and blocked hub workloads."""
from pathlib import Path
from unittest import TestCase

from build_demo import encode_tracks, pack_run
from dispatch import (EnergyModel, OrderState, SimConfig, build_scenario,
                      compute_metrics, run_simulation)
from stepreach_interfaces import CampusGraph


class MatchingTests(TestCase):
    @classmethod
    def setUpClass(cls):
        cls.graph = CampusGraph.load(Path(__file__).resolve().parents[1] / "examples/shahe_delivery.json")

    def setUp(self):
        self.scene = build_scenario("normal", self.graph, order_count=2, fleet_size=2)
        for order, poi, kg in zip(self.scene.orders, ["poi_dropoff_yanbei", "poi_dropoff_yanxi_5"], [2., 6.]):
            order.created_time_sec = 0
            order.dropoff_poi_id = poi
            order.dropoff_name = self.graph.get_poi(poi).name
            order.payload_kg = kg

    def simulate(self, strategy='cost_aware', energy=None):
        return run_simulation(self.graph, self.scene, SimConfig(strategy=strategy), energy)

    def test_save_the_only_capable_courier_for_the_heavy_job(self):
        self.scene.robots[1].max_payload_kg = 3
        greedy = self.simulate('legacy_cost')
        self.assertEqual(sum(d['t'] == 0 for d in greedy.decisions), 1)
        result = self.simulate()
        self.assertEqual([(d['t'], d['rid']) for d in result.decisions],
                         [(0, 'robot_2'), (0, 'robot_1')])
        self.assertEqual(result.decisions[0]['bids'][0]['reason'], 'MATCHED')
        self.assertEqual(compute_metrics(result)['completed_orders'], 2)

    def test_low_battery_can_serve_the_short_order_in_same_batch(self):
        self.scene.robots[1].battery_pct = 48
        self.scene.orders.reverse()
        r = self.simulate()
        self.assertEqual(len([d for d in r.decisions if d['t'] == 0]), 2)
        self.assertEqual(r.orders[0].history_robot_ids, ['robot_2'])
        self.assertFalse(any(e.time_sec == 0 and e.category == 'LOW_BATTERY' for e in r.timeline_logs))
        near = next(d for d in r.decisions if d['oid'] == 'ord_001')
        far = next(d for d in r.decisions if d['oid'] == 'ord_002')
        self.assertLess(near['bids'][1]['min_battery'], 48)
        self.assertEqual(far['bids'][1]['reason'], 'BATTERY')

    def test_charge_reserve_is_real_and_not_rounded_down(self):
        floor = self.simulate().decisions[0]['bids'][0]['min_battery']
        energy = EnergyModel(safety_margin_pct=12)
        self.assertAlmostEqual(self.simulate(energy=energy).decisions[0]['bids'][0]['min_battery'], floor + 4)

    def test_recovery_outranks_a_shorter_new_job(self):
        self.scene.robots[1].max_payload_kg = 1
        self.scene.orders[1].state = OrderState.PENDING_REDELIVERY
        self.scene.orders[1].recovery_completed_time_sec = 0
        r = self.simulate()
        self.assertEqual(r.decisions[0]['oid'], 'ord_002')
        self.assertEqual(r.decisions[0]['priority'], 'recovery')

    def test_simultaneous_partner_uses_one_departure_even_when_two_are_free(self):
        first, other = self.scene.orders
        other.dropoff_poi_id, other.dropoff_name, other.payload_kg = first.dropoff_poi_id, first.dropoff_name, 4.5
        r = self.simulate('paired')
        self.assertEqual(compute_metrics(r)['paired_trips'], 1)
        self.assertEqual(compute_metrics(r)['delivery_trips'], 1)
        after_first = next(e for e in r.robot_events if e['t'] == r.orders[0].completed_time_sec)
        self.assertTrue(after_first['onlyB'])
        self.assertEqual(after_first['oid'], other.order_id)
        self.assertIsNone(after_first['partner'])

    def test_oversize_job_has_explicit_reason(self):
        self.scene.orders[1].payload_kg = 7
        r = self.simulate()
        self.assertTrue(r.orders[1].uncompleted_reason.startswith('PAYLOAD_EXCEEDED'))
        self.assertLess(r.total_sim_time_sec, 2000)

    def test_offline_packing_round_trips_all_fields(self):
        run = pack_run(self.simulate('paired'))
        raw = {'runs': {'normal': {'paired': run}}}
        encoded = encode_tracks(raw)
        self.assertIs(encode_tracks(encoded), encoded)
        for rid, frames in encoded['runs']['normal']['paired']['tracks'].items():
            decoded = [f[:5] + [encoded['trackLabels'][i] for i in f[5:9]] + f[9:] for f in frames]
            self.assertEqual(decoded, run['tracks'][rid])
