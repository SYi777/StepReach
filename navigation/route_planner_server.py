"""Local-only browser demo for the shared CampusGraph route planner."""

from __future__ import annotations

import json
import sys
import webbrowser
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from navigation.route_planner import RoutePlanner  # noqa: E402


class Handler(SimpleHTTPRequestHandler):
    graph = json.loads((ROOT / "navigation" / "data" / "campus_graph_sample.json").read_text(encoding="utf-8"))
    planner = RoutePlanner(graph)

    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(ROOT), **kwargs)

    def _json(self, status, payload):
        body = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        if self.path == "/api/graph":
            return self._json(200, self.graph)
        if self.path == "/":
            self.send_response(302)
            self.send_header("Location", "/navigation/route_planner.html")
            self.end_headers()
            return
        if self.path not in ("/navigation/route_planner.html", "/assets/shahe_topdown.png"):
            return self._json(404, {"error": "文件不存在"})
        return super().do_GET()

    def do_POST(self):
        if self.path not in ("/api/route", "/api/graph"):
            return self._json(404, {"error": "接口不存在"})
        try:
            length = int(self.headers.get("Content-Length", "0"))
            if length < 1 or length > 5_000_000:
                raise ValueError("数据大小无效")
            data = json.loads(self.rfile.read(length))
            if self.path == "/api/graph":
                planner = RoutePlanner(data)
                self.__class__.graph = data
                self.__class__.planner = planner
                return self._json(200, {"map_id": data.get("map_id"), "nodes": len(planner.nodes), "edges": len(planner.edges)})
            route = self.planner.plan(
                data["start"], data["goal"],
                avoid_terrains=data.get("avoid_terrains", []),
                blocked_edge_ids=data.get("blocked_edge_ids", []),
                metric=data.get("metric", "distance"),
            )
            return self._json(200, route)
        except (ValueError, KeyError, TypeError, AttributeError, IndexError, OverflowError) as exc:
            return self._json(400, {"error": str(exc)})


def main():
    server = ThreadingHTTPServer(("127.0.0.1", 0), Handler)
    url = f"http://127.0.0.1:{server.server_port}/"
    print(f"二维路网规划页面：{url}")
    print("按 Ctrl+C 结束。")
    webbrowser.open(url)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        server.server_close()


if __name__ == "__main__":
    main()
