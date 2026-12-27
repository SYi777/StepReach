"""联调示例的最后一帧与退出状态。实际消息往返另见 test_interfaces.py。"""
import io
import sys
import unittest
from contextlib import redirect_stdout
from unittest.mock import Mock, patch

from examples import mock_tcp_dispatch_node as dispatch, mock_tcp_nav_node as nav
from stepreach_interfaces import (
    CommandAction, DispatchCommand, LegType, MessageType, MotionMode,
    NavState, TargetPoint,
)


class TcpExampleTests(unittest.TestCase):
    def setUp(self):
        self.enterContext(patch.object(sys, "argv", ["example"]))
        self.output = io.StringIO()
        self.enterContext(redirect_stdout(self.output))

    def test_return_sends_stop_before_arrival_then_exits(self):
        cmd = DispatchCommand(
            robot_id="robot_1", command_id="c", task_id="t", timestamp=1,
            action=CommandAction.NAVIGATE_TO, leg_type=LegType.RETURN_TO_DEPOT,
            target=TargetPoint("poi_depot_west_gate", "西门基地", -453.83, -48.21),
        )
        with patch.object(nav, "TcpJsonlClient") as factory, patch.object(nav, "time") as clock:
            clock.time.return_value = 2
            clock.sleep.side_effect = [None, AssertionError("返站后仍继续发心跳")]
            client = factory.return_value
            client.subscribe.side_effect = lambda kind, callback: callback(cmd)
            nav.main()
        sent = [call.args[0] for call in client.publish.call_args_list]
        self.assertEqual([m.msg_type for m in sent], [
            MessageType.COMMAND_ACK, MessageType.ROBOT_TELEMETRY, MessageType.NAV_STATUS])
        self.assertEqual(sent[-2].motion_mode, MotionMode.STOPPED)
        self.assertEqual((sent[-1].state, sent[-1].task_id), (NavState.ARRIVED, "t"))
        client.close.assert_called_once()

    def test_navigation_lost_connection_is_not_a_successful_return(self):
        with patch.object(nav, "TcpJsonlClient") as factory, patch.object(nav, "time") as clock:
            clock.time.return_value = 2
            client = factory.return_value
            client.publish.side_effect = ConnectionAbortedError()
            with self.assertRaisesRegex(SystemExit, "联调连接中断"):
                nav.main()
        client.close.assert_called_once()

    def test_dispatch_timeout_never_reports_success(self):
        for online, reason in [(False, "等待机器人超时"), (True, "等待到达超时")]:
            with (
                self.subTest(online=online),
                patch.object(dispatch, "threading") as threads,
                patch.object(dispatch, "TcpJsonlClient") as client,
                patch.object(dispatch, "TcpJsonlBroker") as broker,
            ):
                threads.Event.side_effect = [
                    Mock(**{"wait.return_value": online}),
                    Mock(**{"wait.return_value": False}),
                ]
                with self.assertRaisesRegex(SystemExit, reason):
                    dispatch.main()
                self.assertNotIn("全流程联调完成", self.output.getvalue())
                client.return_value.close.assert_called_once()
                broker.return_value.stop.assert_called_once()
