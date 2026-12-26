"""可复现多机订单生成器与标准演示剧本库。

提供四套开箱即用、固定随机种子可复现的演示剧本：
1. normal             : 3 机 20 单纯正常午高峰配送（验证 100% 闭环基线）
2. fault_demo         : 综合异常演示（低电量自动回充 + 遇障临时停车 + 道路临时封闭动态绕路
                        + 空载故障直接改派 + 载货途中故障冻结人工回收再补送）
3. resilience         : 综合异常演练叠加断联对账、无人取件与补送
4. blocked_uncompleted: 永久封闭雁北园唯一台阶入口，演示“部分订单因封路不可达而未完成”的精准归因
"""
from __future__ import annotations

from dataclasses import dataclass, field
import random
from typing import Optional

from stepreach_interfaces import CampusGraph, LegType, PoiType, Pose2D, TerrainType

from .models import DeliveryOrder, RobotStateRecord, ScheduledScenarioEvent


@dataclass(frozen=True)
class ConditionalFaultRule:
    """按任务阶段条件触发的故障注入规则（保证每次演示都能精准复现指定故障场景）。"""

    rule_id: str
    robot_id: str
    after_time_sec: float
    required_leg: LegType
    repair_after_sec: float = 600.0
    detail: str = ""


@dataclass
class SimulationScenario:
    """一套完整可复现的调度仿真场景。"""

    name: str
    title: str
    description: str
    orders: list[DeliveryOrder]
    robots: list[RobotStateRecord]
    events: list[ScheduledScenarioEvent] = field(default_factory=list)
    conditional_faults: list[ConditionalFaultRule] = field(default_factory=list)


def generate_orders(
    graph: CampusGraph,
    count: int = 20,
    seed: int = 42,
    pickup_poi_id: str = "poi_pickup_west_gate",
    arrival_span_sec: float = 1500.0,
) -> list[DeliveryOrder]:
    """在固定随机种子下生成午高峰到达的配送订单集（均匀覆盖各目标楼门）。"""
    if count < 1:
        raise ValueError("订单数量必须为正整数")
    rng = random.Random(seed)
    dropoffs = graph.pois_by_type(PoiType.DROPOFF)
    if not dropoffs:
        raise ValueError("路网中至少需要 1 个 DROPOFF 类型楼门 POI")

    # 保证 20 单较均衡地覆盖当前路网的全部楼门，再按随机时间排序
    dest_pool = [dropoffs[i % len(dropoffs)] for i in range(count)]
    rng.shuffle(dest_pool)

    # 生成错峰到达时间：前 3 单在 t=0..40s 到达（让 3 台车迅速启动），其余分布在 25 分钟内
    times: list[float] = [0.0, 15.0, 35.0]
    while len(times) < count:
        times.append(round(rng.uniform(60.0, arrival_span_sec), 1))
    times.sort()

    orders: list[DeliveryOrder] = []
    for idx in range(count):
        poi = dest_pool[idx]
        payload = round(rng.uniform(1.5, 4.8), 1)
        orders.append(
            DeliveryOrder(
                order_id=f"ord_{idx + 1:03d}",
                created_time_sec=times[idx],
                pickup_poi_id=pickup_poi_id,
                dropoff_poi_id=poi.poi_id,
                dropoff_name=poi.name,
                payload_kg=payload,
            )
        )
    return orders


def create_default_fleet(
    graph: CampusGraph,
    depot_poi_id: str = "poi_depot_west_gate",
    low_battery_robot3: bool = False,
    fleet_size: int = 3,
) -> list[RobotStateRecord]:
    """创建 2–5 台部署在基地的轮足配送机器人。"""
    if fleet_size not in range(2, 6):
        raise ValueError("车队规模需在 2 到 5 台之间")
    depot = graph.get_poi(depot_poi_id)
    r3_bat = 34.0 if low_battery_robot3 else 92.0

    # 轻微错开停放坐标（±1.5m），方便 2D/3D 画面同时看清 3 台车
    specs = [
        ("robot_1", -1.5, 0.0, 96.0, ()),
        ("robot_2", 0.0, 1.5, 88.0, ()),
        ("robot_3", 1.5, -1.5, r3_bat, ()),
        ("robot_4", -1.5, -1.5, 84.0, ()),
        ("robot_5", 1.5, 1.5, 82.0, ()),
    ]
    fleet: list[RobotStateRecord] = []
    for rid, dx, dy, bat, avoid in specs[:fleet_size]:
        fleet.append(
            RobotStateRecord(
                robot_id=rid,
                chassis_type="wheel_legged",
                pose=Pose2D(x=depot.x + dx, y=depot.y + dy, yaw=depot.yaw),
                battery_pct=bat,
                avoid_terrains=avoid,
                max_payload_kg=6.5,  # 演示按 8 kg 承载减 1.5 kg 箱体和安装件估计，非实测
            )
        )
    return fleet


def build_scenario(
    name: str,
    graph: CampusGraph,
    order_count: int = 20,
    seed: int = 42,
    fleet_size: int = 3,
) -> SimulationScenario:
    """按名称构造可复现演示剧本。"""
    scale = f"({fleet_size}机{order_count}单)"
    if name == "normal":
        return SimulationScenario(
            name="normal",
            title=f"正常午高峰基线场景 {scale}",
            description="无道路封闭、无设备故障，模拟高峰期取送餐。",
            orders=generate_orders(graph, count=order_count, seed=seed),
            robots=create_default_fleet(graph, fleet_size=fleet_size, low_battery_robot3=False),
        )

    if name in ("fault_demo", "resilience"):
        events = [
            ScheduledScenarioEvent(
                time_sec=260.0,
                event_type="OBSTACLE_BLOCK",
                target_id="robot_1",
                duration_sec=22.0,
                detail="鸿雁路行人临时穿行，robot_1 停车等待避让 22 秒后继续",
            ),
            ScheduledScenarioEvent(
                # Nine-door campus: close during the default run's southbound trip.
                time_sec=3000.0 if graph.map_id == "shahe_delivery_2026" else 2000.0,
                event_type="CLOSE_EDGE",
                target_id="edge_yannan_narrow_shortcut",
                detail="宿舍楼后小路临时施工围挡封闭，在途车辆动态绕行中轴主干道",
            ),
            ScheduledScenarioEvent(
                time_sec=3600.0,
                event_type="REOPEN_EDGE",
                target_id="edge_yannan_narrow_shortcut",
                detail="宿舍楼后小路施工结束，恢复通行",
            ),
        ]
        cond_faults = [
            ConditionalFaultRule(
                rule_id="fault_loaded_mid_transit",
                robot_id="robot_2",
                after_time_sec=650.0,
                required_leg=LegType.TO_DROPOFF,
                repair_after_sec=650.0,
                detail="robot_2 载货配送途中关节电机过热保护停机，触发人工现场回收与补送闭环",
            ),
            ConditionalFaultRule(
                rule_id="fault_empty_pre_loading",
                robot_id="robot_1",
                after_time_sec=1300.0,
                required_leg=LegType.TO_PICKUP,
                repair_after_sec=500.0,
                detail="robot_1 空载前往取货点途中发生通信/驱动异常，触发装货前直接改派",
            ),
        ]
        orders = generate_orders(graph, count=order_count, seed=seed)
        title = "综合异常与一致性恢复演练"
        if name == "resilience":
            title = "断联核对与无人取件补送演练"
            events.append(ScheduledScenarioEvent(
                time_sec=120.0, event_type="COMM_LOSS", target_id="robot_1", duration_sec=25.0,
                detail="配送途中通信中断，恢复后核对任务",
            ))
            orders[0].missed_pickups = 1

        return SimulationScenario(
            name=name,
            title=f"{title} {scale}",
            description=(
                "模拟回充、遇障、临时封路、载货故障回收与空载改派。"
                + ("再加入断联核对及首次送达无人取件。" if name == "resilience" else "")
            ),
            orders=orders,
            robots=create_default_fleet(graph, fleet_size=fleet_size, low_battery_robot3=True),
            events=events,
            conditional_faults=cond_faults,
        )

    if name == "blocked_uncompleted":
        marked = any(e.edge_id == "edge_yanbei_entry_4" for e in graph.edges)
        events = [
            ScheduledScenarioEvent(
                time_sec=600.0,
                event_type="CLOSE_EDGE",
                target_id="edge_yanbei_entry_4" if marked else "edge_yanbei_steps",
                detail="雁北园交付点入口因维修封闭（无备用入口），后续雁北园订单将不可达",
            ),
            ScheduledScenarioEvent(
                time_sec=800.0,
                event_type="CLOSE_EDGE",
                target_id="edge_yannan_narrow_shortcut",
                detail="宿舍楼后小路临时封闭（雁南园仍可经东侧主路绕行送达）",
            ),
        ]
        return SimulationScenario(
            name="blocked_uncompleted",
            title=f"主干封路与不可达订单归因场景 {scale}",
            description="雁北园唯一入口在 t=600s 永久封闭，验证其他楼门继续正常绕行送达、不可达订单精准标为未完成并说明原因。",
            orders=generate_orders(graph, count=order_count, seed=seed),
            robots=create_default_fleet(graph, fleet_size=fleet_size, low_battery_robot3=True),
            events=events,
        )

    raise ValueError(f"未知场景名称: {name!r}，可选: 'normal', 'fault_demo', 'resilience', 'blocked_uncompleted'")
