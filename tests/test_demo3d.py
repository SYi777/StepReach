"""Check the committed demo, not just the Python objects used to build it."""
from __future__ import annotations

import base64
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

    def test_rendered_map_and_arrivals_use_the_same_doors(self):
        scene = self.model["campus"]
        expected = campus(CampusGraph.load(GRAPH))
        self.assertTrue(scene == json.loads(json.dumps(expected)), "Rebuild the 3D map after geometry changes")
        stops = {p["id"]: p for p in scene["pois"] if p["type"] == "DROPOFF"}
        self.assertEqual(len(stops), 7)
        for name, pair in self.runs.items():
            for strategy, run in pair.items():
                with self.subTest(name=name, strategy=strategy):
                    self.assertEqual({order["poi"] for order in run["orders"]}, set(stops))
                    for order in run["orders"]:
                        if order["arrive"] is None:
                            continue
                        self.assertEqual(order["dest"], stops[order["poi"]]["title"])
                        self.assertIn(order["history"][-1], run["tracks"])

    def test_embedded_renders_and_textures(self):
        self.assertEqual(set(self.model["textures"]),
                         {"grass", "sky", "red_brick", "asphalt", "concrete_tiles_02"})
        self.assertTrue({"Library", "Drum", "Gate1", "Gate6", "Campus"} <= set(self.model["renders"]))
        for key in ("textures", "renders", "aerial"):
            for name, image in self.model[key].items():
                self.assertTrue(image.startswith("data:image/jpeg;base64,/9j/"), name)

    def test_cycles_layers_are_packaged_with_the_correct_cameras(self):
        layers, lenses = self.model["aerial"], self.model["lenses"]
        self.assertEqual(set(lenses), {"overview", "top", "sphere", "library360", "lake360"})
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
                if name in {"top", "overview"}:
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
                    self.assertEqual(m["completed_orders"], 17 if name == "blocked_uncompleted" else 20)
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
        initial = self.runs["fault_demo"]["cost_aware"]["decisions"][0]
        self.assertEqual(initial["bids"][2]["reason"], "BATTERY")

    def test_same_workload_for_both_strategies(self):
        def inputs(run):
            return [(o["id"], o["start"], o["poi"], o["kg"]) for o in run["orders"]]

        for pair in self.runs.values():
            self.assertEqual(inputs(pair["nearest_idle"]), inputs(pair["cost_aware"]))

    def test_regenerate_default_scenario(self):
        graph = CampusGraph.load(ROOT / "examples/shahe_delivery.json")
        scenario = build_scenario("fault_demo", graph, seed=self.model["seed"])
        result = run_simulation(graph, scenario, SimConfig(strategy="cost_aware"))
        stored = self.runs["fault_demo"]["cost_aware"]
        self.assertEqual(compute_metrics(result), stored["metrics"])
        self.assertEqual(result.decisions, stored["decisions"])


if __name__ == "__main__":
    unittest.main()
