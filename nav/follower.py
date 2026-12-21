# -*- coding: utf-8 -*-
"""路径跟踪：纯跟踪(pure pursuit)横向控制 + 限速/加减速纵向控制 + 遇障停车。

前视目标(carrot)取“机器人投影沿路径弧长前进 ld 米”的插值点，
不依赖离散路点间距，任何路径密度下都稳定。
机器人按差速模型运动 (v, ω)，阿克曼实机由运控组把 (v, ω) 换算成
线速度+前轮转角，接口不变。控制器用的是带噪声的定位估计，
真值由仿真运动模型积分，能看出闭环纠偏效果。
"""
import math
import random

V_CRUISE = 1.0        # 巡航速度 m/s
A_MAX = 0.5           # 加速度限幅 m/s^2
W_MAX = 1.2           # 角速度限幅 rad/s
SENSOR_RANGE = 6.0    # 前向感知距离 m
CORRIDOR_HALF = 0.8   # 本体半宽+安全余量 m
ARRIVE_R = 0.6        # 到位判定半径 m
LOOKAHEAD_BASE = 1.6  # 前视距离基准 m
ALPHA_TURN = 1.75     # 航向误差超过此值先原地转向 rad (~100°)


def _dist(a, b):
    return math.hypot(a[0] - b[0], a[1] - b[1])


class RobotSim:
    """真值运动模型 + 定位观测噪声，模拟实机回报的位置。"""

    def __init__(self, xy, heading, seed=7):
        self.x, self.y, self.h = xy[0], xy[1], heading
        self.rng = random.Random(seed)
        self.t = 0.0

    def step(self, v, w, dt):
        # 小的打滑/执行误差
        v_r = v * (1 + self.rng.gauss(0, 0.02))
        w_r = w + self.rng.gauss(0, 0.01)
        self.x += v_r * math.cos(self.h) * dt
        self.y += v_r * math.sin(self.h) * dt
        self.h += w_r * dt
        self.t += dt

    def pose_estimate(self):
        """导航拿到的定位：位置噪声 8cm、航向噪声 1.5°。"""
        return (self.x + self.rng.gauss(0, 0.08),
                self.y + self.rng.gauss(0, 0.08),
                self.h + self.rng.gauss(0, 0.026))


class PathFollower:
    """沿折线路径输出 (v, ω)。path 每点带该处限速 (x, y, v_limit)。"""

    def __init__(self, path):
        self.path = path
        self.idx = 0                       # 当前跟踪到的路径段下标
        self.v = 0.0
        # 累计弧长表：cum[i] = 路径起点到第 i 个点的弧长
        self.cum = [0.0]
        for i in range(len(path) - 1):
            self.cum.append(self.cum[-1] + _dist(path[i], path[i + 1]))
        self.total = self.cum[-1]

    def _project_s(self, x, y):
        """机器人投影到当前段上的弧长参数。"""
        a, b = self.path[self.idx], self.path[min(self.idx + 1, len(self.path) - 1)]
        abx, aby = b[0] - a[0], b[1] - a[1]
        denom = abx * abx + aby * aby or 1.0
        t = ((x - a[0]) * abx + (y - a[1]) * aby) / denom
        t = max(0.0, min(1.0, t))
        return self.cum[self.idx] + t * math.sqrt(denom)

    def _point_at(self, s):
        """弧长 s 处的插值点。"""
        s = max(0.0, min(s, self.total))
        while self.idx < len(self.cum) - 2 and self.cum[self.idx + 1] < s:
            self.idx += 1
        a, b = self.path[self.idx], self.path[self.idx + 1]
        seg = self.cum[self.idx + 1] - self.cum[self.idx] or 1.0
        t = (s - self.cum[self.idx]) / seg
        return (a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1]),
                min(a[2], b[2]))

    def _limit_ahead(self, s, span=6.0):
        """弧长 s 往前 span 米内的最小限速。"""
        vlim = 99.0
        for i in range(self.idx, len(self.path)):
            if self.cum[i] > s + span:
                break
            vlim = min(vlim, self.path[i][2])
        return min(vlim, self.path[-1][2])

    def obstacle_ahead(self, x, y, h, obstacles):
        """前方走廊内是否有障碍：True=停。"""
        for ox, oy, r in obstacles:
            dx, dy = ox - x, oy - y
            d = math.hypot(dx, dy)
            if d > SENSOR_RANGE + r:
                continue
            fwd = dx * math.cos(h) + dy * math.sin(h)
            lat = abs(-dx * math.sin(h) + dy * math.cos(h))
            if 0 < fwd and lat < CORRIDOR_HALF + r:
                return True
        return False

    def control(self, pose, obstacles, dt):
        """返回 (v_cmd, w_cmd, status)。status: RUNNING/BLOCKED/ARRIVED。"""
        x, y, h = pose
        goal = self.path[-1]
        if _dist((x, y), goal) < ARRIVE_R or self._project_s(x, y) > self.total - ARRIVE_R:
            return 0.0, 0.0, "ARRIVED"
        if self.obstacle_ahead(x, y, h, obstacles):
            self.v = max(0.0, self.v - A_MAX * dt * 3)   # 急减速
            return self.v, 0.0, "BLOCKED"

        s_now = self._project_s(x, y)
        ld = max(1.0, LOOKAHEAD_BASE + 0.8 * self.v)
        tgt = self._point_at(s_now + ld)
        alpha = math.atan2(tgt[1] - y, tgt[0] - x) - h
        alpha = math.atan2(math.sin(alpha), math.cos(alpha))

        if abs(alpha) > ALPHA_TURN:      # 目标在身后：先减速再原地转向
            self.v = max(0.0, self.v - A_MAX * dt * 3)
            return self.v, math.copysign(W_MAX * 0.8, alpha), "RUNNING"

        # 横向：纯跟踪
        w = 2.0 * max(self.v, 0.3) * math.sin(alpha) / (ld * ld)
        w = max(-W_MAX, min(W_MAX, w))

        # 纵向：路段限速 × 航向因子 + 末端减速
        d_left = max(0.0, self.total - s_now)
        v_stop = math.sqrt(2 * A_MAX * max(0.0, d_left - 0.3))
        v_target = min(V_CRUISE, self._limit_ahead(s_now), max(0.15, v_stop))
        v_target *= max(0.25, math.cos(alpha))
        if abs(w) > 0.5:
            v_target = min(v_target, 0.5)
        self.v += max(-A_MAX * dt, min(A_MAX * dt, v_target - self.v))
        return self.v, w, "RUNNING"
