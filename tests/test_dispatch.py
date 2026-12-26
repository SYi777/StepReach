"""StepReach 3 机 20 单二维调度模拟器自动化测试套件。"""
from __future__ import annotations

import json
from pathlib import Path
import tempfile
import unittest

from stepreach_interfaces import CampusGraph, ReplayFrame, TerrainType, parse_message

from dispatch import (
    CampusRouter,
    DeliveryOrder,
    EnergyModel,
    OrderState,
    SimConfig,
    build_scenario,
    compute_metrics,
    export_interactive_html,
    export_orders_csv,
    export_replay_jsonl,
    export_summary_markdown,
    render_overview_png,
    run_simulation,
)

ROOT = Path(__file__).resolve().parent.parent


class TestRouterAndEnergy(unittest.TestCase):
    """验证 Dijkstra 约束路由与 Open-RMF 风格能耗模型。"""

    def setUp(self) -> None:
        self.graph = CampusGraph.load(ROOT / "examples" / "campus_graph_sample.json")
        self.router = CampusRouter(self.graph)
        self.energy = EnergyModel()

    def test_shortest_path_and_dynamic_detour(self) -> None:
        # 正常前往雁南园走近路（宿舍楼后小路）
        r_normal = self.router.shortest_path("n_west_gate", "n_yannan_door")
        self.assertIsNotNone(r_normal)
        assert r_normal is not None
        self.assertIn("edge_yannan_narrow_shortcut", r_normal.edge_ids)

        # 封闭近路后，自动经中轴主干道绕行到达雁南园
        self.router.close_edge("edge_yannan_narrow_shortcut")
        r_detour = self.router.shortest_path("n_west_gate", "n_yannan_door")
        self.assertIsNotNone(r_detour)
        assert r_detour is not None
        self.assertNotIn("edge_yannan_narrow_shortcut", r_detour.edge_ids)
        self.assertIn("edge_yannan_east_footway", r_detour.edge_ids)
        self.assertGreater(r_detour.total_length_m, r_normal.total_length_m)

    def test_terrain_and_payload_constraints(self) -> None:
        # 轮足正常可爬雁北园台阶（载重 5kg <= 12kg）
        r_ok = self.router.shortest_path("n_west_gate", "n_yanbei_door", payload_kg=5.0)
        self.assertIsNotNone(r_ok)

        # 禁止台阶（模拟普通轮式车）无法抵达雁北园
        r_wheeled = self.router.shortest_path(
            "n_west_gate", "n_yanbei_door", avoid_terrains=[TerrainType.STEPS]
        )
        self.assertIsNone(r_wheeled)

        # 超载（15kg > 台阶限载 12kg）无法通过台阶
        r_overweight = self.router.shortest_path("n_west_gate", "n_yanbei_door", payload_kg=15.0)
        self.assertIsNone(r_overweight)

    def test_energy_model_terrain_and_payload_sensitivity(self) -> None:
        flat_empty = self.energy.segment_drain_pct(100.0, TerrainType.ASPHALT, payload_kg=0.0)
        flat_loaded = self.energy.segment_drain_pct(100.0, TerrainType.ASPHALT, payload_kg=5.0)
        steps_loaded = self.energy.segment_drain_pct(100.0, TerrainType.STEPS, payload_kg=5.0)
        self.assertGreater(flat_loaded, flat_empty)
        self.assertGreater(steps_loaded, flat_loaded)


class TestOrderFSMInvariants(unittest.TestCase):
    """验证立项书核心不变量：载货中故障绝不允许跳过回收直接退回待派单。"""

    def test_delivering_cannot_jump_directly_to_pending(self) -> None:
        order = DeliveryOrder(
            order_id="ord_fsm_1",
            created_time_sec=0.0,
            pickup_poi_id="poi_pickup_west_gate",
            dropoff_poi_id="poi_dropoff_yannan",
            dropoff_name="雁南园",
        )
        order.transition_to(OrderState.ASSIGNED_TO_PICKUP)
        order.transition_to(OrderState.LOADING)
        order.transition_to(OrderState.DELIVERING)

        # 非法跳转：载货配送中绝不能直接回 PENDING（否则会导致丢货/重派）
        with self.assertRaises(ValueError):
            order.transition_to(OrderState.PENDING)

        # 合法恢复链路：必须先 NEEDS_RECOVERY -> PENDING_REDELIVERY -> ASSIGNED_TO_PICKUP
        order.transition_to(OrderState.NEEDS_RECOVERY)
        order.transition_to(OrderState.PENDING_REDELIVERY)
        order.transition_to(OrderState.ASSIGNED_TO_PICKUP)


class TestThreeRobotsTwentyOrdersEndToEnd(unittest.TestCase):
    """端到端测试 3 机 20 单三大剧本、双策略及全部输出产物。"""

    def setUp(self) -> None:
        self.graph = CampusGraph.load(ROOT / "examples" / "campus_graph_sample.json")

    def test_normal_scenario_100_percent_completion(self) -> None:
        scenario = build_scenario("normal", self.graph, order_count=20, seed=42)
        res = run_simulation(self.graph, scenario, config=SimConfig(strategy="nearest_idle"))
        m = compute_metrics(res)
        self.assertEqual(m["total_orders"], 20)
        self.assertEqual(m["completed_orders"], 20)
        self.assertEqual(m["uncompleted_orders"], 0)
        self.assertGreater(len(res.replay_frames), 100)

        # 校验导出的回放帧严格符合 stepreach/v1 标准消息协议
        sample_frame = parse_message(res.replay_frames[0].to_json())
        self.assertIsInstance(sample_frame, ReplayFrame)

    def test_fault_demo_covers_all_exceptions_and_recovers(self) -> None:
        scenario = build_scenario("fault_demo", self.graph, order_count=20, seed=42)
        res = run_simulation(self.graph, scenario, config=SimConfig(strategy="nearest_idle"))
        m = compute_metrics(res)
        self.assertEqual(m["completed_orders"], 20)
        self.assertGreaterEqual(m["total_charge_sessions"], 1, "应触发低电量回基地充电")
        self.assertGreaterEqual(m["recovery_work_orders"], 1, "应触发载货故障人工回收工单")
        self.assertIsNotNone(m["avg_fault_to_delivery_sec"], "应统计故障到最终交付全流程时间")
        self.assertTrue(
            any(e.category == "OBSTACLE" for e in res.timeline_logs),
            "应记录遇障临时停车日志",
        )
        self.assertTrue(
            any(e.category == "ROAD_CLOSED" for e in res.timeline_logs),
            "应记录动态封路日志",
        )

    def test_blocked_uncompleted_scenario_reports_unreachable_orders(self) -> None:
        scenario = build_scenario("blocked_uncompleted", self.graph, order_count=20, seed=42)
        res = run_simulation(self.graph, scenario, config=SimConfig(strategy="nearest_idle"))
        m = compute_metrics(res)
        self.assertGreater(m["completed_orders"], 10)
        self.assertGreater(m["uncompleted_orders"], 0)
        for o in res.orders:
            if o.state == OrderState.UNCOMPLETED:
                self.assertIn("NO_ROUTE_ROAD_CLOSED", o.uncompleted_reason)

    def test_cost_aware_strategy_and_exporters(self) -> None:
        scenario = build_scenario("fault_demo", self.graph, order_count=20, seed=42)
        res = run_simulation(self.graph, scenario, config=SimConfig(strategy="cost_aware"))
        m = compute_metrics(res)
        self.assertEqual(m["completed_orders"], 20)

        topdown = json.loads((ROOT / "assets" / "shahe_topdown.json").read_text(encoding="utf-8"))
        bounds = topdown["coordinate_system"]["bounds_xy_m"]
        base_png = ROOT / "assets" / "shahe_topdown.png"

        with tempfile.TemporaryDirectory() as tmp:
            td = Path(tmp)
            csv_p = export_orders_csv(res, td / "orders.csv")
            md_p = export_summary_markdown(res, td / "summary.md")
            jsonl_p = export_replay_jsonl(res, td / "replay.jsonl")
            png_p = render_overview_png(self.graph, res, base_png, bounds, td / "overview.png")
            html_p = export_interactive_html(self.graph, res, base_png, bounds, td / "replay.html")

            for p in (csv_p, md_p, jsonl_p, png_p, html_p):
                self.assertTrue(p.exists() and p.stat().st_size > 100, f"输出文件异常: {p}")


if __name__ == "__main__":
    unittest.main()
