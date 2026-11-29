"""StepReach 共享二维语义路网契约（CampusGraph）。

调度组与导航组共用同一份 campus_graph.json：
- pois：基地/充电点 (DEPOT)、校门口取货点 (PICKUP)、楼门送达点 (DROPOFF)、室内外交接点 (HANDOFF)
- nodes：路网拓扑路口/关键节点
- edges：道路段（长度、宽度、坡度、地形、通行时间、封闭状态、窄道单行标记、载重上限）
"""
from __future__ import annotations

from dataclasses import dataclass, field
import json
from pathlib import Path
from typing import Any, Optional

from .enums import PoiType, TerrainType
from .messages import (
    TargetPoint,
    ValidationError,
    _require_bool,
    _require_enum,
    _require_float,
    _require_non_empty_str,
    _require_optional_float,
    _require_optional_str,
)
from .version import (
    DEFAULT_ARRIVAL_RADIUS_M,
    DEFAULT_FRAME_ID,
    DEFAULT_LEVEL,
    SCHEMA_VERSION,
)


@dataclass
class Poi:
    """业务关键地点（基地 / 取货点 / 楼门 / 交接点）。"""

    poi_id: str
    poi_type: PoiType
    name: str
    node_id: str
    x: float
    y: float
    yaw: float = 0.0
    arrival_radius_m: float = DEFAULT_ARRIVAL_RADIUS_M
    building_id: Optional[str] = None
    level: str = DEFAULT_LEVEL
    notes: str = ""

    def validate(self, prefix: str = "poi") -> None:
        _require_non_empty_str(self.poi_id, f"{prefix}.poi_id")
        _require_enum(self.poi_type, PoiType, f"{prefix}.poi_type")
        _require_non_empty_str(self.name, f"{prefix}.name")
        _require_non_empty_str(self.node_id, f"{prefix}.node_id")
        _require_float(self.x, f"{prefix}.x")
        _require_float(self.y, f"{prefix}.y")
        _require_float(self.yaw, f"{prefix}.yaw")
        _require_float(self.arrival_radius_m, f"{prefix}.arrival_radius_m", min_value=0.05, max_value=20.0)
        _require_optional_str(self.building_id, f"{prefix}.building_id")
        _require_non_empty_str(self.level, f"{prefix}.level")

    def to_target_point(self, frame_id: str = DEFAULT_FRAME_ID) -> TargetPoint:
        """一键转换为下发给导航的 TargetPoint。"""
        return TargetPoint(
            poi_id=self.poi_id,
            name=self.name,
            x=self.x,
            y=self.y,
            yaw=self.yaw,
            arrival_radius_m=self.arrival_radius_m,
            frame_id=frame_id,
            level=self.level,
        )

    def to_dict(self) -> dict[str, Any]:
        pt = self.poi_type if isinstance(self.poi_type, PoiType) else PoiType(self.poi_type)
        return {
            "poi_id": self.poi_id,
            "poi_type": pt.value,
            "name": self.name,
            "node_id": self.node_id,
            "x": float(self.x),
            "y": float(self.y),
            "yaw": float(self.yaw),
            "arrival_radius_m": float(self.arrival_radius_m),
            "building_id": self.building_id,
            "level": self.level,
            "notes": self.notes,
        }

    @classmethod
    def from_dict(cls, data: dict[str, Any], prefix: str = "poi") -> "Poi":
        if not isinstance(data, dict):
            raise ValidationError(f"'{prefix}' 必须为对象 (dict)")
        obj = cls(
            poi_id=_require_non_empty_str(data.get("poi_id"), f"{prefix}.poi_id"),
            poi_type=_require_enum(data.get("poi_type"), PoiType, f"{prefix}.poi_type"),
            name=_require_non_empty_str(data.get("name"), f"{prefix}.name"),
            node_id=_require_non_empty_str(data.get("node_id"), f"{prefix}.node_id"),
            x=_require_float(data.get("x"), f"{prefix}.x"),
            y=_require_float(data.get("y"), f"{prefix}.y"),
            yaw=_require_float(data.get("yaw", 0.0), f"{prefix}.yaw"),
            arrival_radius_m=_require_float(
                data.get("arrival_radius_m", DEFAULT_ARRIVAL_RADIUS_M),
                f"{prefix}.arrival_radius_m",
                min_value=0.05,
                max_value=20.0,
            ),
            building_id=_require_optional_str(data.get("building_id"), f"{prefix}.building_id"),
            level=_require_non_empty_str(data.get("level", DEFAULT_LEVEL), f"{prefix}.level"),
            notes=str(data.get("notes", "")),
        )
        obj.validate(prefix)
        return obj


@dataclass
class GraphNode:
    """路网拓扑节点（路口、转折点或 POI 接入点）。"""

    node_id: str
    x: float
    y: float
    kind: str = "intersection"  # intersection / poi_anchor / waypoint

    def validate(self, prefix: str = "node") -> None:
        _require_non_empty_str(self.node_id, f"{prefix}.node_id")
        _require_float(self.x, f"{prefix}.x")
        _require_float(self.y, f"{prefix}.y")
        _require_non_empty_str(self.kind, f"{prefix}.kind")

    def to_dict(self) -> dict[str, Any]:
        return {
            "node_id": self.node_id,
            "x": float(self.x),
            "y": float(self.y),
            "kind": self.kind,
        }

    @classmethod
    def from_dict(cls, data: dict[str, Any], prefix: str = "node") -> "GraphNode":
        if not isinstance(data, dict):
            raise ValidationError(f"'{prefix}' 必须为对象 (dict)")
        obj = cls(
            node_id=_require_non_empty_str(data.get("node_id"), f"{prefix}.node_id"),
            x=_require_float(data.get("x"), f"{prefix}.x"),
            y=_require_float(data.get("y"), f"{prefix}.y"),
            kind=_require_non_empty_str(data.get("kind", "intersection"), f"{prefix}.kind"),
        )
        obj.validate(prefix)
        return obj


@dataclass
class GraphEdge:
    """路网语义边（记录长度、宽度、坡度、地形、通行时间、封闭状态及第二阶段约束字段）。"""

    edge_id: str
    from_node: str
    to_node: str
    length_m: float
    width_m: float
    travel_time_s: float
    bidirectional: bool = True
    slope_deg: float = 0.0
    terrain: TerrainType = TerrainType.ASPHALT
    step_height_m: float = 0.0
    closed: bool = False
    narrow_single_lane: bool = False
    max_speed_mps: float = 1.5
    max_payload_kg: Optional[float] = None
    verified_for_real_robot: bool = False  # 是否已实机试跑验证（对应 README 安全原则）
    source_way_id: Optional[str] = None
    polyline: list[list[float]] = field(default_factory=list)

    def validate(self, prefix: str = "edge") -> None:
        _require_non_empty_str(self.edge_id, f"{prefix}.edge_id")
        _require_non_empty_str(self.from_node, f"{prefix}.from_node")
        _require_non_empty_str(self.to_node, f"{prefix}.to_node")
        if self.from_node == self.to_node:
            raise ValidationError(f"'{prefix}' 不允许自环边: from_node == to_node == {self.from_node!r}")
        _require_float(self.length_m, f"{prefix}.length_m", min_value=0.1)
        _require_float(self.width_m, f"{prefix}.width_m", min_value=0.2, max_value=50.0)
        _require_float(self.travel_time_s, f"{prefix}.travel_time_s", min_value=0.1)
        _require_bool(self.bidirectional, f"{prefix}.bidirectional")
        _require_float(self.slope_deg, f"{prefix}.slope_deg", min_value=0.0, max_value=45.0)
        _require_enum(self.terrain, TerrainType, f"{prefix}.terrain")
        _require_float(self.step_height_m, f"{prefix}.step_height_m", min_value=0.0, max_value=1.0)
        _require_bool(self.closed, f"{prefix}.closed")
        _require_bool(self.narrow_single_lane, f"{prefix}.narrow_single_lane")
        _require_float(self.max_speed_mps, f"{prefix}.max_speed_mps", min_value=0.05, max_value=10.0)
        _require_optional_float(self.max_payload_kg, f"{prefix}.max_payload_kg", min_value=0.0, max_value=200.0)
        _require_bool(self.verified_for_real_robot, f"{prefix}.verified_for_real_robot")
        _require_optional_str(self.source_way_id, f"{prefix}.source_way_id")
        if not isinstance(self.polyline, list):
            raise ValidationError(f"'{prefix}.polyline' 必须为坐标点列表 [[x, y], ...]")
        for i, pt in enumerate(self.polyline):
            if not isinstance(pt, list) or len(pt) != 2:
                raise ValidationError(f"'{prefix}.polyline[{i}]' 必须为 [x, y]")
            _require_float(pt[0], f"{prefix}.polyline[{i}][0]")
            _require_float(pt[1], f"{prefix}.polyline[{i}][1]")

    def to_dict(self) -> dict[str, Any]:
        ter = self.terrain if isinstance(self.terrain, TerrainType) else TerrainType(self.terrain)
        return {
            "edge_id": self.edge_id,
            "from_node": self.from_node,
            "to_node": self.to_node,
            "bidirectional": self.bidirectional,
            "length_m": float(self.length_m),
            "width_m": float(self.width_m),
            "slope_deg": float(self.slope_deg),
            "terrain": ter.value,
            "step_height_m": float(self.step_height_m),
            "travel_time_s": float(self.travel_time_s),
            "closed": self.closed,
            "narrow_single_lane": self.narrow_single_lane,
            "max_speed_mps": float(self.max_speed_mps),
            "max_payload_kg": None if self.max_payload_kg is None else float(self.max_payload_kg),
            "verified_for_real_robot": self.verified_for_real_robot,
            "source_way_id": self.source_way_id,
            "polyline": [[float(p[0]), float(p[1])] for p in self.polyline],
        }

    @classmethod
    def from_dict(cls, data: dict[str, Any], prefix: str = "edge") -> "GraphEdge":
        if not isinstance(data, dict):
            raise ValidationError(f"'{prefix}' 必须为对象 (dict)")
        obj = cls(
            edge_id=_require_non_empty_str(data.get("edge_id"), f"{prefix}.edge_id"),
            from_node=_require_non_empty_str(data.get("from_node"), f"{prefix}.from_node"),
            to_node=_require_non_empty_str(data.get("to_node"), f"{prefix}.to_node"),
            bidirectional=_require_bool(data.get("bidirectional", True), f"{prefix}.bidirectional"),
            length_m=_require_float(data.get("length_m"), f"{prefix}.length_m", min_value=0.1),
            width_m=_require_float(data.get("width_m", 3.5), f"{prefix}.width_m", min_value=0.2, max_value=50.0),
            slope_deg=_require_float(data.get("slope_deg", 0.0), f"{prefix}.slope_deg", min_value=0.0, max_value=45.0),
            terrain=_require_enum(data.get("terrain", TerrainType.ASPHALT), TerrainType, f"{prefix}.terrain"),
            step_height_m=_require_float(data.get("step_height_m", 0.0), f"{prefix}.step_height_m", min_value=0.0, max_value=1.0),
            travel_time_s=_require_float(data.get("travel_time_s"), f"{prefix}.travel_time_s", min_value=0.1),
            closed=_require_bool(data.get("closed", False), f"{prefix}.closed"),
            narrow_single_lane=_require_bool(data.get("narrow_single_lane", False), f"{prefix}.narrow_single_lane"),
            max_speed_mps=_require_float(data.get("max_speed_mps", 1.5), f"{prefix}.max_speed_mps", min_value=0.05, max_value=10.0),
            max_payload_kg=_require_optional_float(data.get("max_payload_kg"), f"{prefix}.max_payload_kg", min_value=0.0, max_value=200.0),
            verified_for_real_robot=_require_bool(data.get("verified_for_real_robot", False), f"{prefix}.verified_for_real_robot"),
            source_way_id=_require_optional_str(data.get("source_way_id"), f"{prefix}.source_way_id"),
            polyline=data.get("polyline", []),
        )
        obj.validate(prefix)
        return obj


@dataclass
class CampusGraph:
    """共享二维语义路网总结构。"""

    map_id: str
    pois: list[Poi]
    nodes: list[GraphNode]
    edges: list[GraphEdge]
    frame_id: str = DEFAULT_FRAME_ID
    schema_version: str = SCHEMA_VERSION
    description: str = ""

    def validate(self) -> None:
        if self.schema_version != SCHEMA_VERSION:
            raise ValidationError(f"schema_version 不匹配: {self.schema_version!r}")
        _require_non_empty_str(self.map_id, "map_id")
        _require_non_empty_str(self.frame_id, "frame_id")

        node_ids: set[str] = set()
        for i, node in enumerate(self.nodes):
            node.validate(f"nodes[{i}]")
            if node.node_id in node_ids:
                raise ValidationError(f"重复的 node_id: {node.node_id!r}")
            node_ids.add(node.node_id)

        poi_ids: set[str] = set()
        for i, poi in enumerate(self.pois):
            poi.validate(f"pois[{i}]")
            if poi.poi_id in poi_ids:
                raise ValidationError(f"重复的 poi_id: {poi.poi_id!r}")
            if poi.node_id not in node_ids:
                raise ValidationError(f"POI '{poi.poi_id}' 绑定了不存在的 node_id: {poi.node_id!r}")
            poi_ids.add(poi.poi_id)

        edge_ids: set[str] = set()
        for i, edge in enumerate(self.edges):
            edge.validate(f"edges[{i}]")
            if edge.edge_id in edge_ids:
                raise ValidationError(f"重复的 edge_id: {edge.edge_id!r}")
            if edge.from_node not in node_ids:
                raise ValidationError(f"边 '{edge.edge_id}' 引用了不存在的 from_node: {edge.from_node!r}")
            if edge.to_node not in node_ids:
                raise ValidationError(f"边 '{edge.edge_id}' 引用了不存在的 to_node: {edge.to_node!r}")
            edge_ids.add(edge.edge_id)

    def get_poi(self, poi_id: str) -> Poi:
        for p in self.pois:
            if p.poi_id == poi_id:
                return p
        raise KeyError(f"未找到 poi_id: {poi_id!r}")

    def get_node(self, node_id: str) -> GraphNode:
        for n in self.nodes:
            if n.node_id == node_id:
                return n
        raise KeyError(f"未找到 node_id: {node_id!r}")

    def get_edge(self, edge_id: str) -> GraphEdge:
        for e in self.edges:
            if e.edge_id == edge_id:
                return e
        raise KeyError(f"未找到 edge_id: {edge_id!r}")

    def pois_by_type(self, poi_type: PoiType) -> list[Poi]:
        return [p for p in self.pois if p.poi_type == poi_type]

    def to_target_point(self, poi_id: str) -> TargetPoint:
        return self.get_poi(poi_id).to_target_point(frame_id=self.frame_id)

    def to_dict(self) -> dict[str, Any]:
        self.validate()
        return {
            "schema_version": self.schema_version,
            "map_id": self.map_id,
            "frame_id": self.frame_id,
            "description": self.description,
            "pois": [p.to_dict() for p in self.pois],
            "nodes": [n.to_dict() for n in self.nodes],
            "edges": [e.to_dict() for e in self.edges],
        }

    def to_json(self, indent: int = 2) -> str:
        return json.dumps(self.to_dict(), ensure_ascii=False, indent=indent)

    def save(self, path: str | Path) -> None:
        Path(path).write_text(self.to_json(indent=2), encoding="utf-8")

    @classmethod
    def from_dict(cls, data: dict[str, Any]) -> "CampusGraph":
        if not isinstance(data, dict):
            raise ValidationError("CampusGraph 必须为 JSON 对象")
        raw_pois = data.get("pois")
        raw_nodes = data.get("nodes")
        raw_edges = data.get("edges")
        if not isinstance(raw_pois, list) or not isinstance(raw_nodes, list) or not isinstance(raw_edges, list):
            raise ValidationError("CampusGraph 必须包含 pois、nodes、edges 三个列表")
        obj = cls(
            schema_version=data.get("schema_version", SCHEMA_VERSION),
            map_id=_require_non_empty_str(data.get("map_id"), "map_id"),
            frame_id=_require_non_empty_str(data.get("frame_id", DEFAULT_FRAME_ID), "frame_id"),
            description=str(data.get("description", "")),
            pois=[Poi.from_dict(p, f"pois[{i}]") for i, p in enumerate(raw_pois)],
            nodes=[GraphNode.from_dict(n, f"nodes[{i}]") for i, n in enumerate(raw_nodes)],
            edges=[GraphEdge.from_dict(e, f"edges[{i}]") for i, e in enumerate(raw_edges)],
        )
        obj.validate()
        return obj

    @classmethod
    def load(cls, path: str | Path) -> "CampusGraph":
        return cls.from_dict(json.loads(Path(path).read_text(encoding="utf-8")))
