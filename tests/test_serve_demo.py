"""本地服务只读取固定页面，并仅向同源调用者提供受限的仿真接口。"""
from http.client import HTTPConnection
import json
from threading import Thread
import unittest
from unittest.mock import patch

import serve_demo as demo

BASE = dict(scene="normal", fleet=2, orders=1, seed=42)
CLOSE = dict(type="CLOSE_EDGE", target="edge_yanbei_entry_4", at=10, duration=20)


class TestLocalSimulation(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.enterClassContext(patch.object(demo.Handler, "log_request"))
        cls.httpd = demo.DemoServer()
        cls.thread = Thread(target=cls.httpd.serve_forever, kwargs={"poll_interval": .05}, daemon=True)
        cls.thread.start()

    @classmethod
    def tearDownClass(cls):
        cls.httpd.shutdown()
        cls.thread.join(timeout=2)
        cls.httpd.server_close()

    def request(self, data=None, *, method="POST", path="/simulate", **headers):
        conn = HTTPConnection(*self.httpd.server_address, timeout=30)
        try:
            defaults = ({"Content-Type": "application/json", "Origin": self.httpd.origin}
                        if method == "POST" else {})
            headers = {k: v for k, v in {**defaults, **headers}.items() if v is not None}
            body = (data if isinstance(data, bytes) else json.dumps(data).encode()) if method == "POST" else None
            conn.request(method, path, body, headers)
            r = conn.getresponse()
            content = r.read()
            self.assertIsNone(r.getheader("Access-Control-Allow-Origin"))
            if r.getheader("Content-Type").startswith("application/json"):
                content = json.loads(content)
                if r.status >= 400:
                    self.assertEqual(set(content), {"error"})
                    self.assertTrue(content["error"])
            return r.status, content
        finally:
            conn.close()

    def test_page_only_and_loopback(self):
        self.assertEqual(self.httpd.server_address[0], "127.0.0.1")
        self.assertGreater(self.httpd.server_port, 0)
        with patch.object(demo, "PAGE") as page:
            page.read_bytes.return_value = b"<html>StepReach</html>"
            for path in ("/", "/demo3d/StepReach-3D.html"):
                self.assertEqual(self.request(method="GET", path=path), (200, page.read_bytes.return_value))
            for path in ("/README.md", "/../serve_demo.py", "/simulate", "/assets/shahe_topdown.json"):
                self.assertEqual(self.request(method="GET", path=path)[0], 404)
            self.assertEqual(page.read_bytes.call_count, 2)
        self.assertEqual(self.request(method="GET", path="/", Host="localhost:8123")[0], 403)

    def test_report_assets_only(self):
        for name, magic in [("dispatch_report.html", b"const data="), ("StepReach-Go2W.png", b"PNG")]:
            status, content = self.request(method="GET", path="/demo3d/" + name)
            self.assertEqual(status, 200)
            self.assertIn(magic, content)
        for name in ("player.js", "dispatch_report.template.html", "../dispatch/models.py"):
            self.assertEqual(self.request(method="GET", path="/demo3d/" + name)[0], 404)

    def test_reject_cross_origin_and_non_json(self):
        with patch.object(demo, "simulate") as simulate:
            for origin in (None, "null", "http://example.com", "http://127.0.0.1:1"):
                self.assertEqual(self.request(BASE, Origin=origin)[0], 403)
            self.assertEqual(self.request(BASE, Host="localhost")[0], 403)
            self.assertEqual(self.request(BASE, **{"Sec-Fetch-Site": "cross-site"})[0], 403)
            self.assertEqual(self.request(BASE, **{"Content-Type": "text/plain"})[0], 415)
            self.assertEqual(self.request(BASE, path="/")[0], 404)
            self.assertEqual(self.request(b"x" * (demo.MAX_BODY+1))[0], 413)
            for body in (b"{", b"null", b'{"seed":2,"seed":5}', b"\xff", b"[]"):
                self.assertEqual(self.request(body)[0], 400)
            simulate.assert_not_called()

    def test_block_concurrent_simulations(self):
        with self.httpd.compute:
            self.assertEqual(self.request(BASE)[0], 429)
        self.assertEqual(self.request({})[0], 400)

    def test_bad_parameters(self):
        with patch.object(demo, "run_simulation") as run:
            for delta in (dict(extra=0), dict(orders=0), dict(fleet=False), dict(fleet=6),
                          dict(seed=1000000), dict(scene=[]), dict(orders=101), dict(seed=1.1)):
                self.assertEqual(self.request({**BASE, **delta})[0], 400)
            for event in ({}, {"type": "NOT_AN_EVENT"}, {"at": -1}, {"target": "robot_1"},
                          {"duration": 10**6}, {"type": "ROBOT_FAULT", "target": "robot_3"}):
                self.assertEqual(self.request({**BASE, "incident": {**CLOSE, **event} if event else {}})[0], 400)
            run.assert_not_called()

    def test_event_schedules_and_permanent_closure(self):
        graph = demo.CampusGraph.load(demo.GRAPH)
        for event_type in ("COMM_LOSS", "ROBOT_FAULT", "OBSTACLE_BLOCK"):
            incident = dict(CLOSE, type=event_type, target="robot_2")
            scene, _ = demo.prepare(dict(BASE, incident=incident), graph)
            self.assertEqual([event_type], [e.event_type for e in scene.events])
        scene, _ = demo.prepare(dict(BASE, scene="blocked_uncompleted",
                                     incident=dict(CLOSE, at=595, duration=20)), graph)
        self.assertEqual([(595, "CLOSE_EDGE")],
                         [(e.time_sec, e.event_type) for e in scene.events if e.target_id == CLOSE["target"]])
        scene, limit = demo.prepare(dict(BASE, scene="fault_demo", orders=100, fleet=5, seed=999999,
                                        incident=dict(CLOSE, target="edge_yannan_narrow_shortcut",
                                                      at=3550, duration=100)), graph)
        self.assertEqual([3000, 3650], [e.time_sec for e in scene.events if e.target_id.startswith("edge_")])
        self.assertEqual(limit, 30000)
        self.assertEqual(len(scene.orders), 100)
        self.assertEqual(len(scene.robots), 5)
        self.assertEqual(demo.prepare(dict(BASE, incident=None), graph)[0].events, [])

    def test_end_to_end_compute_all_strategies(self):
        status, data = self.request(dict(BASE, incident=CLOSE))
        self.assertEqual(status, 200)
        self.assertEqual(set(data), {"pooled", "paired", "cost_aware", "nearest_idle", "coordinated"})
        for key, run in data.items():
            self.assertEqual(run["metrics"]["strategy"], key)
            self.assertEqual(run["metrics"]["completed_orders"], 1)
            self.assertEqual(set(run["tracks"]), {"robot_1", "robot_2"})
            self.assertEqual([(e["time_sec"], e["closed"]) for e in run["closures"]],
                             [(10, True), (30, False)])
            self.assertTrue(run["orderEvents"])

    def test_incident_control_reuses_order_ids_and_omits_tracks(self):
        self.assertEqual(self.request(dict(BASE, incident=CLOSE), path="/control")[0], 400)
        self.assertEqual(self.request(BASE, path="/control", Origin="null")[0], 403)
        status, controls = self.request(BASE, path="/control")
        self.assertEqual(status, 200)
        runs = demo.simulate(BASE)
        self.assertEqual(set(controls), set(runs))
        for policy, control in controls.items():
            self.assertNotIn("tracks", control)
            self.assertEqual(control["metrics"]["replay_frame_count"], 0)
            self.assertEqual(control["waits"], {o["id"]: o["wait"] for o in runs[policy]["orders"]})
            for key in ("completed_orders", "total_distance_m", "delivery_trips", "avg_wait_to_arrival_sec"):
                self.assertEqual(control["metrics"][key], runs[policy]["metrics"][key])

    def test_cli_opens_only_its_bound_url_and_honors_no_open(self):
        for argv in (["serve_demo.py"], ["serve_demo.py", "--port", "0", "--no-open"]):
            urls = []
            def observe(server):
                urls.append(server.origin + "/")
            with patch("sys.argv", argv), patch.object(demo, "PAGE") as page, \
                    patch.object(demo.DemoServer, "serve_forever", observe), \
                    patch.object(demo.webbrowser, "open") as open_page, patch("builtins.print"):
                page.is_file.return_value = True
                demo.main()
                self.assertRegex(urls[0], r"^http://127\.0\.0\.1:[1-9][0-9]*/$")
                if "--no-open" in argv:
                    open_page.assert_not_called()
                else:
                    open_page.assert_called_once_with(urls[0])


if __name__ == "__main__":
    unittest.main()
