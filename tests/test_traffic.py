"""逐帧检验仿真交通约束、任务去重、断联恢复和遥测接入。"""
from __future__ import annotations

import json
import math
from pathlib import Path
import unittest

from dispatch.energy import EnergyModel
from dispatch.models import RobotStateRecord, ScheduledScenarioEvent
from dispatch.sim_world import CampusSimWorld
from stepreach_interfaces import (
    AckStatus, CampusGraph, CommandAction, DispatchCommand, GraphEdge, GraphNode,
    InProcessBus, LegType, MapUpdateAction, MapUpdateEvent, MessageType, NavState,
    Poi, PoiType, Pose2D, ReasonCode, TerrainType, ValidationError,
    build_all_schemas, parse_message,
)


class TestSingleLane(unittest.TestCase):
    """构造一条直路，起始两车相向，第三车跟第一车同向。"""

    def setup_road(self, terrain=TerrainType.NARROW, events=(), lane=False):
        self.graph = CampusGraph(
            map_id="two_ends",
            nodes=[GraphNode("a", 0, 0), GraphNode("b", 20, 0)],
            edges=[GraphEdge(
                "ab", "a", "b", 20., width_m=4., travel_time_s=20.,
                terrain=terrain, narrow_single_lane=lane, max_speed_mps=1.,
                polyline=[[0, 0], [6, 0], [14, 0], [20, 0]],
            )],
            pois=[
                Poi("depot", PoiType.DEPOT, "出发点", "a", 0, 0),
                Poi("goal", PoiType.DROPOFF, "另一端", "b", 20, 0),
            ],
        )
        fleet = [RobotStateRecord(rid, "wheel_legged", Pose2D(x, 0), 95.)
                 for rid, x in (("one", 0), ("two", 20), ("three", 0))]
        self.bus = InProcessBus()
        self.world = CampusSimWorld(self.graph, self.bus, fleet, EnergyModel(),
                                    depot_poi_id="depot", events=list(events))
        self.agents = self.world.agents
        self.acks, self.nav, self.telemetry = [], [], []
        self.bus.subscribe(MessageType.COMMAND_ACK, self.acks.append)
        self.bus.subscribe(MessageType.NAV_STATUS, self.nav.append)
        self.bus.subscribe(MessageType.ROBOT_TELEMETRY, self.telemetry.append)

    def send(self, rid, task=None, goal=None, action=CommandAction.NAVIGATE_TO, update=0):
        target = goal or ("depot" if rid == "two" else "goal")
        self.bus.publish(DispatchCommand(
            robot_id=rid, command_id=f"cmd{len(self.acks)}", task_id=task or rid,
            task_update_id=update, timestamp=0., action=action,
            leg_type=LegType.TO_DROPOFF if action == CommandAction.NAVIGATE_TO else None,
            target=self.graph.to_target_point(target) if action == CommandAction.NAVIGATE_TO else None,
        ))
        return self.acks[-1]

    def test_fifo_mutual_exclusion_and_exit(self):
        for terrain, lane in [(TerrainType.STEPS, False), (TerrainType.NARROW, False), (TerrainType.FOOTWAY, True)]:
            with self.subTest(terrain=terrain):
                self.setup_road(terrain=terrain, lane=lane)
                for rid in self.agents:
                    self.send(rid)
                for t in range(65):
                    self.world.step(t, 1.)
                    self.assertLessEqual(sum(0 < a.pose.x < 20 for a in self.agents.values()), 1)
                self.assertEqual([n.robot_id for n in self.nav if n.state == NavState.ARRIVED],
                                 ["one", "two", "three"])
                m = self.world.traffic_stats
                self.assertEqual((m["narrow_entries"], m["narrow_releases"], m["narrow_active"]), (3, 3, 0))
                self.assertEqual((m["narrow_waits"], m["narrow_wait_sec"], m["narrow_max_wait_sec"]), (2, 60, 40))
                self.assertEqual(m["narrow_peak_occupancy"], 1)
                self.assertEqual(m["narrow_pending"], 0)
                self.assertTrue(any(n.reason_code == ReasonCode.TRAFFIC_WAIT for n in self.nav))

    def test_cancel_or_pause_removes_waiter_and_does_not_hold_up_next_vehicle(self):
        for action in [CommandAction.CANCEL, CommandAction.PAUSE]:
            with self.subTest(action=action):
                self.setup_road()
                for rid in self.agents:
                    self.send(rid)
                self.world.step(0, 1.)
                self.send("two", action=action)
                for t in range(1, 45):
                    self.world.step(t, 1.)
                self.assertEqual(self.agents["three"].last_completed_task_id, "three")
                self.assertEqual(self.world.traffic_stats["narrow_pending"], 0)
                self.assertEqual(self.agents["two"].total_distance_m, 0)

    def test_fault_releases_permit_but_physical_blocker_is_protected(self):
        self.setup_road(events=[ScheduledScenarioEvent(5, "ROBOT_FAULT", "one", 3)])
        self.send("one")
        self.send("two")
        for t in range(10):
            self.world.step(t, 1.)
        self.assertEqual(self.world.traffic_stats["narrow_active"], 0)
        self.assertEqual(self.agents["two"].total_distance_m, 0.)
        self.assertTrue(any(e.category == "NARROW_RELEASE" for e in self.world.traffic_events))
        self.send("one", task="resume")
        for t in range(10, 50):
            self.world.step(t, 1.)
        self.assertEqual(self.agents["two"].last_completed_task_id, "two")

    def test_stopped_owner_does_not_force_permanent_queue(self):
        self.setup_road()
        self.send("one")
        self.send("two")
        self.world.step(0, 1.)
        self.send("one", action=CommandAction.CANCEL)
        for t in range(1, 120):
            self.world.step(t, 1.)
        self.assertEqual(self.world.traffic_stats["narrow_pending"], 0)
        self.assertEqual(self.agents["two"].total_distance_m, 0.)
        self.assertTrue(any(s.state == NavState.FAILED and s.robot_id == "two" for s in self.nav))

    def test_control_checks_task_and_version(self):
        self.setup_road()
        self.send("one", task="live", update=2)
        for action in [CommandAction.CANCEL, CommandAction.PAUSE, CommandAction.RESUME]:
            for task, update in [("old", 2), ("live", 1)]:
                ack = self.send("one", task=task, update=update, action=action)
                self.assertEqual(ack.ack_status, AckStatus.REJECTED)
                self.assertEqual(ack.reason_code, ReasonCode.TASK_MISMATCH)
        self.world.step(1, 1.)
        self.assertEqual(self.agents["one"].active_task_id, "live")
        self.assertEqual(self.agents["one"].total_distance_m, 1.)

    def test_closure_blocks_entry_and_allows_only_retreat(self):
        self.setup_road(events=[ScheduledScenarioEvent(12, "CLOSE_EDGE", "ab")])
        self.send("one")
        for t in range(13):
            self.world.step(t, 1.)
        self.assertEqual(self.agents["one"].pose.x, 12.)
        self.assertEqual(self.nav[-1].reason_code, ReasonCode.ROAD_CLOSED)
        self.assertEqual(self.send("one", task="unsafe").ack_status, AckStatus.REJECTED)
        self.assertEqual(self.send("two").ack_status, AckStatus.REJECTED)
        self.assertEqual(self.send("one", "withdraw", "depot").ack_status, AckStatus.ACCEPTED)
        for t in range(13, 25):
            self.world.step(t, 1.)
            self.assertAlmostEqual(self.agents["one"].pose.x, 24-t)
        self.assertEqual(self.world.traffic_stats["narrow_active"], 0)

    def test_obstacle_timeout_strictly_over_30s(self):
        for duration in [30., 31., 40.]:
            with self.subTest(duration=duration):
                self.setup_road(events=[ScheduledScenarioEvent(3, "OBSTACLE_BLOCK", "one", duration)])
                self.send("one")
                for t in range(45):
                    self.world.step(t, 1.)
                failures = [n for n in self.nav if n.reason_code == ReasonCode.OBSTACLE_TIMEOUT]
                if duration == 30:
                    self.assertFalse(failures)
                    self.assertGreater(self.agents["one"].total_distance_m, 3)
                else:
                    self.assertEqual([n.blocked_edge_id for n in failures], ["ab"])
                    self.assertEqual(self.world.traffic_stats["narrow_active"], 0)

    def test_comm_loss_stops_motion_and_suppresses_feedback_until_reconnect(self):
        self.setup_road(events=[ScheduledScenarioEvent(4, "COMM_LOSS", "one", 9)])
        self.send("one")
        self.send("two")
        for t in range(14):
            self.world.step(t, 1.)
            if 4 <= t < 13:
                self.assertEqual(self.agents["one"].pose.x, 4.)
                self.assertEqual(self.agents["two"].pose.x, 20.)
        self.assertFalse(any(m.robot_id == "one" and 4 <= m.timestamp < 13 for m in self.nav + self.telemetry))
        self.assertTrue(any(m.robot_id == "one" and m.timestamp == 13 and m.task_id == "one" for m in self.nav))

    def test_broad_road_keep_right_spacing_and_speed_limit(self):
        self.setup_road(terrain=TerrainType.ASPHALT)
        for rid in self.agents:
            self.send(rid)
        a, b, c = self.agents.values()
        for t in range(11):
            self.world.step(t, 1.)
        self.assertGreater(abs(a.pose.y-b.pose.y), 1.5)
        self.assertGreaterEqual(a.pose.x - c.pose.x, 2.49)
        self.bus.publish(MapUpdateEvent(event_id="speed", map_id=self.graph.map_id, edge_id="ab",
                                        action=MapUpdateAction.SET_SPEED_LIMIT, speed_limit_mps=.3, timestamp=11))
        prev = (a.pose.x, a.pose.y)
        self.world.step(11, 1.)
        self.assertAlmostEqual(math.dist(prev, (a.pose.x, a.pose.y)), .3)
        self.assertEqual(self.world.traffic_stats["narrow_entries"], 0)

    def test_retask_tracks_current_polyline_without_jumping(self):
        self.setup_road()
        self.graph.edges[0].polyline = [[0, 0], [0, 8], [20, 8], [20, 0]]
        self.send("one")
        for t in range(12):
            self.world.step(t, 1.)
        self.send("one", task="reroute", goal="depot")
        for t in range(12, 24):
            prev = self.agents["one"].pose
            self.world.step(t, 1.)
            p = self.agents["one"].pose
            self.assertLessEqual(math.hypot(prev.x-p.x, prev.y-p.y), 1.000001)
            self.assertTrue(p.x == 0 or p.y == 8)
        self.assertEqual(self.agents["one"].last_completed_task_id, "reroute")

    def test_wire_telemetry_does_not_default_to_healthy(self):
        root = Path(__file__).resolve().parents[1]
        sample = json.loads((root / "examples" / "sample_messages.json").read_text(encoding="utf-8"))
        msg = sample["messages"]["7_robot_telemetry_normal"]
        for group in ("power", "safety", "fault", "velocity"):
            with self.subTest(group=group):
                with self.assertRaises(ValidationError):
                    parse_message({key: value for key, value in msg.items() if key != group})
                with self.assertRaises(ValidationError):
                    parse_message({**msg, group: {}})
        for name, expected in build_all_schemas().items():
            self.assertEqual(json.loads((root / "schemas" / name).read_text(encoding="utf-8")), expected)


if __name__ == "__main__":
    unittest.main()
