"""与九处楼门、配送路网、三维实体及仿真轨迹有关的一致性检查。"""
import csv
import json
import math
import re
import unittest

from shapely.geometry import LineString, Point, Polygon
from shapely.ops import unary_union
from shapely.prepared import prep

from dispatch import CampusRouter, SimConfig, build_scenario, run_simulation
from shahe_scene import GRAPH, ROOT, campus, xy
from stepreach_interfaces import CampusGraph, MotionMode, NavState, PoiType


class ShaheDeliveryTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.graph = CampusGraph.load(GRAPH)
        cls.scene = campus(cls.graph)
        cls.stops = {p.poi_id: p for p in cls.graph.pois_by_type(PoiType.DROPOFF)}
        cls.nodes = {n.node_id: (n.x, n.y) for n in cls.graph.nodes}
        # 架空连廊上方是楼体，底层留出通行空间。
        cls.ground = {b["id"]: Polygon(b["pts"]) for b in cls.scene["buildings"] if b.get("lift", 0) <= 2.4}
        cls.solid = unary_union(list(cls.ground.values()))

    def test_building_reference_coverage(self):
        index = (ROOT / "docs/shahe_building_index.md").read_text(encoding="utf-8")
        parts = [part["id"] for part in self.scene["buildings"]]
        ids = re.findall(r"`([a-zA-Z0-9_]+)`", index)
        self.assertCountEqual(ids, parts)
        self.assertEqual(len(set(ids)), len(parts))

    def test_all_building_parts_have_a_survey_and_an_available_camera(self):
        rows = json.loads((ROOT / "assets/shahe_survey.json").read_text(encoding="utf-8"))
        parts = [part["id"] for part in self.scene["buildings"]]
        self.assertCountEqual([key for r in rows for key in r["ids"]], parts)
        views = {v[0] for v in self.scene["views"]}
        sources = json.loads((ROOT / "assets/shahe_references.json").read_text(encoding="utf-8"))
        self.assertCountEqual([key for r in sources for key in r["views"]], views)
        for row in rows:
            with self.subTest(parts=row["ids"]):
                self.assertTrue(row["views"] and set(row["views"]) <= views)
                self.assertTrue(row["source"].startswith("https://"))
                self.assertTrue(row["basis"] and row["change"] and row["limit"])

    def test_courtyards_and_yanbei_connector(self):
        # North and south dorm wings are linked below the original eaves.
        parts = {part["id"]: part for part in self.scene["buildings"]}
        self.assertLess(parts["yb4low"]["h"], min(parts[k]["h"] for k in ("yb4", "yb4n")))
        for u, v in [(420, 190), (439, -165)]:
            self.assertFalse(self.solid.covers(Point(*xy(u, v))))

    def test_public_teaching_roof_follows_campus_outline(self):
        # The covered area includes the southeast overhang. This comparison
        # checks plan alignment only, not the accuracy of the elevations.
        base = json.loads((ROOT / "assets/shahe_topdown.json").read_text(encoding="utf-8"))
        way = next(b for b in base["buildings"] if b["id"] == "way/1458664382")
        target = Polygon(way["footprint_parts"][0])
        roof = unary_union([Polygon(b["pts"]) for b in self.scene["buildings"]
                            if b["style"] == "teaching" and b["id"] != "teach_link"])
        self.assertGreater(roof.intersection(target).area / roof.union(target).area, .98)
        self.assertLess(roof.hausdorff_distance(target), 1)
        for pt in [(90, 12), (100, 12), (120, 0), (139, -8)]:
            self.assertFalse(roof.covers(Point(*xy(*pt))), pt)

    def test_published_position_sheet_matches_all_parts(self):
        with (ROOT / "docs/shahe_positions.csv").open(encoding="utf-8-sig", newline="") as f:
            rows = list(csv.DictReader(f))
        parts = {b["id"]: b for b in self.scene["buildings"]}
        self.assertCountEqual((r["标识"] for r in rows), parts.keys())
        c, s = math.cos(.33), math.sin(.33)
        for row in rows:
            part = parts[row["标识"]]
            bounds = Polygon([(c*x + s*y, c*y - s*x) for x, y in part["pts"]]).bounds
            for key, value in zip(("现西 u", "现南 v", "现东 u", "现北 v", "现高"), (*bounds, part["h"])):
                self.assertAlmostEqual(float(row[key]), value, delta=.002, msg=(part["id"], key))

    def test_courtyard_link_spans_the_two_landings(self):
        bridge = next(b for b in self.scene["buildings"] if b["id"] == "teach_link")
        self.assertGreater(bridge["lift"], 2.4)
        self.assertLess(bridge["h"], 7)
        floor = Polygon(bridge["pts"])
        self.assertAlmostEqual(floor.area, 7.5 * 8.4, delta=.03)
        for side in ("teach_n", "teach_e"):
            # Shared edges of the rounded world coordinates can differ by a millimetre.
            shared = floor.boundary.intersection(self.ground[side].boundary.buffer(.002))
            self.assertGreater(shared.length, 8.39, side)
        self.assertTrue(LineString([xy(88.25, 1), xy(88.25, 44)]).disjoint(self.solid))

    def test_north_frontages_share_one_street_setback(self):
        road = next(r for r in self.scene["roads"] if r.get("id") == "hongyan")
        centre = LineString(road["points"])
        for key in ("teach_n", "teach_e", "12463933", "lab_n", "lab_n2", "lab_n3", "lab_n4"):
            wall = self.ground[key].exterior
            # Test the whole northern edge, not just the nearest corner.
            self.assertGreater(wall.intersection(centre.buffer(39.31)).length, 9.98, key)
            self.assertAlmostEqual(wall.distance(centre), 39.3, delta=.004, msg=key)
        ends = [max(centre.distance(Point(p)) for p in self.ground[key].exterior.coords)
                for key in ("yb5", "yb6")]
        self.assertLess(abs(ends[0] - ends[1]), 2)

    def test_streets_and_delivery_clearances(self):
        roads = self.scene["roads"]
        streets = {r.get("id"): r["width_m"] for r in roads}
        for key, width in [("hongyan", 16), ("guomai", 15), ("guomai_w", 14), ("xuezhi", 7.2)]:
            self.assertEqual(streets[key], width)
        for r in roads:
            paved = (Polygon(r["walk_outline"]) if r.get("walk_outline") else
                     LineString(r["points"]).buffer(r["width_m"] / 2 + r["walk_m"]))
            self.assertTrue(paved.disjoint(self.solid), r.get("id"))
        visible = unary_union([LineString(r["points"]).buffer(r["width_m"] / 2) for r in roads])
        for edge in self.scene["edges"]:
            self.assertLess(LineString(edge["pts"]).difference(visible).length, .21, edge["id"])

    def test_tree_trunks_clear_pavement_and_doors(self):
        paved = [LineString(r["points"]).buffer(r["width_m"] / 2 + r["walk_m"]) for r in self.scene["roads"]]
        parking = [Point(p["x"], p["y"]).buffer(6) for p in self.scene["pois"]]
        forbidden = prep(unary_union([*paved, self.solid, *parking]))
        for x, y, _, _ in self.scene["trees"]:
            self.assertFalse(forbidden.intersects(Point(x, y)), (x, y))

    def test_teaching_portico_is_clear_under_the_eave(self):
        parts = {b["id"]: b for b in self.scene["buildings"] if b["style"] == "teaching"}
        eave = parts["teach_pass"]
        self.assertGreater(eave["lift"], 19)
        self.assertEqual(eave["h"], parts["teach_e"]["h"])
        for pt in [(146, -4), (155, 1), (167, 13)]:
            point = Point(*xy(*pt))
            self.assertTrue(Polygon(eave["pts"]).covers(point), pt)
            self.assertFalse(self.solid.covers(point), pt)
        self.assertTrue(self.ground["teach_n"].covers(Point(*xy(77, 6))))
        self.assertTrue(Polygon(parts["teach_mid"]["pts"]).covers(Point(*xy(90, 58))))

    def test_lab_terraces_and_courtyards(self):
        lab = {b["id"]: b for b in self.scene["buildings"] if b["style"] == "laboratory"}
        self.assertEqual(lab["12463933"]["h"], 24)
        for side in ("lab_n", "lab_s"):
            levels = [lab[side + i] for i in ("", "2", "3", "4")]
            self.assertEqual([b["h"] for b in levels], [6.35, 11.35, 15.55, 19.55])
            for lower, upper in zip(levels, levels[1:] + [lab["12463933"]]):
                self.assertTrue(self.ground[lower["id"]].touches(self.ground[upper["id"]]))
        for part in lab:
            if part != "919010294":
                self.assertTrue(self.ground[part].disjoint(self.ground["919010294"]))

    def test_lab_west_court_and_visitor_cameras(self):
        courtyard = self.scene["labCourt"]
        pit = Polygon(courtyard["pts"])
        self.assertTrue(pit.is_valid)
        self.assertAlmostEqual(pit.area, courtyard["width"] * (courtyard["end"] - courtyard["start"]), delta=.08)
        # The east edge goes under the projecting hall, never under either classroom wing.
        self.assertGreater(pit.intersection(self.ground["919010294"]).area, 40)
        for ident, footprint in self.ground.items():
            if ident != "919010294":
                self.assertTrue(pit.disjoint(footprint), ident)
        for edge in self.scene["edges"]:
            self.assertGreaterEqual(pit.distance(LineString(edge["pts"])), .8, edge["id"])
        views = {key: pose for key, _, _, *pose in self.scene["views"]}
        for key in ("labcourt", "labwest"):
            u, v, h, bearing, pitch, distance = views[key]
            target = Point(*xy(u, v))
            self.assertTrue(pit.contains(target), key)
            du, dv = math.sin(bearing) * math.cos(pitch), -math.cos(bearing) * math.cos(pitch)
            eye = Point(target.x + du * distance, target.y + dv * distance)
            self.assertLess(eye.x, target.x)
            eye_height = h + distance * math.sin(pitch)
            for building in self.scene["buildings"]:
                if building.get("lift", 0) <= eye_height <= building["h"]:
                    self.assertFalse(Polygon(building["pts"]).covers(eye), (key, building["id"]))
            self.assertGreater(eye_height, 1.4)
            if key == "labcourt":
                self.assertTrue(LineString([eye, target]).disjoint(self.solid))
                self.assertLess(eye_height, 2.4)

    def test_yanbei_two_walkin_faces_courtyard(self):
        door = next(p for p in self.scene["walkins"] if p["id"] == "yb2")
        x, y = door["wall"]
        self.assertLess(Point(x,y).distance(self.ground["yb2"].boundary), .01)
        for step in (.1, 1, 2, 3):
            front = Point(x + step*math.sin(door["angle"]), y - step*math.cos(door["angle"]))
            self.assertFalse(self.solid.contains(front))

    def test_nine_doorways_and_parking_headings(self):
        doors = {p["id"]: p for p in self.scene["pois"] if p["type"] == "DROPOFF"}
        expected = {"yn1e": "南门", "yn2": "南门", "yn4": "南门", "yb4": "西门",
                    "yanxi_1": "南门", "yanxi_2": "北门", "yanxi_3": "南门",
                    "yanxi_4": "北门", "yanxi_5": "南门"}
        self.assertEqual(len(self.stops), 9)
        self.assertEqual(set(doors), set(self.stops))
        self.assertEqual({p.building_id: doors[k]["face"] for k, p in self.stops.items()}, expected)
        for key, p in self.stops.items():
            with self.subTest(stop=key):
                wall, stop = Point(doors[key]["wall"]), Point(p.x, p.y)
                self.assertLess(wall.distance(self.ground[p.building_id].boundary), .02)
                self.assertGreater(stop.distance(self.solid), p.arrival_radius_m)
                self.assertLess(stop.distance(wall), 3.1)
                self.assertAlmostEqual(p.yaw, math.atan2(wall.y - p.y, wall.x - p.x), delta=.001)

    def test_entrance_side_and_access_passages(self):
        # A short ray along the parking heading must enter the intended building.
        # Check the other side as well, especially at the edges of the arcades.
        entrances = {p["id"]: p for p in self.scene["pois"] if "wall" in p}
        for key, stop in self.stops.items():
            x, y = entrances[key]["wall"]
            n = math.cos(stop.yaw), math.sin(stop.yaw)
            self.assertTrue(self.ground[stop.building_id].contains(Point(x+.3*n[0], y+.3*n[1])))
            self.assertFalse(self.solid.covers(Point(x-.3*n[0], y-.3*n[1])))
        for poi, link in [("yanbei", "yb4pass"), ("yannan", "yn1b"), ("yannan_2", "yn2b")]:
            p = self.stops["poi_dropoff_"+poi]
            arch = next(b for b in self.scene["buildings"] if b["id"] == link)
            self.assertGreater(arch["lift"], 2.4)
            self.assertTrue(Polygon(arch["pts"]).contains(Point(p.x, p.y)))
        for p in self.scene["walkins"]:
            self.assertLess(Point(p["wall"]).distance(self.ground[p["id"]].boundary), .02)
        self.assertNotIn("yanxi_13", self.ground)
        self.assertNotIn("yanxi_24", self.ground)

    def test_route_geometry(self):
        self.assertEqual(self.graph.map_id, self.scene["map_id"])
        rendered = {e["id"]: e for e in self.scene["edges"]}
        self.assertEqual(set(rendered), {e.edge_id for e in self.graph.edges})
        for p in self.graph.pois:
            self.assertEqual((p.x, p.y), self.nodes[p.node_id])
        for e in self.graph.edges:
            with self.subTest(edge=e.edge_id):
                self.assertEqual(rendered[e.edge_id]["pts"], e.polyline)
                self.assertEqual(rendered[e.edge_id]["width"], e.width_m)
                route = LineString(e.polyline)
                self.assertEqual(route.coords[0], self.nodes[e.from_node])
                self.assertEqual(route.coords[-1], self.nodes[e.to_node])
                self.assertAlmostEqual(route.length, e.length_m, delta=.01)
                self.assertAlmostEqual(e.travel_time_s, e.length_m / e.max_speed_mps, delta=.01)
                self.assertGreaterEqual(route.distance(self.solid), .8)
                self.assertTrue(route.buffer(e.width_m / 2, cap_style="flat").disjoint(self.solid))

    def test_closures(self):
        router = CampusRouter(self.graph)
        start = self.graph.get_poi("poi_pickup_west_gate").node_id
        for edge in ("edge_yannan_narrow_shortcut", "edge_yanbei_entry_4"):
            self.assertIn(edge, {e.edge_id for e in self.graph.edges})
            router.close_edge(edge)
            for stop in self.stops.values():
                unavailable = edge == "edge_yanbei_entry_4" and stop.building_id == "yb4"
                self.assertEqual(router.shortest_path(start, stop.node_id) is None, unavailable)

    def test_each_delivery_arrives_at_its_door(self):
        scenario = build_scenario("normal", self.graph, order_count=9, seed=42)
        run = run_simulation(self.graph, scenario, SimConfig(replay_sample_interval_sec=1.0))
        self.assertEqual({o.dropoff_poi_id for o in run.orders}, set(self.stops))
        frames = {(f.order_id, f.sim_time_sec): f for f in run.replay_frames if f.order_id}
        for order in run.orders:
            with self.subTest(order=order.order_id):
                p = self.stops[order.dropoff_poi_id]
                self.assertIsNotNone(order.completed_time_sec)
                frame = frames[order.order_id, order.arrived_time_sec]
                self.assertEqual((frame.nav_state, frame.motion_mode), (NavState.ARRIVED, MotionMode.STOPPED))
                self.assertTrue(frame.carrying_cargo)
                self.assertEqual((frame.x, frame.y), (p.x, p.y))
                self.assertAlmostEqual(frame.yaw, p.yaw, delta=.001)
