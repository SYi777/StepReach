"""电池能耗与续航预估模型（参考 Open-RMF rmf_battery 思路）。

结合轮足机器人实际物理特性：
1. 基础行驶能耗（每百米耗电百分比）；
2. 地形能耗系数（爬台阶 steps / 爬坡 ramp / 碎石 gravel 耗电显著高于沥青平路）；
3. 载重能耗加成（背负外卖时按 payload_kg 增加耗电）；
4. 静止待机基础功耗（机载计算与传感器持续待机耗电）及基地充电速率。
"""
from __future__ import annotations

from dataclasses import dataclass

from stepreach_interfaces import CampusGraph, TerrainType

from .router import RouteResult


TERRAIN_ENERGY_MULTIPLIER: dict[TerrainType, float] = {
    TerrainType.ASPHALT: 1.0,
    TerrainType.FOOTWAY: 1.05,
    TerrainType.PAVERS: 1.15,
    TerrainType.NARROW: 1.15,
    TerrainType.GRAVEL: 1.35,
    TerrainType.GRASS: 1.45,
    TerrainType.RAMP: 1.75,
    TerrainType.STEPS: 2.40,
    TerrainType.UNKNOWN: 1.30,
}


@dataclass(frozen=True)
class EnergyModel:
    """轮足机器人电池与能耗参数（针对校园 1.5km 往返场景标定）。"""

    # 平地空载每公里消耗约 12% 电量（满电综合续航约 7~8 km）
    base_pct_per_km: float = 12.0
    # 每增加 1 kg 载重，行驶能耗增加 3%
    payload_factor_per_kg: float = 0.03
    # 待机/装卸时基础计算平台耗电（约 0.002%/s ≈ 7.2%/h）
    idle_pct_per_sec: float = 0.002
    # 基地快速充电/换电等效恢复速率（0.28%/s，从 25% 充到 85% 约 214s ≈ 3.5 分钟）
    charge_pct_per_sec: float = 0.28
    # Open-RMF 风格安全电量底线与充电目标
    recharge_threshold_pct: float = 22.0
    safety_margin_pct: float = 8.0
    charge_target_pct: float = 85.0

    def segment_drain_pct(self, distance_m: float, terrain: TerrainType, payload_kg: float = 0.0) -> float:
        """计算走完一小段路消耗的电量百分比。"""
        terrain_mul = TERRAIN_ENERGY_MULTIPLIER.get(terrain, 1.1)
        payload_mul = 1.0 + max(0.0, payload_kg) * self.payload_factor_per_kg
        return (distance_m / 1000.0) * self.base_pct_per_km * terrain_mul * payload_mul

    def route_drain_pct(self, route: RouteResult, graph: CampusGraph, payload_kg: float = 0.0) -> float:
        """精确估算走完整条规划路径消耗的电量百分比（供派单前瞻校验使用）。"""
        edge_map = {e.edge_id: e for e in graph.edges}
        total = 0.0
        for eid in route.edge_ids:
            e = edge_map[eid]
            total += self.segment_drain_pct(e.length_m, e.terrain, payload_kg=payload_kg)
        total += route.total_time_s * self.idle_pct_per_sec
        return round(total, 2)

    def can_afford_round_trip(
        self,
        current_battery_pct: float,
        to_pickup: RouteResult,
        to_dropoff: RouteResult,
        to_depot: RouteResult,
        graph: CampusGraph,
        payload_kg: float = 0.0,
    ) -> tuple[bool, float]:
        """判断当前电量是否足够安全完成『去取货 -> 去楼门 -> 回基地』全程并保留安全余量。"""
        need = (
            self.route_drain_pct(to_pickup, graph, payload_kg=0.0)
            + self.route_drain_pct(to_dropoff, graph, payload_kg=payload_kg)
            + self.route_drain_pct(to_depot, graph, payload_kg=0.0)
        )
        min_required = need + self.recharge_threshold_pct
        return current_battery_pct >= min_required, round(need, 2)
