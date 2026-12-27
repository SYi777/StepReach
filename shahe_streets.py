"""Visible Shahe streets and planting zones. See docs/shahe_streets.md.

All distances are estimates in local metres. A dispatch edge is the usable
corridor for a robot. Its width is independent of the kerb-to-kerb section.
"""
from math import hypot
from random import Random

from shapely.geometry import LineString, Point, Polygon
from shapely.ops import unary_union
from shapely.prepared import prep


def site_roads(roads, edges, xy):
    """Collapse paired direction lines and draw each physical street once."""
    result = []
    replace = {'way/685054410', 'way/918213270', 'way/685054411',
               'way/685054412', 'way/1056559847', 'way/1056559849'}
    # The southern extension of Guomai West and Xuezhi have no OSM ids.
    def snapped(point):
        return tuple(round(n, 2) for n in point)

    extensions = {snapped(xy(-108, 34)), snapped(xy(39, -177))}
    for r in roads:
        if r.get("id") in replace or snapped(r['points'][0]) in extensions:
            continue
        road = r.copy()
        if r.get('id') == 'way/685055371':
            # The north-east corner of the stepped laboratory projects
            # beyond the older centreline. Keep the east sidewalk clear.
            road['points'] = list(r['points'])
            road['points'][3] = xy(363.3, 76.4)
            road.update(width_m=7.5, walk_m=2.2, section='east')
        elif r.get('id') == 'way/870708485':
            # Terminate the service spur at the east apron of the lab.
            road.update(points=[xy(355.5, -22.8), r['points'][-1]],
                        walk_m=1.25, section='service')
        elif r['kind'] in ('steps', 'footway', 'path'):
            # The lake paths are narrower than the paved internal streets.
            if r.get('id') and r['kind'] != 'steps':
                road['width_m'] = min(2.65, r['width_m'])
            road.update(walk_m=0.16, section='path')
        else:
            road.update(walk_m=1.25, section='service')
        result.append(road)

    def street(key, name, points, width, walk, section):
        result.append(dict(id=key, name=name, points=[xy(*p) for p in points],
                           width_m=width, walk_m=walk, section=section, kind='residential'))

    street('hongyan', '鸿雁路', [(-448, 105.3), (-109, 105.3), (35, 105.3),
           (190, 105.3), (356, 105.3), (481, 105.3)], 16, 4.0, 'avenue')
    # Only the north paving tapers at the maintenance vestibule. The
    # carriageway stays straight and the opposite pavement stays 4 m wide.
    avenue = result[-1]
    verge = LineString(avenue['points']).buffer(avenue['width_m']/2 + avenue['walk_m'])
    cut = Polygon([xy(*p) for p in [(-440,120),(-434.5,114.5),(-420,114.5),(-414.5,120)]])
    walk = verge.difference(cut)
    avenue['walk_outline'] = [[round(x, 3), round(y, 3)] for x, y in walk.exterior.coords[:-1]]
    street('guomai', '国脉路', [(187.8, 262), (190.15, 105.3), (192, -41),
           (192.9, -123.7), (197.8, -276), (198, -295)], 15, 3.6, 'spine')
    street('guomai_w', '国脉西路', [(-113.6, 317), (-109, 105.3),
           (-108.3, 39), (-104, -40), (-99, -96), (-96, -163),
           (-93, -230), (-93, -274)], 14, 3.1, 'spine')
    street('xuezhi', '学知路', [(34.7, 287), (35, 122), (35, 105.3), (35.5, 80),
           (38.5, 46), (38.5, -147), (38.6, -205), (42, -215),
           (51, -221), (111, -221), (123, -216), (127, -207),
           (127, -123)], 7.2, 2, 'local')
    street('lake_n', '湖区北侧路', [(38.5, -41.7), (88.9, -41.7),
           (192, -41), (304, -41.8), (371.6, -40.5)], 6.5, 1.7, 'local')
    street('lake_s', '湖区南侧路', [(38.5, -123.1), (142.2, -122.1),
           (192.9, -123.7), (264, -123.3), (377.5, -122.6)], 7, 1.6, 'local')

    # Add only missing portions of the pedestrian feeder network. In
    # particular, do not paint a second path down the centre of Yanxi.
    covered = unary_union([LineString(r['points']).buffer(r['width_m'] / 2 + .17)
                           for r in result])
    for edge in edges:
        if edge['terrain'] == 'asphalt':
            continue
        uncovered = LineString(edge['pts']).difference(covered)
        for part in getattr(uncovered, 'geoms', [uncovered]):
            if part.length < .45:
                continue
            result.append(dict(points=[[round(n, 3) for n in p] for p in part.coords],
                               width_m=edge['width'], walk_m=.12, section='path', kind='footway'))
    return result


def tree_plan(roads, edges, halls, areas, pois, walkins, xy):
    """Arrange row trees and grove patches, excluding all access surfaces."""
    obstacles = [LineString(r['points']).buffer(.78 + r['width_m'] / 2 + r['walk_m'])
                 for r in roads]
    obstacles.extend(LineString(e['pts']).buffer(1.25 + e['width'] / 2) for e in edges)
    obstacles.extend(Polygon(b['pts']).buffer(3.7) for b in halls)
    obstacles.extend(Polygon(a['polygon']).buffer(3.3) for a in areas)
    obstacles.extend(Point(p['x'], p['y']).buffer(6.3) for p in pois)
    obstacles.extend(Point(*p['wall']).buffer(5) for p in walkins)
    exclude = prep(unary_union(obstacles))
    used, trees = {}, []
    rng = Random(612)

    def plant(u, v, height, species):
        x, y = xy(u, v)
        if exclude.intersects(Point(x, y)):
            return
        tile = int(u // 6), int(v // 6)
        for i in range(tile[0]-1, tile[0]+2):
            for j in range(tile[1]-1, tile[1]+2):
                if any(hypot(u-a, v-b) < 4.15 for a, b in used.get((i, j), ())):
                    return
        used.setdefault(tile, []).append((u, v))
        trees.append([x, y, round(height * rng.uniform(.88, 1.1), 2), species])

    def row(u, v, a, b, step, height, kind=0):
        n = max(1, round(hypot(a-u, b-v) / step))
        for k in range(n + 1):
            t = k / n
            plant(u + t*(a-u) + rng.uniform(-.16, .16),
                  v + t*(b-v) + rng.uniform(-.16, .16), height, kind)

    # Interrupted runs along the two sides of Hongyan Road. The
    # library frontage has its own seven-metre planting rhythm in foliage.js.
    for lo, hi in [(-421, -128), (-88, -15), (9, 15), (49, 168), (212, 338), (377, 461)]:
        if lo != 212:
            row(lo, 119.3, hi, 119.3, 7.7, 8.8, 0)
        row(lo, 91.1, hi, 91.1, 7.8, 9.1, 0 if lo < 0 else 2)
    for y0, y1, x0, x1 in [(260, 129, 188, 190), (80, -27, 190, 192),
                             (-56, -109, 192, 193)]:
        for side in (-1, 1):
            row(x0 + side*13.1, y0, x1 + side*13.1, y1, 7.5, 8.6, 2)
    for side in (-1, 1):
        row(-113 + side*12.1, 310, -109 + side*12.1, 126, 7, 9.1, 1)
        row(-108 + side*12.1, 84, -104 + side*12.1, -64, 8, 8.2)
        row(35 + side*7.5, 273, 35 + side*7.5, 130, 8.8, 7.4)
        row(38.5 + side*7.2, 71, 38.5 + side*7.2, -211, 8.1, 7.6)
        row(343 + side*8.3, 245, 354 + side*8.3, 124, 8.2, 7.6, 1)
        row(360 + side*8.3, 80, 378 + side*8.3, -110, 8.3, 7.2, 1)
    # Keep the southern forecourt, construction mesh and playing surfaces open.
    row(-426, -177, -423, 62, 6.5, 10, 1)
    row(-412, -84, -408, 64, 7, 8.5)
    row(-400, 83, -128, 83, 8.6, 9.6)
    row(-423, 130, -422, 373, 7, 9.8, 1)
    row(-390, -264, -132, -244, 7.5, 9.5, 1)
    row(-370, 120, -266, 120, 8.6, 8.7)
    row(-131, 148, -131, 312, 8, 8, 0)
    row(52, -34, 165, -34, 8.2, 6.8)
    row(219, -34, 341, -34, 8.5, 7.7)
    row(220, 254, 322, 254, 7.7, 7.4, 1)
    row(404, -131, 482, -132, 8.1, 6.5)
    row(-74, -183, -74, -67, 7.8, 7.2)
    row(45, 78, 170, 78, 7.6, 7.7)
    # Dark clusters on the south bank contrast with the sparse young rows
    # around the east buildings. Sample only inside observed planting beds.
    for x, y, w, h, attempts, height, kind in [
        (-178, 386, 58, 188, 435, 11.6, 1), (-170, 392, 45, 178, 230, 9.6, 0),
        (-435, -244, 54, 65, 106, 10, 0), (-368, -276, 232, 32, 192, 9, 0),
        (-87, 132, 15, 138, 72, 9, 0), (-92, -110, 22, 187, 86, 8.2, 0),
        (-45, 145, 50, 38, 21, 4.8, 2), (-42, 209, 50, 30, 24, 6, 0),
        (-48, 21, 47, 24, 19, 6, 0), (-44, -34, 43, 24, 18, 5.7, 0),
        (-46, -91, 49, 24, 20, 5.2, 2), (-56, -171, 51, 47, 24, 6.2, 0),
        (-251, -198, 38, 31, 18, 5, 2), (-186, -194, 36, 28, 19, 5, 0),
        (49, -112, 49, 62, 63, 8, 3), (67, -114, 101, 26, 56, 8, 0),
        (100, -103, 48, 25, 58, 7.1, 3), (157, -61, 26, 12, 16, 7.2, 3),
        (210, -62, 32, 15, 14, 7.2, 3), (247, -109, 66, 33, 74, 7.6, 3),
        (302, -111, 56, 56, 55, 7.8, 0), (332, -63, 25, 15, 23, 6.7, 3),
        (51, -211, 39, 17, 24, 8.5, 0), (80, 255, 72, 36, 45, 7.8, 0),
        (405, 169, 41, 33, 19, 6.2, 0), (410, 11, 36, 25, 15, 5.2, 2),
        (416, -68, 47, 36, 18, 6.2, 0), (408, -172, 46, 23, 18, 5.7, 2),
    ]:
        for _ in range(attempts):
            plant(x + rng.random()*w, y + rng.random()*h, height, kind)
    return trees
