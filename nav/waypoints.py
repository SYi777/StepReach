# -*- coding: utf-8 -*-
"""取货点与楼门目标点位。

坐标由 shahe_topdown.json 的几何自动估计生成（楼边到最近主路网点的投影、
道路穿出校园边界处=大门候选），全部 verified=False：
11/30 现场确认门口位置和转弯空间后，把核对过的点改成 True 并手调坐标。
"""

# 大门候选（道路与校园边界交点）
GATES = {
    "东门_王于路":    {"xy": [451.4, -121.2], "verified": False},
    "西门":           {"xy": [-446.8, -68.8], "verified": False},
    "北门":           {"xy": [223.9, 390.7],  "verified": False},
    "东北门_鸿雁路":  {"xy": [417.4, 258.5],  "verified": False},
}

# 第一阶段固定取货点：默认东门，现场核对后可换
PICKUP = "东门_王于路"

# 楼门目标（门点=楼边最近路网点，都在主路网上）
DOORS = {
    "雁南园":       {"xy": [63.0, -83.2],    "verified": False},
    "风味食堂":     {"xy": [-22.4, 258.7],   "verified": False},
    "行政办公楼":   {"xy": [38.9, 227.8],    "verified": False},
    "教工食堂":     {"xy": [-22.7, 206.5],   "verified": False},
    "学生活动中心": {"xy": [81.9, 170.9],    "verified": False},
    "校医院":       {"xy": [15.5, 292.7],    "verified": False},
    "教学实验综合楼": {"xy": [314.2, 190.2],  "verified": False},
    "食堂":         {"xy": [84.7, -142.9],   "verified": False},
    "公共教学楼":   {"xy": [133.6, 1.9],     "verified": False},
    "理学院楼":     {"xy": [425.7, -61.1],   "verified": False},
    "数字媒体学院楼": {"xy": [353.5, 237.2],  "verified": False},
    "网安邮政学院楼": {"xy": [363.2, 240.5],  "verified": False},
    "教室实验楼":   {"xy": [371.4, 66.2],    "verified": False},
    "雁北园":       {"xy": [-73.8, 278.7],   "verified": False},
    "基建处":       {"xy": [-433.9, -33.1],  "verified": False},
    "学术报告厅":   {"xy": [216.5, 178.4],   "verified": False,
                     "note": "最近路点距楼51.8m，几何估计不可信，必须现场定点"},
}


def pickup_xy():
    return GATES[PICKUP]["xy"]


def door_xy(name):
    return DOORS[name]["xy"]
