"""Shahe campus additions in project east/north metres.

The 2026 BUPT orientation map identifies buildings and construction phases.
The October student reference map shows additional paths and entrance sides.
Dimensions, rotations and heights are schematic. These are not survey points.
No image tiles or campus model assets are required to generate the geometry.
"""
from math import cos, sin

C, S = cos(.33), sin(.33)


def xy(u, v):
    """Project campus axes (east along Hongyan Road, north along Guomai Road)."""
    return [round(C*u - S*v, 2), round(S*u + C*v, 2)]


def west(u, v):
    """Small skew of the western residences relative to Hongyan Road."""
    return xy(u - .044*(v + 162), v - 20 + .044*(u + 217))


def expansion():
    buildings, roads, areas, entries = [], [], [], []

    def build(key, name, style, height, uv, status="在建", transform=xy):
        buildings.append(dict(id=key, name=name, style=style, h=height,
                              pts=[transform(*p) for p in uv], status=status))

    def road(uv, width=4, kind="footway", transform=xy):
        roads.append(dict(points=[transform(*p) for p in uv], kind=kind, width_m=width))

    def area(uv, kind="plaza", status="已用", transform=xy):
        areas.append(dict(polygon=[transform(*p) for p in uv], kind=kind, status=status))

    # West residences: four L-shaped court wings, one smaller return wing
    # and one diagonal wing along the southwest edge of the campus.
    # The central lane is offset south from the original campus frame.
    # Keep the west skew in west() for paths, doors and all courtyard slabs.
    dorms = [
        (1, [(-189,-109),(-115,-109),(-115,-143),(-135,-143),(-135,-129),(-189,-129)],
         (-141,-129), (-141,-132), (-141,-154)),
        (2, [(-189,-211),(-115,-211),(-115,-177),(-135,-177),(-135,-191),(-189,-191)],
         (-141,-191), (-141,-188), (-141,-166)),
        (3, [(-288,-108),(-214,-108),(-214,-128),(-268,-128),(-268,-152),(-288,-152)],
         (-263,-128), (-263,-131), (-263,-153)),
        (4, [(-288,-210),(-214,-210),(-214,-190),(-268,-190),(-268,-166),(-288,-166)],
         (-263,-190), (-263,-187), (-263,-165)),
        (5, [(-383,-126),(-383,-94),(-380,-94),(-380,-90),(-321,-90),(-321,-109),
             (-363,-109),(-363,-126)], (-358,-109), (-358,-112), (-358,-133)),
        (6, [(-382,-151),(-368,-137),(-337,-168),(-321,-168),(-321,-187),(-346,-187)],
         (-340,-165), (-338,-163), (-326,-151)),
    ]
    # Planning board (Oct 2024): 10 storeys, 35.25 m including the parapet.
    # The shorter western pair is scaled from its appearance in the perspective.
    for num, uv, entry, stop, turn in dorms:
        key = f"yanxi_{num}"
        build(key, f"雁西园{num}号楼", "dorm", 34.79 if num <= 4 else 30.8, uv,
              "已用" if num <= 4 else "示意", west)
        entries.append(dict(id=key, door=west(*entry), stop=west(*stop), approach=west(*turn)))
        road([turn, stop], 3, transform=west)
    # Boarding areas and pedestrian circulation from the east edge of the
    # courtyards. Dedicated circulation avoids routes through sunken plazas.
    def yard(uv, w=4):
        road(uv, w, transform=west)

    yard([(-311,-97),(-311,-226),(-96,-226)],7)
    yard([(-392,-80),(-392,-152),(-318,-226),(-311,-226)],5)
    yard([(-392,-80),(-311,-80),(-300,-97),(-96,-97)],6)
    yard([(-96,-160),(-146,-160),(-155,-145),(-248,-145),(-258,-160),(-311,-160),(-326,-151)])
    yard([(-146,-160),(-155,-177),(-248,-177),(-258,-160)])
    yard([(-141,-154),(-146,-160),(-141,-166)],5)
    yard([(-263,-153),(-258,-160),(-263,-165)],5)
    yard([(-311,-133),(-358,-133),(-375,-133),(-392,-133)])
    yard([(-326,-151),(-324,-133)])
    yard([(-201.5,-97),(-201.5,-226)],5)
    area([(-268,-132),(-215,-132),(-215,-143),(-268,-148)],transform=west)
    area([(-188,-132),(-135,-132),(-135,-145),(-188,-143)],transform=west)
    area([(-268,-186),(-215,-186),(-215,-179),(-268,-174)],transform=west)
    area([(-188,-186),(-135,-186),(-135,-175),(-188,-179)],transform=west)
    # Extension to the southwest gate. Connect the old end of Guomai West.
    road([(-108,34),(-104,-40),(-99,-96),(-96,-163),(-93,-230),(-93,-274)],
         10,"residential")
    road([(-104,-40),(-68,-40)],4)
    road([(-96,-163),(-86,-163),(-86,-181),(-75,-181)],4)
    # The west sports grounds are explicitly pending in the orientation map.
    # Only draw their reserved parcels. No operational track is asserted.
    area([(-343,63),(-121,63),(-114,-79),(-339,-78)], "sports", "待建")
    area([(-398,23),(-370,23),(-369,-65),(-396,-65)], "sports", "待建")

    # Integrated sports complex west of the existing track. Its operating
    # status follows the latest BUPT map rather than an expected opening date.
    build("arena", "综合体育馆", "arena", 19.5,
          [(-396,314),(-326,314),(-326,240),(-317,240),(-317,314),(-269,314),
           (-269,205),(-304,205),(-313,217),(-323,217),(-331,199),(-396,199)])
    build("arena_west", "体育馆西配楼", "arena", 12,
          [(-391,344),(-342,344),(-342,366),(-391,366)])
    build("arena_east", "体育馆东配楼", "arena", 12,
          [(-323,344),(-268,344),(-268,363),(-323,363)])
    area([(-400,157),(-269,157),(-269,188),(-400,188)], "plaza", "在建")
    road([(-382,109),(-382,152),(-266,152),(-266,330),(-401,330),(-401,152),(-382,152)],5)

    # North construction groups. Follow the long arc of the research wings,
    # leaving a passage on axis with the central Guomai Road.
    # Dorm IV street / courtyard perspectives in the 23 Dec 2025 project
    # announcement show a tall north bar opposite a shorter south bar.
    # Approximate 9 and 5 levels with a 4 m construction grid, not surveyed
    # heights. See docs/shahe_service_check13.md for the source views.
    build("north_dorm_a", "学生宿舍Ⅳ区北楼", "construction", 36,
          [(-87,562),(18,562),(18,538),(-64,538),(-64,518),(-87,518)])
    build("north_dorm_b", "学生宿舍Ⅳ区南楼", "construction", 20,
          [(-87,472),(18,472),(18,497),(-87,497)])
    # Procurement lists 5,543 sqm above grade. Approximate with three storeys.
    build("north_dining", "北区食堂", "dining", 13,
          [(-69,396.5),(-69,426.5),(-7,426.5),(-7,396.5)])
    build("research_west", "科研楼西侧北楼", "construction", 30,
          [(40,535),(171,535),(171,559),(40,559)])
    build("research_east", "科研楼东侧北楼", "construction", 30,
          [(205,535),(314,535),(314,559),(205,559)])
    wing = [(40,459),(40,520),(63,520),(63,479),(77,479)]
    wing += [(u, 513 - .00276*(188-u)**2) for u in range(87,181,10)]
    wing += [(u, 491 - .00276*(188-u)**2) for u in range(177,86,-10)]
    build("research_arc_w", "科研楼西侧弧形楼", "construction", 27, wing)
    build("research_arc_e", "科研楼东侧弧形楼", "construction", 27,
          [(188 + (188-u)*.85,v) for u,v in reversed(wing)])
    build("automation_new", "智能工程与自动化学院新楼", "construction", 27,
          [(346,550),(370,550),(433,487),(433,462),(409,462),(409,482),
           (367,524),(346,524)])
    # Interlocking C-shaped masses preserve the open courtyards and avoid
    # using self-touching polygons in the Three.js roof triangulator.
    build("cs_north", "计算机学院楼北翼", "construction", 29,
          [(348,437),(425,437),(425,384),(405,384),(405,417),(367,417),
           (367,377),(386,377),(386,359),(348,359)])
    build("cs_south", "计算机学院楼南翼", "construction", 29,
          [(369,353),(388,353),(388,325),(425,325),(425,366),(394,366),
           (394,382),(445,382),(445,306),(369,306)])
    road([(-113,317),(-114,469),(-137,577),(314,577),(386,577),(452,507),
          (462,279)],8,"residential")
    road([(30,288),(30,577)],6,"residential")
    road([(188,262),(188,577)],8,"residential")
    road([(-114,454),(30,454)])
    road([(30,448),(77,448)]+[(u,480-.0036*(188-u)**2) for u in range(98,281,10)]
         + [(301,448),(329,448)], 5)
    road([(31,299),(186,299),(338,299),(460,291)],5)
    road([(329,448),(447,448)])
    # Replaces the old northward continuation, now inside the expanded site.
    road([(339,295),(335,357),(329,448),(322,577)],7,"residential")
    border = [(-445,397),(-440,593),(450,593),(478,312),(494,-138),
              (503,-242),(490,-257),(385,-261),(198,-276),(-426,-295),(-432,-290),
              (-439,-179),(-445,28),(-445,36),(-445,101),(-445,109),(-445,148),(-445,397)]
    return dict(buildings=buildings, areas=areas, roads=roads, border=[xy(*p) for p in border],
                entries=entries)
