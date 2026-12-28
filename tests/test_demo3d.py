"""Check the committed demo, not just the Python objects used to build it."""
from __future__ import annotations

import base64
import csv
import json
import math
from pathlib import Path
import tempfile
import unittest

from build_demo import GRAPH, ROOT, SCENES, STRATEGIES, WEB, write_page
from shahe_scene import campus
from dispatch import SimConfig, build_scenario, compute_metrics, run_simulation
from stepreach_interfaces import CampusGraph


class Demo3DTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.html = (WEB / "StepReach-3D.html").read_text(encoding="utf-8")
        payload = cls.html.split('<script id="model" type="application/json">', 1)[1].split("</script>", 1)[0]
        cls.model = json.loads(payload)
        cls.runs = cls.model["runs"]

    def test_offline_bundle_matches_renderer_source(self):
        self.assertNotIn("<script src=", self.html)
        self.assertNotIn("<link rel=\"stylesheet\"", self.html)
        with tempfile.TemporaryDirectory() as tmp:
            out = Path(tmp) / "repacked.html"
            write_page(out, self.model)
            self.assertTrue(self.html == out.read_text(encoding="utf-8"),
                            "Rebuild the offline page after changing the renderer")

    def test_every_landmark_has_offline_notes_and_opt_in_sources(self):
        groups = self.model["siteReferences"]
        keys = [key for g in groups for key in g["views"]]
        self.assertCountEqual(keys, [v[0] for v in self.model["campus"]["views"]])
        for group in groups:
            self.assertTrue(group["limits"].strip() and group["detail"].strip())
            self.assertTrue(group["sources"])
            for source in group["sources"]:
                self.assertTrue(source["caption"] and source["url"].startswith("https://"))
                self.assertNotIn("vd_source=", source["url"])
                self.assertNotIn("spm_id_from=", source["url"])
        self.assertNotIn("<iframe", self.html)

    def test_rendered_map_and_arrivals_use_the_same_doors(self):
        scene = self.model["campus"]
        expected = campus(CampusGraph.load(GRAPH))
        self.assertTrue(scene == json.loads(json.dumps(expected)), "Rebuild the 3D map after geometry changes")
        stops = {p["id"]: p for p in scene["pois"] if p["type"] == "DROPOFF"}
        self.assertEqual(len(stops), 9)
        for name, pair in self.runs.items():
            for strategy, run in pair.items():
                with self.subTest(name=name, strategy=strategy):
                    self.assertEqual({order["poi"] for order in run["orders"]}, set(stops))
                    for order in run["orders"]:
                        if order["arrive"] is None:
                            continue
                        self.assertEqual(order["dest"], stops[order["poi"]]["title"])
                        self.assertIn(order["history"][-1], run["tracks"])

    def test_dispatch_report_uses_the_current_routes(self):
        with (ROOT / "docs/policy_trials.csv").open(encoding="utf-8-sig", newline="") as f:
            rows = list(csv.DictReader(f))
        report = (WEB / "dispatch_report.html").read_text(encoding="utf-8")
        embedded, _ = json.JSONDecoder().raw_decode(report.split("const data=", 1)[1])
        self.assertEqual(embedded, rows)
        # The original report retains its legacy comparator. The new tour
        # strategy and a second pooled run live in the paired study.
        with (ROOT / "docs/coordinated_trials.csv").open(encoding="utf-8-sig", newline="") as f:
            rows.extend(r for r in csv.DictReader(f) if r["group"] == "main")
        matched = set()
        for row in rows:
            scene, policy = row["scene"], row["strategy"]
            if row["seed"] != "42" or policy not in self.runs[scene]:
                continue
            matched.add((scene, policy))
            metrics = self.runs[scene][policy]["metrics"]
            for key in ("total_distance_m", "avg_wait_to_arrival_sec", "completed_orders"):
                self.assertAlmostEqual(float(row[key]), metrics[key], msg=(scene, policy, key))
        self.assertEqual(matched, {(s, k) for s, runs in self.runs.items() for k in runs})

    def test_offline_door_plan_and_road_labels(self):
        image = self.model["entrancePlan"]
        self.assertTrue(image.startswith("data:image/svg+xml;base64,"))
        self.assertEqual(base64.b64decode(image.split(",")[1]),
                         (ROOT / "docs/shahe_entrances.svg").read_bytes())
        for edge in self.model["campus"]["edges"]:
            self.assertIn(edge["id"] + ": '", self.html)
        self.assertNotIn("poi_dropoff_yanxi_13", self.html)
        self.assertNotIn("poi_dropoff_yanxi_24", self.html)

    def test_embedded_renders_and_textures(self):
        self.assertEqual(set(self.model["textures"]),
                         {"grass", "sky", "red_brick", "asphalt", "concrete_tiles_02"})
        self.assertTrue({"Library", "Drum", "Gate1", "Gate6", "Campus"} <= set(self.model["renders"]))
        for key in ("textures", "renders", "aerial"):
            for name, image in self.model[key].items():
                self.assertTrue(image.startswith("data:image/jpeg;base64,/9j/"), name)

    def test_lab_panorama_looks_into_the_court_from_above_the_first_step(self):
        x, y, eye_height, upper = self.model["lenses"]["lab360"]
        self.assertAlmostEqual(upper, math.pi / 2)
        self.assertGreater(eye_height, 1.4)
        self.assertLess(eye_height, 1.9)
        start, _, _, end = self.model["campus"]["labCourt"]["pts"]
        self.assertLess(math.hypot(x - (start[0]+end[0])/2, y - (start[1]+end[1])/2), 1.1)
        self.assertIn('data-eye="lab360"', self.html)
        self.assertIn('id="court360"', self.html)

    def test_cycles_layers_are_packaged_with_the_correct_cameras(self):
        layers, lenses = self.model["aerial"], self.model["lenses"]
        gates = {f"door{d['number']}": d for d in self.model["campus"]["pois"] if d.get("wall")}
        views = {'view_'+v[0]: v for v in self.model['campus']['views'] if v[0]!='portico'}
        self.assertEqual(set(lenses), {"overview", "top", "sphere", "library360", "lake360", "lab360", "view_innerstreet_tall", "view_labwest_tall", "view_librarysouth_tall", "view_librarysteps_tall",
                                          "view_librarydeck_tall", "view_librarywalk_tall", "view_northline_tall"} | set(gates) | set(views))
        self.assertEqual(set(layers), set(lenses) | {"daylight"})
        for name, image in layers.items():
            with self.subTest(layer=name):
                data = base64.b64decode(image.partition(",")[2], validate=True)
                self.assertEqual(data, (WEB / "aerial" / (name + ".jpg")).read_bytes())
                self.assertEqual(data[-2:], b"\xff\xd9")
                if name == "daylight":
                    continue
                lens = lenses[name]
                self.assertTrue(all(math.isfinite(n) for n in lens))
                if name.endswith("_tall"):
                    landscape = lenses[name.removesuffix("_tall")]
                    self.assertEqual(lens[:5] + lens[6:], landscape[:5] + landscape[6:])
                    self.assertAlmostEqual(lens[5] * 1400, landscape[5] * 4000)
                elif name in views:
                    _, _, _, u, v, h, az, pitch, distance = views[name]
                    self.assertEqual(len(lens), 7)
                    self.assertAlmostEqual(lens[0], u*math.cos(.33)-v*math.sin(.33), places=4)
                    self.assertAlmostEqual(lens[1], u*math.sin(.33)+v*math.cos(.33), places=4)
                    self.assertEqual(lens[2:], [az, pitch, distance, .52, h])
                elif name in gates:
                    p = gates[name]
                    self.assertEqual(len(lens), 7)
                    self.assertEqual(lens[:2], p['wall'])
                    self.assertAlmostEqual(lens[2], p["yaw"] - math.pi/2 + p["viewAngle"])
                    self.assertAlmostEqual(lens[4], p["viewDistance"])
                    self.assertAlmostEqual(lens[6], 2.28)
                elif name in {"top", "overview"}:
                    self.assertEqual(len(lens), 6)
                    self.assertGreater(lens[4], 0)
                    self.assertGreater(lens[5], 0)
                else:
                    self.assertEqual(len(lens), 4)
                    self.assertGreater(lens[2], 0)
                    self.assertTrue(0 < lens[3] <= math.pi / 2)
                    self.assertIn(f'data-eye="{name}"', self.html)

    def test_order_and_track_history(self):
        self.assertEqual(set(self.runs), set(SCENES))
        roads = {e["id"] for e in self.model["campus"]["edges"]}
        for name, pair in self.runs.items():
            self.assertEqual(set(pair), set(STRATEGIES))
            for strategy, run in pair.items():
                with self.subTest(scene=name, strategy=strategy):
                    m = run["metrics"]
                    self.assertEqual(m["completed_orders"], 18 if name == "blocked_uncompleted" else 20)
                    self.assertLessEqual(m["narrow_peak_occupancy"], 1)
                    self.assertTrue(all(c["edge_id"] in roads for c in run["closures"]))
                    self.assertEqual(len(run["tracks"]), 3)
                    for track in run["tracks"].values():
                        self.assertEqual(track[0][0], 0)
                        self.assertEqual(track[-1][0], m["total_sim_time_sec"])
                        self.assertTrue(all(a[0] < b[0] for a, b in zip(track, track[1:])))
                    for order in run["orders"]:
                        events = [e for e in run["orderEvents"] if e["oid"] == order["id"]]
                        self.assertGreaterEqual(events[0]["t"], order["start"])
                        self.assertEqual(events[-1]["state"], order["state"])
                        self.assertTrue(all(a["t"] <= b["t"] for a, b in zip(events, events[1:])))
                        if order["state"] == "UNCOMPLETED":
                            self.assertIn("NO_ROUTE", order["reason"])

    def test_decisions_explain_every_successful_dispatch(self):
        for pair in self.runs.values():
            for run in pair.values():
                self.assertEqual(len(run["decisions"]), sum(e["cat"] == "DISPATCH" for e in run["logs"]))
                for decision in run["decisions"]:
                    self.assertEqual({b["rid"] for b in decision["bids"]}, set(run["tracks"]))
                    eligible = [b for b in decision["bids"] if b["reason"] == "ELIGIBLE"]
                    self.assertEqual(min(eligible, key=lambda b: b["score"])["rid"], decision["rid"])
                    self.assertTrue(all(b["battery"] >= b["min_battery"] for b in eligible))
        run = self.runs["fault_demo"]["cost_aware"]
        self.assertGreater(run["metrics"]["total_reroutes"], 0)
        self.assertTrue({"CARGO_RECOVERY", "DIRECT_REASSIGN", "REROUTE"} <= {e["cat"] for e in run["logs"]})
        initial = run["decisions"][0]
        self.assertEqual(initial["bids"][2]["reason"], "BATTERY")

    def test_offline_paired_study_and_new_strategy(self):
        study = self.model['study']
        self.assertEqual({k: len(v) for k, v in study.items()}, {'main': 20, 'validation': 16, 'holdout': 16})
        self.assertIn('value="coordinated"', self.html)
        self.assertIn('id="studyOpen"', self.html)
        for sample in study['main']:
            if sample['seed'] != self.model['seed']:
                continue
            scene = self.runs[sample['scene']]
            for i, policy in enumerate(('pooled', 'coordinated')):
                m = scene[policy]['metrics']
                self.assertEqual(m['completed_orders'], sample['signed'])
                self.assertEqual(m['avg_wait_to_arrival_sec'], sample['metrics'][0][i])
                self.assertEqual(m['p95_wait_to_arrival_sec'], sample['metrics'][1][i])
                self.assertEqual(m['total_distance_m'], sample['metrics'][2][i])
            self.assertEqual([o['id'] for o in scene['pooled']['orders'] if o['state'] == 'COMPLETED'],
                             [o['id'] for o in scene['coordinated']['orders'] if o['state'] == 'COMPLETED'])

    def test_same_workload_for_both_strategies(self):
        def inputs(run):
            return [(o["id"], o["start"], o["poi"], o["kg"]) for o in run["orders"]]

        for pair in self.runs.values():
            for strategy in STRATEGIES:
                self.assertEqual(inputs(pair["nearest_idle"]), inputs(pair[strategy]))

    def test_regenerate_default_scenario(self):
        graph = CampusGraph.load(ROOT / "examples/shahe_delivery.json")
        scenario = build_scenario("fault_demo", graph, seed=self.model["seed"])
        result = run_simulation(graph, scenario, SimConfig(strategy="cost_aware"))
        stored = self.runs["fault_demo"]["cost_aware"]
        self.assertEqual(compute_metrics(result), stored["metrics"])
        self.assertEqual(result.decisions, stored["decisions"])


if __name__ == "__main__":
    unittest.main()
