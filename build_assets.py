"""Build aligned MuJoCo and 2D assets from the saved campus geometry."""
from __future__ import annotations

import json
import math
import xml.etree.ElementTree as ET
from pathlib import Path

from PIL import Image, ImageDraw
import mujoco
from shapely.geometry import Polygon, MultiPolygon
from shapely.geometry.polygon import orient
from shapely import constrained_delaunay_triangles

ROOT = Path(__file__).resolve().parent
OUT = ROOT / "assets"
OUT.mkdir(exist_ok=True)
GEOMETRY = json.loads((ROOT / "campus_geometry.json").read_text(encoding="utf-8"))
lat0, lon0 = GEOMETRY["coordinate_system"]["origin_lat_lon"]
bounds = GEOMETRY["coordinate_system"]["bounds_xy_m"]
campus = GEOMETRY["campus_boundary"]
buildings = GEOMETRY["buildings"]
roads = GEOMETRY["roads"]
areas = GEOMETRY["areas"]
zones = GEOMETRY["test_zones"]

world=ET.Element("mujoco",model="StepReach Shahe schematic campus")
ET.SubElement(world,"compiler",angle="radian",coordinate="local")
ET.SubElement(world,"option",timestep="0.01",gravity="0 0 -9.81")
vis=ET.SubElement(world,"visual")
# MuJoCo multiplies these values by model.stat.extent (~1.5 km here).
# Keep the near plane at a few centimeters for robot-scale inspection.
ET.SubElement(vis,"map",znear="0.00003",zfar="2.5")
ET.SubElement(vis,"global",offwidth="1600",offheight="1200")
ET.SubElement(vis,"headlight",ambient="0.12 0.12 0.12",diffuse="0.12 0.12 0.12",specular="0 0 0")
assets=ET.SubElement(world,"asset")
ET.SubElement(assets,"texture",type="skybox",builtin="gradient",rgb1="0.73 0.82 0.88",rgb2="0.95 0.97 0.98",width="512",height="512")
materials={"ground":("0.73 0.80 0.69 1","0.9"),"road":("0.44 0.49 0.51 1","0.9"),"footway":("0.81 0.74 0.62 1","0.9"),"building":("0.76 0.69 0.59 1","0.9"),"roof":("0.37 0.47 0.55 1","0.9"),"stadium":("0.25 0.45 0.32 1","0.8"),"sports":("0.36 0.60 0.44 1","0.8"),"water":("0.30 0.60 0.71 1","0.2"),"asphalt":("0.28 0.32 0.34 1","0.85"),"pavers":("0.72 0.60 0.49 1","0.7"),"gravel":("0.57 0.54 0.47 1","0.65"),"grass":("0.32 0.56 0.32 1","0.45"),"ramp":("0.78 0.61 0.32 1","0.85"),"steps":("0.79 0.69 0.54 1","0.8")}
for k,(rgba,fric) in materials.items():ET.SubElement(assets,"material",name=k,rgba=rgba)
wb=ET.SubElement(world,"worldbody")
cx=(bounds[0]+bounds[2])/2;cy=(bounds[1]+bounds[3])/2
ET.SubElement(wb,"geom",name="base_ground",type="box",pos=f"{cx:.2f} {cy:.2f} -0.5",size=f"{(bounds[2]-bounds[0])/2:.2f} {(bounds[3]-bounds[1])/2:.2f} 0.5",material="ground",contype="1",conaffinity="1")
ET.SubElement(wb,"light",name="sun",pos=f"{cx-250:.1f} {cy+200:.1f} 350",dir="0.45 -0.35 -0.82",directional="true",diffuse="0.85 0.82 0.76",ambient="0.22 0.23 0.23")

def box(name,cx,cy,cz,sx,sy,sz,mat,**kwargs):
    ET.SubElement(wb,"geom",name=name,type="box",pos=f"{cx:.3f} {cy:.3f} {cz:.3f}",size=f"{sx:.3f} {sy:.3f} {sz:.3f}",material=mat,friction=materials[mat][1]+" 0.005 0.0001",**kwargs)

# A convex triangular prism per footprint triangle gives MuJoCo an exact
# collision envelope around the mapped (often oblique, sometimes concave) plan.
mesh_dir=OUT/"meshes"
mesh_dir.mkdir(exist_ok=True)
for old_mesh in mesh_dir.glob("*.obj"):
    old_mesh.unlink()
mesh_count=0
def pieces(poly):
    shape=Polygon(poly)
    if not shape.is_valid: shape=shape.buffer(0)
    if shape.is_empty:return []
    shapes=list(shape.geoms) if isinstance(shape,MultiPolygon) else [shape]
    return [s for s in shapes if s.area>4]

def triangles(shape):
    # Constrained triangulation preserves concave boundaries and internal cutouts.
    result=[orient(tri,sign=1.0) for tri in constrained_delaunay_triangles(shape).geoms]
    covered=sum(tri.area for tri in result)
    if abs(covered-shape.area)>max(0.01,shape.area*1e-6):
        raise ValueError(f"Incomplete mesh: {covered:.3f} of {shape.area:.3f} m2")
    return result

def prism_mesh(name,tri,z0,z1,mat):
    global mesh_count
    pts=list(tri.exterior.coords)[:3]
    if len(pts)!=3:return
    # World XY coordinates are left in the file; the geom stays at the origin.
    v=[(x,y,z) for z in (z0,z1) for x,y in pts]
    faces=[(1,3,2),(4,5,6),(1,2,5),(1,5,4),(2,3,6),(2,6,5),(3,1,4),(3,4,6)]
    file=mesh_dir/f"building_{mesh_count:03d}.obj"
    with file.open("w",encoding="ascii") as f:
        for x,y,z in v:f.write(f"v {x:.3f} {y:.3f} {z:.3f}\n")
        for a,b,c in faces:f.write(f"f {a} {b} {c}\n")
    mesh_name=f"building_mesh_{mesh_count:03d}"
    ET.SubElement(assets,"mesh",name=mesh_name,file=f"meshes/{file.name}")
    ET.SubElement(wb,"geom",name=name+f"_{mesh_count:03d}",type="mesh",mesh=mesh_name,material=mat,contype="1" if mat=="building" else "0",conaffinity="1" if mat=="building" else "0")
    mesh_count+=1

for i,b in enumerate(buildings):
    h=min(max(b["height_m"],5),50)
    b["footprint_parts"]=[]
    for part in pieces(b["polygon"]):
        coords=[[round(x,2),round(y,2)] for x,y in part.exterior.coords]
        b["footprint_parts"].append(coords)
        for tri in triangles(part):
            prism_mesh(f"building_{i}",tri,0,h-0.25,"building")
            prism_mesh(f"roof_{i}",tri,h-0.25,h,"roof")

for i,a in enumerate(areas):
    a["footprint_parts"]=[]
    for part in pieces(a["polygon"]):
        a["footprint_parts"].append([[round(x,2),round(y,2)] for x,y in part.exterior.coords])
        z0,z1=(0.02,0.035) if a["kind"]=="stadium" else (0.04,0.055)
        for tri in triangles(part):prism_mesh(f"area_{i}",tri,z0,z1,a["kind"])

for i,r in enumerate(roads):
    for j,(a,b) in enumerate(zip(r["points"],r["points"][1:])):
        mx=(a[0]+b[0])/2;my=(a[1]+b[1])/2;length=math.dist(a,b)
        if length<0.3 or length>180:continue
        ang=math.atan2(b[1]-a[1],b[0]-a[0])
        # Low visual slab. Robot contact remains on the flat base except test zones.
        ET.SubElement(wb,"geom",name=f"road_{i}_{j}",type="box",pos=f"{mx:.2f} {my:.2f} 0.011",size=f"{length/2:.2f} {r['width_m']/2:.2f} 0.01",quat=f"{math.cos(ang/2):.6f} 0 0 {math.sin(ang/2):.6f}",material="footway" if r["kind"] in ("footway","path","steps") else "road",contype="0",conaffinity="0")

for z in zones:
    x,y=z["center"];sx,sy=z["size"]
    if z["surface"] in ("asphalt","pavers","gravel","grass"):
        box(z["id"],x,y,z["height_m"]/2,sx/2,sy/2,z["height_m"]/2,z["surface"])
    elif z["surface"]=="ramp":
        theta=math.radians(8);h=z["rise_m"]
        ET.SubElement(wb,"geom",name=z["id"],type="box",pos=f"{x:.2f} {y:.2f} {h/2:.3f}",size=f"{sx/(2*math.cos(theta)):.3f} {sy/2:.2f} 0.08",quat=f"{math.cos(theta/2):.6f} 0 {math.sin(theta/2):.6f} 0",material="ramp")
    elif z["surface"]=="steps":
        for k in range(4):box(f"test_step_{k}",x-sx/2+(k+0.5)*sx/4,y,(k+1)*0.06,sx/8,sy/2,(k+1)*0.06,"steps")
    elif z["surface"]=="narrow":
        box("narrow_left",x,y+sy/2+0.5,0.7,sx/2,0.5,0.7,"building")
        box("narrow_right",x,y-sy/2-0.5,0.7,sx/2,0.5,0.7,"building")
        box("narrow_floor",x,y,0.01,sx/2,sy/2,0.01,"asphalt")

# Start marker only: the robot will be added later as a child body or include.
ET.SubElement(wb,"site",name="robot_start",pos="-350 -425 0.3",size="1.5",rgba="0.1 0.5 0.9 1")
ET.SubElement(wb,"site",name="delivery_goal",pos="350 -425 0.3",size="1.5",rgba="0.9 0.25 0.1 1")
ET.indent(world,space="  ")
ET.ElementTree(world).write(OUT/"shahe_campus.xml",encoding="utf-8",xml_declaration=True)
compiled=mujoco.MjModel.from_xml_path(str(OUT/"shahe_campus.xml"))
mujoco.mj_saveModel(compiled,str(OUT/"shahe_campus.mjb"))

cell=5.0;gw=math.ceil((bounds[2]-bounds[0])/cell);gh=math.ceil((bounds[3]-bounds[1])/cell)
grid=Image.new("L",(gw,gh),0);gd=ImageDraw.Draw(grid)
def gp(p):return (round((p[0]-bounds[0])/cell),round((bounds[3]-p[1])/cell))
gd.polygon([gp(p) for p in campus],fill=2)
# The test annex remains traversable even where it crosses the drawn campus boundary.
gd.rectangle([gp((-370,-350)),gp((365,-445))],fill=2)
for rr in roads:gd.line([gp(p) for p in rr["points"]],fill=1,width=max(1,round(rr["width_m"]/cell)))
for b in buildings:
    for part in b["footprint_parts"]:gd.polygon([gp(p) for p in part],fill=0)
for a in areas:
    if a["kind"]=="water":
        for part in a["footprint_parts"]:gd.polygon([gp(p) for p in part],fill=0)
for z in zones:
    x,y=z["center"];sx,sy=z["size"]
    gd.rectangle([gp((x-sx/2,y+sy/2)),gp((x+sx/2,y-sy/2))],fill=3)
grid_rows=["".join(str(grid.getpixel((x,gh-1-y))) for x in range(gw)) for y in range(gh)]
mapdata={
    "title":GEOMETRY["title"],
    "coordinate_system":GEOMETRY["coordinate_system"],
    "source":GEOMETRY["source"],
    "accuracy":GEOMETRY["accuracy"],
    "campus_boundary":campus,
    "buildings":buildings,
    "areas":areas,
    "roads":roads,
    "test_zones":zones,
    "landmarks":GEOMETRY["landmarks"],
    "navigation_grid":{
        "cell_size_m":cell,
        "origin_xy_m":[bounds[0],bounds[1]],
        "width":gw,
        "height":gh,
        "row_order":"south_to_north",
        "codes":{"0":"blocked","1":"mapped road","2":"other open schematic ground","3":"synthetic terrain test zone"},
        "rows":grid_rows,
    },
}
(OUT/"shahe_topdown.json").write_text(json.dumps(mapdata,ensure_ascii=False,indent=2),encoding="utf-8")

scale=1.25;W=round((bounds[2]-bounds[0])*scale);H=round((bounds[3]-bounds[1])*scale)
im=Image.new("RGB",(W,H),(241,242,234));draw=ImageDraw.Draw(im)
def pix(p):return (round((p[0]-bounds[0])*scale),round((bounds[3]-p[1])*scale))
draw.polygon([pix(p) for p in campus],fill=(223,233,218),outline=(35,82,69),width=3)
for a in areas:
    for part in a["footprint_parts"]:draw.polygon([pix(p) for p in part],fill=(51,103,70) if a["kind"]=="stadium" else (84,151,103) if a["kind"]=="sports" else (90,164,183))
for r in roads:
    col=(125,133,135) if r["kind"] not in ("footway","path","steps") else (206,195,167)
    draw.line([pix(p) for p in r["points"]],fill=col,width=max(2,round(r["width_m"]*scale)))
for b in buildings:
    for part in b["footprint_parts"]:draw.polygon([pix(p) for p in part],fill=(70,100,117),outline=(32,55,65),width=2)
colors={"asphalt":"#444f52","pavers":"#b8997f","gravel":"#928875","grass":"#68a169","ramp":"#db9c37","steps":"#dfc59b","narrow":"#89509a"}
for z in zones:
    x,y=z["center"];a,b=z["size"];draw.rectangle([pix((x-a/2,y+b/2)),pix((x+a/2,y-b/2))],fill=colors[z["surface"]],outline="black",width=2)
for p,c in [([-350,-425],"#1473c4"),([350,-425],"#d33127")]:
    u,v=pix(p);draw.ellipse((u-7,v-7,u+7,v+7),fill=c,outline="white",width=2)
im.save(OUT/"shahe_topdown.png")
print(f"Assets written. Bounds {bounds}, {len(buildings)} building features, {mesh_count} mesh pieces, {len(roads)} roads, {len(zones)} synthetic test zones.")
