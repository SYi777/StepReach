"""Regression checks for the offline policy report and its matched trials."""
import csv
import json
from pathlib import Path
import tempfile
import unittest

import build_dispatch_report as report


class DispatchReportTest(unittest.TestCase):
    def setUp(self):
        with report.SOURCE.open(encoding="utf-8-sig", newline="") as stream:
            self.rows = list(csv.DictReader(stream))
        first = self.rows[0]
        self.group = [row for row in self.rows if
                      (row["seed"], row["scene"]) == (first["seed"], first["scene"])]
        directory = tempfile.TemporaryDirectory()
        self.addCleanup(directory.cleanup)
        self.csv = Path(directory.name) / "trials.csv"

    def write(self, rows):
        with self.csv.open("w", encoding="utf-8-sig", newline="") as stream:
            writer = csv.DictWriter(stream, fieldnames=rows[0])
            writer.writeheader()
            writer.writerows(rows)

    def test_report_matches_source_and_template(self):
        html = report.render_report()
        self.assertEqual(report.OUTPUT.read_text(encoding="utf-8"), html)
        embedded, _ = json.JSONDecoder().raw_decode(html.split("const data=", 1)[1])
        self.assertEqual(embedded, self.rows)
        self.assertIn('href="./StepReach-3D.html#dog"', html)

    def test_four_and_five_policy_formats(self):
        legacy = [{k: v for k, v in row.items() if k not in report.NEW_COUNTS}
                  for row in self.group if row["strategy"] != "pooled"]
        self.write(legacy)
        self.assertEqual(report.load_trials(self.csv), legacy)
        extended = [dict(r, multi_stop_trips="0", traffic_diversions="0") for r in legacy]
        double = next(row for row in extended if row["strategy"] == "paired")
        extended.append(dict(double, strategy="pooled"))
        self.write(extended)
        self.assertEqual(report.load_trials(self.csv), extended)
        self.write(extended[:-1])
        with self.assertRaisesRegex(ValueError, "缺少策略"):
            report.load_trials(self.csv)

    def test_duplicate_missing_and_mismatched_trials(self):
        for rows in (self.group + self.group[:1], self.group[1:],
                     [dict(self.group[0], fleet="77")] + self.group[1:]):
            self.write(rows)
            with self.assertRaises(ValueError):
                report.load_trials(self.csv)

    def test_unsafe_and_invalid_values_are_rejected(self):
        for key, value in (("scene", "</script>"), ("seed", "=1+1"), ("completed_orders", "9999"),
                           ("avg_wait_to_arrival_sec", "NaN"), ("total_distance_m", "-1")):
            with self.subTest(key=key):
                self.write([{**self.group[0], key: value}] + self.group[1:])
                with self.assertRaises(ValueError):
                    report.load_trials(self.csv)


if __name__ == "__main__":
    unittest.main()
