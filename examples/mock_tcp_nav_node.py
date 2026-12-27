"""跨进程 TCP JSON-Lines 联调示例 —— 模拟【导航+运控节点】（陈思翔/刘彦荻/景宇航参考模板）。

启动方式：
  终端 1 先运行: .venv\\Scripts\\python.exe examples\\mock_tcp_dispatch_node.py
  终端 2 再运行: .venv\\Scripts\\python.exe examples\\mock_tcp_nav_node.py
"""
from __future__ import annotations

import argparse
import math
from pathlib import Path
import sys
import threading
import time

ROOT = Path(__file__).resolve().parent.parent
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from stepreach_interfaces import (
    AckStatus,
    CommandAction,
    CommandAck,
    CommandDeduplicator,
    DEFAULT_TCP_HOST,
    DEFAULT_TCP_PORT,
    DispatchCommand,
    HeaderSeqGenerator,
    LegType,
    MessageType,
    MotionMode,
    NavProgress,
    NavState,
    NavStatus,
    Pose2D,
    PowerState,
    ReasonCode,
    RobotTelemetry,
    TcpJsonlClient,
    Velocity2D,
)


def main() -> None:
    parser = argparse.ArgumentParser(description="StepReach 模拟导航+运控 TCP 客户端")
    parser.add_argument("--host", default=DEFAULT_TCP_HOST)
    parser.add_argument("--port", type=int, default=DEFAULT_TCP_PORT)
    parser.add_argument("--robot-id", default="robot_1")
    args = parser.parse_args()

    client = TcpJsonlClient(host=args.host, port=args.port)
    try:
        client.connect()
    except OSError as exc:
        raise SystemExit(f"[模拟导航] 无法连接 {args.host}:{args.port}，请先启动调度示例。{exc}") from None
    print(f"[模拟导航+运控 {args.robot_id}] 已连接到 {args.host}:{args.port}，等待调度指令...")

    dedup = CommandDeduplicator()
    nav_seq = HeaderSeqGenerator()
    ctrl_seq = HeaderSeqGenerator()
    state_lock = threading.Lock()

    pose = Pose2D(x=-453.83, y=-48.21, yaw=0.33)
    battery = 95.0
    active_cmd: DispatchCommand | None = None
    last_completed_task_id: str | None = None

    def on_cmd(msg: DispatchCommand) -> None:
        nonlocal active_cmd
        if msg.robot_id != args.robot_id:
            return
        now = time.time()
        if dedup.is_duplicate(msg.robot_id, msg.command_id):
            client.publish(
                CommandAck(
                    header_id=nav_seq.next(),
                    timestamp=now,
                    robot_id=msg.robot_id,
                    command_id=msg.command_id,
                    task_id=msg.task_id,
                    ack_status=AckStatus.DUPLICATE_IGNORED,
                    message="重复指令忽略",
                )
            )
            return

        with state_lock:
            if msg.action == CommandAction.NAVIGATE_TO and msg.target is not None:
                active_cmd = msg
                client.publish(
                    CommandAck(
                        header_id=nav_seq.next(),
                        timestamp=now,
                        robot_id=msg.robot_id,
                        command_id=msg.command_id,
                        task_id=msg.task_id,
                        ack_status=AckStatus.ACCEPTED,
                        message=f"开始前往 {msg.target.name}",
                    )
                )
                print(f"[模拟导航] 接受任务 {msg.task_id} -> {msg.target.name} ({msg.target.x:.1f}, {msg.target.y:.1f})")
            elif msg.action == CommandAction.CANCEL:
                active_cmd = None
                client.publish(
                    CommandAck(
                        header_id=nav_seq.next(),
                        timestamp=now,
                        robot_id=msg.robot_id,
                        command_id=msg.command_id,
                        task_id=msg.task_id,
                        ack_status=AckStatus.ACCEPTED,
                        reason_code=ReasonCode.CANCELED_BY_DISPATCH,
                        message="已取消当前任务",
                    )
                )

    client.subscribe(MessageType.DISPATCH_COMMAND, on_cmd)

    try:
        # 5 Hz 模拟行走、发布导航反馈与运控遥测
        step_speed = 60.0  # 演示加速：每次迭代移动 60m/s（实际仿真请设为 1.2m/s）
        while True:
            time.sleep(0.2)
            now = time.time()
            with state_lock:
                cmd = active_cmd
                arrived = None
                if cmd is not None and cmd.target is not None:
                    dx = cmd.target.x - pose.x
                    dy = cmd.target.y - pose.y
                    dist = math.hypot(dx, dy)
                    step = step_speed * 0.2
                    if dist <= max(cmd.target.arrival_radius_m, step):
                        pose = Pose2D(x=cmd.target.x, y=cmd.target.y, yaw=cmd.target.yaw)
                        last_completed_task_id = cmd.task_id
                        active_cmd = None
                        arrived = NavStatus(
                            header_id=nav_seq.next(),
                            timestamp=now,
                            robot_id=args.robot_id,
                            task_id=cmd.task_id,
                            order_id=cmd.order_id,
                            state=NavState.ARRIVED,
                            pose=pose,
                            progress=NavProgress(remaining_dist_m=0.0, eta_sec=0.0),
                            last_completed_task_id=last_completed_task_id,
                            message=f"已到达 {cmd.target.name}",
                        )
                    else:
                        yaw = math.atan2(dy, dx)
                        pose = Pose2D(
                            x=pose.x + dx / dist * step,
                            y=pose.y + dy / dist * step,
                            yaw=yaw,
                        )
                        battery = max(5.0, battery - 0.1)
                        client.publish(
                            NavStatus(
                                header_id=nav_seq.next(),
                                timestamp=now,
                                robot_id=args.robot_id,
                                task_id=cmd.task_id,
                                order_id=cmd.order_id,
                                state=NavState.RUNNING,
                                pose=pose,
                                progress=NavProgress(
                                    remaining_dist_m=round(dist - step, 2),
                                    eta_sec=round((dist - step) / step_speed, 2),
                                ),
                                last_completed_task_id=last_completed_task_id,
                                message="行驶中",
                            )
                        )
                    mode = MotionMode.FLAT if active_cmd is not None else MotionMode.STOPPED
                    vx = 1.2 if active_cmd is not None else 0.0
                else:
                    mode = MotionMode.STOPPED
                    vx = 0.0

                client.publish(
                    RobotTelemetry(
                        header_id=ctrl_seq.next(),
                        timestamp=now,
                        robot_id=args.robot_id,
                        pose=pose,
                        velocity=Velocity2D(vx_mps=vx, wz_radps=0.0),
                        motion_mode=mode,
                        power=PowerState(battery_pct=round(battery, 2)),
                    )
                )
                # 最后一段的 ARRIVED 会触发调度示例关闭 Broker。先报停车，
                # 再发到达，返站后直接退出，避免下一次心跳写入已关闭的连接。
                if arrived is not None:
                    client.publish(arrived)
                    print(f"[模拟导航] {arrived.message}")
                    if cmd.leg_type == LegType.RETURN_TO_DEPOT:
                        return
    except OSError as exc:
        raise SystemExit(f"[模拟导航] 联调连接中断，未完成返站。{exc}") from None
    except KeyboardInterrupt:
        print("\n[模拟导航+运控] 退出。")
    finally:
        client.close()


if __name__ == "__main__":
    main()
