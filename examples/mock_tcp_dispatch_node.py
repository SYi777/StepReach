"""跨进程 TCP JSON-Lines 联调示例 —— 模拟【调度节点 + Broker】（吴云舒侧参考模板）。

启动方式：
  终端 1 先运行: .venv\\Scripts\\python.exe examples\\mock_tcp_dispatch_node.py
  终端 2 再运行: .venv\\Scripts\\python.exe examples\\mock_tcp_nav_node.py
"""
from __future__ import annotations

import argparse
from pathlib import Path
import sys
import threading
import time

ROOT = Path(__file__).resolve().parent.parent
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from stepreach_interfaces import (
    CampusGraph,
    CommandAction,
    CommandAck,
    DEFAULT_TCP_HOST,
    DEFAULT_TCP_PORT,
    DispatchCommand,
    HeaderSeqGenerator,
    HeartbeatMonitor,
    LegType,
    MessageType,
    NavState,
    NavStatus,
    RobotTelemetry,
    TcpJsonlBroker,
    TcpJsonlClient,
    make_id,
)


def main() -> None:
    parser = argparse.ArgumentParser(description="StepReach 模拟调度 TCP 节点")
    parser.add_argument("--host", default=DEFAULT_TCP_HOST)
    parser.add_argument("--port", type=int, default=DEFAULT_TCP_PORT)
    parser.add_argument("--robot-id", default="robot_1")
    args = parser.parse_args()

    graph = CampusGraph.load(ROOT / "examples" / "campus_graph_sample.json")
    broker = TcpJsonlBroker(host=args.host, port=args.port)
    broker.start()
    print(f"[调度中心] TCP JSONL Broker 已启动: {args.host}:{broker.bound_port}")

    client = TcpJsonlClient(host=args.host, port=broker.bound_port)
    client.connect()

    seq = HeaderSeqGenerator()
    heartbeat = HeartbeatMonitor(timeout_sec=5.0)
    robot_online = threading.Event()
    arrived_event = threading.Event()
    expected_task_id: list[str] = []

    def on_telemetry(msg: RobotTelemetry) -> None:
        heartbeat.touch(msg.robot_id, msg.timestamp, source="telemetry")
        if msg.robot_id == args.robot_id and not robot_online.is_set():
            print(f"[调度中心] 检测到 {msg.robot_id} 上线 (bat={msg.power.battery_pct:.1f}%)")
            robot_online.set()

    def on_ack(msg: CommandAck) -> None:
        print(f"[调度中心] 收到回执: cmd={msg.command_id} status={msg.ack_status.value} msg='{msg.message}'")

    def on_nav_status(msg: NavStatus) -> None:
        if msg.robot_id != args.robot_id:
            return
        heartbeat.touch(msg.robot_id, msg.timestamp, source="nav")
        if msg.state == NavState.RUNNING:
            print(f"[调度中心] {msg.robot_id} 行驶中: task={msg.task_id} 剩余={msg.progress.remaining_dist_m}m")
        elif msg.state == NavState.ARRIVED and expected_task_id and msg.task_id == expected_task_id[-1]:
            print(f"[调度中心] {msg.robot_id} 已到达! task={msg.task_id} msg='{msg.message}'")
            arrived_event.set()

    client.subscribe(MessageType.ROBOT_TELEMETRY, on_telemetry)
    client.subscribe(MessageType.COMMAND_ACK, on_ack)
    client.subscribe(MessageType.NAV_STATUS, on_nav_status)

    try:
        print(f"[调度中心] 等待 {args.robot_id} 连接并发送心跳（请在另一个终端运行 mock_tcp_nav_node.py）...")
        if not robot_online.wait(timeout=60.0):
            raise SystemExit("[调度中心] 等待机器人超时，请确认导航示例的地址和机器人编号。")

        legs = [
            (LegType.TO_PICKUP, "poi_pickup_west_gate", "ord_tcp_001"),
            (LegType.TO_DROPOFF, "poi_dropoff_yannan", "ord_tcp_001"),
            (LegType.RETURN_TO_DEPOT, "poi_depot_west_gate", None),
        ]
        for leg_type, poi_id, order_id in legs:
            arrived_event.clear()
            task_id = make_id(f"task_{leg_type.value.lower()}")
            expected_task_id.append(task_id)
            cmd = DispatchCommand(
                header_id=seq.next(),
                timestamp=time.time(),
                robot_id=args.robot_id,
                command_id=make_id("cmd"),
                task_id=task_id,
                order_id=order_id,
                action=CommandAction.NAVIGATE_TO,
                leg_type=leg_type,
                target=graph.to_target_point(poi_id),
            )
            print(f"\n[调度中心] 下发任务: {leg_type.value} -> {cmd.target.name} (task={task_id})")
            client.publish(cmd)
            if not arrived_event.wait(timeout=30.0):
                raise SystemExit(f"[调度中心] {leg_type.value} 等待到达超时，联调未完成。")
            if leg_type == LegType.TO_PICKUP:
                print("[调度中心] 模拟专员装货确认 (1秒)...")
                time.sleep(1.0)
            elif leg_type == LegType.TO_DROPOFF:
                print("[调度中心] 模拟用户凭码取件确认 (1秒)...")
                time.sleep(1.0)

        print("\n[调度中心] 跨进程 TCP 全流程联调完成！")
    except KeyboardInterrupt:
        print("\n[调度中心] 手动停止。")
    finally:
        client.close()
        broker.stop()


if __name__ == "__main__":
    main()
