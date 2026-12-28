"""New strategy invariants on released orders and the nine-door campus."""
import unittest
from pathlib import Path

from dispatch import (OrderState, ScheduledScenarioEvent, SimConfig, build_scenario,
                      compute_metrics, run_simulation)
from dispatch.coordination import select_pairs
from stepreach_interfaces import CampusGraph


class Coordination(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.graph = CampusGraph.load(Path(__file__).resolve().parents[1] / 'examples/shahe_delivery.json')

    def scenario(self, *parcels):
        scenario = build_scenario('normal', self.graph, order_count=len(parcels), fleet_size=2)
        for order, (target, kg) in zip(scenario.orders, parcels):
            poi = self.graph.get_poi('poi_dropoff_' + target)
            order.created_time_sec = 0.
            order.payload_kg = kg
            order.dropoff_poi_id, order.dropoff_name = poi.poi_id, poi.name
        return scenario

    def simulate(self, scenario):
        run = run_simulation(self.graph, scenario, SimConfig(strategy='coordinated'), record_replay=False)
        self.assertEqual(len(run.orders), len(scenario.orders))
        for order in run.orders:
            self.assertEqual(order.state, OrderState.COMPLETED, order.notes)
            self.assertEqual(sum(e['oid'] == order.order_id and e['state'] == 'COMPLETED'
                                 for e in run.order_events), 1)
        self.assertFalse(any(r.carrying_cargo for r in run.robots))
        return run

    def test_matching_optimizes_the_component_instead_of_first_local_choice(self):
        graph = {(0, 1): 12., (1, 2): 19., (2, 3): 11., (4, 5): 3.}
        self.assertEqual(set(select_pairs(graph)), {(0, 1), (2, 3), (4, 5)})
        self.assertEqual(select_pairs({}), [])

    def test_busy_hub_has_bounded_deterministic_fallback(self):
        weights = {(i, j): 10. for i in range(100) for j in range(i + 1, 100)}
        edges = select_pairs(weights)
        self.assertEqual(len(edges), 50)
        self.assertEqual({i for edge in edges for i in edge}, set(range(100)))
        self.assertEqual(edges, select_pairs(weights))

    def test_light_parcels_do_not_consume_each_others_only_free_capacity(self):
        scenario = self.scenario(*[('yannan', kg) for kg in (2., 2., 4.5, 4.5)])
        result = self.simulate(scenario)
        self.assertEqual(compute_metrics(result)['delivery_trips'], 2)
        self.assertEqual([d['kg'] for d in result.decisions if d.get('partner')], [6.5, 6.5])
        self.assertEqual(len({o.pickup_time_sec for o in result.orders}), 1)
        self.assertEqual(len({o.assigned_robot_id for o in result.orders}), 2)

    def test_dropoff_order_can_be_reversed_and_toured_by_one_vehicle(self):
        result = self.simulate(self.scenario(('yannan_4', 2.), ('yannan_2', 3.)))
        first, second = result.decisions
        self.assertEqual(first['oid'], 'ord_002')
        self.assertEqual(second['partner'], first['oid'])
        selected = next(b for b in first['bids'] if b['rid'] == first['rid'])
        self.assertEqual(selected['suggested_partner'], 'ord_001')
        self.assertGreater(selected['saving_s'], 0)
        self.assertLessEqual(second['extra_s'], 240)
        self.assertLess(result.orders[1].completed_time_sec, result.orders[0].arrived_time_sec)
        self.assertEqual(compute_metrics(result)['delivery_trips'], 1)

    def test_pair_is_bound_to_the_vehicle_with_enough_payload(self):
        scenario = self.scenario(('yannan', 2.), ('yannan', 4.5))
        scenario.robots[0].max_payload_kg = 5.
        run = self.simulate(scenario)
        self.assertEqual(run.decisions[0]['bids'][0]['reason'], 'PAIR_LIMIT')
        self.assertTrue(all(o.assigned_robot_id == 'robot_2' for o in run.orders))

    def test_unreleased_parcel_does_not_influence_assignment(self):
        scenario = self.scenario(('yannan', 2.), ('yannan_2', 2.))
        scenario.orders[1].created_time_sec = 80.
        run = self.simulate(scenario)
        solo = self.simulate(self.scenario(('yannan', 2.)))
        self.assertEqual([d for d in run.decisions if d['t'] < 80.], solo.decisions)
        self.assertEqual(run.orders[0].pickup_time_sec, solo.orders[0].pickup_time_sec)

    def test_route_change_releases_soft_reservation_before_loading(self):
        scenario = self.scenario(('yannan_4', 2.), ('yannan_2', 3.))
        scenario.events = [ScheduledScenarioEvent(10., 'CLOSE_EDGE', 'edge_yannan_entry_4'),
                           ScheduledScenarioEvent(110., 'REOPEN_EDGE', 'edge_yannan_entry_4')]
        run = self.simulate(scenario)
        self.assertGreater(run.orders[0].pickup_time_sec, 110.)
        self.assertLess(run.orders[1].pickup_time_sec, 110.)
        self.assertEqual(compute_metrics(run)['paired_trips'], 0)
        self.assertFalse(run.recovery_orders)
