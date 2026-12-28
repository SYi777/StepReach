"""协同双舱对照实验的分组、配对和统计口径。"""
import csv
from pathlib import Path
import unittest

import compare_coordinated as compare


class TestCoordinatedComparison(unittest.TestCase):
    def test_cases_match_existing_trials_and_separate_holdout(self):
        docs = Path(__file__).resolve().parents[1] / "docs"
        for group, filename in (("main", "policy_trials.csv"), ("validation", "policy_validation.csv")):
            with (docs / filename).open(encoding="utf-8-sig", newline="") as stream:
                expected = [(group, row["scene"], int(row["seed"]), int(row["fleet"]), int(row["orders"]))
                            for row in csv.DictReader(stream) if row["strategy"] == "pooled"]
            self.assertEqual(compare.cases(group), expected)
        self.assertEqual(len(compare.cases("holdout")), 16)
        self.assertEqual(len({seed for group in compare.GROUPS for seed, _, _ in compare.GROUPS[group]}), 13)

    def test_single_order_pair(self):
        rows = compare.trial(("smoke", "normal", 9, 2, 1))
        self.assertEqual([r["strategy"] for r in rows], ["pooled", "coordinated"])
        self.assertEqual([r["completed_ids"] for r in rows], ["ord_001"] * 2)
        self.assertIn("签收 1/1", compare.summarize(rows))

    def test_pairing_uses_ids_and_equal_case_weights(self):
        rows = [dict(group="smoke", seed=1, scene="normal", fleet=2, orders=count,
                     strategy=policy, completed_ids=ids, completed_orders=count, delivery_trips=1,
                     avg_queue_sec=1, avg_wait_to_arrival_sec=wait, p95_wait_to_arrival_sec=wait,
                     total_distance_m=100, total_charge_sessions=0, narrow_wait_sec=0,
                     resolved_recovery_orders=0, recovery_work_orders=0)
                for count, ids, times in ((1, "a", (50, 40)), (2, "a b", (10, 20)))
                for policy, wait in zip(compare.POLICIES, times)]
        summary = compare.summarize(rows[::-1])
        self.assertEqual(summary.count("场均到门等待 30.00 秒"), 2)
        self.assertIn("平均到门等待 减少 1 场，持平 0 场，增加 1 场", summary)
        with self.assertRaisesRegex(ValueError, "缺少对照"):
            compare.summarize(rows[:-1])
        with self.assertRaisesRegex(ValueError, "重复"):
            compare.summarize(rows + rows[:1])
        rows[-1]["completed_ids"] = "a c"
        with self.assertRaisesRegex(ValueError, "签收 ID 不一致"):
            compare.summarize(rows)
