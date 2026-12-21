# -*- coding: utf-8 -*-
"""把 assets/shahe_topdown.json 里的 OSM 道路折线整理成可以选路的路网。

路网 = 节点(路口/折点) + 边(路段)。构建时做两件事保证连通：
1. 顶点吸附：坐标相近(<SNAP_TOL)的折点合并成同一个节点；
2. 交叉截断：不同道路的线段相交时，把交点也变成节点、两边路段各断一次。
kind=steps 的楼梯不让机器人走，直接不进路网；closed 边支持运行时封路。
"""
import json
import math
import heapq
from pathlib import Path

SNAP_TOL = 2.5          # 折点吸附半径(m)
SEG_STEP = 2.5          # 长直段细化步长(m)：保证前视跟踪总有前方目标、最近节点总在米级
FORBIDDEN_KINDS = {"steps"}   # 禁行路段：楼梯


def _seg_intersection(p1, p2, p3, p4):
    """线段 p1p2 与 p3p4 的交点，无交点返回 None。"""
    x1, y1 = p1; x2, y2 = p2; x3, y3 = p3; x4, y4 = p4
    den = (x2 - x1) * (y4 - y3) - (y2 - y1) * (x4 - x3)
    if abs(den) < 1e-12:
        return None
    t = ((x3 - x1) * (y4 - y3) - (y3 - y1) * (x4 - x3)) / den
    u = ((x3 - x1) * (y2 - y1) - (y3 - y1) * (x2 - x1)) / den
    if 1e-6 < t < 1 - 1e-6 and 1e-6 < u < 1 - 1e-6:
        return (x1 + t * (x2 - x1), y1 + t * (y2 - y1))
    return None


class RoadMap:
    def __init__(self):
        self.nodes = {}       # nid -> (x, y)
        self.edges = {}       # eid -> dict(a, b, length, width, kind, name, road_id, closed)
        self.adj = {}         # nid -> [(nid, eid), ...]
        self._next = 0

    # ---- 构建 ----
    def _add_node(self, x, y):
        for nid, (nx, ny) in self.nodes.items():
            if (nx - x) ** 2 + (ny - y) ** 2 <= SNAP_TOL ** 2:
                return nid
        nid = self._next
        self._next += 1
        self.nodes[nid] = (x, y)
        self.adj.setdefault(nid, [])
        return nid

    def _add_edge(self, a, b, road):
        if a == b:
            return
        ax, ay = self.nodes[a]; bx, by = self.nodes[b]
        length = math.hypot(bx - ax, by - ay)
        if length < 0.2:
            return
        eid = self._next
        self._next += 1
        self.edges[eid] = dict(a=a, b=b, length=length, width=road.get("width_m", 3.5),
                               kind=road["kind"], name=road.get("name") or road["kind"],
                               road_id=road["id"], closed=False)
        self.adj[a].append((b, eid))
        self.adj[b].append((a, eid))

    @classmethod
    def from_json(cls, path):
        data = json.loads(Path(path).read_text(encoding="utf-8"))
        rm = cls()
        kept, skipped = [], []
        for road in data["roads"]:
            (skipped if road["kind"] in FORBIDDEN_KINDS else kept).append(road)
        # 交叉截断：先把所有折点吸附成节点、收集原始线段，再按每条边上的交点重切
        base_edges = []
        for road in kept:
            pts = road["points"]
            chain = [rm._add_node(x, y) for x, y in pts]
            for i in range(len(chain) - 1):
                base_edges.append((chain[i], chain[i + 1], road))
        for a, b, road in base_edges:
            pa, pb = rm.nodes[a], rm.nodes[b]
            cuts = []   # (t, 交点)
            for c, d, other in base_edges:
                if other["id"] == road["id"]:
                    continue
                ip = _seg_intersection(pa, pb, rm.nodes[c], rm.nodes[d])
                if ip is not None:
                    t = math.hypot(ip[0] - pa[0], ip[1] - pa[1]) / (math.hypot(pb[0] - pa[0], pb[1] - pa[1]) or 1)
                    cuts.append((t, ip))
            cuts.sort()
            seg_len = math.hypot(pb[0] - pa[0], pb[1] - pa[1])
            chain_pts, prev_t = [a], 0.0
            for t, ip in cuts:
                if (t - prev_t) * seg_len < 0.5:   # 与端点或相邻交点距离<0.5m，跳过
                    continue
                chain_pts.append(rm._add_node(*ip))
                prev_t = t
            chain_pts.append(b)
            for i in range(len(chain_pts) - 1):
                rm._add_dense_edge(chain_pts[i], chain_pts[i + 1], road)
        rm._build_meta()
        return rm, data

    def _add_dense_edge(self, a, b, road):
        """a->b 的直段按 SEG_STEP 加密成多个节点再连边。"""
        ax, ay = self.nodes[a]; bx, by = self.nodes[b]
        length = math.hypot(bx - ax, by - ay)
        n = max(1, int(math.ceil(length / SEG_STEP)))
        prev = a
        for k in range(1, n):
            nid = self._add_node(ax + (bx - ax) * k / n, ay + (by - ay) * k / n)
            self._add_edge(prev, nid, road)
            prev = nid
        self._add_edge(prev, b, road)

    def _build_meta(self):
        """连通分量标记，选路限制在主分量内。"""
        comp = {}
        for start in self.nodes:
            if start in comp:
                continue
            stack, cid = [start], len(set(comp.values())) if comp else 0
            while stack:
                n = stack.pop()
                if n in comp:
                    continue
                comp[n] = cid
                stack.extend(nb for nb, _ in self.adj[n])
        self.comp = comp
        sizes = {}
        for c in comp.values():
            sizes[c] = sizes.get(c, 0) + 1
        self.main_comp = max(sizes, key=sizes.get)
        self.comp_sizes = sizes

    # ---- 查询 ----
    def nearest_node(self, x, y, restrict_main=True):
        best, bd = None, float("inf")
        for nid, (nx, ny) in self.nodes.items():
            if restrict_main and self.comp[nid] != self.main_comp:
                continue
            d = (nx - x) ** 2 + (ny - y) ** 2
            if d < bd:
                bd, best = d, nid
        return best, math.sqrt(bd)

    def edge_speed_limit(self, eid):
        """按路段类型限速：人行道窄、车路宽。"""
        k = self.edges[eid]["kind"]
        return {"footway": 0.6, "path": 0.6, "service": 0.8}.get(k, 1.0)

    # ---- 选路：A* ----
    def _k_nearest(self, xy, k=5, restrict_main=True):
        x, y = xy
        ds = sorted((math.hypot(nx - x, ny - y), nid)
                    for nid, (nx, ny) in self.nodes.items()
                    if not restrict_main or self.comp[nid] == self.main_comp)
        return [nid for _, nid in ds[:k]]

    def _astar(self, s, goal):
        gx, gy = self.nodes[goal]

        def h(n):
            x, y = self.nodes[n]
            return math.hypot(x - gx, y - gy)

        openq = [(h(s), 0.0, s)]
        came, gsc = {}, {s: 0.0}
        reached = False
        while openq:
            _, cost, n = heapq.heappop(openq)
            if n == goal:
                reached = True
                break
            for nb, eid in self.adj[n]:
                e = self.edges[eid]
                if e["closed"]:
                    continue
                ng = cost + e["length"]
                if ng < gsc.get(nb, float("inf")) - 1e-9:
                    gsc[nb] = ng
                    came[nb] = n
                    heapq.heappush(openq, (ng + h(nb), ng, nb))
        if not reached:
            return None, float("inf")
        seq, n = [goal], goal
        while n in came:
            n = came[n]
            seq.append(n)
        seq.reverse()
        return seq, gsc[goal]

    def plan(self, start_xy, goal_xy):
        """起点/终点各取 k 个最近节点，选"接线距离+路程"最短的一条。"""
        best_seq, best_cost = None, float("inf")
        for s in self._k_nearest(start_xy):
            d_s = math.hypot(self.nodes[s][0] - start_xy[0], self.nodes[s][1] - start_xy[1])
            if d_s + 0 >= best_cost:
                continue
            for g in self._k_nearest(goal_xy):
                d_g = math.hypot(self.nodes[g][0] - goal_xy[0], self.nodes[g][1] - goal_xy[1])
                if d_s + d_g >= best_cost:
                    continue
                seq, length = self._astar(s, g)
                if seq is None:
                    continue
                cost = d_s + length + d_g
                if cost < best_cost:
                    best_seq, best_cost = seq, cost
        if best_seq is None:
            return None
        return [self.nodes[n] for n in best_seq]

    def close_edge_near(self, xy, radius=10.0):
        """把 xy 附近 radius 内的边标记封闭，演示封路重规划用。"""
        x, y = xy
        closed = []
        for eid, e in self.edges.items():
            ax, ay = self.nodes[e["a"]]; bx, by = self.nodes[e["b"]]
            mx, my = (ax + bx) / 2, (ay + by) / 2
            if math.hypot(mx - x, my - y) <= radius:
                e["closed"] = True
                closed.append(eid)
        return closed


if __name__ == "__main__":
    rm, _ = RoadMap.from_json(Path(__file__).resolve().parents[1] / "assets" / "shahe_topdown.json")
    print(f"节点 {len(rm.nodes)}，边 {len(rm.edges)}")
    print(f"连通分量 {len(rm.comp_sizes)} 个，主分量覆盖 {rm.comp_sizes[rm.main_comp]} 个节点")
    print("分量规模(前5):", sorted(rm.comp_sizes.values(), reverse=True)[:5])
