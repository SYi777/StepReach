# 导航组：二维路网先验规划

本目录是陈思翔、刘彦荻的导航原型，位于本地分支 `feat/navigation-route-planner`。分支从 `main` 建立，独立于调度组的 `feat/dispatch`。目前只做**路网可视化与先验选路**：选定起点、终点后计算路段序列并画在地图上；不接机器狗、不读取雷达，也不发送速度命令。

## 运行

- Windows：安装 Python 3 后，双击 [`start_route_planner.bat`](start_route_planner.bat)。
- Ubuntu / 命令行：在仓库根目录执行 `python navigation/route_planner_server.py`。
- 程序使用 Python 标准库，启动后自动打开本机浏览器。命令窗口保持打开；按 `Ctrl+C` 结束。

页面默认展示横跨底图左右两端的约 1.2 km 示例路线。可以在左侧改选地点，也可以先点“地图选起点 / 终点”，再点击图上的任意位置；选完起点会自动切换到选终点。按“显示横跨全图的示例路线”可恢复示例。程序将点击位置投影到最近的**可用路段**，沿路网求路线；结果显示道路距离、估计时间、路段 ID 和吸附距离。地图可拖动、滚轮缩放；可切换最短距离 / 预计最快，模拟封路，或避开台阶、窄道。吸附虚线只表示点击点与路网的关系，**不代表离路网的那一段可以通行**。请通过启动脚本运行，直接双击 HTML 文件无法连接本地规划接口。

页面可加载其他符合 `CampusGraph` 格式的 JSON 文件。自定义路网显示线图；只有内置校园路网叠加 `assets/shahe_topdown.png` 底图。封路操作只影响当前运行，不改写 JSON。

## 文件与数据格式

| 文件 | 用途 |
| --- | --- |
| [`route_planner.py`](route_planner.py) | 将任意二维坐标吸附到路段，按有向图求最短距离或最短时间路径 |
| [`route_planner_server.py`](route_planner_server.py) / [`route_planner.html`](route_planner.html) | 只在 `127.0.0.1` 运行的可视化页面 |
| [`data/campus_graph_full.json`](data/campus_graph_full.json) | 默认全幅演示路网：214 个节点、242 条路段 |
| [`build_full_graph.py`](build_full_graph.py) | 从 `assets/shahe_topdown.json` 道路几何重新生成默认路网 |
| [`data/campus_graph_sample.json`](data/campus_graph_sample.json) | 调度分支原有的 12 条路段接口示例，保留供格式对照 |
| [`data/campus_graph.schema.json`](data/campus_graph.schema.json) | 与调度组当前提案相同的路网数据结构 |
| [`docs/nav_control_interface_draft.md`](docs/nav_control_interface_draft.md) | 导航 → 运控运动命令提案，尚未实现 |

路网沿用调度组在 `feat/dispatch` 提出的 `stepreach/v1` 字段：`pois` 是取货点和楼门，`nodes` 是拓扑节点，`edges` 是路段；每条边包含 `from_node`、`to_node`、`bidirectional`、`length_m`、`travel_time_s`、`terrain`、`closed` 和 `polyline` 等。POI 与 schema 从该分支的示例复制，供两个分支在尚未合并时对齐。默认路网使用底图原有 59 条 OSM 道路折线的顶点作为拓扑，裁剪到底图边界，再拆成 242 条路段。其中 7 条路段与主路网不连通，默认标为封闭（红色）；没有现场资料证明连接前，不应凭空连线。后续若调度组修改格式，需要同步本目录的数据副本，再共同固定 `map_id`、POI ID、路段 ID 和坐标系。

规划器返回吸附后的起终点、道路折线、`edge_ids`、`distance_m` 和 `eta_sec`。距离与时间取自示例路网的路段权重；不会估计实际机器人加减速、等待行人或地形动作。

## 从先验规划到实机导航

当前校园底图来自 OSM，示例路网全部标记为 `verified_for_real_robot: false`。全图数据中的坡度、路面和预计速度只是格式占位值，不能用于实机决策。实机只能使用现场测量、确认可通行的路段，并把路网坐标与定位系统的 `map` 坐标对齐。点击点即使能吸附到路段，也不表示机器狗能到达该点。

后续接入顺序：

1. 用现场测量结果更新取货点、楼门、路段宽度、坡度和禁行状态；先验证一条低风险短路线。
2. 接入实机定位，将机器人当前位置作为规划起点；调度目标来自 `DispatchCommand.target`，封路信息来自 `constraints.blocked_edge_ids` / `MapUpdateEvent`。
3. 沿规划路线做局部跟踪，利用雷达检测障碍并停车；导航组按 `NavStatus` 回报进度、受阻、到达或失败。
4. 与景宇航联调 [`NavMotionCommand` 提案](docs/nav_control_interface_draft.md)，由运控适配 S10 实际运动接口。此页面本身不会控制实机。

## 检查

在仓库根目录运行：

```sh
python -m unittest navigation.tests.test_route_planner -v
```

测试覆盖路段中间任意两点、单向路到达节点、临时封路改道。

底图 © OpenStreetMap contributors，ODbL 1.0。该底图和路网是演示资料，不是实机测绘成果。
