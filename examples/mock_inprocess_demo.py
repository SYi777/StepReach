"""StepReach 接口开箱即用联调演示（进程内模式，1 秒跑通 README 联调例子）。

运行方式（仓库根目录）：
    .venv\\Scripts\\python.exe examples\\mock_inprocess_demo.py

本示例完整演示：
1. 加载沙河校区示例路网 (examples/campus_graph_sample.json)
2. 调度给 robot_1 下发 TO_PICKUP（去西门外卖柜）
3. 验证重复 command_id 幂等去重 (DUPLICATE_IGNORED)
4. 到达取货点 -> 专员装货确认 -> 调度下发 TO_DROPOFF（去雁南园楼门）
5. 配送途中遇障碍物 -> 导航报 BLOCKED (OBSTACLE_WAIT) -> 运控停机 -> 障碍清除恢复 RUNNING -> 到达 ARRIVED
6. 模拟发现某段窄道施工不可通行 -> 调度广播 MapUpdateEvent (CLOSE_EDGE)
"""
from __future__ import annotations

from pathlib import Path
import sys

ROOT = Path(__file__).resolve().parent.parent
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from stepreach_interfaces import (
    AckStatus,
    CampusGraph,
    CommandAction,
    CommandDeduplicator,
    CommandAck,
    CompartmentState,
    DispatchCommand,
    HeaderSeqGenerator,
    HeartbeatMonitor,
    InProcessBus,
    LegType,
    MapUpdateAction,
    MapUpdateEvent,
    MessageType,
    MotionMode,
    NavProgress,
    NavState,
    NavStatus,
    NavigationConstraints,
    Pose2D,
    PowerState,
    ReasonCode,
    RobotTelemetry,
    SafetyState,
    Velocity2D,
)


def main() -> None:
    graph = CampusGraph.load(ROOT / "examples" / "campus_graph_sample.json")
    bus = InProcessBus()
    dedup = CommandDeduplicator()
    heartbeat = HeartbeatMonitor(timeout_sec=5.0)
    dispatch_seq = HeaderSeqGenerator()
    nav_seq = HeaderSeqGenerator()
    ctrl_seq = HeaderSeqGenerator()

    sim_t = 100.0
    robot_pose = Pose2D(x=-450.0, y=-47.0, yaw=0.33)
    robot_battery = 90.0

    # --- 模拟导航层收到指令后的处理 ---
    def on_nav_receive_cmd(msg: DispatchCommand) -> None:
        print(f"[导航收到指令] robot={msg.robot_id} action={msg.action.value} task={msg.task_id} cmd={msg.command_id}")
        if dedup.is_duplicate(msg.robot_id, msg.command_id):
            ack = CommandAck(
                header_id=nav_seq.next(),
                timestamp=sim_t,
                robot_id=msg.robot_id,
                command_id=msg.command_id,
                task_id=msg.task_id,
                ack_status=AckStatus.DUPLICATE_IGNORED,
                reason_code=ReasonCode.NONE,
                message="重复指令，按幂等规则忽略",
            )
            bus.publish(ack)
            return

        if msg.action == CommandAction.NAVIGATE_TO and msg.target is not None:
            bus.publish(
                CommandAck(
                    header_id=nav_seq.next(),
                    timestamp=sim_t,
                    robot_id=msg.robot_id,
                    command_id=msg.command_id,
                    task_id=msg.task_id,
                    ack_status=AckStatus.ACCEPTED,
                    message=f"开始前往 {msg.target.name}",
                )
            )

    # --- 调度层订阅反馈 ---
    def on_dispatch_ack(msg: CommandAck) -> None:
        print(f"[调度收到回执] cmd={msg.command_id} status={msg.ack_status.value} msg='{msg.message}'")

    def on_dispatch_nav_status(msg: NavStatus) -> None:
        heartbeat.touch(msg.robot_id, msg.timestamp, source="nav")
        print(
            f"[调度收到导航状态] t={msg.timestamp:.1f}s task={msg.task_id} "
            f"state={msg.state.value} reason={msg.reason_code.value} "
            f"rem={msg.progress.remaining_dist_m}m msg='{msg.message}'"
        )

    def on_dispatch_telemetry(msg: RobotTelemetry) -> None:
        heartbeat.touch(msg.robot_id, msg.timestamp, source="telemetry")
        print(
            f"[调度收到运控遥测] t={msg.timestamp:.1f}s robot={msg.robot_id} "
            f"mode={msg.motion_mode.value} vx={msg.velocity.vx_mps:.2f}m/s "
            f"bat={msg.power.battery_pct:.1f}% comp={msg.compartment_state.value}"
        )

    def on_map_update(msg: MapUpdateEvent) -> None:
        print(f"[全网收到路网更新] edge={msg.edge_id} action={msg.action.value} reason='{msg.reason}'")

    bus.subscribe(MessageType.DISPATCH_COMMAND, on_nav_receive_cmd)
    bus.subscribe(MessageType.COMMAND_ACK, on_dispatch_ack)
    bus.subscribe(MessageType.NAV_STATUS, on_dispatch_nav_status)
    bus.subscribe(MessageType.ROBOT_TELEMETRY, on_dispatch_telemetry)
    bus.subscribe(MessageType.MAP_UPDATE, on_map_update)

    print("=== 1. 调度下发去取货点（并测试网络重发导致的重复 command_id 幂等去重） ===")
    pickup_cmd = DispatchCommand(
        header_id=dispatch_seq.next(),
        timestamp=sim_t,
        robot_id="robot_1",
        command_id="cmd_demo_001",
        task_id="task_ord001_pickup",
        order_id="ord_001",
        action=CommandAction.NAVIGATE_TO,
        leg_type=LegType.TO_PICKUP,
        target=graph.to_target_point("poi_pickup_west_gate"),
    )
    bus.publish(pickup_cmd)
    bus.publish(pickup_cmd)  # 故意重发同一条指令，测试幂等去重

    sim_t += 5.0
    pickup_poi = graph.get_poi("poi_pickup_west_gate")
    robot_pose = Pose2D(x=pickup_poi.x, y=pickup_poi.y, yaw=pickup_poi.yaw)
    bus.publish(
        NavStatus(
            header_id=nav_seq.next(),
            timestamp=sim_t,
            robot_id="robot_1",
            task_id="task_ord001_pickup",
            order_id="ord_001",
            state=NavState.ARRIVED,
            pose=robot_pose,
            progress=NavProgress(remaining_dist_m=0.0, eta_sec=0.0),
            last_completed_task_id="task_ord001_pickup",
            message="已到达西门外卖柜取货点",
        )
    )

    print("\n=== 2. 专员装货确认，调度下发前往雁南园楼门 ===")
    sim_t += 10.0
    dropoff_cmd = DispatchCommand(
        header_id=dispatch_seq.next(),
        timestamp=sim_t,
        robot_id="robot_1",
        command_id="cmd_demo_002",
        task_id="task_ord001_dropoff",
        order_id="ord_001",
        action=CommandAction.NAVIGATE_TO,
        leg_type=LegType.TO_DROPOFF,
        target=graph.to_target_point("poi_dropoff_yannan"),
        constraints=NavigationConstraints(payload_kg=2.8, max_speed_mps=1.2),
    )
    bus.publish(dropoff_cmd)

    print("\n=== 3. 途中遇障碍停车 -> 障碍清除恢复 -> 到达楼门 ===")
    sim_t += 30.0
    bus.publish(
        RobotTelemetry(
            header_id=ctrl_seq.next(),
            timestamp=sim_t,
            robot_id="robot_1",
            pose=Pose2D(x=-260.0, y=18.0, yaw=0.33),
            velocity=Velocity2D(vx_mps=0.0, wz_radps=0.0),
            motion_mode=MotionMode.STOPPED,
            power=PowerState(battery_pct=robot_battery - 2.0),
            safety=SafetyState(estop=False, protective_stop=True),
            compartment_state=CompartmentState.LOADED_LOCKED,
        )
    )
    bus.publish(
        NavStatus(
            header_id=nav_seq.next(),
            timestamp=sim_t,
            robot_id="robot_1",
            task_id="task_ord001_dropoff",
            order_id="ord_001",
            state=NavState.BLOCKED,
            reason_code=ReasonCode.OBSTACLE_WAIT,
            pose=Pose2D(x=-260.0, y=18.0, yaw=0.33),
            progress=NavProgress(remaining_dist_m=320.0, eta_sec=280.0, current_edge_id="edge_hongyan_west"),
            last_completed_task_id="task_ord001_pickup",
            message="遇行人挡路，已停机等待",
        )
    )

    sim_t += 8.0
    bus.publish(
        NavStatus(
            header_id=nav_seq.next(),
            timestamp=sim_t,
            robot_id="robot_1",
            task_id="task_ord001_dropoff",
            order_id="ord_001",
            state=NavState.RUNNING,
            pose=Pose2D(x=-240.0, y=24.8, yaw=0.33),
            progress=NavProgress(remaining_dist_m=298.0, eta_sec=250.0, current_edge_id="edge_hongyan_west"),
            last_completed_task_id="task_ord001_pickup",
            message="障碍已清除，恢复行驶",
        )
    )

    sim_t += 240.0
    yannan = graph.get_poi("poi_dropoff_yannan")
    bus.publish(
        NavStatus(
            header_id=nav_seq.next(),
            timestamp=sim_t,
            robot_id="robot_1",
            task_id="task_ord001_dropoff",
            order_id="ord_001",
            state=NavState.ARRIVED,
            pose=Pose2D(x=yannan.x, y=yannan.y, yaw=yannan.yaw),
            progress=NavProgress(remaining_dist_m=0.0, eta_sec=0.0),
            last_completed_task_id="task_ord001_dropoff",
            message="已到达雁南园宿舍楼门，等待用户凭码取件",
        )
    )

    print("\n=== 4. 演示动态封路事件广播 & 心跳在线检测 ===")
    bus.publish(
        MapUpdateEvent(
            header_id=dispatch_seq.next(),
            timestamp=sim_t,
            event_id="evt_demo_close",
            map_id=graph.map_id,
            edge_id="edge_yannan_narrow_shortcut",
            action=MapUpdateAction.CLOSE_EDGE,
            reason="宿舍楼后小路临时施工封闭",
        )
    )
    print(f"robot_1 当前导航通道在线状态: {heartbeat.is_online('robot_1', now=sim_t, source='nav')}")
    print(f"若 10 秒无心跳后的离线机器列表: {heartbeat.offline_robots(now=sim_t + 10.0, source='nav')}")

    bus.close()
    print("\n✅ 进程内全链路联调演示完成！")


if __name__ == "__main__":
    main()
