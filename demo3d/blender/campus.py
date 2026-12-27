"""Create a self-contained, editable BUPT Shahe scene in Blender 4.5+.

blender -b --factory-startup -P campus.py -- STAGING_DIRECTORY TARGET.blend [VIEW OUTPUT.png]
Three's x/height/-north basis is converted to east/north/height in metres.
"""
import json
import math
import sys
from collections import defaultdict
from pathlib import Path

import bpy
import numpy as np
from mathutils import Matrix, Vector

args = sys.argv[sys.argv.index('--') + 1:]
stage, dest = [Path(x).resolve() for x in args[:2]]
meta = json.loads((stage / 'scene.json').read_text('utf-8'))
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.unit_settings.system = 'METRIC'
scene.render.engine = 'CYCLES'
scene.render.resolution_x, scene.render.resolution_y = 1920, 1080
scene.render.resolution_percentage = 100
scene.render.image_settings.file_format = 'PNG'
scene.render.use_file_extension = True
scene.view_settings.view_transform = 'AgX'
scene.view_settings.look = 'AgX - Medium High Contrast'
scene.cycles.max_bounces = 5
scene.cycles.transparent_max_bounces = 12
scene.cycles.samples = 48
scene.cycles.use_denoising = True
scene.cycles.use_adaptive_sampling = True
scene.cycles.adaptive_threshold = .025
scene.cycles.sample_clamp_indirect = 5
bpy.context.preferences.filepaths.save_version = 0
try:
    cycles = bpy.context.preferences.addons['cycles'].preferences
    cycles.compute_device_type = 'OPTIX'
    cycles.get_devices()
    for dev in cycles.devices:
        dev.use = dev.type == 'OPTIX'
    if any(d.use for d in cycles.devices):
        scene.cycles.device = 'GPU'
except Exception:
    pass

collections = {}
def collection(name):
    if name not in collections:
        part = bpy.data.collections.new(name)
        scene.collection.children.link(part)
        collections[name] = part
    return collections[name]


def link(name, data, group):
    obj = bpy.data.objects.new(name, data)
    collection(group).objects.link(obj)
    return obj


def uv(u, v, h):
    c, s = math.cos(.33), math.sin(.33)
    return Vector((c*u - s*v, s*u + c*v, h))


def point(x, y, h):
    return Vector((x, y, h))


def direction(obj, target):
    obj.rotation_euler = (Vector(target) - obj.location).to_track_quat('-Z', 'Y').to_euler()


def shot(name, eye, target, lens):
    cam = link(name, bpy.data.cameras.new(name), '01 · 镜头 / Cameras')
    cam.data.lens = lens
    cam.data.clip_end = 5500
    cam.data.clip_start = .05
    cam.location = eye
    direction(cam, target)
    return cam


def node(nt, kind, x=0, y=0):
    obj = nt.nodes.new(kind)
    obj.location = (x, y)
    return obj


def bitmap(name):
    return bpy.data.images.load(str(stage / name), check_existing=True)


def wire(nt, src, dst):
    nt.links.new(src, dst)


def noise(nt, coords, size, x=-700, y=-400):
    n = node(nt, 'ShaderNodeTexNoise', x, y)
    n.inputs['Scale'].default_value = size
    n.inputs['Detail'].default_value = 5
    n.inputs['Roughness'].default_value = .65
    wire(nt, coords, n.inputs['Vector'])
    return n.outputs['Fac']


def surface(name, rgb, rough=.65, metal=0):
    m = bpy.data.materials.new(name)
    m.diffuse_color = (*rgb, 1)
    m.use_nodes = True
    bs = m.node_tree.nodes.get('Principled BSDF')
    bs.inputs['Base Color'].default_value = (*rgb, 1)
    bs.inputs['Roughness'].default_value = rough
    bs.inputs['Metallic'].default_value = metal
    return m, bs


def mult(nt, a, b, amount=1, x=-290, y=300):
    mix = node(nt, 'ShaderNodeMixRGB', x, y)
    mix.blend_type = 'MULTIPLY'
    mix.inputs[0].default_value = amount
    wire(nt, a, mix.inputs[1])
    wire(nt, b, mix.inputs[2])
    return mix.outputs[0]


def bump(nt, bs, src, distance=.012, strength=.23):
    relief = node(nt, 'ShaderNodeBump', -265, -430)
    relief.inputs['Distance'].default_value = distance
    relief.inputs['Strength'].default_value = strength
    wire(nt, src, relief.inputs['Height'])
    wire(nt, relief.outputs[0], bs.inputs['Normal'])


def mapping(nt, src, colors, x=-550, y=-400):
    ramp = node(nt, 'ShaderNodeValToRGB', x, y)
    el = ramp.color_ramp.elements
    el[0].position, el[0].color = colors[0]
    el[1].position, el[1].color = colors[-1]
    for pos, c in colors[1:-1]:
        el.new(pos).color = c
    wire(nt, src, ramp.inputs[0])
    return ramp.outputs[0]


def grey(n):
    return (n, n, n, 1)


def forecourt(mat,bs,pos):
    """Staggered clay paving with a snow line outside the sheltered radius."""
    nt = mat.node_tree
    rot = node(nt, 'ShaderNodeVectorRotate', -1490, 540)
    rot.rotation_type = 'Z_AXIS'
    rot.inputs['Angle'].default_value = -.33
    wire(nt,pos,rot.inputs[0])
    clay = node(nt,'ShaderNodeTexBrick',-1180,700)
    clay.offset = .5
    clay.offset_frequency = 2
    wire(nt,rot.outputs[0],clay.inputs[0])
    for key,val in [('Color1',(.265,.121,.074,1)),('Color2',(.46,.247,.16,1)),
                    ('Mortar',(.105,.092,.084,1)),('Scale',1),('Mortar Size',.0026),
                    ('Mortar Smooth',.65),('Brick Width',.26),('Row Height',.132)]:
        clay.inputs[key].default_value = val
    n = noise(nt,pos,2.3,-1260,-500)
    grains = noise(nt,pos,42,-1140,1030)
    dist = node(nt,'ShaderNodeVectorMath',-1270,-200)
    dist.operation='DISTANCE'
    wire(nt,pos,dist.inputs[0])
    dist.inputs[1].default_value=uv(281,188,0)
    remap = node(nt,'ShaderNodeMapRange',-1050,-180)
    wire(nt,dist.outputs[1],remap.inputs[0])
    for k,v in enumerate([55,68,-.31,.145]):
        remap.inputs[k+1].default_value=v
    def op(name,a,b,x,y):
        z = node(nt,'ShaderNodeMath',x,y)
        z.operation=name
        for i,s in enumerate((a,b)):
            if isinstance(s,(int,float)):
                z.inputs[i].default_value=s
            else:
                wire(nt,s,z.inputs[i])
        return z.outputs[0]
    mask=op('ADD',op('ADD',n,remap.outputs[0],-790,-220),
            op('MULTIPLY',grains,.117,-820,-615),-615,-370)
    snow=mapping(nt,mask,[(.54,grey(0)),(.602,grey(1))],-430,-265)
    mix = node(nt,'ShaderNodeMixRGB',-610,550)
    mix.inputs[2].default_value = (.8,.89,.96,1)
    wire(nt,snow,mix.inputs[0])
    wire(nt,clay.outputs[0],mix.inputs[1])
    wire(nt,mult(nt,mix.outputs[0],grains,.28),bs.inputs[0])
    height=op('ADD',mask,op('MULTIPLY',clay.outputs[1],-.17,-635,20),-441,40)
    bump(nt,bs,height,.057,.43)
    bs.inputs['Roughness'].default_value = .78


materials = {}
def architectural_finish(nt, bs, geom, tint, grit):
    """Running bond on terracotta only. Use metre coordinates projected
    tangentially to the face so both brick length and rise survive rotation.
    Cool glass, brushed frames and warm masonry share instanced geometry."""
    pos = geom.outputs['Position']
    normal = geom.outputs['True Normal']

    def math_node(op, a, b, x, y):
        n = node(nt, 'ShaderNodeMath', x, y)
        n.operation = op
        for socket, v in zip(n.inputs, [a, b]):
            if isinstance(v, (int, float)):
                socket.default_value = v
            else:
                wire(nt, v, socket)
        return n.outputs[0]

    rgb = node(nt, 'ShaderNodeSeparateColor', -1690, 1430)
    wire(nt, tint, rgb.inputs[0])
    r, g, blue = rgb.outputs[:3]
    brick_red = math_node('SUBTRACT', r, math_node('MULTIPLY',g,1.72,-1500,1470), -1325,1530)
    mask = math_node('GREATER_THAN',brick_red,.038,-1100,1510)
    cool = math_node('SUBTRACT',blue,r,-1460,1210)
    rough = mapping(nt,cool,[(0,grey(.65)),(.046,grey(.22)),(.098,grey(.13))],-1110,1250)
    reflect = mapping(nt,cool,[(.012,grey(.012)),(.09,grey(.36))],-800,1240)
    wire(nt, rough, bs.inputs['Roughness'])
    wire(nt, reflect, bs.inputs['Metallic'])

    cross = node(nt,'ShaderNodeVectorMath',-1770,-780)
    cross.operation = 'CROSS_PRODUCT'
    wire(nt, normal, cross.inputs[0])
    cross.inputs[1].default_value=(0,0,1)
    dot = node(nt,'ShaderNodeVectorMath',-1540,-810)
    dot.operation='DOT_PRODUCT'
    wire(nt,pos,dot.inputs[0])
    wire(nt,cross.outputs[0],dot.inputs[1])
    coord = node(nt,'ShaderNodeSeparateXYZ',-1700,-1130)
    wire(nt,pos,coord.inputs[0])
    uv = node(nt,'ShaderNodeCombineXYZ',-1340,-932)
    wire(nt,dot.outputs['Value'],uv.inputs[0])
    wire(nt,coord.outputs[2],uv.inputs[1])
    clay = node(nt,'ShaderNodeTexBrick',-1090,-1020)
    wire(nt,uv.outputs[0],clay.inputs['Vector'])
    for socket, value in [('Color1',grey(.69)),('Color2',grey(1.16)),
                          ('Mortar',(.49,.62,.67,1)),('Scale',1.),
                          ('Mortar Size',.0034),('Mortar Smooth',.0016),
                          ('Brick Width',.247), ('Row Height',.069)]:
        clay.inputs[socket].default_value=value
    finish = node(nt,'ShaderNodeMixRGB',-586,861)
    finish.blend_type='MULTIPLY'
    wire(nt,mask,finish.inputs[0])
    wire(nt,tint,finish.inputs[1])
    wire(nt,clay.outputs[0],finish.inputs[2])
    # Downward streaks in cast concrete, and the depression at each bed joint.
    stretch = node(nt,'ShaderNodeVectorMath',-1760,160)
    stretch.operation='MULTIPLY'
    stretch.inputs[1].default_value=(1.55,1.55,.17)
    wire(nt,pos,stretch.inputs[0])
    rain = noise(nt,stretch.outputs[0],1.74,-1550,260)
    patina = mapping(nt,rain,[(.22,grey(.68)),(.48,grey(.94)),(.72,grey(1.12))],-1230,221)
    color = mult(nt,finish.outputs[0],patina,.61,-395,772)
    grain = mapping(nt,grit,[(.23,grey(.59)),(.76,grey(1.04))],-806,-340)
    trough = math_node('MULTIPLY',clay.outputs[1],mask,-785,-786)
    relief = math_node('SUBTRACT',grit,math_node('MULTIPLY',trough,.7,-630,-823),-451,-677)
    bump(nt,bs,relief,.012,.36)
    return mult(nt,color,grain,.44,-201,540)


def material(o, colored=False):
    name, tex = o['name'], o['texture']
    plant = name.startswith('Shahe') and 'instances' in o
    ground = '道路与绿地' in name
    facade = '外墙' in name or name in ('Library · reading rooms','Library · curved atrium')
    architectural = o.get('architectural', False)
    key = (tex, architectural, tuple(o['tint']), colored, o['metal'], o.get('roughness'), plant, facade, ground)
    if key in materials:
        return materials[key]
    m, bs = surface(name, o['tint'], o.get('roughness', .64), o['metal'])
    nt = m.node_tree
    materials[key] = m
    signal = None
    geom = node(nt, 'ShaderNodeNewGeometry', -1550, -460)
    pos = geom.outputs['Position']
    if name=='Library · forecourt':
        forecourt(m,bs,pos)
        return m
    if tex:
        sampler = node(nt, 'ShaderNodeTexImage', -1150, 350)
        sampler.image = bitmap(tex)
        signal = sampler.outputs[0]
        if min(o['tint']) < .98:
            col = node(nt,'ShaderNodeRGB',-910,620)
            col.outputs[0].default_value = (*o['tint'],1)
            signal = mult(nt,signal,col.outputs[0],1,-785,445)
        if 'hand-set brick' in name or 'paving' in name or 'coping' in name or 'forecourt' in name:
            bump(nt,bs,signal,.023,.56)
        if o['cutout'] or plant:
            alpha = sampler.outputs['Alpha']
            if plant:
                step = node(nt,'ShaderNodeMath', -820, 75)
                step.operation = 'GREATER_THAN'
                step.inputs[1].default_value = .35
                wire(nt, alpha, step.inputs[0])
                alpha = step.outputs[0]
                bs.inputs['Subsurface Weight'].default_value = 0
            wire(nt, alpha, bs.inputs['Alpha'])
        if '屋面' in name or '砖' in name:
            bump(nt, bs, signal, .02, .4)
        if facade or '幕墙' in name or '玻璃' in name:
            channels = node(nt, 'ShaderNodeSeparateColor', -780, 0)
            wire(nt, signal, channels.inputs[0])
            sub = node(nt, 'ShaderNodeMath', -590, 0)
            sub.operation = 'SUBTRACT'
            wire(nt, channels.outputs[2], sub.inputs[0])
            wire(nt, channels.outputs[0], sub.inputs[1])
            sheen = mapping(nt, sub.outputs[0], [(.007,grey(.73)),(.043,grey(.103))], -355, -80)
            wire(nt, sheen, bs.inputs['Roughness'])
            metal = mapping(nt, sub.outputs[0], [(.01,grey(0)),(.058,grey(.44))], -355, 150)
            wire(nt, metal, bs.inputs['Metallic'])
            bump(nt,bs,signal,.006,.14)
        if name == 'Shahe · landscape lake':
            # Two scales of wind ripples, with nearby structures reflected by
            # the water surface. The model is opaque below the shallow water.
            signal = mult(nt, signal, signal, .73)
            bs.inputs['Roughness'].default_value = .136
            bs.inputs['IOR'].default_value = 1.333
            bs.inputs['Metallic'].default_value = .15
            swell = noise(nt, pos, 1.95, -1160, -415)
            ripple = noise(nt, pos, 10.6, -1160, -695)
            bump(nt, bs, mult(nt, swell, ripple, .45, -801, -445), .036, .76)
        if ground:
            co = node(nt, 'ShaderNodeVectorMath', -1300, -370)
            co.operation = 'SCALE'
            co.inputs['Scale'].default_value = .23
            wire(nt,pos,co.inputs[0])
            paving = node(nt,'ShaderNodeTexImage',-1100,-160)
            paving.image = bitmap('concrete_tiles_02.jpg')
            wire(nt,co.outputs[0],paving.inputs[0])
            # Match the player's road/grass/detail blending, in local metres.
            channels=node(nt,'ShaderNodeSeparateColor',-1270,40)
            wire(nt,signal,channels.inputs[0])
            delta=node(nt,'ShaderNodeMath',-1040,35)
            delta.operation='SUBTRACT'
            wire(nt,channels.outputs[1],delta.inputs[0])
            wire(nt,channels.outputs[0],delta.inputs[1])
            turf=mapping(nt,delta.outputs[0],[(.025,grey(0)),(.089,grey(1))],-818,30)
            asphalt=mapping(nt,channels.outputs[0],[(.16,grey(1)),(.29,grey(0))],-818,-283)
            road=node(nt,'ShaderNodeTexImage',-1150,-525)
            grass=node(nt,'ShaderNodeTexImage',-1150,-802)
            road.image=bitmap('asphalt.jpg')
            grass.image=bitmap('grass.jpg')
            for texture in (road,grass):
                wire(nt,co.outputs[0],texture.inputs[0])
            def blended(mask,first,second,x):
                mix=node(nt,'ShaderNodeMixRGB',x,-190)
                for idx,src in enumerate((mask,first,second)):
                    wire(nt,src,mix.inputs[idx])
                return mix.outputs[0]
            detail=blended(turf,blended(asphalt,paving.outputs[0],road.outputs[0],-615),grass.outputs[0],-445)
            amp=node(nt,'ShaderNodeVectorMath',-535,170)
            amp.operation='SCALE'
            amp.inputs['Scale'].default_value=2.8
            wire(nt,detail,amp.inputs[0])
            signal = mult(nt, signal, amp.outputs[0], .54)
            bump(nt,bs,detail,.032,.62)
            bs.inputs['Roughness'].default_value = .86
    if colored:
        tint = node(nt,'ShaderNodeVertexColor',-1000,690)
        tint.layer_name = 'Surface'
        if signal is not None:
            signal = mult(nt,signal,tint.outputs[0])
        else:
            signal = tint.outputs[0]
            if not o.get('unit'):
                micro = noise(nt,pos,8.4,-1150,-500)
                if architectural:
                    signal = architectural_finish(nt,bs,geom,signal,micro)
                else:
                    grit = mapping(nt,micro,[(.23,grey(.58)),(.76,grey(1))],-760,-480)
                    signal = mult(nt,signal,grit,.52)
                    bump(nt,bs,micro,.009,.21)
    if signal is not None:
        wire(nt,signal,bs.inputs['Base Color'])
    return m


def geo(name, xyz, faces, uvs=None, colors=None):
    obj = bpy.data.meshes.new(name)
    obj.from_pydata(xyz.tolist(), [], faces.tolist())
    obj.update()
    if uvs is not None:
        layer = obj.uv_layers.new()
        layer.data.foreach_set('uv', np.ascontiguousarray(uvs[faces].reshape(-1), dtype=np.float32))
    if colors is not None:
        attr = obj.color_attributes.new(name='Surface', type='FLOAT_COLOR', domain='POINT')
        rgba = np.ones((len(xyz),4), dtype=np.float32)
        rgba[:,:3] = colors[:,:3]
        attr.data.foreach_set('color',rgba.ravel())
    return obj


basis = Matrix.Rotation(math.pi/2,4,'X')
def transform(a):
    return Matrix(np.asarray(a).reshape(4,4).T.tolist())


def name_group(name):
    if 'Library' in name or '图书' in name or '阅览' in name or '館' in name:
        return '03 · 图书馆'
    if '雁' in name or '宿舍' in name:
        return '04 · 公寓及门厅'
    if '教学' in name or '学院' in name or '实验' in name:
        return '05 · 教学区'
    if 'Shahe' in name:
        return '07 · 林荫与庭院'
    if '道路与绿地' in name:
        return '02 · 路网地面'
    return '06 · 其他建筑与设施'


corners = np.asarray([[x,y,z,1] for x in [-.5,.5] for y in [-.5,.5] for z in [-.5,.5]])
cube_faces = np.asarray([[0,1,3,2],[4,6,7,5],[0,4,5,1],[2,3,7,6],[0,2,6,4],[1,5,7,3]])
def boxes(o, matrices):
    # Merge repeated architectural components by building, preserving
    # disconnected mesh islands for individual editing with Select Linked.
    groups = defaultdict(list)
    for i in range(len(matrices)):
        groups[o['groups'][i] if o.get('groups') else o['name']].append(i)
    colors = np.asarray(o.get('tints',o['tint']*len(matrices))).reshape(-1,3)
    for name, indices in groups.items():
        pts = (corners @ matrices[indices]).reshape(-1,4)[:,:3]
        pts = pts[:,[0,2,1]] * np.array([1,-1,1])
        center = pts.mean(axis=0)
        faces = (cube_faces[None]+8*np.arange(len(indices))[:,None,None]).reshape(-1,4)
        tint = np.repeat(colors[indices],8,axis=0)
        mesh = geo(name,pts-center,faces,None,tint)
        mesh.materials.append(material(dict(o,architectural=True,name='沙河 · 砖石、金属与玻璃'),True))
        obj = link(name+' · 构件',mesh,name_group(name))
        obj.location = center


for fname in meta['objects']:
    o = json.loads((stage / fname).read_text('utf-8'))
    name = o['name']
    mats = np.asarray(o.get('instances',[])).reshape(-1,4,4)
    if len(mats) and o['geom']=='BoxGeometry':
        boxes(o,mats)
        continue
    xyz=np.asarray(o['xyz']).reshape(-1,3)
    indices=np.asarray(o['indices'] if o['indices'] else np.arange(len(xyz))).reshape(-1,3)
    coords=np.asarray(o['uv']).reshape(-1,2)*o['repeat'] if o['uv'] and o.get('repeat') else None
    colors=np.asarray(o['colors']).reshape(len(xyz),-1) if o['colors'] else None
    mesh=geo(name,xyz,indices,coords,colors)
    mesh.materials.append(material(o,colors is not None))
    matrix = basis @ transform(o['transform'])
    group = '08 · '+o['unit'] if 'unit' in o else name_group(name)
    if len(mats):
        for a in mats:
            obj=link(name,mesh,group)
            obj.matrix_world=matrix @ Matrix(a.T.tolist())
    else:
        obj=link(name,mesh,group)
        obj.matrix_world=matrix
    if 'unit' in o or '柱' in name:
        for f in mesh.polygons:
            f.use_smooth = True

# Low winter sun, daylight sky and one lens selected for the library colonnade.
world = bpy.data.worlds.new('沙河 · 日光')
scene.world=world
world.use_nodes=True
nt=world.node_tree
env=node(nt,'ShaderNodeTexEnvironment',-440,0)
env.image=bitmap('sky.jpg')
bg=nt.nodes.get('Background')
wire(nt,env.outputs[0],bg.inputs['Color'])
bg.inputs['Strength'].default_value=2.05
sun = link('午后日光',bpy.data.lights.new('太阳','SUN'),'01 · 镜头 / Cameras')
sun.location = uv(131,39,77)
sun.data.energy=3.7
sun.data.color=(1,.88,.74)
sun.data.angle=math.radians(1.25)
direction(sun,(0,0,0))
# Use the same target and eye as the winter bookmark, in the campus frame.
_,_,_,u,v,h,a,el,dist=next(r for r in meta['campus']['views'] if r[0]=='portico')
eye=uv(u,v,h)+Vector((math.sin(a)*math.cos(el),-math.cos(a)*math.cos(el),math.sin(el)))*dist
hero=shot('Library',eye,uv(u,v,h),28.2)
shot('Panorama',uv(455,-563,421),uv(5,133,0),42)
shot('Drum',uv(378,111,28),uv(281,188,12),31)
shot('Residence',uv(-108,-15,51),uv(-25,24,11),36)
shot('Laboratory',uv(178,-4,31),uv(271,22.4,11.4),33)
shot('Gathering',uv(62,78.5,48),uv(98,174.5,9),38)
shot('Athletics',uv(-103,44,85),uv(-241,235,6),42)
shot('Campus',uv(112,-374,228),uv(-16,92,3),40)
shot('Lakeside',uv(131,-78,5.5),uv(108,-57,1.5),27)
shot('SouthGate',uv(201,-296,4.2),uv(184,-215,4),26)
shot('Lakes',uv(191,-183,102),uv(191,-38,0),23)
shot('Roofs',uv(-214,-334,132),uv(-43,70,5),36)
for p in meta['campus']['pois']:
    if 'wall' not in p:
        continue
    a=p['yaw']-math.pi/2+p['viewAngle']
    distance, el = p['viewDistance'], -.039
    target = point(*p['wall'],2.28)
    eye = target+Vector((math.sin(a)*math.cos(el),-math.cos(a)*math.cos(el),math.sin(el)))*distance
    door_cam=shot('Gate'+str(p['number'])+' · '+p['name'],eye,target,30)
    door_cam['plate'] = 'door'+str(p['number'])
    door_cam['calibration'] = [*p['wall'],a,el,distance,.52,target.z]
# Same campus coordinates as the named walk-through locations in the player.
for key,title,info,u,v,h,a,el,dist in meta['campus']['views']:
    if key == 'portico':
        continue  # the existing winter hero has its own art direction
    target=uv(u,v,h)
    offset=Vector((math.sin(a)*math.cos(el),-math.cos(a)*math.cos(el),math.sin(el)))
    bookmark=shot('Visit '+key+' · '+title,target+offset*dist,target,29)
    bookmark['plate']='view_'+key
    bookmark['calibration']=[target.x,target.y,a,el,dist,.52,h]
sys.path.insert(0,str(Path(__file__).parent))
sys.dont_write_bytecode=True
from winter import add_winter_garden
from grove import add_grove
add_winter_garden(uv,link)
add_grove(scene,link)
# Architectural glass at the nine vestibules reflects the actual surroundings.
pane,glass_bs = surface('门厅 · 冷灰色玻璃',(.078,.135,.175),.115,.49)
glass_bs.inputs['Coat Weight'].default_value=.82
# Thin glazed leaves. Looking through the entry should reveal the recessed
# lobby and its lighting, with a film of reflected courtyard over the view.
nt = pane.node_tree
sheet = node(nt, 'ShaderNodeBsdfTransparent', -40, -300)
sheet.inputs['Color'].default_value = (.78,.92,.96,1)
mix = node(nt, 'ShaderNodeMixShader', 310, 20)
mix.inputs[0].default_value=.60
wire(nt,glass_bs.outputs[0],mix.inputs[1])
wire(nt,sheet.outputs[0],mix.inputs[2])
wire(nt,mix.outputs[0],nt.nodes.get('Material Output').inputs[0])
for p in meta['campus']['pois']:
    if 'wall' not in p:
        continue
    n=Vector((math.cos(p['yaw']),math.sin(p['yaw']),0))
    left=Vector((-n.y,n.x,0))
    c=point(*p['wall'],1.8)-n*.725
    verts=[c+left*i+Vector((0,0,h)) for i,h in ((-3.16,-1.71),(3.16,-1.71),(3.16,1.71),(-3.16,1.71))]
    mesh=bpy.data.meshes.new('镀膜玻璃')
    mesh.from_pydata(verts,[],[(0,1,2,3)])
    mesh.materials.append(pane)
    link(p['name']+' · 玻璃',mesh,'04 · 公寓及门厅')
    lamp=link(p['name']+' · 雨篷灯',bpy.data.lights.new('入口照明','AREA'),'04 · 公寓及门厅')
    lamp.location=c-n*1.15+Vector((0,0,1.68))
    lamp.data.energy=160 if p["number"] <= 3 else 92
    lamp.data.shape='RECTANGLE'
    lamp.data.size=4
    lamp.data.size_y=.32
    lamp.data.color=(1,.865,.675)
    lobby=link(p['name']+' · 前厅照明',bpy.data.lights.new('门内泛光','AREA'),'04 · 公寓及门厅')
    lobby.location=c+n*3.3+Vector((0,0,1.46))
    lobby.data.energy=240
    lobby.data.size=3.8
    lobby.data.color=(1,.89,.75)
# Low, soft fill in the architectural recess. The court is under the
# overhang and the north and south wings occlude much of the skylight.
hall = next(b for b in meta['campus']['buildings'] if b['id'] == '919010294')
a, b = (point(*hall['pts'][i], 0) for i in (0, 3))
front = (a+b)/2
along = (point(*hall['pts'][1],0) - a).normalized()
for z, retreat, width, energy in [(6.3, 7.0, 11.5, 480), (0.32, 1.8, 5.4, 210)]:
    fill = link('教学实验综合楼 · 西院反光', bpy.data.lights.new('散射补光','AREA'), '05 · 教学区')
    fill.location = front - along*retreat + Vector((0,0,z))
    fill.rotation_euler = along.to_track_quat('-Z','Y').to_euler()
    fill.data.energy, fill.data.shape, fill.data.size = energy, 'RECTANGLE', width
    fill.data.size_y, fill.data.color = 2.54, (1, .927, .828)
    fill.visible_glossy = False
scene.camera=hero
# Perspective haze on long campus views, independent of the local hero shot.
scene.use_nodes = True
scene.view_layers[0].use_pass_mist = True
world.mist_settings.start = 65
world.mist_settings.depth = 1450
world.mist_settings.falloff = 'LINEAR'
comp = scene.node_tree
comp.nodes.clear()
layers = node(comp,'CompositorNodeRLayers',-740,60)
mist = node(comp,'CompositorNodeMath',-480,-130)
mist.operation='MULTIPLY'
mist.inputs[1].default_value=.28
wire(comp,layers.outputs['Mist'],mist.inputs[0])
haze = node(comp,'CompositorNodeMixRGB',-230,25)
haze.inputs[2].default_value=(.5,.65,.81,1)
wire(comp,mist.outputs[0],haze.inputs[0])
wire(comp,layers.outputs['Image'],haze.inputs[1])
out = node(comp,'CompositorNodeComposite',60,60)
wire(comp,haze.outputs[0],out.inputs[0])
scene.render.filepath='//Shahe.png'
for area in bpy.context.screen.areas:
    if area.type=='VIEW_3D':
        view=area.spaces.active
        view.clip_end=5500
        view.region_3d.view_perspective='CAMERA'
        view.overlay.show_overlays=False
        view.shading.type='SOLID'
        view.shading.color_type='TEXTURE'
        view.shading.show_cavity=True

note=bpy.data.texts.new('说明 · StepReach')
note.write('北邮沙河校区 · 越达调度仿真\n单位为米，X 向东，Y 向北。按小键盘 0 切换相机视角。'
           '九个 Gate 镜头与沙河派单路网共用门位。三台车为各自订单交接姿态展示，完整仿真请打开 StepReach-3D.html。'
           '建筑、植被与门位为参考图复原，不能用于实机导航。\n地图数据 © OpenStreetMap contributors，ODbL 1.0。'
           '材质来源 Poly Haven 与 ambientCG，CC0。详见仓库 docs/shahe_map.md。')
scene['attribution']='© OpenStreetMap contributors | https://www.openstreetmap.org/copyright'
bpy.ops.file.pack_all()
dest.parent.mkdir(parents=True, exist_ok=True)
bpy.ops.wm.save_as_mainfile(filepath=str(dest),compress=True)
print('SHAHE',len(scene.objects),'objects',len(bpy.data.meshes),'meshes',len(bpy.data.images),'images',scene.cycles.device,flush=True)
if len(args)>=4:
    scene.camera=next(o for o in scene.objects if o.type=='CAMERA' and o.name.startswith(args[2]))
    scene.render.filepath=str(Path(args[3]).resolve())
    if len(args)>4:
        scene.render.resolution_percentage=int(args[4])
        scene.cycles.samples=12
    bpy.ops.render.render(write_still=True)
