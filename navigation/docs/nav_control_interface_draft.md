# 导航组提出的运动接口 v0（供运控实现）

提出方：陈思翔、刘彦荻。状态：**导航组技术提案，尚未并入 `stepreach/v1` 消息包**。运控组据此实现；如 S10 实际能力无法满足，需给出具体约束并反馈修改。

本文只补充调度组 [interface_v1.md](https://github.com/SYi777/StepReach/blob/feat/dispatch/docs/interface_v1.md) 尚未定义的“导航 → 运控”命令，并列出实机映射前必须确认的事项。调度 ↔ 导航继续使用现有 `DispatchCommand`、`CommandAck`、`NavStatus`；运控 → 导航/调度继续使用 `RobotTelemetry`。本文件中的 `nav_motion_command` 还不能由现有 `stepreach_interfaces.parse_message()` 解析。

## 1. 分工边界

| 边界 | 发送方 | 接收方 | 消息 | 当前状态 |
| --- | --- | --- | --- | --- |
| 任务目标 | 调度 | 导航 | `DispatchCommand` | 现有 `stepreach/v1` |
| 任务回执与进度 | 导航 | 调度 | `CommandAck`、`NavStatus` | 现有 `stepreach/v1` |
| 期望机体运动 | 导航 | 运控 | `NavMotionCommand` | **导航组提案，待实现** |
| 机体状态 | 运控 | 导航和调度 | `RobotTelemetry` | 已定义格式；实机字段来源待确认 |

导航输出的是机体运动意图；运控负责把它映射为云深处 SDK/ROS 2 命令、限幅、模式切换、停车和硬件故障保护。厂家话题名不是本组间协议的一部分。

## 2. 导航组定义 `NavMotionCommand`

导航节点以 **10 Hz（每 100 ms 一条）** 发布 `NavMotionCommand`，运动与停车期间均持续发送。运控在接收端检查消息，超出 **0.5 s** 未收到新的有效命令，立即执行停车。该 10 Hz 是导航 → 运控的项目接口频率；运控内部向 S10 SDK 发命令的频率由运控实现决定，不能与此混为一谈。

传输命名：当前进程内/TCP 联调用 `msg_type = "nav_motion_command"` 路由；未来 ROS 2 项目侧建议使用 `/stepreach/{robot_id}/nav_motion_cmd` 和 `stepreach_msgs/msg/NavMotionCommand`。这些是 StepReach 自定义接口名称，尚非 S10 厂家现有话题。

| 字段 | 类型 | 语义 |
| --- | --- | --- |
| `schema_version` | string | `stepreach/v1`；若维护人认为新增消息需升版，则统一调整 |
| `msg_type` | string | `nav_motion_command` |
| `header_id` | int | 导航发送端单调递增；用于检测乱序 |
| `timestamp` | float | 发送时 Unix 秒，仅用于日志；超时判定用接收端本地单调时钟 |
| `robot_id` | string | 目标机器人，与调度命令一致 |
| `task_id` | string 或 null | 当前原子任务；任务外停车时可为 null |
| `action` | enum | `MOVE` 或 `STOP` |
| `vx_mps` | float | 机体前向期望速度，正值向前，单位 m/s |
| `wz_radps` | float | 绕机体竖直轴期望角速度，逆时针为正，单位 rad/s |
| `valid_for_sec` | float | 固定 `0.5`；自运控接收时起计时，超时必须停车 |
| `reason` | enum | `NONE`、`PAUSE`、`CANCEL`、`OBSTACLE`、`LOCALIZATION_LOST`、`ARRIVED`、`FAULT`；便于日志和停车排查 |

坐标约定：`vx_mps`、`wz_radps` 是 **`base_link` 机体坐标系**下的运动命令，不是地图东向/北向速度。第一版只要求前进与原地/行进转向，不发送侧向速度；若底层要求转角或左右轮速，由运控适配。

`STOP` 的 `vx_mps` 与 `wz_radps` 必须为 0。发送 `STOP` 后，运控立即执行停车；导航应继续发送零速/停车命令直到从遥测确认停稳，或由运控确认可安全结束发送。`PAUSE`、`CANCEL`、遇障、丢定位及到达都必须发送 `STOP`。运控不能只靠调度的 5 秒心跳超时保护运动；运动命令失效时应独立停车。

示例（**格式已由导航组提出，现有消息包尚不支持解析**）：

```json
{
  "schema_version": "stepreach/v1",
  "msg_type": "nav_motion_command",
  "header_id": 42,
  "timestamp": 1796083200.0,
  "robot_id": "robot_1",
  "task_id": "task_ord001_dropoff",
  "action": "MOVE",
  "vx_mps": 0.2,
  "wz_radps": 0.1,
  "valid_for_sec": 0.5,
  "reason": "NONE"
}
```

## 3. 景宇航需要完成的 S10 适配调查

| 问题 | 景宇航填写的实测结论 |
| --- | --- |
| 机器型号已确认为云深处 S10；其系统/ROS 版本、SDK 模式与授权状态是什么？ | 型号已确认；其余待测 |
| 高层移动接口是 ROS 2 topic、service、action，还是 SDK 函数？名称和消息类型是什么？ | 待测 |
| 接口接收的是前向/侧向/角速度、转角，还是别的量？各轴方向、单位和允许范围是什么？ | 待测 |
| S10 SDK 内部需要多高频率发送？运控能否将导航 10 Hz 输入适配到该频率？ | 待测 |
| 运控能否对导航命令实现 0.5 s 超时停车？STOP 与超时停车的实际响应时间是多少？ | 待测 |
| `STOP` 映射到哪个命令？是否可在不同运动模式和急停状态下调用？ | 待测 |
| 遥测可提供哪些实际字段（位姿、速度、电量、模式、故障、急停）？更新频率是多少？ | 待测 |
| 位姿的 `frame_id` 是 `odom`、`map` 还是厂家自定义坐标？时间戳采用什么时钟？ | 待测 |

**特别注意**：`interface_v1.md` 中业务目标及导航状态使用校园 `map` 坐标；底盘原始里程计若处于 `odom` 坐标，不能仅改字段名就当作 `map`。导航组须提供定位变换，或与运控组明确谁发布融合后的 `map` 位姿。

公开的 S10 `sdk_deploy/main.cpp` 当前选择 `kKeyBoard`，`kDDS`（ROS 2 话题控制）分支被注释；是否启用 DDS 控制、控制话题及其发送要求，以实机上安装的 SDK 版本为准。仓库总 README 所述的 50 Hz“有效命令”不决定导航层频率：导航层已提出 10 Hz，运控负责在本地满足厂家内部频率要求。

## 4. 确认与落地顺序

1. 陈思翔/刘彦荻提交本文，明确导航组输出 10 Hz、0.5 s 超时、`base_link` 速度语义与 `STOP` 条件；吴云舒确认新增消息是否沿用 `stepreach/v1` 版本。
2. 景宇航按本文实现接收、限幅、S10 命令转换和超时停车，并填写上表。若有无法实现的项，反馈具体 SDK 接口或实测限制，再协商修订；不以未知硬件频率阻塞项目接口起草。
3. 三组用两条示例走查：正常移动到达；途中障碍触发 `STOP`，障碍清除后恢复。逐条检查任务号、状态、实际速度和超时停车。
4. 定稿后再把 `NavMotionCommand` 加入 `stepreach_interfaces/enums.py`、`messages.py`、`schemas.py`、`__init__.py`，导出 JSON Schema，补一个跨进程模拟收发示例。现有 `TcpJsonlBroker` 只转发 JSON，接收端需要新类型的解析与校验代码。
5. 实机 ROS 2 适配只负责将定稿后的项目消息转换为厂家接口；不得把规划中的 `/stepreach/...` 名称误认为厂家现成话题。

## 5. 完成判据

景宇航能收到连续的 `MOVE`、在 `STOP` 或命令超时后使实机停稳，并提供包含真实坐标系和时间戳的遥测；导航组能据此上报 `RUNNING`、`BLOCKED`、`ARRIVED`。模拟与实机都保存命令、遥测和任务状态，供三组复盘。
