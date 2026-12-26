"""Offline replay timing, graph validation and fleet-size regression checks."""
from __future__ import annotations

from contextlib import redirect_stderr, redirect_stdout
from io import StringIO
import json
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile
import unittest
from unittest.mock import patch

from PIL import Image

from dispatch import SimConfig, build_scenario, export_interactive_html, run_simulation
import run_dispatch_sim as cli
from stepreach_interfaces import CampusGraph

ROOT = Path(__file__).resolve().parent.parent
GRAPH = ROOT / "examples/campus_graph_sample.json"
BASE_MAP = ROOT / "assets/shahe_topdown.png"
BOUNDS = json.loads((ROOT / "assets/shahe_topdown.json").read_text("utf-8"))["coordinate_system"]["bounds_xy_m"]


def payload(page: str) -> dict:
    return json.loads(page.split("const DATA = ", 1)[1].split(";\nconst BG_SRC", 1)[0])


class ReplayTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.graph = CampusGraph.load(GRAPH)
        scene = build_scenario("resilience", cls.graph, order_count=6, fleet_size=5)
        # Coarse positions deliberately put the communication outage between samples.
        cls.result = run_simulation(cls.graph, scene, SimConfig(strategy="cost_aware", replay_sample_interval_sec=60))
        with tempfile.TemporaryDirectory() as tmp:
            path = export_interactive_html(cls.graph, cls.result, BASE_MAP, BOUNDS, Path(tmp) / "index.html")
            cls.page = path.read_text("utf-8")
        cls.data = payload(cls.page)

    def test_replay_carries_timestamped_assignments(self):
        self.assertIn("5 机 6 单", self.page)
        self.assertEqual(len(set(self.data["colors"].values())), 5)
        self.assertEqual(len(self.data["orders"]), 6)
        self.assertEqual(len(self.data["timeline"][0]["robots"]), 5)
        for order in self.data["orders"]:
            self.assertNotIn("robot", order)  # A final, joined assignment chain leaked future IDs.
            self.assertEqual(order["events"], [e for e in self.result.order_events if e["oid"] == order["id"]])
        first = self.data["orders"][0]["events"]
        self.assertIn("PENDING_VERIFICATION", {e["state"] for e in first})
        self.assertIn("PENDING_REDELIVERY", {e["state"] for e in first})
        self.assertTrue(any(not e["online"] for e in self.data["robotEvents"]["robot_1"]))
        self.assertEqual([w["t1"] for w in self.data["recoveries"]],
                         [w.resolved_time_sec for w in self.result.recovery_orders])

    def test_unconfirmed_recovery_is_not_closed_by_timer(self):
        scene = build_scenario("resilience", self.graph, order_count=1, fleet_size=2)
        scene.title = "测试 <标题>"
        scene.orders[0].dropoff_name = "</script><b>楼门</b>"
        cfg = SimConfig(auto_confirm_recovery=False, max_sim_time_sec=1201, replay_sample_interval_sec=60)
        result = run_simulation(self.graph, scene, cfg)
        with tempfile.TemporaryDirectory() as tmp:
            out = export_interactive_html(self.graph, result, BASE_MAP, BOUNDS, Path(tmp) / "replay.html")
            page = out.read_text("utf-8")
        self.assertIn("测试 &lt;标题&gt;", page)
        self.assertEqual(page.count("</script>"), 1)
        data = payload(page)
        self.assertEqual(data["orders"][0]["dest"], scene.orders[0].dropoff_name)
        self.assertTrue(data["recoveries"])
        self.assertIsNone(data["recoveries"][0]["t1"])
        self.assertEqual(data["orders"][0]["events"][-1]["state"], "UNCOMPLETED")
        self.assertEqual(data["orders"][0]["events"][-1]["t"], 1201)

    @unittest.skipUnless(shutil.which("node"), "Node.js unavailable for optional browser-script smoke test")
    def test_seek_restores_order_and_robot_at_same_time(self):
        # Test the actual offline page with a minimal canvas/DOM stand-in, without a browser dependency.
        harness = """
const assert = require('node:assert/strict');
const ctxStub = new Proxy({}, { get: (_, name) => name === 'measureText' ? () => ({width:120}) : () => {} });
const dom = {};
const document = { getElementById: id => dom[id] ||= {getContext: () => ctxStub}, querySelectorAll: () => [] };
class Image { set src(value) { this.complete = true; this.onload(); } }
function requestAnimationFrame() {}
"""
        checks = """
const order = DATA.orders[0];
const events = order.events;
const outage = events.find(e => e.state === 'PENDING_VERIFICATION');
const recovered = events.find(e => e.state === 'PENDING_REDELIVERY');
assert(!dom.ordersBody.innerHTML.includes('ord_002'));
assert(!dom.subTitle.textContent.includes('完成'));
const initial = dom.ordersBody.innerHTML;
const second = events.filter(e => e.t <= recovered.t).at(-1);
assert.notEqual(second.rid, outage.rid);
assert(!initial.includes(second.rid));
seekTo(duration);
assert.equal(dom.kDone.textContent, '6/6');
seekTo(outage.t);
assert(dom.ordersBody.innerHTML.includes('断联待核实'));
assert(dom.robotsPanel.innerHTML.includes('断联待核实'));
seekTo(recovered.t - 0.01);
assert.equal(orderStateAt(order,playTime).state, 'NEEDS_RECOVERY');
seekTo(recovered.t);
assert.equal(orderStateAt(order,playTime).robot, second.rid);
assert.equal(orderStateAt(order,playTime).wait, null);
seekTo(0);
assert.equal(dom.ordersBody.innerHTML, initial);
assert(!dom.robotsPanel.innerHTML.includes('断联待核实'));
"""
        script = self.page.split("<script>", 1)[1].split("</script>", 1)[0]
        result = subprocess.run(["node", "-"], input=harness + script + checks, encoding="utf-8",
                                capture_output=True, timeout=15)
        self.assertEqual(result.returncode, 0, result.stderr[-1200:])


class SimulatorCliTests(unittest.TestCase):
    def test_missing_scenario_edge_fails_before_writing(self):
        graph = CampusGraph.load(GRAPH)
        target = "edge_yannan_narrow_shortcut"
        graph.edges = [edge for edge in graph.edges if edge.edge_id != target]
        with tempfile.TemporaryDirectory() as tmp:
            path, out = Path(tmp) / "map.json", Path(tmp) / "out"
            graph.save(path)
            args = ["sim", "--graph", str(path), "--out", str(out), "--scenario", "resilience", "--fleet", "5"]
            with patch.object(sys, "argv", args), redirect_stderr(StringIO()) as errors:
                with self.assertRaises(SystemExit) as error:
                    cli.main()
                self.assertEqual(error.exception.code, 2)
                self.assertIn(target, errors.getvalue())
                self.assertFalse(out.exists())

    def test_two_robots_two_strategies(self):
        with tempfile.TemporaryDirectory() as tmp:
            args = ["sim", "--out", tmp, "--scenario", "normal", "--fleet", "2", "--orders", "2", "--compare"]
            with patch.object(sys, "argv", args), redirect_stdout(StringIO()):
                cli.main()
            for strategy in ("nearest_idle", "cost_aware"):
                folder = Path(tmp) / ("normal_" + strategy)
                page = (folder / "sim_replay.html").read_text("utf-8")
                self.assertIn("2 机 2 单", page)
                self.assertEqual(set(payload(page)["colors"]), {"robot_1", "robot_2"})
                with Image.open(folder / "sim_overview.png") as overview:
                    overview.verify()


if __name__ == "__main__":
    unittest.main()
