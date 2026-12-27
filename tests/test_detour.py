"""窄道预测绕行只修改当前任务的剩余折线，不能绕过交通或电量约束。"""
from __future__ import annotations

import math
import unittest

from dispatch.energy import EnergyModel
from dispatch.models import RobotStateRecord, ScheduledScenarioEvent, SimConfig
from dispatch.sim_world import CampusSimWorld
from stepreach_interfaces import (
    CampusGraph, CommandAction, CompartmentState, DispatchCommand, GraphEdge, GraphNode,
    InProcessBus, LegType, MessageType, NavigationConstraints, Poi, PoiType, Pose2D, TerrainType,
)


class TestDetours(unittest.TestCase):
    def setup_road(self, strategy="paired", events=(), battery=95., closed=False):
        length = math.hypot(10., 8.)
        self.graph = CampusGraph(
            map_id="detour",
            nodes=[GraphNode("a", 0., 0.), GraphNode("b", 20., 0.), GraphNode("v", 10., 8.)],
            edges=[
                GraphEdge("ab", "a", "b", 20., 1.5, 20., terrain=TerrainType.NARROW, max_speed_mps=1.),
                GraphEdge("av", "a", "v", length, 4., length, max_speed_mps=1., closed=closed,
                          terrain=TerrainType.FOOTWAY, max_payload_kg=5.),
                GraphEdge("vb", "v", "b", length, 4., length, max_speed_mps=1.),
            ],
            pois=[
                Poi("depot", PoiType.DEPOT, "基地", "a", 0., 0.),
                Poi("goal", PoiType.DROPOFF, "楼门", "b", 20., 0.),
            ],
        )
        fleet = [RobotStateRecord("return", "wheel_legged", Pose2D(20., 0.), 95.),
                 RobotStateRecord("loaded", "wheel_legged", Pose2D(0., 0.), battery)]
        self.bus = InProcessBus()
        self.world = CampusSimWorld(self.graph, self.bus, fleet, EnergyModel(), events=list(events),
                                    depot_poi_id="depot", traffic_config=SimConfig(strategy=strategy))
        self.loaded = self.world.agents["loaded"]
        self.telemetry = []
        self.bus.subscribe(MessageType.ROBOT_TELEMETRY, self.telemetry.append)
        self.bus.publish(DispatchCommand(
            robot_id="return", command_id="cmd1", task_id="task1", timestamp=0.,
            action=CommandAction.NAVIGATE_TO, leg_type=LegType.TO_CHARGE,
            target=self.graph.to_target_point("depot"),
        ))

    def dispatch(self, **constraints):
        self.bus.publish(DispatchCommand(
            robot_id="loaded", command_id="cmd2", task_id="task2", timestamp=0.,
            action=CommandAction.NAVIGATE_TO, leg_type=LegType.TO_DROPOFF, order_id="delivery",
            target=self.graph.to_target_point("goal"), constraints=NavigationConstraints(**constraints),
        ))

    def test_return_and_delivery_are_planned_together(self):
        for strategy in ("cost_aware", "paired"):
            with self.subTest(strategy=strategy):
                self.setup_road(strategy)
                self.dispatch(payload_kg=3.)
                self.assertEqual(self.loaded.planned_edge_ids, ["av", "vb"])
                for t in range(32):
                    self.world.step(t, 1.)
                self.assertEqual(self.loaded.last_completed_task_id, "task2")
                self.assertGreater(self.loaded.total_distance_m, 25.)
                stats = self.world.traffic_stats
                self.assertEqual((stats["narrow_wait_sec"], stats["narrow_detours"]), (0, 1))
                self.assertEqual((stats["narrow_entries"], stats["narrow_releases"]), (1, 1))

    def test_queue_keeps_elapsed_wait_during_breakdown_and_comm_loss(self):
        for event in ("ROBOT_FAULT", "COMM_LOSS"):
            with self.subTest(event=event):
                self.setup_road(events=[ScheduledScenarioEvent(18, event, "return", 12.)])
                for t in range(17):
                    self.world.step(t, 1.)
                self.dispatch()
                self.assertEqual(self.loaded.planned_edge_ids, ["ab"])
                for t in range(17, 60):
                    self.world.step(t, 1.)
                    if 18 <= t < 30:
                        self.assertNotEqual(self.loaded.current_edge_id, "ab")
                        self.assertEqual(self.world.agents["return"].pose.x, 2.)
                events = [e for e in self.world.traffic_events if e.category == "NARROW_DIVERT"]
                self.assertEqual(len(events), 1)
                self.assertGreater(events[0].time_sec, 17.)
                self.assertEqual(self.world.traffic_stats["narrow_wait_sec"], events[0].time_sec - 17.)
                self.assertEqual(self.world.traffic_stats["narrow_pending"], 0)
                self.assertEqual(self.loaded.last_completed_task_id, "task2")
                cargo = [m.compartment_state for m in self.telemetry if m.robot_id == "loaded" and m.timestamp >= 17.]
                self.assertEqual(set(cargo), {CompartmentState.LOADED_LOCKED})

    def test_failed_detour_does_not_release_a_stationary_robot(self):
        self.setup_road(closed=True, events=[ScheduledScenarioEvent(6, "COMM_LOSS", "return", 15.)])
        self.dispatch()
        for t in range(58):
            self.world.step(t, 1.)
            if 6 <= t < 21:
                self.assertEqual(self.loaded.total_distance_m, 0.)
                self.assertEqual(self.world.traffic_stats["narrow_active"], 1)
                self.assertEqual(self.world.traffic_stats["narrow_pending"], 1)
        self.assertEqual(self.loaded.last_completed_task_id, "task2")
        self.assertEqual(self.world.traffic_stats["narrow_wait_sec"], 36.)
        self.assertEqual(self.world.traffic_stats["narrow_detours"], 0)

    def test_no_eligible_detour_keeps_original_route_and_wait(self):
        for setup, constraints in [
            ({"strategy": "legacy_cost"}, {}), ({"strategy": "nearest_idle"}, {}),
            ({"strategy": "pooled"}, {}),  # 绕行更耗电，保留下一站的预算
            ({"closed": True}, {}), ({"battery": 30.}, {}), ({}, {"payload_kg": 6.}),
            ({}, {"avoid_terrains": [TerrainType.FOOTWAY]}), ({}, {"blocked_edge_ids": ["vb"]}),
            ({}, {"max_speed_mps": .2}),
        ]:
            with self.subTest(setup=setup, constraints=constraints):
                self.setup_road(**setup)
                self.dispatch(**constraints)
                self.assertEqual(self.loaded.planned_edge_ids, ["ab"])
                for t in range(130):
                    self.world.step(t, 1.)
                self.assertEqual(self.loaded.last_completed_task_id, "task2")
                stats = self.world.traffic_stats
                self.assertEqual((stats["narrow_wait_sec"], stats["narrow_detours"]), (20, 0))
                self.assertEqual((stats["narrow_entries"], stats["narrow_releases"]), (2, 2))
