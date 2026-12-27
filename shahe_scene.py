"""Campus massing for the delivery demo. Coordinates are local metres, north up.
The construction and measured navigation layers are intentionally independent.
"""
from __future__ import annotations

import json
from math import cos, sin
from pathlib import Path

from shapely.geometry import LineString, Polygon
from shapely.geometry.polygon import orient

from dispatch.router import single_file
from shahe_expansion import expansion
from shahe_library import add_library
from shahe_streets import site_roads, tree_plan

ROOT = Path(__file__).resolve().parent
GRAPH = ROOT / "examples/shahe_delivery.json"
C, S = cos(.33), sin(.33)

# Relative to the old OSM vertices. Fit the two light wells and both
# southern roof edges as one unit, allowing for the NW roof parallax.
# The four buildings share bridge decks, posts and pedestrian courts.
SERVICE_SHIFT = (4.0, -5.5)
SERVICE_GROUP = {'685054785', '685054786', '685054787', '685054788'}


def xy(u, v):
    """The u axis follows Hongyan Road, v points towards the northern campus."""
    return [round(u*C-v*S, 3), round(u*S+v*C, 3)]


# Both northern parapets read as a common line across Guomai Road.
# Register all ten lab pieces and the pit from the same datum.
TEACHING_NORTH = 66.0
LAB_DEPTH = 85.26
LAB_BASE = (221.9, TEACHING_NORTH - LAB_DEPTH)


def laboratory(x, v):
    return xy(LAB_BASE[0] + x, LAB_BASE[1] + v)


def lab_court():
    """Open west court below grade. The setback keeps both side walks at grade."""
    start, end, width, axis = 7.2, 48.5, 20.4, 41.65
    pts = [laboratory(x, axis + side*width/2)
           for x, side in [(start,-1),(end,-1),(end,1),(start,1)]]
    return dict(start=start, end=end, width=width, pts=pts, origin=LAB_BASE)


def buildings(base):
    result = []

    def mass(key, name, style, h, points, lift=0, transform=xy):
        result.append(dict(id=key, name=name, style=style, h=h, lift=lift,
                           pts=[transform(*p) for p in points], status="已用"))

    def rect(key, name, style, h, u, v, a, b, lift=0, transform=xy):
        mass(key, name, style, h, [(u,v),(a,v),(a,b),(u,b)], lift, transform)

    # Retain the OSM outlines for the independent campus buildings.
    styles = {
        '685054785': ('风味餐厅', 'dining', 21),
        '685054786': ('综合办公楼', 'office', 19),
        '685054787': ('教工餐厅', 'dining', 21),
        '685054788': ('学生活动中心', 'academic', 18),
        '685054971': ('基建修缮部', 'office', 6.8),
        '919010297': ('医务室', 'office', 9.6),
        '1099681651': ('学生餐厅', 'dining', 15.5),

    }
    for b in base['buildings']:
        ident = b['id'].split('/')[-1]
        if ident in styles:
            for part in b['footprint_parts']:
                if ident in SERVICE_GROUP:
                    dx, dy = xy(*SERVICE_SHIFT)
                    mass(ident, *styles[ident], part, transform=lambda x,y:[x+dx,y+dy])
                    result[-1]['detailOffset'] = SERVICE_SHIFT
                    if ident == '685054788':
                        # The copper hall stops short of the main north wall.
                        # The return and small open gallery below are separate.
                        pts = result[-1]['pts']
                        pts.pop()  # remove the repeated closing coordinate before trimming
                        pts[:1] = [xy(u + SERVICE_SHIFT[0], v + SERVICE_SHIFT[1])
                                   for u, v in [(118.6,191.96),(118.6,186.75),(105.55,186.75),
                                                (105.55,178.1),(103.1,178.1)]]
                else:
                    mass(ident, *styles[ident], part, transform=lambda x,y:[x,y])

    # The published roof plan (§4.1.3) gives the successive step heights.
    # Scale the plan in the original OSM frame, keeping the street setbacks.
    mass('12463933', '教学实验综合楼', 'laboratory', 24, [
        (54,85.26),(54,54.64),(108.82,54.64),(108.82,28.58),
        (54,28.58),(54,0),(132.5,0),(132.5,LAB_DEPTH)], transform=laboratory)
    for key, label, lo, hi in [('lab_n','北翼',54.64,LAB_DEPTH),('lab_s','南翼',0,28.58)]:
        for i, (a, b, h) in enumerate([(0,20,6.35),(20,33.5,11.35),(33.5,44,15.55),(44,54,19.55)]):
            rect(key if not i else f'{key}{i+1}', f'教学实验综合楼{label}第{i+1}级',
                 'laboratory', h, a, lo, b, hi, transform=laboratory)
    rect('919010294','报告厅','laboratory',13,45.8,31.2,80.5,52.1,transform=laboratory)

    # The court wings share a common street line after compensating for
    # the north-west displacement of the upper storeys in the image.
    # Reconstruct the wings. The ground galleries stay open under their upper storeys.
    rect('yb1','雁北园1号楼','north',20,-69.5,125,-5.5,144)
    rect('yb2','雁北园2号楼','north',21,-69.5,152,-51.5,200)
    rect('yb2pass','雁北园2号楼连廊','north',21,-69.5,144,-51.5,152,6.9)
    mass('yb3','雁北园3号楼','north',21,[(-51.5,200),(-51.5,183),(7.5,178),(7.5,196)])
    # Vantor nadir (Jan 2026) and the university courtyard view show
    # daylight above a low return between the two east roof slabs.
    rect('yb4','雁北园4号楼','north',21,7.5,125,27.6,162)
    rect('yb4low','雁北园4号楼低廊','north',7,7.5,162,27.6,178,3.5)
    rect('yb4n','雁北园4号楼北段','north',21,7.5,178,27.6,196)
    rect('yb4pass','雁北园东连廊','north',21,-5.5,125,7.5,144,6.9)
    rect('yb5','雁北园5号楼','north',20.8,9.55,208,27.2,259)
    mass('yb6','雁北园6号楼','north',20.8,[(-78.5,259),(-78.5,248),(-72.5,248),(-72.5,222),(-54.1,222),
                                           (-54.1,241),(-6.5,241),(-6.5,259)])
    rect('yb56','雁北园北连廊','north',20.8,-6.5,241,9.55,259,5.9)

    rect('ynInfo','信息楼','academic',19,-74,50,-48,70)
    rect('ynInfo2','保卫处','academic',15,-74,11,-57,50)
    rect('yn1','雁南园1号楼','south',20.8,-48,50,27,70)
    rect('yn1e','雁南园1号楼东翼','south',20.8,10,37,27,50)
    rect('yn1b','雁南园1号楼连廊','south',20.8,10,16,27,37,6.8)
    rect('yn2','雁南园2号楼','south',20.8,-39,-4,27,16)
    rect('yn2e','雁南园2号楼东翼','south',20.8,10,-35.5,27,-16.8)
    rect('yn2b','雁南园过街廊','south',20.8,10,-16.8,27,-4,6.8)
    rect('yn3','雁南园3号楼','south',20.8,-38,-59,27,-39.8)
    rect('yn3n','雁南园3号楼北廊','south',20.8,10,-39.8,27,-35.5,6.8)
    rect('yn3e','雁南园3号楼东翼','south',20.8,11,-79,27,-59)
    rect('yn3b','雁南园3号楼连廊','south',20.8,11,-93.8,27,-79,6.8)
    mass('yn4','雁南园4号楼','south',20.8,[(-63.7,-112),(-63.7,-76),(-48,-76),(-48,-93.8),
                                          (27,-93.8),(27,-156),(5,-156),(5,-119),(20,-119),(20,-112)])
    mass('yn5','雁南园5号楼','south',20.8,[(-65,-235),(25,-235),(25,-198),(3,-198),(3,-215),
                                         (-47,-215),(-47,-197),(-40,-197),(-40,-154),(-65,-154)])
    # Public teaching building. OSM way 1458664382 and the university's
    # lake elevation (VI 1045/1077). Follow the oblique edge southeast.
    # Only the canopy reaches the corner. The glazed lobby is well behind it.
    def portico(along, inward):
        return (92 + (2*along + inward)/5**.5, 20.2 + (2*inward - along)/5**.5)

    tip = (159.4, -13.5)
    # Tangent to the east wall at v=20. The fascia, soffit and collision
    # outline use exactly the same sampled curve in both renderers.
    arc = [(169 - 9.6*(1-i/24)**2, -13.5 + 33.5*i/24) for i in range(25)]
    back = [portico(0,6.5), portico(59,6.5), portico(59,18), portico(64,18),
            portico(64,15), portico(69,15), (166.6,9), (166.6,20)]
    rect('teach_w','公共教学楼西区','teaching',23,57.7,-21.7,127,-5)
    rect('teach_n','公共教学楼北翼','teaching',23,57.7,-5,84.5,TEACHING_NORTH)
    rect('teach_mid','公共教学楼北连廊','teaching',22.2,84.5,53.4,102,TEACHING_NORTH,4.6)
    mass('teach_e','公共教学楼东区','teaching',23,
         [*back,(169,20),(169,TEACHING_NORTH),(102,TEACHING_NORTH),(102,53.4),(120,53.4),
          (120,27),(102,27),(102,28.6),(92,28.6),(92,20.2)])
    rect('teach_hall','公共教学楼内院连厅','teaching',18.6,102,27,120,53.4)
    # The small connection is missing from the older OSM roof outline.
    # Retain daylight underneath the crossing and both courtyards above.
    rect('teach_link','公共教学楼内院短廊','teaching',5.72,84.5,20.2,92,28.6,4.12)
    mass('teach_pass','公共教学楼东南挑檐','teaching',23,
         [(92,20.2),tip,*arc[1:],*reversed(back)],20.85)

    add_library(rect, mass)
    # East precinct. Keep the bright outer frame of Media independent of
    # the brick teaching volume. Only the latter is carried by the lift.
    rect('1099680764','数字媒体与设计艺术学院','science',21.66,380,131.7,406.6,160.4,5.32)

    # The source polygon included most of the open garden. Keep the
    # two schools separate so their lower court and link are traversable.
    mass('1099680763','网络空间安全学院','science',21,[
        (376.5,231.7),(376.5,198.7),(387.8,198.7),(387.8,216.0),
        (454.2,216.0),(454.7,202.5),(463.5,202.5),(463.5,234),
        (453.4,234),(453.4,231.7)])
    mass('east_auto','智能工程与自动化学院','science',21,[
        (421.7,130.5),(471.2,131.2),(467.7,170.2),
        (458.3,170.2),(460.5,146.7),(425.2,146.5)])

    # Narrow western return behind the low court colonnade. The east
    # stair projects from the recessed northern end of the eastern wing.
    mass('1101746101','理学楼','academic',19,[
        (416,-178),(416,-156.3),(403,-156.3),(403,-194.3),
        (489,-194.3),(486,-155.1),(467.6,-155.1),(469.7,-178)])

    # The eastern building line follows the oblique boundary road, but
    # the west side of the south court follows the campus grid. The S2
    # bar splays between them. See docs/shahe_east_survey.md.
    mass('smart','智慧教学楼','smart',21,[(390,45),(477,45),(475,68),(387.8,68)])
    mass('human','人文学院','academic',21,[(462,7.8),(480.45,9),(477,45),(460,45)])
    mass('marx','马克思主义学院','smart',21,[(398,-16),(465,-10),(462,7.8),(398,2)])
    mass('east_a','工程实验楼东翼','science',20,[(472,-115),(491,-115),(480.45,9),
                                              (462,7.8),(465,-10),(472,-87)])
    mass('east_b','工程实验楼','science',16.8,[(399,-111),(472,-111),(472,-87),
                                               (414,-87),(414,-67),(402.4,-67),
                                               (402.4,-81),(399,-81)])
    mass('east_c','工程实验楼西配楼','science',17,[(398,-54),(409,-54),(409,-15.015),
                                                (398,-16),(398,-21),(401.6,-21),
                                                (401.6,-43),(398,-43)])
    # Only the upper walk has a roof at this elevation. The lower walk,
    # central flights and their soffits are separate open mesh elements.
    rect('east_d','东区连廊','glass',16.8,398.9,-67,406,-54,15.96)
    return result


def campus(graph):
    base=json.loads((ROOT/'assets/shahe_topdown.json').read_text(encoding='utf-8'))
    extra=expansion()
    halls=buildings(base)+extra['buildings']
    doors=json.loads((ROOT/'assets/shahe_doors.json').read_text(encoding='utf-8'))
    for b in halls:
        p=Polygon(b['pts'])
        if not p.is_valid:
            raise ValueError(f"Invalid campus geometry: {b['id']}")
        b['pts']=[list(t) for t in list(orient(p,sign=1).exterior.coords)[:-1]]
    edges=[dict(id=e.edge_id,pts=e.polyline,single=single_file(e),terrain=e.terrain.value,
                width=e.width_m,closed=e.closed) for e in graph.edges]
    # Keep polygons whole. An export must fail if any route would go through a wall.
    for b in halls:
        if b.get('lift', 0)>2.4:
            continue
        p=Polygon(b['pts'])
        for edge in edges:
            if p.distance(LineString(edge['pts']))<.8:
                raise ValueError(f"Route clearance under 0.8 m at {b['id']}/{edge['id']}")
    court=lab_court()
    pit=Polygon(court["pts"])
    if not pit.is_valid or any(pit.distance(LineString(e["pts"])) < .8 for e in edges):
        raise ValueError("Invalid west courtyard or insufficient route clearance")
    pois=[]
    for p in graph.pois:
        if p.poi_type.value not in ('DROPOFF','PICKUP'):
            continue
        item=dict(id=p.poi_id,name=p.name,x=p.x,y=p.y,type=p.poi_type.value,yaw=p.yaw)
        if p.poi_type.value=='DROPOFF':
            item.update(doors[p.poi_id])
            item["number"]=list(doors).index(p.poi_id)+1
        pois.append(item)
    # Several background roads from the older OSM export cross a newer footprint.
    # Replaced segments are provided by the delivery graph and campus expansion.
    roads=[r for i,r in enumerate(base['roads']) if i not in {4,8,9,12,13,14,21,22,23,24,26}]
    # The court paths pass under the same bridges. Keep their shared
    # junctions together and terminate on the surrounding streets.
    du, dv = SERVICE_SHIFT
    crossing = 203.1 + dv
    paths = {
        # Yanbei: keep the diagonal cross street between the two roof
        # lines. Only cross through the open arcades, never a solid wing.
        'way/685055464': [(-111.2,212.7),(-50,206),(.4,202.7),(34.85,202)],
        'way/919054575': [(-110.1,159.22),(-76.34,148)],
        'way/1376054954': [(-76.34,148),(-48.9,148),(-48.9,161.5),(-48.9,175)],
        # The OSM stairs lead into the north building. Terminate both
        # sides at their respective landings, not through the walls.
        'way/1376054955': [(-48.9,175),(-48.9,177.7)],
        'way/1376054956': [(-48.9,177.7),(-48.9,180.4)],
        'way/1376054957': [(-50,201.7),(-50,204.1)],
        'way/1376054958': [(-50,204.1),(-50,206)],
        'way/1376054959': [(-48.9,161.5),(-12.95,160.87),(-12.95,170.1),
                           (3.1,170.1),(34.91,170.1)],
        'way/1376054960': [(-12.95,160.87),(-12.95,151)],
        'way/1376054961': [(-12.95,151),(-12.95,148)],
        'way/1376054962': [(-48.9,148),(-48.9,146.2)],
        'way/1376054963': [(-48.9,146.2),(-12.95,146.1),(-12.95,148)],
        'way/1376054967': [(3.1,170.1),(3.1,149),(.9,134.5),(.9,120.8),(-8.21,120.8)],
        'way/1376054968': [(-22.57,120.8),(-8.21,120.8)],
        'way/1376054969': [(.4,202.7),(1.9,237.8)],
        'way/1376054970': [(1.9,237.8),(1.9,242.6)],
        'way/1376054971': [(1.9,242.6),(1.9,258.2)],
        'way/1376054972': [(1.9,258.2),(1.9,266.8)],
        'way/1376054973': [(1.9,266.8),(-1.35,287.73)],
        'way/1376054974': [(-68.01,120.8),(-52.04,120.8)],
        'way/1376054975': [(-52.04,120.8),(-22.57,120.8)],
        'way/1376054976': [(-52.04,120.8),(-51.84,113.3)],
        # Yan'nan: follow the relocated back path on the outside of the
        # security counter, including its turn parallel to the south wall.
        'way/1100821910': [(-82.04,40.57),(-78.47,40.3),(-78.98,7.82),(-53.42,6.89)],
        'way/924000035': [(34.86,202.6+dv),(92.9+du,crossing),
                          (103.9+du,crossing),(188.8,201.3+dv)],
        'way/924000036': [(103.9+du,crossing),(104.9+du,251.1)],
        'way/924000038': [(92.9+du,crossing),(91.2+du,126.4+dv),
                          (137.2+du,125.7+dv),(132.9+du,133.2+dv)],
    }
    for road in roads:
        if road.get('id') == 'way/685055465':
            road['points'] = [xy(34.76,252.54), *road['points'][1:]]
        elif road.get('id') in paths:
            road['points'] = [xy(*p) for p in paths[road['id']]]
    roads.extend(extra['roads'])
    for path,w in [([(39,-177),(39,-41),(39,100),(31,109),(31,287)],6),
                   ([(-74,97),(-82,56),(-82,-53),(-77,-128),(-74,-230)],3),
                   # Follow the L-shaped south canteen lawn to Xuezhi.
                   # The old straight line cut the kitchen and crossed
                   # the unpaved plot east of the loop road.
                   ([(38.5,-192),(80,-191.5),(85,-190),(89,-186.5),(127,-186.5)],2.8),
                   ([(92,-186.5),(92,-175),(127,-175)],3.2),
                   ([(-395,90),(-174,90),(-111,91)],4),
                   ([(211,110),(211,250),(337,250)],4)]:
        roads.append(dict(points=[xy(*q) for q in path],kind='footway',width_m=w))
    roads = site_roads(roads, edges, xy)
    # Pedestrian doors only. They don't create extra delivery destinations.
    walkins = []
    for b, name, u, v, angle in [
        ('yb1','雁北园1号楼',-61.5,144,3.14159), ('yb2','雁北园2号楼',-51.5,175,1.5708),
        ('yb3','雁北园3号楼',0.5,196.475,3.0739), ('yb5','雁北园5号楼',9.55,251,-1.5708),
        ('yb6','雁北园6号楼',-78.5,253,-1.5708), ('yn3','雁南园3号楼',27,-53,1.5708),
        ('yn4','雁南园4号楼',22,-93.8,3.14159), ('yn5','雁南园5号楼',12,-198,3.14159),
        ('yn5','雁南园5号楼',-40,-175,1.5708),
    ]:
        walkins.append(dict(id=b, title=name, wall=xy(u, v), angle=angle+.33))
    last = next(item for item in extra['entries'] if item['id']=='yanxi_6')
    walkins.append(dict(id=last['id'], title='雁西园6号楼', wall=last['door'], angle=2.73016))
    views=json.loads((ROOT/'assets/shahe_views.json').read_text(encoding='utf-8'))
    trees = tree_plan(roads, edges, halls, base['areas'] + extra['areas'], pois, walkins, xy)
    return dict(views=views, trees=trees, labCourt=court, walkins=walkins, buildings=halls,roads=roads,areas=base['areas']+extra['areas'],
                border=extra['border'],edges=edges,map_id=graph.map_id,pois=pois)
