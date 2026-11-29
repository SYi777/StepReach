"""StepReach 接口协议包全面单元测试（含序列化、强校验、幂等去重、心跳看门狗、图完整性、进程内与跨进程 TCP 联调）。"""
from __future__ import annotations

import json
import math
from pathlib import Path
import threading
import time
import unittest

from stepreach_interfaces import (
    AckStatus,
    CampusGraph,
    CommandAction,
    CommandAck,
    CommandDeduplicator,
    CompartmentState,
    DispatchCommand,
    FaultInfo,
    FaultSeverity,
    GraphEdge,
    GraphNode,
    HandoffState,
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
    OutdoorToIndoorHandoff,
    Poi,
    PoiType,
    Pose2D,
    PowerState,
    ReasonCode,
    ReplayFrame,
    RobotTelemetry,
    SafetyState,
    TargetPoint,
    TcpJsonlBroker,
    TcpJsonlClient,
    TerrainType,
    ValidationError,
    Velocity2D,
    build_all_schemas,
    parse_message,
)

ROOT = Path(__file__).resolve().parent.parent


class TestMessageRoundTripAndValidation(unittest.TestCase):
    """验证全部 7 类标准消息的序列化/反序列化与非法值拦截。"""

    def test_sample_messages_file_all_valid(self) -> None:
        raw = json.loads((ROOT / "examples" / "sample_messages.json").read_text(encoding="utf-8"))
        self.assertGreaterEqual(len(raw["messages"]), 10)
        for name, payload in raw["messages"].items():
            with self.subTest(sample=name):
                msg = parse_message(payload)
                re_parsed = parse_message(msg.to_json())
                self.assertEqual(msg.to_dict(), re_parsed.to_dict())

    def test_dispatch_command_validation_errors(self) -> None:
        # NAVIGATE_TO 缺少 target 必须报错
        cmd_no_target = DispatchCommand(
            header_id=1,
            timestamp=10.0,
            robot_id="robot_1",
            command_id="cmd_1",
            task_id="task_1",
            action=CommandAction.NAVIGATE_TO,
            leg_type=LegType.TO_PICKUP,
            target=None,
        )
        with self.assertRaises(ValidationError):
            cmd_no_target.validate()

        # PAUSE 可以不带 target
        cmd_pause = DispatchCommand(
            header_id=2,
            timestamp=11.0,
            robot_id="robot_1",
            command_id="cmd_2",
            task_id="task_1",
            action=CommandAction.PAUSE,
        )
        self.assertEqual(parse_message(cmd_pause.to_json()).action, CommandAction.PAUSE)

        # NaN 坐标必须拦截
        bad_target = TargetPoint(poi_id="p1", name="bad", x=math.nan, y=0.0)
        with self.assertRaises(ValidationError):
            bad_target.validate()

    def test_ack_and_nav_status_semantic_constraints(self) -> None:
        # REJECTED 但 reason_code=NONE 必须报错
        with self.assertRaises(ValidationError):
            CommandAck(
                header_id=1,
                timestamp=1.0,
                robot_id="robot_1",
                command_id="c1",
                task_id="t1",
                ack_status=AckStatus.REJECTED,
                reason_code=ReasonCode.NONE,
            ).validate()

        # FAILED 但 reason_code=NONE 必须报错
        with self.assertRaises(ValidationError):
            NavStatus(
                header_id=1,
                timestamp=1.0,
                robot_id="robot_1",
                task_id="t1",
                state=NavState.FAILED,
                reason_code=ReasonCode.NONE,
                pose=Pose2D(x=0.0, y=0.0),
            ).validate()

        # RUNNING 但缺少 task_id 必须报错
        with self.assertRaises(ValidationError):
            NavStatus(
                header_id=1,
                timestamp=1.0,
                robot_id="robot_1",
                task_id=None,
                state=NavState.RUNNING,
                pose=Pose2D(x=0.0, y=0.0),
            ).validate()

        # IDLE 可以 task_id=None
        idle = NavStatus(
            header_id=2,
            timestamp=2.0,
            robot_id="robot_1",
            task_id=None,
            state=NavState.IDLE,
            pose=Pose2D(x=1.0, y=2.0),
        )
        self.assertEqual(parse_message(idle.to_json()).state, NavState.IDLE)

    def test_telemetry_and_fault_validation(self) -> None:
        # 电量越界拦截
        with self.assertRaises(ValidationError):
            PowerState(battery_pct=120.0).validate()

        # bool 误传给数值字段拦截
        with self.assertRaises(ValidationError):
            PowerState(battery_pct=True).validate()  # type: ignore[arg-type]

        # has_fault 与 severity 不一致拦截
        with self.assertRaises(ValidationError):
            FaultInfo(has_fault=True, severity=FaultSeverity.NONE).validate()
        with self.assertRaises(ValidationError):
            FaultInfo(has_fault=False, severity=FaultSeverity.CRITICAL).validate()

        # 正常严重故障对象
        tel = RobotTelemetry(
            header_id=5,
            timestamp=20.0,
            robot_id="robot_2",
            pose=Pose2D(x=-10.0, y=5.0, yaw=0.5),
            velocity=Velocity2D(vx_mps=0.0, wz_radps=0.0),
            motion_mode=MotionMode.FAULT,
            power=PowerState(battery_pct=45.0, charging=False),
            safety=SafetyState(estop=True, protective_stop=True),
            fault=FaultInfo(has_fault=True, severity=FaultSeverity.CRITICAL, fault_code="E_ESTOP", detail="急停"),
            compartment_state=CompartmentState.LOADED_LOCKED,
        )
        restored = parse_message(tel.to_json())
        self.assertIsInstance(restored, RobotTelemetry)
        self.assertTrue(restored.fault.has_fault)

    def test_map_update_handoff_and_replay_frame(self) -> None:
        # SET_SPEED_LIMIT 缺少 speed_limit_mps 拦截
        with self.assertRaises(ValidationError):
            MapUpdateEvent(
                header_id=1,
                timestamp=1.0,
                event_id="e1",
                map_id="m1",
                edge_id="edge_1",
                action=MapUpdateAction.SET_SPEED_LIMIT,
            ).validate()

        handoff = OutdoorToIndoorHandoff(
            header_id=1,
            timestamp=10.0,
            robot_id="robot_1",
            order_id="ord_1",
            poi_id="poi_handoff_teaching_door",
            door_pose=Pose2D(x=97.6, y=-10.7, yaw=1.57),
            indoor_map_id="teaching_f1",
            handoff_state=HandoffState.INDOOR_ACTIVE,
            map_switch_ok=True,
            localization_ok=True,
        )
        self.assertEqual(parse_message(handoff.to_json()).handoff_state, HandoffState.INDOOR_ACTIVE)

        frame = ReplayFrame(
            sim_time_sec=12.5,
            robot_id="robot_1",
            x=1.0,
            y=2.0,
            yaw=0.1,
            nav_state=NavState.RUNNING,
            motion_mode=MotionMode.FLAT,
            battery_pct=88.0,
            order_id="ord_1",
            leg_type=LegType.TO_DROPOFF,
            carrying_cargo=True,
        )
        self.assertEqual(parse_message(frame.to_json()).carrying_cargo, True)


class TestCampusGraphAndSchemas(unittest.TestCase):
    """验证沙河示例路网完整性及 JSON Schema 导出。"""

    def test_load_sample_campus_graph(self) -> None:
        graph = CampusGraph.load(ROOT / "examples" / "campus_graph_sample.json")
        self.assertEqual(graph.map_id, "shahe_sample_v1")
        self.assertGreaterEqual(len(graph.pois_by_type(PoiType.DEPOT)), 1)
        self.assertGreaterEqual(len(graph.pois_by_type(PoiType.PICKUP)), 1)
        self.assertGreaterEqual(len(graph.pois_by_type(PoiType.DROPOFF)), 3)
        tp = graph.to_target_point("poi_dropoff_yanbei")
        self.assertEqual(tp.poi_id, "poi_dropoff_yanbei")
        self.assertAlmostEqual(tp.x, -89.83)

    def test_graph_catches_dangling_references(self) -> None:
        bad_graph = CampusGraph(
            map_id="bad",
            pois=[Poi(poi_id="p1", poi_type=PoiType.PICKUP, name="P", node_id="missing_node", x=0.0, y=0.0)],
            nodes=[GraphNode(node_id="n1", x=0.0, y=0.0)],
            edges=[],
        )
        with self.assertRaises(ValidationError):
            bad_graph.validate()

        bad_edge_graph = CampusGraph(
            map_id="bad2",
            pois=[],
            nodes=[GraphNode(node_id="n1", x=0.0, y=0.0)],
            edges=[GraphEdge(edge_id="e1", from_node="n1", to_node="n2", length_m=10.0, width_m=3.0, travel_time_s=8.0)],
        )
        with self.assertRaises(ValidationError):
            bad_edge_graph.validate()

    def test_exported_schemas_exist_and_valid_json(self) -> None:
        schemas = build_all_schemas()
        self.assertEqual(len(schemas), 8)
        for filename in schemas:
            path = ROOT / "schemas" / filename
            self.assertTrue(path.exists(), f"缺少 Schema 文件: {path}")
            loaded = json.loads(path.read_text(encoding="utf-8"))
            self.assertEqual(loaded["type"], "object")


class TestReliabilityUtilities(unittest.TestCase):
    """验证幂等去重、单调序号与心跳看门狗。"""

    def test_command_deduplicator_and_lru(self) -> None:
        dedup = CommandDeduplicator(max_entries=2)
        self.assertFalse(dedup.is_duplicate("r1", "cmd_1"))
        self.assertTrue(dedup.is_duplicate("r1", "cmd_1"))
        self.assertFalse(dedup.is_duplicate("r2", "cmd_1"))  # 不同机器人允许独立 ID
        self.assertFalse(dedup.is_duplicate("r1", "cmd_2"))  # 触发 LRU 淘汰 (r1, cmd_1)
        self.assertFalse(dedup.is_duplicate("r1", "cmd_1"))

    def test_heartbeat_monitor(self) -> None:
        hb = HeartbeatMonitor(timeout_sec=5.0)
        hb.touch("robot_1", timestamp=100.0)
        hb.touch("robot_2", timestamp=103.0)
        self.assertTrue(hb.is_online("robot_1", now=104.5))
        self.assertEqual(hb.offline_robots(now=104.5), [])
        self.assertFalse(hb.is_online("robot_1", now=106.0))
        self.assertEqual(hb.offline_robots(now=106.0), ["robot_1"])
        self.assertEqual(hb.offline_robots(now=109.0), ["robot_1", "robot_2"])

    def test_header_seq_generator(self) -> None:
        gen = HeaderSeqGenerator()
        self.assertEqual([gen.next(), gen.next(), gen.next()], [1, 2, 3])


class TestTransportsEndToEnd(unittest.TestCase):
    """验证进程内总线与跨进程 TCP JSON-Lines 端到端收发。"""

    def test_inprocess_bus_pubsub(self) -> None:
        bus = InProcessBus()
        received: list[DispatchCommand] = []
        bus.subscribe(MessageType.DISPATCH_COMMAND, lambda m: received.append(m))  # type: ignore[arg-type]

        cmd = DispatchCommand(
            header_id=1,
            timestamp=1.0,
            robot_id="robot_1",
            command_id="cmd_ip_1",
            task_id="task_1",
            order_id="ord_1",
            action=CommandAction.NAVIGATE_TO,
            leg_type=LegType.TO_PICKUP,
            target=TargetPoint(poi_id="poi_pickup_west_gate", name="西门", x=-453.83, y=-48.21),
            constraints=NavigationConstraints(avoid_terrains=[TerrainType.GRASS]),
        )
        bus.publish(cmd)
        self.assertEqual(len(received), 1)
        self.assertEqual(received[0].target.poi_id, "poi_pickup_west_gate")
        bus.close()

    def test_tcp_jsonl_broker_and_clients_roundtrip(self) -> None:
        broker = TcpJsonlBroker(host="127.0.0.1", port=0)
        broker.start()
        dispatch_client = TcpJsonlClient(host="127.0.0.1", port=broker.bound_port)
        nav_client = TcpJsonlClient(host="127.0.0.1", port=broker.bound_port)
        try:
            dispatch_client.connect()
            nav_client.connect()

            ack_event = threading.Event()
            arrived_event = threading.Event()
            acks: list[CommandAck] = []
            statuses: list[NavStatus] = []

            def nav_on_cmd(msg: DispatchCommand) -> None:
                nav_client.publish(
                    CommandAck(
                        header_id=1,
                        timestamp=msg.timestamp + 0.01,
                        robot_id=msg.robot_id,
                        command_id=msg.command_id,
                        task_id=msg.task_id,
                        ack_status=AckStatus.ACCEPTED,
                    )
                )
                nav_client.publish(
                    NavStatus(
                        header_id=2,
                        timestamp=msg.timestamp + 1.0,
                        robot_id=msg.robot_id,
                        task_id=msg.task_id,
                        order_id=msg.order_id,
                        state=NavState.ARRIVED,
                        pose=Pose2D(x=msg.target.x, y=msg.target.y, yaw=msg.target.yaw),
                        progress=NavProgress(remaining_dist_m=0.0, eta_sec=0.0),
                        last_completed_task_id=msg.task_id,
                    )
                )

            def dispatch_on_ack(msg: CommandAck) -> None:
                acks.append(msg)
                ack_event.set()

            def dispatch_on_status(msg: NavStatus) -> None:
                statuses.append(msg)
                arrived_event.set()

            nav_client.subscribe(MessageType.DISPATCH_COMMAND, nav_on_cmd)
            dispatch_client.subscribe(MessageType.COMMAND_ACK, dispatch_on_ack)
            dispatch_client.subscribe(MessageType.NAV_STATUS, dispatch_on_status)

            time.sleep(0.1)  # 等待两端连接完成注册
            dispatch_client.publish(
                DispatchCommand(
                    header_id=1,
                    timestamp=50.0,
                    robot_id="robot_1",
                    command_id="cmd_tcp_1",
                    task_id="task_tcp_1",
                    order_id="ord_tcp_1",
                    action=CommandAction.NAVIGATE_TO,
                    leg_type=LegType.TO_DROPOFF,
                    target=TargetPoint(poi_id="poi_dropoff_yannan", name="雁南园", x=-8.84, y=-67.25),
                )
            )

            self.assertTrue(ack_event.wait(timeout=3.0), "未收到 TCP CommandAck")
            self.assertTrue(arrived_event.wait(timeout=3.0), "未收到 TCP NavStatus(ARRIVED)")
            self.assertEqual(acks[0].ack_status, AckStatus.ACCEPTED)
            self.assertEqual(statuses[0].state, NavState.ARRIVED)
            self.assertEqual(statuses[0].last_completed_task_id, "task_tcp_1")
        finally:
            dispatch_client.close()
            nav_client.close()
            broker.stop()


if __name__ == "__main__":
    unittest.main()
