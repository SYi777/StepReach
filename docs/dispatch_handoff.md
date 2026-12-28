# 越达调度仿真交接手册

从沙河西门取货站出发，车队向九个公寓楼门送货，处理电量、单车道、封路、故障、断联和超时，最后返站。三维页面能重放模拟结果。本机服务能按新参数重算。实机控制、双舱锁、现场门位测量和室内接驳仍需另行联调。

[获取与安装](#setup) · [现场演示](#demo) · [复现实验](#experiments) · [接口联调](#integration) · [源码与构建](#development) · [排障](#troubleshooting)

<a name="setup"></a>

## 1. 获取工程与安装环境

| 目标 | 需要下载 | 运行环境 |
| --- | --- | --- |
| 看默认演示、自由漫游、导出订单 | [三维离线页](../demo3d/StepReach-3D.html)，在 GitHub 文件页下载原文件 | 桌面版 Chrome 或 Edge，打开本地 HTML。三维需要 WebGL，可退回二维地图。 |
| 现场改参数、改算法、做实验 | [完整分支压缩包](https://github.com/SYi777/StepReach/archive/refs/heads/feat/dispatch.zip) 或下面的 Git 命令 | Python 3.13 和 [调度依赖](../requirements-dispatch.txt) |
| 看或改模型 | [校园 Blender 工程](../demo3d/BUPT-Shahe.blend)、[轮足车 Blender 工程](../demo3d/StepReach-Go2W.blend) | Blender。只运行调度和网页不需要安装它。 |

下载 ZIP 后完整解压，用 PowerShell 进入能看到 `serve_demo.py` 的目录。开发者可在新目录用以下命令获取当前分支。两种方式选一种。

```powershell
git clone --depth 1 --single-branch --branch feat/dispatch https://github.com/SYi777/StepReach.git
cd StepReach
git branch --show-current
```

确认输出 `feat/dispatch`。已有本地改动时先保存工作，勿直接覆盖旧目录。已经安装依赖的队友可以直接执行第三行。

```powershell
py -3.13 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements-dispatch.txt
.\.venv\Scripts\python.exe serve_demo.py
```

- 此后 Windows 可双击 [start_dispatch.bat](../start_dispatch.bat)。若依赖不全，脚本会回退到离线回放。
- macOS 或 Linux 可用 `python3.13 -m venv .venv`，后续将命令中的 `.\.venv\Scripts\python.exe` 换成 `.venv/bin/python`。
- 服务自动打开 `http://127.0.0.1:<端口>/`，端口以终端输出为准。保持窗口开启，结束时按 Ctrl+C。若希望指定端口并自行打开浏览器，执行 `.\.venv\Scripts\python.exe serve_demo.py --port 8765 --no-open`。
- [start_scene.bat](../start_scene.bat) 启动独立 MuJoCo 场景，使用含 MuJoCo 的 [完整依赖](../requirements.txt)。三维回放与交互推演都能独立运行。

<a name="demo"></a>

## 2. 现场演示与验收

在原地址的末尾附加下表片段即可定位。默认使用综合异常演练、顺路双舱、3 台车、20 单、种子 42。更换参数后，事件顺序与时间以重新计算结果为准。

| 入口 | 操作和观察点 |
| --- | --- |
| `#ops` | 点车号、单号查看舱位、排队、电量门槛和候选车辆。看载货故障时两单先锁仓，回收确认后重新排队。 |
| `#transfer` | 从约 00:51:41 继续播放。#006 签收后，#007 留在车上，车辆前往下一栋楼。 |
| `#coordinated` | 选中协同双舱，点「策略对比」查看本轮，再回看首站签收与转场。 |
| `#study` | 打开[52 组对照](coordinated_dispatch.md)。固定实验数据独立于本轮推演。 |
| `#dispatch` | 比较五种策略的签收数、等待时间、发车趟数和里程。同一批订单可导出 CSV。 |
| `#serviceplan` 与 `#twobridges` | 与校园图同方向看四栋楼，再从教工餐厅二层看学活西侧两座桥。按 V 漫游。地上连桥不参与机器狗寻路。 |
| `#servicecourt` 与 `#innerstreet` | 从楼群上方和街面检查风味餐厅、教工餐厅、学生活动中心与综合办公楼的[空间关系](shahe_inner_street.md)。 |
| `#free` | 按 WASD 移动，Q/E 降低或升高，M 定位，数字 1–5 选车。在普通机位按 V 也能进入自由视角。 |

**验证现场重算**　通过本机服务进入「推演」，选正常午高峰、3 台车、8 单、种子 42。给 SR-01 增加第 130 秒开始、持续 180 秒的设备故障。点「计算五种策略」，打开「策略对比」并选择「与未追加事件的同一批订单对照」。

顺路双舱应签收 8/8 单。第 130 秒生成回收工单，第 250 秒确认回收。对照组平均到门等待为 815.3 秒，注入故障后为 993.8 秒。刷新会清除临时推演，请先导出需要保留的数据。更多事件见[逐分钟讲解](dispatch_demo.md)。

<a name="experiments"></a>

## 3. 复现九门配送实验

以下命令从项目根目录执行。二维工具默认使用旧版接口样例，复现三维数据时要显式传入 [沙河九门路网](../examples/shahe_delivery.json) 和策略。

```powershell
.\.venv\Scripts\python.exe run_dispatch_sim.py --graph examples/shahe_delivery.json --scenario fault_demo --strategy pooled --fleet 3 --orders 20 --seed 42 --out outputs/team
```

打开 `outputs/team/fault_demo_pooled/summary.md`，预期签收 **20/20**，发车 **17 趟**，平均到门等待 **2686.9 秒**，累计行驶 **22865.0 米**。同目录还有订单表 `orders_report.csv`、轨迹 `replay_frames.jsonl`、静态图 `sim_overview.png` 和二维回放 `sim_replay.html`。更换车数或种子时建议也更换 `--out`，同名场景与策略会覆盖上次文件。

| 要改变的量 | 可选值 |
| --- | --- |
| 场景 `--scenario` | `normal` 正常午高峰、`fault_demo` 综合异常、`resilience` 断联和取件超时、`blocked_uncompleted` 永久封路 |
| 策略 `--strategy` | `nearest_idle` 最近空闲、`cost_aware` 单舱匹配、`paired` 同门双舱、`pooled` 顺路双舱、`coordinated` 协同双舱。`legacy_cost` 为旧版对照。 |
| 对照方式 | 二维 `--compare` 仅跑最近空闲与单舱匹配。三维页面跑五种现行策略。早期批量主实验含旧版，未含协同双舱。新实验由 [compare_coordinated.py](../compare_coordinated.py) 单独运行。 |

**先看签收率，再看等待。** 等待时间只统计签收单，从下单计到最终到达楼门。默认永久封路场景有 2 单未完成，需同时核对未完成原因。比较策略时固定路网、车数、单量、场景和种子。回收工单的编号在运行时生成。同一组参数重复运行时，用订单号、车号、事件时间和指标核对结果。日志里的回收工单编号可能变化，生成的 HTML 文件哈希也会随之变化。

```powershell
.\.venv\Scripts\python.exe benchmark_dispatch.py --full --workers 4 --out outputs/team/trials.csv
.\.venv\Scripts\python.exe benchmark_dispatch.py --validation --workers 4 --out outputs/team/validation.csv
.\.venv\Scripts\python.exe build_dispatch_report.py --csv outputs/team/trials.csv --embed-image --out outputs/team/report.html
```

以上为早期实验。要复现[协同双舱 52 组对照](coordinated_dispatch.md)，单独运行下面的命令。

```powershell
.\.venv\Scripts\python.exe compare_coordinated.py --group all --workers 4 --out outputs/team/coordinated.csv
```

早期主实验共 100 次，额外复测共 32 次。报告命令读取主实验 CSV，可将生成的单文件报告发给队友。仓库已保留[算法和统计口径](dispatch_evaluation.md)、[主实验数据](policy_trials.csv)及[额外复测数据](policy_validation.csv)。

<a name="integration"></a>

## 4. 导航与运控如何联调

先跑 [V1 示例](../examples/mock_inprocess_demo.py)，查看重复指令去重、遇障等待、恢复与封路消息。若使用 Windows 终端重定向中文日志，可先设置 `$env:PYTHONUTF8 = "1"`。

```powershell
.\.venv\Scripts\python.exe examples/mock_inprocess_demo.py
```

再开两个位于仓库根目录的终端。第一个进程内含调度示例与 TCP 消息转发，显示等待连接后，在 60 秒内启动第二个进程。

```powershell
# 终端一
.\.venv\Scripts\python.exe examples/mock_tcp_dispatch_node.py
```

```powershell
# 终端二
.\.venv\Scripts\python.exe examples/mock_tcp_nav_node.py
```

默认地址为 `127.0.0.1:18765`，端口占用时给两个命令追加相同的 `--port 18766`。正常完成取货、送达、返站三个任务后，调度侧应收到三次受理回执和三次到达，两个进程自动退出。示例使用[旧版样例路网](../examples/campus_graph_sample.json)及加速位移，只用于检验消息链路。九门仿真在单进程内运行，不需要先启动这两个节点。

| 谁负责 | 首先核对什么 |
| --- | --- |
| 调度 | 发 `DispatchCommand`，每个移动段分配独立 `task_id`。接收回执、进度及机体心跳。锁仓货物回收前保留归属。 |
| 导航 | 按 `command_id` 去重并回 `CommandAck`，用同一 `robot_id`、`task_id` 回报 `NavStatus`。区分到达、受阻、丢定位和失败。到门与用户签收分开记录。 |
| 运控 | 通过 `RobotTelemetry` 回报位姿、速度、电量、运动模式、故障和安全状态。静止时也要持续回报。实际底盘速度控制需要另接适配器。 |
| 室内接驳 | `OutdoorToIndoorHandoff` 预留楼门、地图切换和定位状态。当前仿真送到室外。 |

联调时共用 `map` 坐标系，x 向东，y 向北，单位米，yaw 从正东逆时针计算，单位弧度。九门路网含 26 个节点、27 条路段、11 个业务点，西门基地和取货站共用节点。按路网里的 POI 和路段 ID 对接，楼门与路况仍需实地核对。

字段和示例见 [V1 接口说明](interface_v1.md)、[JSON 样例](../examples/sample_messages.json)、[消息定义](../stepreach_interfaces/messages.py)和 [JSON Schema](../schemas/)。双舱由调度记录货物和舱位，V1 导航接收当前移动任务与合计载荷。

### 网页推演接口

[本机服务](../serve_demo.py)仅监听本机环回地址，接收同源页面的 UTF-8 JSON。页面每次提交一整轮仿真，HTTP 接口没有连接真实机器人。

| 请求 | 参数和返回 |
| --- | --- |
| `POST /simulate` | 必填 `scene`、`fleet`（2–5）、`orders`（1–100）、`seed`（0–999999）。可追加一个 `incident`。返回按策略分组的指标、订单、轨迹、决策、日志和回收记录。 |
| `POST /control` | 只提交上述四个必填参数，保留场景本身的事件。返回各策略的 `metrics` 与已完成订单的 `waits`。 |

例如，第二节的故障演练使用以下请求体，目标 ID 用 `robot_1`，界面显示为 SR-01。

```json
{
  "scene": "normal", "fleet": 3, "orders": 8, "seed": 42,
  "incident": {"type": "ROBOT_FAULT", "target": "robot_1", "at": 130, "duration": 180}
}
```

时间和持续时长均为整数秒。设备故障、通信中断和行人阻挡分别为 `ROBOT_FAULT`、`COMM_LOSS`、`OBSTACLE_BLOCK`。临时封路用 `CLOSE_EDGE`，目标改为路网中的 `edge_id`。

<a name="development"></a>

## 5. 二次开发与交付检查

| 要改的内容 | 从这里开始 |
| --- | --- |
| 下单、车队和故障剧本 | [scenarios.py](../dispatch/scenarios.py)、[models.py](../dispatch/models.py) |
| 仿真时钟、移动和路况 | [engine.py](../dispatch/engine.py) 驱动模拟世界和调度器。看 [sim_world.py](../dispatch/sim_world.py)、[router.py](../dispatch/router.py)、[energy.py](../dispatch/energy.py)。 |
| 派单、合单、回收和改派 | [scheduler.py](../dispatch/scheduler.py)、[matching.py](../dispatch/matching.py)、[pooling.py](../dispatch/pooling.py)、[coordination.py](../dispatch/coordination.py)、[reroute.py](../dispatch/reroute.py) |
| 数据导出 | [reporter.py](../dispatch/reporter.py) 负责指标、CSV、Markdown 和 JSONL。[visualizer.py](../dispatch/visualizer.py) 生成二维回放。 |
| 三维网页 | [build_demo.py](../build_demo.py) 汇总各策略仿真结果和三维资源。[layout.html](../demo3d/layout.html)、[style.css](../demo3d/style.css)、[player.js](../demo3d/player.js) 控制界面与回放。 |
| 路网、建筑与相机 | [九门路网](../examples/shahe_delivery.json)、[门位表](../assets/shahe_doors.json)、[校园布局](../shahe_scene.py)、[相机表](../assets/shahe_views.json)、[场景组装](../demo3d/campus.js) |

变更策略后先按[协同双舱实验步骤](coordinated_dispatch.md)重算对照 CSV。修改算法或网页源码后，先把试验页写到本机 `outputs/`。这一步会从头计算四个场景各五种策略。双击试验页确认效果，默认本机服务仍读取 `demo3d/StepReach-3D.html`。

```powershell
.\.venv\Scripts\python.exe build_demo.py --out outputs/team/preview.html
```

改建筑几何还需按[渲染流程](shahe_map.md)同步实时网格、Blender 工程、固定机位和光影，再打包网页。只编辑 Blender 文件不会改变网页中的可漫游场景或机器狗路径。

准备发布时，用默认参数重建受版本控制的离线页，再执行检查。常规测试只需后两步。前端检查使用 Node.js 和仓库内的 Three.js。

```powershell
.\.venv\Scripts\python.exe build_demo.py --out demo3d/StepReach-3D.html
.\.venv\Scripts\python.exe -m unittest discover -s tests -v
Get-ChildItem tests -Filter "test_*.cjs" | ForEach-Object {
    node $_.FullName
    if ($LASTEXITCODE) { throw $_.Name }
}
```

确认 `git status -sb` 指向自己的开发分支，检查文件清单与 `git diff --check`。提交到调度分支，保留 `main` 不变。只用于个人实验的结果放在已忽略的 `outputs/`，虚拟环境、个人照片和本机路径不随工程分发。

<a name="troubleshooting"></a>

## 6. 常见问题

| 现象 | 检查方法 |
| --- | --- |
| GitHub 无法预览 HTML | 下载原文件后打开。若从 ZIP 获取，先完整解压。 |
| 页面能播放却没有「推演」 | 看地址栏。如果是 `file://`，请按第一节启动本机服务并使用终端打印的地址。 |
| Python 报找不到 PIL 或 shapely | 用启动服务的同一个解释器安装 `requirements-dispatch.txt`。运行 `.\.venv\Scripts\python.exe -m pip check` 核对依赖。 |
| 请求被拒或提示忙碌 | 使用 `127.0.0.1` 和实际端口，保持请求同源。400 检查字段，403 检查来源，429 等上一轮计算完成。 |
| 二维结果与三维不同 | 核对 `--graph`、`--strategy`、车数、订单数、场景和种子，确认没有另加故障。检查浏览器打开的是哪一份打包页。 |
| 联调未收到回执 | 核对两个终端的主机、端口、`--robot-id` 和启动顺序。使用默认 `robot_1` 跑通样例后再替换模块。 |
