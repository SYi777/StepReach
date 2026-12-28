r"""越达本机互动演示。运行 .venv\Scripts\python.exe serve_demo.py，按 Ctrl+C 停止。"""
from __future__ import annotations

import argparse
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import json
import logging
from pathlib import Path
from threading import BoundedSemaphore
import webbrowser

from build_demo import GRAPH, SCENES, STRATEGIES, pack_run
from dispatch import OrderState, SimConfig, build_scenario, compute_metrics, run_simulation
from dispatch.models import ScheduledScenarioEvent
from stepreach_interfaces import CampusGraph

ROOT = Path(__file__).resolve().parent
PAGE = ROOT / "demo3d/StepReach-3D.html"
HOST = "127.0.0.1"
MAX_BODY = 4096
INCIDENT_NAMES = {"ROBOT_FAULT": "设备故障", "COMM_LOSS": "通信中断",
                  "OBSTACLE_BLOCK": "行人阻挡", "CLOSE_EDGE": "临时封路"}


class InputError(ValueError):
    """可向前端展示的参数错误。"""


def _integer(value, low: int, high: int, label: str) -> int:
    if type(value) is not int or not low <= value <= high:
        raise InputError(f"{label}必须是 {low} 到 {high} 的整数")
    return value


def _schedule_closure(events, incident: ScheduledScenarioEvent) -> None:
    """把同一条路的封闭时段取并集，不能因临时封路结束而解开原有的永久封闭。"""
    target = incident.target_id
    existing = [e for e in events if e.target_id == target and e.event_type in ("CLOSE_EDGE", "REOPEN_EDGE")]
    events[:] = [e for e in events if e not in existing]
    changes = [*existing, incident, ScheduledScenarioEvent(
        incident.time_sec + incident.duration_sec, "REOPEN_EDGE", target, detail="演示封路结束，恢复通行")]
    depth = 0
    for event in sorted(changes, key=lambda e: (e.time_sec, e.event_type == "REOPEN_EDGE")):
        before = depth
        depth += 1 if event.event_type == "CLOSE_EDGE" else -1
        if before == 0 or depth == 0:
            events.append(event)


def prepare(payload, graph: CampusGraph):
    fields = {"scene", "fleet", "orders", "seed"}
    if type(payload) is not dict or set(payload) - {"incident"} != fields:
        raise InputError("请指定场景、机队规模、订单数量和随机种子，仅允许附加一个演示事件")
    scene = payload["scene"]
    if not isinstance(scene, str) or scene not in SCENES:
        raise InputError("未知仿真场景")
    fleet = _integer(payload["fleet"], 2, 5, "机器狗数量")
    count = _integer(payload["orders"], 1, 100, "订单数量")
    seed = _integer(payload["seed"], 0, 999999, "随机种子")
    limit = max(10800, count * 1500 // fleet)
    scenario = build_scenario(scene, graph, order_count=count, seed=seed, fleet_size=fleet)
    injection = payload.get("incident")
    if injection is not None:
        if type(injection) is not dict or set(injection) != {"type", "target", "at", "duration"}:
            raise InputError("演示事件需要类型、目标、发生时间和持续时间")
        kind, target = injection["type"], injection["target"]
        if not isinstance(kind, str) or kind not in INCIDENT_NAMES:
            raise InputError("不支持的演示事件")
        targets = ({e.edge_id for e in graph.edges} if kind == "CLOSE_EDGE"
                   else {r.robot_id for r in scenario.robots})
        if not isinstance(target, str) or target not in targets:
            raise InputError("目标不属于当前路网或机队")
        at = _integer(injection["at"], 0, limit - 1, "发生时间（秒）")
        duration = _integer(injection["duration"], 1, limit - at, "持续时间（秒）")
        event = ScheduledScenarioEvent(at, kind, target, duration, f"手动注入{INCIDENT_NAMES[kind]}，持续 {duration} 秒")
        if kind == "CLOSE_EDGE":
            _schedule_closure(scenario.events, event)
        else:
            scenario.events.append(event)
    return scenario, limit


def simulate(payload) -> dict:
    graph = CampusGraph.load(GRAPH)
    scenario, limit = prepare(payload, graph)
    # 与静态页面共用初始订单、事件脚本、时长上限、结果编码，不写盘。
    return {s: pack_run(run_simulation(graph, scenario, SimConfig(strategy=s, max_sim_time_sec=limit)))
            for s in STRATEGIES}


def control_run(payload) -> dict:
    """同一组参数去掉追加事件。只保留对照所需的终值，不生成整段三维轨迹。"""
    if not isinstance(payload, dict) or payload.get("incident") is not None:
        raise InputError("对照组不能追加事件")
    graph = CampusGraph.load(GRAPH)
    scenario, limit = prepare(payload, graph)
    controls = {}
    for policy in STRATEGIES:
        cfg = SimConfig(strategy=policy, max_sim_time_sec=limit)
        result = run_simulation(graph, scenario, cfg, record_replay=False)
        controls[policy] = dict(metrics=compute_metrics(result),
                                waits={o.order_id: o.wait_to_arrival_sec for o in result.orders
                                       if o.state == OrderState.COMPLETED})
    return controls


def _unique_keys(pairs):
    obj = dict(pairs)
    if len(obj) != len(pairs):
        raise InputError("JSON 字段不能重复")
    return obj


class DemoServer(ThreadingHTTPServer):
    """仅绑定 IPv4 环回地址。限制连接线程数，计算期间仍能处理页面和忙碌响应。"""
    allow_reuse_address = False

    def __init__(self, port=0):
        self.connections = BoundedSemaphore(8)
        self.compute = BoundedSemaphore(1)
        super().__init__((HOST, port), Handler)
        self.authority = f"{HOST}:{self.server_port}"
        self.origin = f"http://{self.authority}"

    def process_request(self, request, client_address):
        if not self.connections.acquire(blocking=False):
            self.shutdown_request(request)
            return
        try:
            request.settimeout(10)
            super().process_request(request, client_address)
        except Exception:
            self.connections.release()
            raise

    def process_request_thread(self, request, client_address):
        try:
            super().process_request_thread(request, client_address)
        finally:
            self.connections.release()


class Handler(BaseHTTPRequestHandler):
    server: DemoServer

    def _reply(self, code, body, mime="application/json"):
        self.close_connection = True
        self.send_response(code)
        self.send_header("Connection", "close")
        self.send_header("Content-Type", mime if mime.startswith("image/") else f"{mime}; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("Cross-Origin-Resource-Policy", "same-origin")
        self.send_header("X-Frame-Options", "DENY")
        self.send_header("Content-Security-Policy", "default-src 'none'; script-src 'unsafe-inline'; "
                         "style-src 'unsafe-inline'; img-src 'self' data: blob:; connect-src 'self'; "
                         "base-uri 'none'; frame-ancestors 'none'; form-action 'none'")
        self.end_headers()
        if self.command != "HEAD":
            self.wfile.write(body)

    def _error(self, code, message):
        self._reply(code, json.dumps({"error": message}, ensure_ascii=False).encode("utf-8"))

        # 早拒绝时请求体可能还在路上。Windows 带未读数据关连接会让
        # 客户端只看到连接重置。先发错误，再限时丢弃小包，不解析或执行。
        if self.command == "POST" and getattr(self, "_pending_body", False):
            length = self.headers.get("Content-Length", "")
            if length.isascii() and length.isdigit() and len(length) <= 5:
                try:
                    self.connection.settimeout(0.2)
                    self.rfile.read(min(int(length), MAX_BODY + 1))
                except OSError:
                    pass

    def send_error(self, code, message=None, explain=None):
        self._error(code, "不支持的请求方法" if code == 501 else "请求格式错误")

    def _allowed(self, post=False):
        if self.headers.get_all("Host") != [self.server.authority]:
            self._error(403, "仅允许使用本机演示地址")
            return False
        if post and (self.headers.get_all("Origin") != [self.server.origin]
                     or self.headers.get("Sec-Fetch-Site", "same-origin") != "same-origin"):
            self._error(403, "请在本机演示页面内运行仿真")
            return False
        return True

    def do_GET(self):
        if not self._allowed():
            return
        pages = {
            "/": (PAGE, "text/html"),
            "/demo3d/StepReach-3D.html": (PAGE, "text/html"),
            "/demo3d/dispatch_report.html": (ROOT / "demo3d/dispatch_report.html", "text/html"),
            "/demo3d/StepReach-Go2W.png": (ROOT / "demo3d/StepReach-Go2W.png", "image/png"),
        }
        if self.path not in pages:
            return self._error(404, "未找到页面")
        path, mime = pages[self.path]
        try:
            page = path.read_bytes()
        except OSError:
            return self._error(503, f"请先生成演示文件 {path.name}")
        self._reply(200, page, mime)

    do_HEAD = do_GET

    def _parse_body(self):
        if ("Transfer-Encoding" in self.headers or "Content-Encoding" in self.headers
                or len(self.headers.get_all("Content-Type", [])) != 1
                or self.headers.get_content_type() != "application/json"
                or self.headers.get_content_charset("utf-8") != "utf-8"):
            self._error(415, "仅支持 UTF-8 JSON 请求")
            return
        lengths = self.headers.get_all("Content-Length", [])
        if len(lengths) != 1 or not lengths[0].isascii() or not lengths[0].isdigit():
            self._error(411, "请提供唯一且有效的请求长度")
            return
        if len(lengths[0]) > 5 or int(lengths[0]) > MAX_BODY:
            self._error(413, "请求体过大")
            return
        size = int(lengths[0])
        try:
            self._pending_body = False
            body = self.rfile.read(size)
            if len(body) != size:
                raise ValueError
            data = json.loads(body.decode("utf-8"), object_pairs_hook=_unique_keys)
            if not isinstance(data, dict):
                raise ValueError
            return data
        except (ValueError, RecursionError, TimeoutError):
            self._error(400, "请输入完整且无重复字段的 JSON 对象")

    def do_POST(self):
        self._pending_body = True
        if not self._allowed(post=True):
            return
        if self.path not in ("/simulate", "/control"):
            return self._error(404, "未找到仿真入口")
        payload = self._parse_body()
        if payload is None:
            return
        if not self.server.compute.acquire(blocking=False):
            return self._error(429, "已有仿真正在计算，请稍后再试")
        try:
            result = simulate(payload) if self.path == "/simulate" else control_run(payload)
            body = json.dumps(result, ensure_ascii=False, allow_nan=False, separators=(",", ":")).encode("utf-8")
        except InputError as exc:
            return self._error(400, str(exc))
        except Exception:
            logging.exception("仿真失败")
            return self._error(500, "本轮仿真未能完成，请查看本机终端日志")
        finally:
            self.server.compute.release()
        self._reply(200, body)


def main():
    parser = argparse.ArgumentParser(description="启动越达三维调度本地互动演示")
    parser.add_argument("--port", type=int, default=0, help="本机端口，默认 0 自动分配")
    parser.add_argument("--no-open", action="store_true", help="不自动打开浏览器")
    args = parser.parse_args()
    if not 0 <= args.port <= 65535:
        parser.error("端口必须在 0 至 65535 之间")
    if not PAGE.is_file():
        parser.error("请先执行 python build_demo.py --out demo3d/StepReach-3D.html")
    with DemoServer(args.port) as server:
        print(f"StepReach 3D  {server.origin}/  (Ctrl+C 停止)", flush=True)
        if not args.no_open:
            webbrowser.open(server.origin + "/")
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass


if __name__ == "__main__":
    main()
