"""工程级可靠性辅助工具：单调序号、指令幂等去重器、心跳断联看门狗。

直接支撑立项书中的两项核心工程可靠性需求：
1. 重复指令按 command_id 去重（防止网络重传导致机器人重复执行/抽风）；
2. 心跳超时判定通信中断（防止车断电/进无信号区后调度无感知）。
"""
from __future__ import annotations

from collections import OrderedDict
import threading
import time
import uuid
from typing import Optional

from .version import DEFAULT_HEARTBEAT_TIMEOUT_SEC


def make_id(prefix: str) -> str:
    """生成可读且全局唯一的短 ID，如 cmd_a1b2c3d4 / task_9f8e7d6c。"""
    return f"{prefix}_{uuid.uuid4().hex[:10]}"


class HeaderSeqGenerator:
    """线程安全的单调递增 header_id 生成器（参考 VDA 5050 headerId）。"""

    def __init__(self, start: int = 1) -> None:
        self._value = start - 1
        self._lock = threading.Lock()

    def next(self) -> int:
        with self._lock:
            self._value += 1
            return self._value


class CommandDeduplicator:
    """基于有界 LRU 集合的 command_id 幂等去重器（供导航层直接使用）。

    用法示例::

        dedup = CommandDeduplicator(max_entries=1024)
        if dedup.is_duplicate(cmd.robot_id, cmd.command_id):
            # 返回 CommandAck(ack_status=AckStatus.DUPLICATE_IGNORED)
            return
    """

    def __init__(self, max_entries: int = 2048) -> None:
        if max_entries < 1:
            raise ValueError("max_entries 必须大于等于 1")
        self._max_entries = max_entries
        self._seen: OrderedDict[tuple[str, str], float] = OrderedDict()
        self._lock = threading.Lock()

    def is_duplicate(self, robot_id: str, command_id: str, record: bool = True) -> bool:
        """检查 (robot_id, command_id) 是否已经处理过。

        若未见过且 record=True，则记录并返回 False；若已见过，返回 True。
        """
        key = (robot_id, command_id)
        with self._lock:
            if key in self._seen:
                self._seen.move_to_end(key)
                return True
            if record:
                self._seen[key] = time.monotonic()
                while len(self._seen) > self._max_entries:
                    self._seen.popitem(last=False)
            return False

    def clear(self) -> None:
        with self._lock:
            self._seen.clear()


class HeartbeatMonitor:
    """机器人通信心跳看门狗（支持实时时钟与仿真时钟 sim_time）。

    调度层每次收到 RobotTelemetry 或 NavStatus 时调用 touch()，
    定期调用 offline_robots(now) 即可识别断联的机器人。
    """

    def __init__(self, timeout_sec: float = DEFAULT_HEARTBEAT_TIMEOUT_SEC) -> None:
        if timeout_sec <= 0:
            raise ValueError("timeout_sec 必须大于 0")
        self.timeout_sec = float(timeout_sec)
        self._last_seen: dict[tuple[str, str], float] = {}
        self._lock = threading.Lock()

    def touch(self, robot_id: str, timestamp: float, source: str = "telemetry") -> None:
        """记录某台机器人某路通道的最新心跳时间戳。"""
        with self._lock:
            key = (robot_id, source)
            prev = self._last_seen.get(key)
            if prev is None or timestamp >= prev:
                self._last_seen[key] = float(timestamp)

    def last_seen(self, robot_id: str, source: str = "telemetry") -> Optional[float]:
        with self._lock:
            return self._last_seen.get((robot_id, source))

    def is_online(self, robot_id: str, now: float, source: str = "telemetry") -> bool:
        last = self.last_seen(robot_id, source=source)
        if last is None:
            return False
        return (now - last) <= self.timeout_sec

    def offline_robots(self, now: float, source: str = "telemetry") -> list[str]:
        """返回所有已注册但超过 timeout_sec 未收到心跳的 robot_id 列表。"""
        with self._lock:
            result = []
            for (rid, src), ts in self._last_seen.items():
                if src == source and (now - ts) > self.timeout_sec:
                    result.append(rid)
            return sorted(result)
