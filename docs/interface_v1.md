# StepReach 调度—导航—运控系统接口规范（`stepreach/v1`）

> **维护人**：吴云舒（调度组）  
> **适用对象**：调度组（吴云舒）、室外导航组（陈思翔、刘彦荻）、运控适配组（景宇航）、室外转室内组（刘炫莹）  
> **协议版本**：`stepreach/v1`  
> **配套代码包**：`stepreach_interfaces/`（纯 Python 标准库，零额外依赖，自带运行时强校验与双模通信）  
> **配套 Schema**：`schemas/*.schema.json`（JSON Schema Draft 2020-12，支持任意语言/编辑器校验）  
> **联调示例**：`examples/campus_graph_sample.json`、`examples/sample_messages.json`、`examples/mock_*.py`

---

## 1. 设计理念与开源工业标准对齐

为避免“口头约定字段、联调频出 Bug、后期迁 ROS 2 重写代码”，本规范融合了机器人行业三大成熟开源标准的工程实践，并针对 StepReach 第一阶段（Windows + Python + MuJoCo 仿真）进行了极简化裁剪：

| 参考标准 | 借鉴的核心设计 | 在 StepReach 中的落地 |
| :--- | :--- | :--- |
| **VDA 5050 (v2/v3)**<br>工业 AGV/AMR 集群 JSON 标准 | 协议头版本号、单调递增序号 `header_id`、任务/即时控制指令幂等去重、不省略核心追踪字段、标准化 `power` / `safety` / `fault` 结构 | `schema_version`、`header_id`、`command_id` 幂等去重、`task_update_id`、`PowerState` / `SafetyState` / `FaultInfo` |
| **Open-RMF**<br>(`rmf_fleet_msgs` / Fleet Adapter) | 业务逻辑与传输管道彻底解耦、位姿携带楼层/区域 `level`、明确 `MotionMode` 与路径建议 | `BaseTransport`（内存总线 / TCP JSONL / 未来 ROS 2 无缝替换）、`Pose2D.level`、`suggested_edge_ids` |
| **ROS 2 Nav2**<br>(`NavigateToPose` Action) | 目标下发 → 即时受理回执 → 周期进度反馈 → 终态结果的完整 Action 生命周期 | `DispatchCommand` → `CommandAck` → `NavStatus`（含 `remaining_dist_m` / `eta_sec`） |

**核心工程原则**：
1. **上层定义契约，分层解耦**：调度只管“派谁去哪、订单与货物状态、全局封路与异常恢复”；导航只管“沿路安全开到目标点并上报受阻/到达/失败”；运控只管“把速度转成底盘运动、地形模式与硬件安全”。
2. **第一阶段极简上手，第二阶段零破坏扩展**：第一阶段仅需填写极少必填字段；载重地形、窄道预约令牌、配送仓电控、室外转室内交接等字段均已预留并设为可选默认值。

---

## 2. 系统架构与接口总览

```text
               ┌──────────────────────────────────────────────┐
               │            吴云舒：调度层 (Dispatch)            │
               │   订单状态机 · 多机派单 · 异常恢复 · 全局路网状态   │
               └───────┬──────────────────▲────────────────▲──┘
                       │ ① DispatchCommand│ ② CommandAck   │ ③ RobotTelemetry
                       │   (目标/暂停/取消) │    NavStatus   │   (位置/速度/模式/
                       │ ④ MapUpdateEvent │   (状态/进度)   │    电量/急停/故障)
                       ▼                  │                │
               ┌──────────────────────────┴────┐           │
               │   陈思翔/刘彦荻：导航层 (Nav)    │           │
               │   局部算路 · 沿路纠偏 · 遇障停车  │           │
               └───────┬──────────────────▲────┘           │
                       │ 期望速度/转向/停车 │ 实际位置与速度   │
                       ▼                  │                │
               ┌──────────────────────────┴────────────────┴──┐
               │            景宇航：运控层 (Control)             │
               │      底盘命令转换 · 地形限速 · 急停 · 状态回传    │
               └──────────────────────────────────────────────┘

     【共享地图】CampusGraph (campus_graph.json) —— 调度与导航共读同一套 POI 与路网 ID
     【预留交接】OutdoorToIndoorHandoff —— 对接刘炫莹（楼门位置、切图结果、定位状态）
     【统一回放】ReplayFrame (.jsonl) —— 供 2D 动画与 MuJoCo 3D 场景播放同一批轨迹
```

| 编号 | 消息类型 (`msg_type`) | 方向 | 推荐频率 / 触发方式 | 职责说明 |
| :--- | :--- | :--- | :--- | :--- |
| ① | `dispatch_command` | 调度 → 导航 | 事件触发 | 下发原子移动目标（取货/送达/返基地）或暂停/恢复/取消 |
| ①b | `command_ack` | 导航 → 调度 | 收到指令后立即（≤ 0.5s） | 确认已受理、拒绝原因、或重复 `command_id` 幂等忽略 |
| ② | `nav_status` | 导航 → 调度 | 2–5 Hz 周期 + 状态变更立即 | 上报 `RUNNING/ARRIVED/BLOCKED/LOCALIZATION_LOST/FAILED` 与进度 |
| ③ | `robot_telemetry` | 运控 → 调度 & 导航 | 2–10 Hz 稳定心跳 | 上报真实位姿、速度、运动模式、电量、急停、故障（兼作掉线看门狗） |
| ④ | `map_update` | 调度 ↔ 导航 | 事件触发 | 运行期临时封路、解封或临时限速广播 |
| ⑤ | `campus_graph` (静态文件) | 调度 ↔ 导航共享 | 启动时加载 | 统一基地、取货点、楼门 POI 与路段拓扑及地形属性 |
| ⑥ | `outdoor_to_indoor_handoff` | 导航/室内 ↔ 调度 | 事件触发（预留） | 到达楼门后的室外→室内地图切换与定位确认 |
| ⑦ | `replay_frame` (日志文件) | 调度/仿真 → 3D 展示 | 5–10 Hz 落盘 | 统一轨迹回放帧，供 2D 与 MuJoCo 3D 复现 |

> **为什么 `RobotTelemetry`（运控）直接发给调度，而不只由导航转发？**  
> 因为 `NavStatus` 反映的是“任务执行情况”，`RobotTelemetry` 反映的是“机器人生命体征”。万一导航进程崩溃或激光雷达丢定位，调度仍能直接从运控看到车的真实状态、电量和急停故障，不会变成“睁眼瞎”。

---

## 3. 全局基础约定（全组必须严格遵守）

### 3.1 坐标系与物理单位
* **统一坐标系**：严格沿用 [shahe_topdown.json](../assets/shahe_topdown.json)：
  * `frame_id = "map"`，原点经纬度 `(40.156, 116.2833)`（北邮沙河校区）
  * `x`：正东（单位：米 `m`）
  * `y`：正北（单位：米 `m`）
  * `yaw`：航向角，正东为 `0`，逆时针为正（单位：弧度 `rad`，区间建议 `[-π, π]`）
  * `level`：默认 `"outdoor_ground"`（为后续室内跨楼层预留）
* **国际单位制（SI）**：所有物理量强制带单位后缀——长度 `_m`、时间 `_sec` / `_s`、速度 `_mps`、角速度 `_radps`、角度 `_deg`、重量 `_kg`、电量 `_pct`（`0.0 ~ 100.0`）。**严禁发送 `NaN` 或 `Inf`。**

![StepReach 沙河校区参考坐标系与候选关键点](shahe_poi_reference.png)

### 3.2 时间戳、唯一 ID 与幂等规则
* **`timestamp`**：浮点秒（实时联调使用 Unix 时间戳 `time.time()`；加速仿真使用仿真时钟 `sim_time`）。
* **`header_id`**：每个发布端独立维护的单调递增整数（从 `1` 开始），用于排查丢包和乱序。
* **三级 ID 体系（防重复、防串单）**：
  * `order_id`：业务订单号（如 `ord_001`）；一笔订单拆成多个移动段（先去取货，再去楼门）。
  * `task_id`：原子移动段任务号（如 `task_ord001_pickup`、`task_ord001_dropoff`）；导航层只面向 `task_id` 工作，上报 `NavStatus` 时**必须原样回传当前 `task_id`**。
  * `command_id`：单条下发指令的全局唯一号（如 `cmd_0001_pickup`）。**幂等规定：导航层收到已处理过的 `command_id` 必须直接忽略，并返回 `ack_status = "DUPLICATE_IGNORED"`**（可直接调用包内自带的 `CommandDeduplicator`）。
* **心跳与断联判定**：运控与导航即使在静止状态也应持续发送心跳（推荐 `2 Hz`）。调度侧超过 **`5.0 s`** 未收到某台机器的心跳，判定为通信中断（`OFFLINE`），停止派新单并将载货订单置为 `异常待核实`；恢复连接后通过 `NavStatus.last_completed_task_id` 核对双端日志，防止重复派单或重复取件。

---

## 4. 标准交互时序（一次完整配送 + 遇障 + 封路）

```mermaid
sequenceDiagram
    autonumber
    participant D as 调度层 (吴云舒)
    participant N as 导航层 (陈思翔/刘彦荻)
    participant C as 运控层 (景宇航)

    Note over C,D: 运控持续 2~10Hz 广播 RobotTelemetry 心跳（位置/速度/电量/模式/故障）

    D->>N: DispatchCommand (NAVIGATE_TO, TO_PICKUP, 西门外卖柜, task_ord001_pickup)
    N-->>D: CommandAck (ACCEPTED)
    loop 行驶中 (2~5Hz)
        N->>C: 期望前进速度 / 转向速度
        C-->>N: RobotTelemetry (实际位置/速度)
        N-->>D: NavStatus (RUNNING, remaining_dist_m, eta_sec)
    end
    N-->>D: NavStatus (ARRIVED, last_completed_task_id=task_ord001_pickup)

    Note over D: 专员完成装货确认（模拟延迟或界面点击确认）

    D->>N: DispatchCommand (NAVIGATE_TO, TO_DROPOFF, 雁南园楼门, task_ord001_dropoff)
    N-->>D: CommandAck (ACCEPTED)

    Note over N,C: 途中前方出现行人障碍
    N->>C: 期望速度 = 0（安全停机）
    C-->>D: RobotTelemetry (motion_mode=STOPPED, protective_stop=true)
    N-->>D: NavStatus (BLOCKED, reason_code=OBSTACLE_WAIT)

    Note over N,C: 行人离开，障碍清除（≤30s）
    N-->>D: NavStatus (RUNNING)
    N-->>D: NavStatus (ARRIVED, last_completed_task_id=task_ord001_dropoff)

    Note over D: 用户凭码取件确认；若无新单则派车返基地
    D->>N: DispatchCommand (NAVIGATE_TO, RETURN_TO_DEPOT, 西门基地)
```

---

## 5. 各接口详细定义

> **阅读提示**：下方字段标注 `★ 阶段1必填` 的是 12 月联调必须填的最小集合；标注 `○ 阶段2可选` 的均有安全默认值，第一阶段可省略不填。

### 5.1 接口 ①：`DispatchCommand`（调度 → 导航）

| 字段名 | 类型 | 必填等级 | 说明与枚举值 |
| :--- | :--- | :--- | :--- |
| `schema_version` | `string` | ★ 必填 | 固定 `"stepreach/v1"` |
| `msg_type` | `string` | ★ 必填 | 固定 `"dispatch_command"` |
| `header_id` | `int` | ★ 必填 | 单调递增序号 (`>= 0`) |
| `timestamp` | `float` | ★ 必填 | 发送时间戳（秒） |
| `robot_id` | `string` | ★ 必填 | 目标机器人编号，如 `"robot_1"` |
| `command_id` | `string` | ★ 必填 | 唯一指令号，用于幂等去重 |
| `task_id` | `string` | ★ 必填 | 原子任务段编号 |
| `task_update_id` | `int` | ○ 可选 | 同一任务中途重规划版本号（默认 `0`） |
| `order_id` | `string\|null` | ★ 必填 | 关联订单号；返基地/充电时为 `null` |
| `action` | `enum` | ★ 必填 | `NAVIGATE_TO` / `PAUSE` / `RESUME` / `CANCEL` |
| `leg_type` | `enum\|null` | ★ (`NAVIGATE_TO`时必填) | `TO_PICKUP` / `TO_DROPOFF` / `RETURN_TO_DEPOT` / `TO_CHARGE` / `RECOVERY` |
| `target` | `object\|null` | ★ (`NAVIGATE_TO`时必填) | `{poi_id, name, x, y, yaw, arrival_radius_m, frame_id, level}` |
| `constraints.blocked_edge_ids` | `string[]` | ★ 建议传 | 当前已知封闭路段 ID 列表（默认 `[]`） |
| `constraints.max_speed_mps` | `float\|null` | ○ 可选 | 任务限速（m/s，默认 `null` 表示按路段默认） |
| `constraints.payload_kg` | `float` | ○ 阶段2可选 | 当前载重（kg，默认 `0.0`） |
| `constraints.avoid_terrains` | `enum[]` | ○ 阶段2可选 | 需避开的地形列表（默认 `[]`） |
| `constraints.suggested_edge_ids` | `string[]` | ○ 阶段2可选 | 调度推荐全局路段序列（导航阶段1可忽略自行算路） |
| `constraints.reserved_edge_tokens` | `dict` | ○ 阶段2可选 | 窄道预约令牌 `{edge_id: token_id}`（默认 `{}`） |

**行为约定**：
* 下发新的 `NAVIGATE_TO` 指令时，若该机器人正在执行旧任务，导航应安全抢占切换至新目标（或调度先发 `CANCEL` 再发新 `NAVIGATE_TO`）。
* 下发 `PAUSE` 时，导航立即给运控发零速并进入 `PAUSED` 状态，保留当前 `task_id`；收到 `RESUME` 后继续原任务。

### 5.2 接口 ①b：`CommandAck`（导航 → 调度 即时回执）

| 字段名 | 类型 | 必填等级 | 说明与枚举值 |
| :--- | :--- | :--- | :--- |
| `robot_id` / `command_id` / `task_id` | `string` | ★ 必填 | 原样回传对应 `DispatchCommand` 的编号 |
| `ack_status` | `enum` | ★ 必填 | `ACCEPTED`（已受理）/ `REJECTED`（拒绝）/ `DUPLICATE_IGNORED`（重复忽略） |
| `reason_code` | `enum` | ★ 必填 | `ACCEPTED` 时填 `"NONE"`；`REJECTED` 时必填具体原因（如 `NO_ROUTE` / `UNKNOWN_POI` / `ROBOT_FAULT`） |
| `message` | `string` | ○ 可选 | 人类可读说明 |

### 5.3 接口 ②：`NavStatus`（导航 → 调度 状态反馈）

| 字段名 | 类型 | 必填等级 | 说明与枚举值 |
| :--- | :--- | :--- | :--- |
| `robot_id` | `string` | ★ 必填 | 机器人编号 |
| `task_id` | `string\|null` | ★ (非 `IDLE` 必填) | 当前正在执行的 `task_id`，防止消息串单 |
| `order_id` | `string\|null` | ★ 必填 | 当前关联订单号 |
| `state` | `enum` | ★ 必填 | `IDLE` / `RUNNING` / `PAUSED` / `ARRIVED` / `BLOCKED` / `LOCALIZATION_LOST` / `FAILED` / `CANCELED` |
| `reason_code` | `enum` | ★ (`FAILED` 必填) | 见下方原因码决策表 |
| `pose` | `Pose2D` | ★ 必填 | 导航融合后的当前位姿 `{x, y, yaw, frame_id, level}` |
| `progress.remaining_dist_m` | `float\|null` | ★ 建议传 | 预计剩余路程（m） |
| `progress.eta_sec` | `float\|null` | ★ 建议传 | 预计到达剩余时间（s） |
| `progress.current_edge_id` | `string\|null` | ○ 可选 | 当前所在路网边 ID |
| `progress.planned_edge_ids` | `string[]` | ○ 可选 | 导航当前规划的剩余路段列表 |
| `blocked_edge_id` | `string\|null` | ★ (封路/地形失败时必填) | 触发失败的不可通行路段 ID，调度据此广播全局封路 |
| `last_completed_task_id` | `string\|null` | ★ 建议传 | 最近一次成功 `ARRIVED` 的 `task_id`（断网恢复对账用） |
| `message` | `string` | ○ 可选 | 中文/英文调试说明 |

**遇障停车与超时边界约定**：
* 前方出现障碍 → 导航让运控停车，立即上报 `state = "BLOCKED"`, `reason_code = "OBSTACLE_WAIT"`。
* 若障碍在 **`30 s`** 内消失 → 导航恢复行进并上报 `state = "RUNNING"`, `reason_code = "NONE"`。
* 若阻塞持续超过 **`30 s`** → 导航放弃当前任务并上报 `state = "FAILED"`, `reason_code = "OBSTACLE_TIMEOUT"`（如有明确路段则填 `blocked_edge_id`），交由调度决策。

### 5.4 接口 ③：`RobotTelemetry`（运控 → 调度 & 导航 车辆遥测）

| 字段名 | 类型 | 必填等级 | 说明与枚举值 |
| :--- | :--- | :--- | :--- |
| `robot_id` | `string` | ★ 必填 | 机器人编号 |
| `chassis_type` | `string` | ★ 必填 | 底盘类型，如 `"wheel_legged"` / `"ackermann"` / `"diff_drive"` |
| `pose` | `Pose2D` | ★ 必填 | 底盘里程计/融合实际位置 `{x, y, yaw, frame_id, level}` |
| `velocity` | `Velocity2D` | ★ 必填 | 实际线速度与角速度 `{vx_mps, wz_radps}` |
| `motion_mode` | `enum` | ★ 必填 | `STOPPED` / `FLAT` / `RAMP` / `STEPS` / `NARROW` / `CHARGING` / `ESTOP` / `FAULT` |
| `power` | `PowerState` | ★ 必填 | `{battery_pct (0~100), charging (bool), voltage_v (可选)}` |
| `safety` | `SafetyState` | ★ 必填 | `{estop (bool), protective_stop (bool)}` |
| `fault` | `FaultInfo` | ★ 必填 | `{has_fault, severity (NONE/WARNING/CRITICAL), fault_code, detail, recoverable}` |
| `compartment_state` | `enum` | ○ 阶段2可选 | 配送仓电控状态：`UNKNOWN` / `EMPTY_LOCKED` / `EMPTY_OPEN` / `LOADED_LOCKED` / `LOADED_OPEN` / `FAULT` |

### 5.5 接口 ④：`MapUpdateEvent`（动态路网更新）
当导航上报 `TERRAIN_UNPASSABLE` / `ROAD_CLOSED` 或运营人员手动封闭路段时，调度向所有节点广播：
* `action`：`CLOSE_EDGE`（封闭）/ `REOPEN_EDGE`（解封）/ `SET_SPEED_LIMIT`（限速，需填 `speed_limit_mps`）
* `edge_id`：对应 `campus_graph.json` 中的路段 ID

### 5.6 接口 ⑤：`CampusGraph`（调度与导航共享二维语义路网）
完整示例见 [examples/campus_graph_sample.json](../examples/campus_graph_sample.json)，包含三张表：
* **`pois`**：关键业务地点，明确区分 `DEPOT`（基地/充电待机）、`PICKUP`（校门口取货点）、`DROPOFF`（楼门送达点）、`HANDOFF`（室外转室内交接点）。第一阶段 `DEPOT` 与 `PICKUP` 可共用校门口节点，后续换基地零改动。
* **`nodes`**：拓扑路口 `{node_id, x, y, kind}`。
* **`edges`**：路段 `{edge_id, from_node, to_node, bidirectional, length_m, width_m, slope_deg, terrain, step_height_m, travel_time_s, closed, narrow_single_lane, max_speed_mps, max_payload_kg, verified_for_real_robot, polyline}`。

### 5.7 接口 ⑥（预留）：`OutdoorToIndoorHandoff`（对接室外转室内组）
对齐 README 中刘炫莹模块的交接需求：`robot_id`, `order_id`, `poi_id`, `door_pose`, `indoor_map_id`, `handoff_state`, `map_switch_ok` (`bool`), `localization_ok` (`bool`)。

### 5.8 接口 ⑦：`ReplayFrame`（2D / MuJoCo 3D 统一回放格式）
调度模拟按 5–10 Hz 将每台机器人状态写入 `.jsonl` 文件（每行一条 `ReplayFrame` JSON），包含 `sim_time_sec, robot_id, x, y, yaw, nav_state, motion_mode, battery_pct, order_id, leg_type, carrying_cargo`，3D MuJoCo 脚本可直接读取播放同一批轨迹。

---

## 6. 异常处置与“任务—货物一致性”决策矩阵

这是 StepReach 大创项目的核心研究亮点，调度层依据下层上报的 `NavStatus` 与 `RobotTelemetry` 执行严格分级恢复：

| 异常场景 | 下层上报信号 | 空载阶段 (`TO_PICKUP` / 返程) | 装货后未出发 | 载货途中 (`TO_DROPOFF`) |
| :--- | :--- | :--- | :--- | :--- |
| 遇行人等临时障碍 | `NavStatus(BLOCKED, OBSTACLE_WAIT)` | 等待，不改派 | — | 等待，看板提示受阻 |
| 障碍阻塞超时 (>30s) | `NavStatus(FAILED, OBSTACLE_TIMEOUT)` | 尝试改派其他车 | 提示站点换车 | 尝试绕路；无路则转人工介入 |
| 前方地形不可通行/施工 | `NavStatus(FAILED, TERRAIN_UNPASSABLE, blocked_edge_id)` | 广播 `CLOSE_EDGE` + 重规划或改派 | 广播 `CLOSE_EDGE` + 重规划 | 广播 `CLOSE_EDGE` + 调度重算绕行路线；彻底无路则生成回收工单 |
| 丢定位 | `NavStatus(LOCALIZATION_LOST)` | 安全停机 + 改派新单 | 提示换车 | 安全停机 + 订单置`异常待核实`，等待重定位或人工回收 |
| 严重硬件故障 / 急停 | `RobotTelemetry(fault.severity=CRITICAL)` 或 `safety.estop=true` | 标记机器人 `FAULT`，直接把订单改派给空闲车 | 提示专员把货换到备用车 | **严禁直接改派重送！** 冻结货物位置，生成**现场人工回收工单**，确认物理回收后再触发补送 |
| 电量不足 | `RobotTelemetry(power.battery_pct < 阈值)` | 拒绝接新单，派回 `DEPOT` 充电 | 换高电量车出发 | 若可撑完当前段则送完回基地充电；否则安全停靠触发人工接力 |
| 通信中断 (>5s 无心跳) | `HeartbeatMonitor.offline_robots()` | 停止派新单，标记 `OFFLINE` | 禁止出发，提示核查 | 订单转`异常待核实`；恢复连接后核对 `last_completed_task_id` 再决定继续或补送 |

---

## 7. 三阶段通信演进与 ROS 2 映射表

本接口包通过 `BaseTransport` 实现**协议内容与底层通信解耦**，业务代码在三个阶段**无需重写**：

| 阶段 | 时间节点 | 传输实现 | 说明 |
| :--- | :--- | :--- | :--- |
| **单机二维调度模拟** | 12 月 7 日 | `InProcessBus` | 单 Python 进程内直接收发并强制校验，毫秒级跑完 20 单 |
| **三组仿真联调** | 12 月 14 日 | `TcpJsonlBroker` + `TcpJsonlClient` | 纯 Python 标准库 TCP + JSON Lines（每行一条 JSON，`\n` 结尾），支持 Windows/Linux 跨进程、跨电脑、跨语言 |
| **实机 ROS 2 部署** | 2027 年 | `Ros2Transport`（后续新增适配层） | 复用完全相同的 `stepreach_interfaces` 数据结构，按下方映射表桥接 |

### 未来 ROS 2 接口映射规划表（供导师评审与实机阶段参考）

| StepReach v1 消息 | ROS 2 通道名称 | ROS 2 标准 / 自定义类型 |
| :--- | :--- | :--- |
| `DispatchCommand (NAVIGATE_TO)` | `/stepreach/{robot_id}/navigate_to_pose` | `nav2_msgs/action/NavigateToPose`（目标点）+ 约束参数 |
| `DispatchCommand (PAUSE/RESUME/CANCEL)` | `/stepreach/{robot_id}/control_cmd` | `stepreach_msgs/srv/ControlCommand` / Action Cancel |
| `CommandAck` | Action Goal Response / Service Response | `GoalResponse` / `ControlCommand.Response` |
| `NavStatus` | `/stepreach/{robot_id}/nav_status` | `stepreach_msgs/msg/NavStatus`（封装 Nav2 Feedback & Result） |
| `RobotTelemetry` | `/stepreach/{robot_id}/telemetry` | `stepreach_msgs/msg/RobotTelemetry`（聚合 `Odometry` / `BatteryState` / 厂商急停与故障） |
| `MapUpdateEvent` | `/stepreach/map_updates` | `stepreach_msgs/msg/MapUpdate`（QoS: Transient Local） |

---

## 8. 队友 5 分钟快速接入指南

### 8.1 零配置运行联调演示（仓库根目录执行）

1. **进程内 1 秒跑通全流程**（体验正常派单 + 重复指令幂等去重 + 遇障停车 + 封路广播）：
   ```powershell
   .venv\Scripts\python.exe examples\mock_inprocess_demo.py
   ```

2. **跨进程 TCP 联调体验**（开两个 PowerShell 窗口，分别模拟调度与导航/运控）：
   ```powershell
   # 窗口 1（先启动调度中心 + Broker）
   .venv\Scripts\python.exe examples\mock_tcp_dispatch_node.py

   # 窗口 2（再启动模拟导航 + 运控）
   .venv\Scripts\python.exe examples\mock_tcp_nav_node.py
   ```

3. **运行自动化接口测试**（验证所有消息校验、异常拦截与端到端通信）：
   ```powershell
   .venv\Scripts\python.exe -m unittest discover -s tests -v
   ```

### 8.2 导航组（陈思翔、刘彦荻）接入最小代码片段
```python
from stepreach_interfaces import (
    AckStatus, CommandAck, CommandAction, CommandDeduplicator,
    DispatchCommand, HeaderSeqGenerator, MessageType, NavProgress,
    NavState, NavStatus, Pose2D, TcpJsonlClient,
)

client = TcpJsonlClient(host="127.0.0.1", port=18765)
client.connect()
dedup = CommandDeduplicator()
seq = HeaderSeqGenerator()

def handle_cmd(cmd: DispatchCommand) -> None:
    if dedup.is_duplicate(cmd.robot_id, cmd.command_id):
        client.publish(CommandAck(
            header_id=seq.next(), timestamp=cmd.timestamp,
            robot_id=cmd.robot_id, command_id=cmd.command_id,
            task_id=cmd.task_id, ack_status=AckStatus.DUPLICATE_IGNORED,
        ))
        return
    # 1. 回执 ACCEPTED
    client.publish(CommandAck(
        header_id=seq.next(), timestamp=cmd.timestamp,
        robot_id=cmd.robot_id, command_id=cmd.command_id,
        task_id=cmd.task_id, ack_status=AckStatus.ACCEPTED,
    ))
    # 2. 按 cmd.target (x, y, yaw) 算路（避开 cmd.constraints.blocked_edge_ids），周期发送 NavStatus

client.subscribe(MessageType.DISPATCH_COMMAND, handle_cmd)
```

### 8.3 运控组（景宇航）接入最小代码片段
```python
import time
from stepreach_interfaces import (
    FaultInfo, HeaderSeqGenerator, MotionMode, Pose2D,
    PowerState, RobotTelemetry, SafetyState, TcpJsonlClient, Velocity2D,
)

client = TcpJsonlClient(host="127.0.0.1", port=18765)
client.connect()
seq = HeaderSeqGenerator()

# 按 2~10 Hz 循环上报实际位置、速度、模式、电量与故障
client.publish(RobotTelemetry(
    header_id=seq.next(),
    timestamp=time.time(),
    robot_id="robot_1",
    chassis_type="wheel_legged",
    pose=Pose2D(x=-453.83, y=-48.21, yaw=0.33),
    velocity=Velocity2D(vx_mps=0.8, wz_radps=0.0),
    motion_mode=MotionMode.FLAT,
    power=PowerState(battery_pct=86.0),
    safety=SafetyState(estop=False, protective_stop=False),
    fault=FaultInfo(has_fault=False),
))
```

---

## 9. 11 月 30 日三组联调确认清单（Checklist）

建议在 11 月 30 日碰头会上与导航组、运控组逐项确认以下 5 点并定版：

- [ ] **校园点位敲定**：第一阶段固定取货点/基地选在**西门**还是**南门**？2–3 个目标楼门是否暂定为**雁南园、雁北园、公共教学楼**？（参考 `docs/shahe_poi_reference.png`）
- [ ] **12.14 仿真联调传输模式**：确认优先采用本包内置的 **`TcpJsonlBroker`（端口 `18765`）** 还是同进程 **`InProcessBus`**？
- [ ] **遇障超时阈值**：`BLOCKED` 持续多久后由导航上报 `FAILED (OBSTACLE_TIMEOUT)`？（当前默认 `30 s`）
- [ ] **运控遥测通路**：确认运控直接向 Broker/总线发布 `RobotTelemetry`，供调度与导航同时订阅。
- [ ] **路网交接约定**：导航组整理完沙河可通行路网后，按 `schemas/campus_graph.schema.json` 输出 `campus_graph.json` 供调度与导航共同加载。
