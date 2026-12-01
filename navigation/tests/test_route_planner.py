"""Routing cases where snapping, closures and direction can change the answer."""

import json
import unittest
from pathlib import Path

from navigation.route_planner import RoutePlanner


def graph(bidirectional=True):
    return {
        "schema_version": "stepreach/v1",
        "map_id": "test",
        "frame_id": "map",
        "pois": [],
        "nodes": [
            {"node_id": "a", "x": 0, "y": 0},
            {"node_id": "b", "x": 10, "y": 0},
            {"node_id": "c", "x": 10, "y": 10},
        ],
        "edges": [
            {"edge_id": "ab", "from_node": "a", "to_node": "b", "bidirectional": bidirectional, "length_m": 10, "travel_time_s": 10, "polyline": [[0, 0], [10, 0]]},
            {"edge_id": "bc", "from_node": "b", "to_node": "c", "bidirectional": True, "length_m": 10, "travel_time_s": 10, "polyline": [[10, 0], [10, 10]]},
            {"edge_id": "ca", "from_node": "c", "to_node": "a", "bidirectional": True, "length_m": 14.14, "travel_time_s": 14.14, "polyline": [[10, 10], [0, 0]]},
        ],
    }


class RoutePlannerTests(unittest.TestCase):
    def test_full_map_example_reaches_opposite_edges(self):
        graph_path = Path(__file__).resolve().parents[1] / "data" / "campus_graph_full.json"
        full_graph = json.loads(graph_path.read_text(encoding="utf-8"))
        route = RoutePlanner(full_graph).plan((-466.69, -44.32), (457.37, -135.24),
                                              avoid_terrains=("steps", "narrow"))
        self.assertGreater(route["distance_m"], 1000)
        self.assertGreater(max(p[0] for p in route["polyline"]) - min(p[0] for p in route["polyline"]), 900)

    def test_two_points_inside_same_road_take_direct_segment(self):
        route = RoutePlanner(graph()).plan((2, 0), (8, 0))
        self.assertEqual(route["edge_ids"], ["ab"])
        self.assertEqual(route["distance_m"], 6)
        self.assertEqual(route["polyline"], [(2.0, 0.0), (8.0, 0.0)])

    def test_one_way_endpoint_can_be_reached_via_other_roads(self):
        route = RoutePlanner(graph(bidirectional=False)).plan((10, 0), (0, 0))
        self.assertEqual(route["edge_ids"], ["bc", "ca"])
        self.assertAlmostEqual(route["distance_m"], 24.14)

    def test_closure_forces_detour(self):
        route = RoutePlanner(graph()).plan((0, 0), (10, 0), blocked_edge_ids={"ab"})
        self.assertEqual(route["edge_ids"], ["ca", "bc"])
        self.assertAlmostEqual(route["distance_m"], 24.14)


if __name__ == "__main__":
    unittest.main()
