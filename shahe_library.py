"""Library plan in the Hongyan Road frame, shared with the WebGL/Blender mesh.

See docs/shahe_landmark_refs.md for the registration and uncertainty.
The two external stairs face each other along the SOUTH of the same terrace.
"""
from math import cos, radians, sin


def arc(start, end, count, radius=55.8):
    angles = (radians(start + (end - start) * i / count) for i in range(count + 1))
    return [(281 + radius * cos(t), 188 + radius * sin(t)) for t in angles]


def add_library(rect, mass):
    """Keep the east–west pedestrian street open under both upper links."""
    rect('lib_n', '图书馆北翼', 'library', 9.35, 222, 205.4, 326.1, 240.2)
    # The western end wall carries the vertical lettering. The long, lower
    # terrace between it and Hongyan Road connects the two opposing stairs.
    mass('lib_s', '图书馆南翼', 'library', 9.35, [
        (222, 136.3), (249.8, 136.3), (249.8, 147.6),
        *arc(-110, -72, 24, 42.95), (294.28, 185), (222, 185)])
    mass('lib_landing', '图书馆南侧长平台', 'library', 4.7, [
        (232.75, 126.98), (261.36, 126.98), (261.36, 132.52),
        (265.14, 143.23), (265.77, 147.77),
        (249.8, 147.6), (249.8, 136.3), (232.75, 136.3)])
    rect('lib_n_door', '图书馆北翼门厅', 'library', 4.7, 252, 202.5, 288, 205.4)
    rect('lib_s_door', '图书馆南翼门厅', 'library', 4.7, 252, 185, 288, 187.7)

    # Two upper wings project beyond the round reading room.
    mass('lib_w', '图书馆西配楼', 'library', 18.55,
         [(222, 205.4), (228.6, 205.4), *arc(161.8, 111, 21),
          (261, 240.2), (222, 240.2)], 9.35)
    mass('lib_e', '图书馆东配楼', 'library', 18.55,
         [(326.1, 221), (326.1, 240.2), (300.8, 240.2), *arc(69, 36.6, 14)], 9.35)

    # South curtain returns inward above the vestibule. The reading wing
    # ends on a straight east face, set well back from the north wing.
    mass('lib_reading', '图书馆阅览区', 'library', 23.45,
         [*arc(13, 251.7, 100), *arc(-108.3, -72, 23, 43.65),
          (294.49, 174.75), (249, 174.75), (249, 200.55)], 9.35)
    rect('lib_bridge', '图书馆南北连廊', 'library', 22.25, 291, 174.75, 296, 200.55, 10.1)
    mass('lib_arcade', '图书馆南翼柱廊', 'library', 4.7,
         [*arc(-95.378, -64.887, 24, 52.5), *arc(-64.887, -95.378, 24, 46.4)], 4.11)
