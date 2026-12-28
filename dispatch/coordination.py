"""Plan disjoint two-stop tours from released orders, before fleet assignment."""
from __future__ import annotations

from dataclasses import dataclass, replace
from functools import lru_cache
from math import ceil

from .matching import Matcher, Offer
from .models import RobotStateRecord
from .pooling import plan_pair

_EXACT_LIMIT = 14


def select_pairs(weights: dict[tuple[int, int], float]) -> list[tuple[int, int]]:
    """Maximum total estimated driving time saved in each small component.

    Separate pickup sites and incompatible doors tend to form small components.
    Bound time and memory on large queues by preferring scarce, high-saving pairs.
    """
    neighbors: dict[int, set[int]] = {}
    for i, j in weights:
        neighbors.setdefault(i, set()).add(j)
        neighbors.setdefault(j, set()).add(i)
    result = []
    left = set(neighbors)
    while left:
        stack = [min(left)]
        part = set()
        while stack:
            u = stack.pop()
            if u not in part:
                part.add(u)
                stack.extend(neighbors[u] - part)
        left -= part
        if len(part) > _EXACT_LIMIT:
            def merit(edge):
                a, b = edge
                return weights[edge] * (1 + 1 / len(neighbors[a]) + 1 / len(neighbors[b]))

            taken = set()
            for i, j in sorted((e for e in weights if e[0] in part), key=merit, reverse=True):
                if i not in taken and j not in taken:
                    result.append((i, j))
                    taken.update((i, j))
            continue

        ids = sorted(part)
        bits = {u: 1 << k for k, u in enumerate(ids)}

        @lru_cache(maxsize=None)
        def solve(mask):
            if not mask:
                return 0., ()
            i = ids[(mask & -mask).bit_length() - 1]
            rest = mask ^ bits[i]
            best = solve(rest)
            for j in sorted(neighbors[i]):
                if not rest & bits[j]:
                    continue
                saved, pairs = solve(rest ^ bits[j])
                value = saved + weights[i, j]
                if value > best[0]:
                    best = value, ((i, j),) + pairs
            return best

        result.extend(solve((1 << len(ids)) - 1)[1])
        solve.cache_clear()
    return result


@dataclass(frozen=True)
class Tour:
    cycle: float
    battery: float
    saving: float
    first_leg: float
    extra: float


def coordinate(matcher: Matcher, robots: dict[str, RobotStateRecord], rows: list[list[Offer]],
               evidence: dict) -> tuple[list[list[Offer]], dict[str, str]]:
    """Propose tours; only chosen primary jobs are assigned before pickup.

    Check both visit orders, including travel to the pickup and a safe return.
    The tentative second compartment is validated again at loading time.
    """
    priority = {'recovery': 0, 'aged': 1, 'regular': 2}
    weights, alternatives = {}, {}
    singles = [{offer.rid: offer.cycle for offer in row} for row in rows]
    for i, row in enumerate(rows):
        first = row[0]
        for j in range(i + 1, len(rows)):
            second = rows[j][0]
            if first.order.pickup_poi_id != second.order.pickup_poi_id:
                continue
            for a, b in ((i, j), (j, i)):
                main, extra = rows[a][0], rows[b][0]
                if priority[main.priority] > priority[extra.priority]:
                    continue
                feasible = {}
                for offer in rows[a]:
                    robot = robots[offer.rid]
                    # Both standalone comparisons must use this same robot's
                    # terrain restrictions and available return routes.
                    if offer.rid not in singles[b]:
                        continue
                    plan = plan_pair(matcher, robot, main.order, extra.order)
                    if plan is None or plan.need + offer.approach_drain > robot.battery_pct:
                        continue
                    end = matcher.graph.get_poi(extra.order.dropoff_poi_id).node_id
                    back = matcher.router.shortest_path(end, matcher.depot, avoid_terrains=robot.avoid_terrains)
                    via = plan.via.total_time_s if plan.via else 0.
                    cycle = plan.path.total_time_s + via + back.total_time_s
                    saved = offer.cycle + singles[b][offer.rid] - cycle
                    if saved <= 0:
                        continue
                    feasible[offer.rid] = Tour(cycle, plan.need + offer.approach_drain,
                                               saved, plan.path.total_time_s, plan.extra_s)
                if not feasible:
                    continue
                # Prefer a shorter trip and earlier first arrival when both
                # visit orders save the same amount of driving.
                merit = max((p.saving, -p.first_leg, -p.extra, main.age) for p in feasible.values())
                if (i, j) not in alternatives or merit > alternatives[i, j][0]:
                    weights[i, j] = merit[0]
                    alternatives[i, j] = (merit, a, b, feasible)

    planned, deferred = {}, set()
    for edge in select_pairs(weights):
        _, a, b, feasible = alternatives[edge]
        planned[a] = b, feasible
        deferred.add(b)
    result, preferred = [], {}
    for i, row in enumerate(rows):
        if i in deferred:
            continue
        main = row[0].order.order_id
        bids = evidence[main]
        if i in planned:
            j, feasible = planned[i]
            preferred[main] = rows[j][0].order.order_id
        group = []
        for offer in row:
            bid = bids[offer.rid]
            cycle, age, eta = offer.cycle, offer.age, offer.eta
            if i in planned:
                if offer.rid not in feasible:
                    bid['reason'] = 'PAIR_LIMIT'
                    continue
                tour = feasible[offer.rid]
                age = max(age, rows[j][0].age)
                eta = offer.approach.total_time_s + 2 * matcher.config.loading_duration_sec + tour.first_leg + offer.conflict
                bid.update(poolable=True, min_battery=ceil(tour.battery * 100 - 1e-9) / 100,
                           suggested_partner=preferred[main], saving_s=round(tour.saving, 1))
                cycle = (tour.cycle + matcher.config.loading_duration_sec + matcher.config.user_pickup_duration_sec) / 2
            service = cycle - age * .16 if offer.priority == 'regular' else -age
            score = round(offer.approach.total_time_s + service + offer.conflict * 1.6
                          + .5 * (100. - robots[offer.rid].battery_pct), 3)
            bid.update(score=score)
            group.append(replace(offer, score=score, eta=round(eta, 1)))
        result.append(group)
    return result, preferred
