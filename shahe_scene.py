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

ROOT = Path(__file__).resolve().parent
GRAPH = ROOT / "examples/shahe_delivery.json"
C, S = cos(.33), sin(.33)


def xy(u, v):
    """The u axis follows Hongyan Road, v points towards the northern campus."""
    return [round(u*C-v*S, 3), round(u*S+v*C, 3)]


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
        '1099680763': ('网络空间安全学院与智能工程与自动化学院', 'science', 23.5),
        '1099680764': ('数字媒体与设计艺术学院', 'science', 22),
        '1099681651': ('学生餐厅', 'dining', 15.5),
        '1101746101': ('理学楼', 'academic', 19),

    }
    for b in base['buildings']:
        ident = b['id'].split('/')[-1]
        if ident in styles:
            for part in b['footprint_parts']:
                mass(ident, *styles[ident], part, transform=lambda x,y:[x,y])

    # The published roof plan (§4.1.3) gives the successive step heights.
    # Scale the plan in the original OSM frame, keeping the street setbacks.
    def laboratory(x, v):
        a = -.0162
        return xy(221.9 + x*cos(a) - v*sin(a), -5.2 + x*sin(a) + v*cos(a))

    mass('12463933', '教学实验综合楼', 'laboratory', 24, [
        (54,85.26),(54,54.64),(108.82,54.64),(108.82,28.58),
        (54,28.58),(54,0),(132.5,0),(132.5,85.26)], transform=laboratory)
    for key, label, lo, hi in [('lab_n','北翼',54.64,85.26),('lab_s','南翼',0,28.58)]:
        for i, (a, b, h) in enumerate([(0,20,6.35),(20,33.5,11.35),(33.5,44,15.55),(44,54,19.55)]):
            rect(key if not i else f'{key}{i+1}', f'教学实验综合楼{label}第{i+1}级',
                 'laboratory', h, a, lo, b, hi, transform=laboratory)
    rect('919010294','报告厅','laboratory',13,45.8,31.2,80.5,52.1,transform=laboratory)

    # The outer rectangle in the old export included the entire residential court.
    # Reconstruct the wings. The ground galleries stay open under their upper storeys.
    rect('yb1','雁北园1号楼','north',20,-76,132,-12,151)
    rect('yb2','雁北园2号楼','north',21,-76,159,-58,207)
    rect('yb2pass','雁北园2号楼连廊','north',21,-76,151,-58,159,6.9)
    mass('yb3','雁北园3号楼','north',21,[(-58,207),(-58,190),(1,185),(1,203)])
    rect('yb4','雁北园4号楼','north',21,1,132,21.1,203)
    rect('yb4pass','雁北园东连廊','north',21,-12,132,1,151,6.9)
    rect('yb5','雁北园5号楼','north',20.8,3.05,215.6,20.7,283)
    mass('yb6','雁北园6号楼','north',20.8,[(-85,267),(-85,256),(-79,256),(-79,230),(-60.6,230),
                                           (-60.6,249),(-13,249),(-13,267)])
    rect('yb56','雁北园北连廊','north',20.8,-13,249,3.05,267,5.9)

    rect('ynInfo','信息楼','academic',19,-74,62,-48,82)
    rect('ynInfo2','保卫处','academic',15,-74,23,-57,62)
    rect('yn1','雁南园1号楼','south',20.8,-48,62,29,82)
    rect('yn1e','雁南园1号楼东翼','south',20.8,10,49,29,62)
    rect('yn1b','雁南园1号楼连廊','south',20.8,10,28,29,49,6.8)
    rect('yn2','雁南园2号楼','south',20.8,-39,8,31,28)
    rect('yn2e','雁南园2号楼东翼','south',20.8,10,-23.5,31,-4.8)
    rect('yn2b','雁南园过街廊','south',20.8,10,-4.8,31,8,6.8)
    rect('yn3','雁南园3号楼','south',20.8,-38,-47,32.0,-27.8)
    rect('yn3n','雁南园3号楼北廊','south',20.8,10,-27.8,31,-23.5,6.8)
    rect('yn3e','雁南园3号楼东翼','south',20.8,11,-67,32,-47)
    rect('yn3b','雁南园3号楼连廊','south',20.8,11,-81.8,32,-67,6.8)
    mass('yn4','雁南园4号楼','south',20.8,[(-63.7,-100),(-63.7,-64),(-48,-64),(-48,-81.8),
                                          (32.3,-81.8),(32.3,-144),(5,-144),(5,-107),(20,-107),(20,-100)])
    mass('yn5','雁南园5号楼','south',20.8,[(-65,-228),(25,-228),(25,-191),(3,-191),(3,-208),
                                         (-47,-208),(-47,-190),(-40,-190),(-40,-147),(-65,-147)])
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
    rect('teach_n','公共教学楼北翼','teaching',23,57.7,-5,84.5,66)
    rect('teach_mid','公共教学楼北连廊','teaching',22.2,84.5,53.4,102,66,4.6)
    mass('teach_e','公共教学楼东区','teaching',23,
         [*back,(169,20),(169,66),(102,66),(102,53.4),(120,53.4),
          (120,27),(102,27),(102,28.6),(92,28.6),(92,20.2)])
    rect('teach_hall','公共教学楼内院连厅','teaching',18.6,102,27,120,53.4)
    mass('teach_pass','公共教学楼东南挑檐','teaching',23,
         [(92,20.2),tip,*arc[1:],*reversed(back)],20.85)

    add_library(rect, mass)
    # The former east block was a single solid footprint covering two courtyards.
    rect('smart','智慧教学楼','smart',21,388,52,480,77)
    rect('human','人文学院','academic',21,457,2,484,52)
    rect('marx','马克思主义学院','smart',21,395,-16,484,2)
    rect('east_a','工程实验楼东翼','science',21,465,-80,490,-16)
    rect('east_b','工程实验楼','science',20,397,-104,490,-80)
    rect('east_c','工程实验楼西配楼','science',17,397,-58,412,-16)
    rect('east_d','东区连廊','glass',13,396,-80,405,-58,5)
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
    roads.extend(extra['roads'])
    for path,w in [([(39,-177),(39,-41),(39,100),(31,109),(31,287)],6),
                   ([(-74,97),(-82,56),(-82,-53),(-77,-128),(-74,-230)],3),
                   ([(37,-124),(36,-169),(190,-169)],4),
                   ([(-395,90),(-174,90),(-111,91)],4),
                   ([(211,110),(211,250),(337,250)],4)]:
        roads.append(dict(points=[xy(*q) for q in path],kind='footway',width_m=w))
    # Pedestrian doors only. They don't create extra delivery destinations.
    walkins = []
    for b, name, u, v, angle in [
        ('yb1','雁北园1号楼',-68,151,3.14159), ('yb2','雁北园2号楼',-58,182,1.5708),
        ('yb3','雁北园3号楼',-6,203.475,3.0739), ('yb5','雁北园5号楼',3.05,259,-1.5708),
        ('yb6','雁北园6号楼',-85,261,-1.5708), ('yn3','雁南园3号楼',32,-41,1.5708),
        ('yn4','雁南园4号楼',25,-81.8,3.14159), ('yn5','雁南园5号楼',12,-191,3.14159),
        ('yn5','雁南园5号楼',-40,-168,1.5708),
    ]:
        walkins.append(dict(id=b, title=name, wall=xy(u, v), angle=angle+.33))
    last = next(item for item in extra['entries'] if item['id']=='yanxi_6')
    walkins.append(dict(id=last['id'], title='雁西园6号楼', wall=last['door'], angle=2.73016))
    views=json.loads((ROOT/'assets/shahe_views.json').read_text(encoding='utf-8'))
    return dict(views=views, walkins=walkins, buildings=halls,roads=roads,areas=base['areas']+extra['areas'],
                border=extra['border'],edges=edges,map_id=graph.map_id,pois=pois)
