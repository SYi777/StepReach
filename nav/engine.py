# -*- coding: utf-8 -*-
"""NavEngine：把路网选路和路径跟踪拼起来，对上接调度、对下接运控。

调度侧 API：
    assign(target_xy, order_id, target_name)  接单并选路
    report()                                  给调度的状态 JSON
运控侧（每个控制周期）：
    step(dt) -> {"v", "w", "status"}          期望速度和转向，status 见下
状态机：IDLE -> RUNNING -> (BLOCKED) -> ARRIVED -> IDLE；
丢定位 LOST 由外部定位模块置位，FAILED=选路失败或超时。
"""
import json
import math
import time

from follower import PathFollower, RobotSim
from roadmap import RoadMap

DT = 0.1            # 控制周期 s
MISSION_TIMEOUT = 900.0   # 单程超时 s


class NavEngine:
    def __init__(self, roadmap, start_xy, robot_id=1, log_path=None):
        self.rm = roadmap
        self.robot_id = robot_id
        self.sim = RobotSim(start_xy, heading=0.0)
        self.status = "IDLE"
        self.order = None
        self.target_name = None
        self.path = None
        self.follower = None
        self.t0 = None
        self.blocked_since = None
        self.obstacles = []          # [(x, y, r), ...]
        self.log_f = open(log_path, "a", encoding="utf-8") if log_path else None
        self.history = []            # 每 tick 记录，演示画图用

    # ---- 调度 -> 导航 ----
    def assign(self, target_xy, order_id, target_name=""):
        cur = (self.sim.x, self.sim.y)
        path_nodes = self.rm.plan(cur, target_xy)
        if not path_nodes:
            self.status = "FAILED"
            return False
        # 路径点带上所在路段限速：进入节点取相邻边限速的较小值
        limits = self._node_limits(path_nodes)
        # 两端接上机器人当前位置和目标点，避免起点/终点离最近路口有间隙
        v0 = limits[0]
        self.path = [(cur[0], cur[1], v0)] + \
                    [(p[0], p[1], v) for p, v in zip(path_nodes, limits)] + \
                    [(target_xy[0], target_xy[1], limits[-1])]
        self.follower = PathFollower(self.path)
        # 初始朝向对准路径前进方向
        if len(self.path) > 1:
            p0, p1 = self.path[0], self.path[1]
            self.sim.h = math.atan2(p1[1] - p0[1], p1[0] - p0[0])
        self.order, self.target_name = order_id, target_name
        self.status, self.t0, self.blocked_since = "RUNNING", time.time(), None
        # 超时按路径长度动态算：最低 0.3 m/s 的进度留余量
        self.timeout_sim = self.follower.total / 0.3 + 120.0
        self.sim_t0 = self.sim.t
        return True

    def _node_limits(self, path_nodes):
        limits = []
        for i, n_xy in enumerate(path_nodes):
            nid, _ = self.rm.nearest_node(*n_xy)
            es = [self.rm.edge_speed_limit(eid) for nb, eid in self.rm.adj[nid]]
            limits.append(min(es) if es else 1.0)
        return limits

    def sim_pose(self):
        return (self.sim.x, self.sim.y, self.sim.h)

    # ---- 导航 -> 运控：每周期调一次 ----
    def step(self, dt=DT):
        if self.status not in ("RUNNING", "BLOCKED"):
            return {"v": 0.0, "w": 0.0, "status": self.status}
        pose = self.sim.pose_estimate()
        v, w, st = self.follower.control(pose, self.obstacles, dt)
        self.sim.step(v, w, dt)
        if st == "BLOCKED" and self.status != "BLOCKED":
            self.blocked_since = time.time()
        if st != "BLOCKED":
            self.blocked_since = None
        self.status = st if st != "ARRIVED" else "ARRIVED"
        if self.sim.t - self.sim_t0 > self.timeout_sim:
            self.status = "FAILED"
        rec = dict(t=round(self.sim.t, 2), x=round(self.sim.x, 2), y=round(self.sim.y, 2),
                   v=round(v, 3), w=round(w, 3), status=self.status)
        self.history.append(rec)
        return {"v": v, "w": w, "status": self.status}

    # ---- 导航 -> 调度 ----
    def report(self):
        return {
            "type": "nav_status", "robot": self.robot_id, "order": self.order,
            "status": self.status, "target": self.target_name,
            "pos": [round(self.sim.x, 2), round(self.sim.y, 2)],
            "blocked_s": round(time.time() - self.blocked_since, 1) if self.blocked_since else 0.0,
        }

    def emit(self, obj):
        line = json.dumps(obj, ensure_ascii=False)
        if self.log_f:
            self.log_f.write(line + "\n")
            self.log_f.flush()
        return line
