"""Run matched trials on identical Shahe orders and fault rules. No rendering required."""
from __future__ import annotations

import argparse
import csv
from concurrent.futures import ProcessPoolExecutor
from functools import partial
from pathlib import Path
from statistics import mean

from dispatch import SimConfig, build_scenario, compute_metrics, run_simulation
from stepreach_interfaces import CampusGraph

GRAPH = Path(__file__).resolve().parent / 'examples' / 'shahe_delivery.json'
SCENES = ('normal', 'fault_demo', 'resilience', 'blocked_uncompleted')
POLICIES = ('nearest_idle', 'legacy_cost', 'cost_aware', 'paired', 'pooled')
FIELDS = ('completed_orders', 'delivery_trips', 'paired_trips', 'avg_wait_to_arrival_sec',
          'p95_wait_to_arrival_sec', 'max_wait_to_arrival_sec', 'total_sim_time_sec',
          'total_distance_m', 'total_charge_sessions', 'total_reassigns', 'narrow_wait_sec',
          'narrow_peak_occupancy', 'total_reroutes', 'recovery_work_orders', 'resolved_recovery_orders',
          'multi_stop_trips', 'traffic_diversions')


def trial(case, policies=POLICIES):
    scene, seed, fleet, count = case
    graph = CampusGraph.load(GRAPH)
    scenario = build_scenario(scene, graph, order_count=count, seed=seed, fleet_size=fleet)
    rows = []
    for policy in policies:
        config = SimConfig(strategy=policy, max_sim_time_sec=max(10800, count * 1500 // fleet))
        run = run_simulation(graph, scenario, config, record_replay=False)
        metrics = compute_metrics(run)
        if metrics['narrow_peak_occupancy'] > 1:
            raise RuntimeError(f'单车道冲突 {case} {policy}')
        rows.append(dict(scene=scene, seed=seed, fleet=fleet, orders=count, strategy=policy,
                         **{k: metrics[k] for k in FIELDS}))
    return rows


def main():
    cli = argparse.ArgumentParser(description='同单同路网核对四种演示策略和旧版综合代价')
    cli.add_argument('--workers', type=int, default=4)
    cli.add_argument('--out', type=Path, default=Path('outputs/policy_trials.csv'))
    group = cli.add_mutually_exclusive_group()
    group.add_argument('--full', action='store_true', help='五种策略，五组种子与车队规模，四个场景')
    group.add_argument('--validation', action='store_true', help='另用四组种子对比同门与顺路双舱')
    args = cli.parse_args()
    cases = [(scene, 42, 3, 20) for scene in SCENES]
    policies = POLICIES
    if args.validation:
        cases = [(scene, seed, fleet, 6 * fleet) for seed, fleet in
                 [(17, 2), (66, 3), (108, 4), (500, 5)] for scene in SCENES]
        policies = ('paired', 'pooled')
    if args.full:
        cases += [(scene, seed, fleet, count) for seed, fleet, count in
                  [(11, 2, 12), (73, 3, 20), (101, 4, 30), (2026, 5, 40)] for scene in SCENES]
    with ProcessPoolExecutor(args.workers) as pool:
        rows = [row for result in pool.map(partial(trial, policies=policies), cases) for row in result]
    args.out.parent.mkdir(parents=True, exist_ok=True)
    with args.out.open('w', encoding='utf-8-sig', newline='') as stream:
        writer = csv.DictWriter(stream, fieldnames=list(rows[0]), lineterminator='\n')
        writer.writeheader()
        writer.writerows(rows)
    for policy in policies:
        subset = [r for r in rows if r['strategy'] == policy]
        print(policy, '签收', sum(r['completed_orders'] for r in subset),
              '场均等待秒', round(mean(r['avg_wait_to_arrival_sec'] for r in subset), 1),
              '总里程米', round(sum(r['total_distance_m'] for r in subset), 1))


if __name__ == '__main__':
    main()
