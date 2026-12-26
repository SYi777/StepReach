"""StepReach 接口标准强类型枚举。

所有枚举均继承自 (str, Enum)，在 JSON 序列化时直接输出可读字符串，
同时在 Python 侧提供完整的静态类型提示与运行时非法值拦截。
"""
from __future__ import annotations

from enum import Enum


class MessageType(str, Enum):
    """顶层消息类型标识（用于统一路由与自动反序列化）。"""

    DISPATCH_COMMAND = "dispatch_command"
    COMMAND_ACK = "command_ack"
    NAV_STATUS = "nav_status"
    ROBOT_TELEMETRY = "robot_telemetry"
    MAP_UPDATE = "map_update"
    OUTDOOR_TO_INDOOR_HANDOFF = "outdoor_to_indoor_handoff"
    REPLAY_FRAME = "replay_frame"


class CommandAction(str, Enum):
    """调度层下发给导航层的控制动作。"""

    NAVIGATE_TO = "NAVIGATE_TO"  # 前往指定目标点（启动或切换新任务）
    PAUSE = "PAUSE"              # 原地暂停当前任务（如交通礼让/临时管控）
    RESUME = "RESUME"            # 恢复被暂停的当前任务
    CANCEL = "CANCEL"            # 立即中止当前任务并安全停稳


class LegType(str, Enum):
    """一次配送订单拆分出的原子移动任务段类型。"""

    TO_PICKUP = "TO_PICKUP"              # 空载前往校门口取货点
    TO_DROPOFF = "TO_DROPOFF"            # 载货前往目标楼门送达
    RETURN_TO_DEPOT = "RETURN_TO_DEPOT"  # 送完无新单，返回基地待命
    TO_CHARGE = "TO_CHARGE"              # 低电量返回基地/充电区充电
    RECOVERY = "RECOVERY"                # 故障处置/人工回收后的转移任务（预留）


class AckStatus(str, Enum):
    """导航层收到调度指令后的即时回执状态。"""

    ACCEPTED = "ACCEPTED"                    # 已校验通过并开始执行
    REJECTED = "REJECTED"                    # 拒绝执行（见 reason_code）
    DUPLICATE_IGNORED = "DUPLICATE_IGNORED"  # 重复 command_id，已按幂等规则忽略


class NavState(str, Enum):
    """导航层上报给调度层的任务执行状态（严格覆盖 README 五大核心状态）。"""

    IDLE = "IDLE"                            # 空闲无执行中任务
    RUNNING = "RUNNING"                      # 运行中（正在沿路前往目标）
    PAUSED = "PAUSED"                        # 应调度要求原地暂停中
    ARRIVED = "ARRIVED"                      # 已到达目标容差范围内并停稳
    BLOCKED = "BLOCKED"                      # 前方遇障碍停车等待（障碍清除后自动恢复）
    LOCALIZATION_LOST = "LOCALIZATION_LOST"  # 定位丢失，已安全停车告警
    FAILED = "FAILED"                        # 本段任务确定失败，交由调度层决策
    CANCELED = "CANCELED"                    # 已响应调度取消指令并停稳


class ReasonCode(str, Enum):
    """标准化机器可读原因码（用于调度自动决策：改派 / 标封路 / 人工回收）。"""

    NONE = "NONE"
    OBSTACLE_WAIT = "OBSTACLE_WAIT"              # 遇动态障碍（行人等）临时停车等待
    TRAFFIC_WAIT = "TRAFFIC_WAIT"                # 单通道路权排队或保持跟车间距，不计为人行障碍
    OBSTACLE_TIMEOUT = "OBSTACLE_TIMEOUT"        # 遇障等待超时，导航放弃任务
    NO_ROUTE = "NO_ROUTE"                        # 当前路网无可达路径
    ROAD_CLOSED = "ROAD_CLOSED"                  # 目标路段已被封闭
    TERRAIN_UNPASSABLE = "TERRAIN_UNPASSABLE"    # 运控上报前方地形不可通行
    LOCALIZATION_LOST = "LOCALIZATION_LOST"      # 传感器丢定位
    ROBOT_FAULT = "ROBOT_FAULT"                  # 机器人本体发生严重故障
    LOW_BATTERY = "LOW_BATTERY"                  # 电量不足以完成任务
    ESTOP_TRIGGERED = "ESTOP_TRIGGERED"          # 急停按钮/安全保护触发
    INVALID_TARGET = "INVALID_TARGET"            # 目标坐标越界或参数非法
    UNKNOWN_POI = "UNKNOWN_POI"                  # 地图中不存在该 poi_id
    TASK_MISMATCH = "TASK_MISMATCH"              # PAUSE/RESUME/CANCEL 与当前任务不匹配
    PREEMPTED_BY_NEW_TASK = "PREEMPTED_BY_NEW_TASK"  # 被更高优先级新任务抢占
    CANCELED_BY_DISPATCH = "CANCELED_BY_DISPATCH"    # 调度主动取消
    COMM_TIMEOUT = "COMM_TIMEOUT"                # 心跳超时判定断联


class MotionMode(str, Enum):
    """运控层上报的机器本体运动模式（支持轮足与阿克曼等底盘）。"""

    STOPPED = "STOPPED"    # 静止/驻车
    FLAT = "FLAT"          # 普通平地行驶模式
    RAMP = "RAMP"          # 坡道限速/爬坡模式
    STEPS = "STEPS"        # 越障/爬台阶步态模式
    NARROW = "NARROW"      # 窄道低速精细通行模式
    CHARGING = "CHARGING"  # 在基地充电中
    ESTOP = "ESTOP"        # 急停锁止状态
    FAULT = "FAULT"        # 硬件故障保护停机


class FaultSeverity(str, Enum):
    """故障严重等级（对齐 VDA 5050 errorLevel 思路）。"""

    NONE = "NONE"          # 无故障
    WARNING = "WARNING"    # 轻度告警（允许完成当前段或低速返航）
    CRITICAL = "CRITICAL"  # 严重故障（必须立即停机，载货时触发人工回收工单）


class PoiType(str, Enum):
    """园区关键业务地点（POI）类型。"""

    DEPOT = "DEPOT"        # 机器人基地（待机/停靠/充电区）
    PICKUP = "PICKUP"      # 校门口外卖柜/快递站取货点
    DROPOFF = "DROPOFF"    # 宿舍楼/教学楼室外送达楼门
    HANDOFF = "HANDOFF"    # 室外到室内交接点（对接室外转室内组）
    CHARGING = "CHARGING"  # 独立充电桩（预留）


class TerrainType(str, Enum):
    """路段地面/地形语义类型（与 build_assets.py 保持一致）。"""

    ASPHALT = "asphalt"  # 沥青主干道
    FOOTWAY = "footway"  # 校园步行道
    PAVERS = "pavers"    # 砖石路面
    GRAVEL = "gravel"    # 碎石路面
    GRASS = "grass"      # 草地
    RAMP = "ramp"        # 坡道
    STEPS = "steps"      # 台阶（轮足优势路段）
    NARROW = "narrow"    # 仅容单机通行的窄道
    UNKNOWN = "unknown"  # 未知/待实地勘测


class CompartmentState(str, Enum):
    """配送仓电控状态（第二阶段预留：用于订单-货物一致性校验）。"""

    UNKNOWN = "UNKNOWN"
    EMPTY_LOCKED = "EMPTY_LOCKED"
    EMPTY_OPEN = "EMPTY_OPEN"
    LOADED_LOCKED = "LOADED_LOCKED"
    LOADED_OPEN = "LOADED_OPEN"
    FAULT = "FAULT"


class HandoffState(str, Enum):
    """室外到室内交接状态（预留给室外转室内模块）。"""

    NOT_STARTED = "NOT_STARTED"
    AT_DOOR_READY = "AT_DOOR_READY"
    MAP_SWITCHING = "MAP_SWITCHING"
    INDOOR_ACTIVE = "INDOOR_ACTIVE"
    HANDOFF_FAILED = "HANDOFF_FAILED"


class MapUpdateAction(str, Enum):
    """运行期动态路网更新动作。"""

    CLOSE_EDGE = "CLOSE_EDGE"            # 临时封闭某路段
    REOPEN_EDGE = "REOPEN_EDGE"          # 解除某路段封闭
    SET_SPEED_LIMIT = "SET_SPEED_LIMIT"  # 临时调整路段限速
