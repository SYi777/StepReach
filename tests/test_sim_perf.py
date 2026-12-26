"""缓存、仿真进度与批量评测模式的一致性。"""
from pathlib import Path
import unittest

from dispatch import (
    CampusRouter, CampusSimWorld, EnergyModel, RobotStateRecord, SimConfig,
    build_scenario, compute_metrics, run_simulation,
)
from stepreach_interfaces import (
    CampusGraph, CommandAction, DispatchCommand, GraphEdge, GraphNode, InProcessBus,
    LegType, MapUpdateAction, MapUpdateEvent, MessageType, NavState, Poi, PoiType,
    Pose2D, TerrainType,
)

ROOT = Path(__file__).resolve().parents[1]


class TestRouteCache(unittest.TestCase):
    def setUp(self):
        self.graph = CampusGraph(
            map_id="alternates", pois=[],
            nodes=[GraphNode("a", 0, 0), GraphNode("b", 5, 0), GraphNode("c", 10, 0)],
            edges=[
                GraphEdge("ab", "a", "b", 5., width_m=2., max_speed_mps=1., travel_time_s=5.),
                GraphEdge("bc", "b", "c", 5., width_m=2., max_speed_mps=1., travel_time_s=5.,
                          terrain=TerrainType.RAMP, max_payload_kg=5.),
                GraphEdge("detour", "a", "c", 16., width_m=3., max_speed_mps=1., travel_time_s=16.),
            ],
        )
        self.router = CampusRouter(self.graph)

    def test_constraints_and_detached_segments(self):
        path = self.router.shortest_path
        direct = path("a", "c", payload_kg=4.)
        self.assertEqual(direct.edge_ids, ("ab", "bc"))
        self.assertIs(path("a", "c", payload_kg=5.), direct)
        self.assertEqual(path("a", "c", payload_kg=5.01).edge_ids, ("detour",))
        self.assertEqual(path("a", "c", avoid_terrains=iter([TerrainType.RAMP])).edge_ids, ("detour",))
        extra = ["ab"]
        self.assertEqual(path("a", "c", extra_blocked_edges=extra).edge_ids, ("detour",))
        extra.clear()
        self.assertIs(path("a", "c", extra_blocked_edges=extra), direct)
        self.assertEqual(path("c", "a").edge_ids, ("bc", "ab"))
        self.router.build_route_segments(direct).clear()
        self.assertEqual(len(self.router.build_route_segments(direct)), 2)

    def test_invalidate_positive_and_negative_results_per_instance(self):
        path = self.router.shortest_path
        direct = path("a", "c")
        other = CampusRouter(self.graph)
        self.router.close_edge("bc")
        self.assertEqual(path("a", "c").edge_ids, ("detour",))
        self.router.close_edge("detour")
        self.assertIsNone(path("a", "c"))
        self.assertEqual(other.shortest_path("a", "c"), direct)
        self.router.reopen_edge("bc")
        self.assertEqual(path("a", "c"), direct)
        self.router.reopen_edge("detour")
        self.router.set_speed_limit("bc", .25)
        self.assertEqual(path("a", "c").edge_ids, ("detour",))
        by_distance = path("a", "c", weight="distance")
        self.assertEqual(by_distance.edge_ids, direct.edge_ids)
        self.assertEqual(by_distance.total_time_s, 25.)
        revision = self.router.revision
        self.router.reopen_edge("bc")
        self.router.set_speed_limit("bc", .25)
        self.assertEqual(self.router.revision, revision)
        self.router.set_speed_limit("bc", 1.)
        self.assertEqual(path("a", "c"), direct)

    def test_live_eta_refreshes_on_speed_update_and_tracks_only_remaining_edges(self):
        self.graph.pois = [Poi("start", PoiType.DEPOT, "A", "a", 0, 0),
                           Poi("end", PoiType.DROPOFF, "C", "c", 10, 0)]
        bus = InProcessBus()
        self.addCleanup(bus.close)
        robot = RobotStateRecord("r1", "wheel_legged", Pose2D(0., 0.), 90.)
        world = CampusSimWorld(self.graph, bus, [robot], EnergyModel(), depot_poi_id="start")
        states = []
        bus.subscribe(MessageType.NAV_STATUS, states.append)
        bus.publish(DispatchCommand(
            robot_id="r1", command_id="go", task_id="task", timestamp=0.,
            action=CommandAction.NAVIGATE_TO, leg_type=LegType.TO_DROPOFF,
            target=self.graph.to_target_point("end"),
        ))
        world.step(0., 1.)
        self.assertEqual(states[-1].progress.eta_sec, 9.)
        bus.publish(MapUpdateEvent(
            event_id="slow", map_id=self.graph.map_id, edge_id="bc", timestamp=1.,
            action=MapUpdateAction.SET_SPEED_LIMIT, speed_limit_mps=.5,
        ))
        world.step(1., 1.)
        self.assertEqual(states[-1].progress.eta_sec, 13.)
        for t in range(2, 5):
            world.step(t, 1.)
        self.assertEqual(states[-1].progress.planned_edge_ids, ["bc"])
        self.assertEqual(states[0].progress.planned_edge_ids, ["ab", "bc"])
        world.router.close_edge("ab")  # 已驶离，不能误报前方封路
        world.step(5., 1.)
        self.assertEqual(states[-1].state, NavState.RUNNING)
        self.assertEqual(states[-1].progress.eta_sec, 9.)
        world.router.set_speed_limit("bc", 1.)
        world.step(6., 1.)
        self.assertEqual(states[-1].progress.eta_sec, 3.5)


class TestBatchSimulation(unittest.TestCase):
    def test_skip_replay_only(self):
        graph = CampusGraph.load(ROOT / "examples" / "shahe_delivery.json")
        scenario = build_scenario("normal", graph, order_count=2, fleet_size=2)
        config = SimConfig(strategy="cost_aware")
        full = run_simulation(graph, scenario, config)
        batch = run_simulation(graph, scenario, config, record_replay=False)
        self.assertTrue(full.replay_frames)
        self.assertEqual(batch.replay_frames, [])
        self.assertEqual(compute_metrics(batch), {**compute_metrics(full), "replay_frame_count": 0})
        self.assertEqual(batch.order_events, full.order_events)
        self.assertEqual(batch.decisions, full.decisions)
