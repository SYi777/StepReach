"""StepReach 接口协议版本与全局常量定义。

参考开源工业标准：
- VDA 5050 (AGV/AMR 集群调度 JSON 协议)：消息头版本、单调序号、幂等指令、安全与电源结构
- Open-RMF (rmf_fleet_msgs)：车队适配解耦、带楼层信息的位姿、车辆运行模式
- ROS 2 Nav2 (NavigateToPose Action)：目标下发 -> 回执(Ack) -> 连续反馈 -> 终态结果
"""
from __future__ import annotations

SCHEMA_VERSION: str = "stepreach/v1"

# 严格对齐 assets/shahe_topdown.json 的本地米制 ENU 坐标系
DEFAULT_FRAME_ID: str = "map"
DEFAULT_LEVEL: str = "outdoor_ground"
DEFAULT_COORDINATE_ORIGIN_LAT_LON: tuple[float, float] = (40.156, 116.2833)

# 默认业务与通信超时阈值（单位：秒 / 米）
DEFAULT_ARRIVAL_RADIUS_M: float = 1.5
DEFAULT_HEARTBEAT_HZ: float = 2.0
DEFAULT_HEARTBEAT_TIMEOUT_SEC: float = 5.0
DEFAULT_OBSTACLE_TIMEOUT_SEC: float = 30.0
DEFAULT_COMMAND_ACK_TIMEOUT_SEC: float = 2.0

# 本地跨进程联调默认 TCP JSONL 端口
DEFAULT_TCP_HOST: str = "127.0.0.1"
DEFAULT_TCP_PORT: int = 18765
