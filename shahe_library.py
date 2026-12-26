"""Shahe library massing for the map, vegetation mask and WebGL renderer.

The design site plan and cutaway in §4.2 of the published campus scheme
(https://tuijb.lsnu.edu.cn/info/1069/1476.htm) guide the local dimensions.
The fit to the road grid and the façade recesses are visual approximations.
"""
from math import cos, radians, sin


def add_library(rect, mass):
    """Keep the east–west pedestrian street open under both upper links."""
    def arc(start, end, count, radius=55.8, origin=(281, 188)):
        angles = (radians(start + (end - start) * i / count) for i in range(count + 1))
        return [(origin[0] + radius * cos(t), origin[1] + radius * sin(t)) for t in angles]

    def porch(radius, start, end, count):
        return arc(start + 37, end + 37, count, radius, (283, 167))

    # Brick podium. Its south wall carries the vertical title, to the left of
    # the outdoor stair. North and south reading rooms open onto the courtyard.
    rect('lib_n', '图书馆北翼', 'library', 9.35, 222, 205.4, 326.1, 240.2)
    mass('lib_s', '图书馆南翼', 'library', 9.35, [
        (222, 136.3), (262, 136.3), (262, 150.2), (300.5, 150.2),
        *porch(27.8, -70, -7, 28),
        (302, 185), (222, 185)])
    rect('lib_landing', '图书馆南入口平台', 'library', 4.7, 262, 141, 274.6, 150.2)
    rect('lib_n_door', '图书馆北翼门厅', 'library', 4.7, 252, 202.5, 288, 205.4)
    rect('lib_s_door', '图书馆南翼门厅', 'library', 4.7, 252, 185, 288, 187.7)

    # The two taller ends of the podium project beyond the circular curtain wall.
    # Trim their inner sides to the reading room instead of a full-height overlap.
    mass('lib_w', '图书馆西配楼', 'library', 18.55,
         [(222, 205.4), (228.6, 205.4), *arc(161.8, 111, 21),
          (261, 240.2), (222, 240.2)], 9.35)
    mass('lib_e', '图书馆东配楼', 'library', 18.55,
         [(326.1, 221), (326.1, 240.2), (300.8, 240.2), *arc(69, 36.6, 14)], 9.35)

    # The curtain wall turns inward at the ceremonial entrance. The upper
    # reading room wraps the west passage, leaving a rectangular central court.
    mass('lib_reading', '图书馆阅览区', 'library', 23.45,
         [*arc(13, 250, 99), (265.1, 144.4), (274.9, 142.1), *arc(262, 290, 12),
          *porch(30.2, -53, -8.5, 20), (249, 181.4), (249, 200.55)], 9.35)
    rect('lib_bridge', '图书馆南北连廊', 'library', 22.25, 291, 181.4, 299, 200.55, 10.1)
    # The open three-bay arcade fronts the concave edge of the court. Only
    # the rear support and the overhead slab occupy continuous footprints.
    mass('lib_arcade', '图书馆东南平台', 'library', 4.7,
         [*porch(34.1, -65, -7, 24), *porch(28, -7, -65, 24)], 4.1)
