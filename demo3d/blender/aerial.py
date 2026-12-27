"""Cycles environment passes for the interactive Shahe dispatch map.

blender -b BUPT-Shahe.blend -P aerial.py -- directory [percentage samples pass...]
"""
import json
import math
import sys
from pathlib import Path

import bpy
from mathutils import Vector

args = sys.argv[sys.argv.index('--') + 1:]
dst = Path(args[0]).resolve()
dst.mkdir(exist_ok=True, parents=True)
scene = bpy.context.scene
scene.render.resolution_percentage = int(args[1]) if len(args) > 1 else 100
scene.cycles.samples = int(args[2]) if len(args) > 2 else 24
scene.cycles.adaptive_threshold = .018
scene.cycles.use_auto_tile = False
scene.cycles.max_bounces = 3
scene.cycles.transparent_max_bounces = 8
scene.use_nodes = False
scene.view_layers[0].use_pass_mist = False
scene.render.image_settings.file_format = 'JPEG'
scene.render.use_persistent_data = True
try:
    cycles = bpy.context.preferences.addons['cycles'].preferences
    cycles.compute_device_type = 'OPTIX'
    cycles.get_devices()
    for device in cycles.devices:
        device.use = device.type == 'OPTIX'
    scene.cycles.device = 'GPU' if any(d.use for d in cycles.devices) else 'CPU'
    print('Cycles devices:', [(d.type, d.name) for d in cycles.devices if d.use], flush=True)
except Exception:
    scene.cycles.device = 'CPU'

for obj in scene.objects:
    if any(col.name.startswith('08') for col in obj.users_collection):
        obj.hide_render = True
for mat in bpy.data.materials:
    if 'forecourt' in mat.name:
        for nd in mat.node_tree.nodes:
            if nd.type == 'MAP_RANGE':
                nd.inputs[3].default_value = nd.inputs[4].default_value = -1

sun = next(o for o in scene.objects if o.type == 'LIGHT' and o.data.type == 'SUN')
sun.data.angle = .029
sun.data.color = (1, .874, .739)
scene.world.node_tree.nodes.get('Background').inputs['Strength'].default_value = 1.36
scene.view_settings.view_transform = 'AgX'
scene.view_settings.look = 'AgX - Medium High Contrast'
scene.view_settings.exposure = -.24

# East, north, orbit azimuth/elevation in radians, camera range in metres.
# The generous sensor margins permit digital zoom without a jump in perspective.
def local(u, v, height):
    c, s = math.cos(.33), math.sin(.33)
    return [u*c-v*s, u*s+v*c, height, math.pi/2]


lenses = {
    'overview': [-66, -19, .67, .655, 827, .52],
    # Panoramas share a world-space eye, never a baked-in route or vehicle.
    'sphere': [-35, 10, 145, .30],
    'library360': local(300.05, 126.36, 1.60),
    'lake360': local(119, -68, 2.70),
    # At eye level immediately before the west court descends.
    'lab360': local(228.91, 22.39, 1.63),
    'top': [-105, -24, 0, 1.569, 838, .52],
}
# Walk-up lenses include the aim height, as the gate is above grade.
for ob in scene.objects:
    if ob.type == 'CAMERA' and 'plate' in ob:
        lenses[ob['plate']] = list(ob['calibration'])
calibration = dict(lenses)
# Half-scale portrait sensors on wide approaches keep the
# complete facade in a narrow panel without duplicating a 9 MP image.
compact_portraits = {'view_librarydeck', 'view_librarywalk', 'view_northline', 'view_innerstreet'}
portrait_views = {'view_labwest', 'view_librarysteps', 'view_librarysouth'} | compact_portraits
for key in sorted(portrait_views.intersection(lenses)):
    tall = list(lenses[key])
    tall[5] *= 4000 / 1400
    calibration[key+'_tall'] = tall
(dst/'lenses.json').write_text(json.dumps(calibration, indent=2) + '\n', encoding='utf8')
cam = bpy.data.objects.new('Dispatch', bpy.data.cameras.new('Dispatch'))
scene.collection.objects.link(cam)
scene.camera = cam
cam.data.sensor_fit = 'VERTICAL'
cam.data.sensor_height = 32
cam.data.clip_end = 9000

# Match the interactive renderer's near-camera tree clearance when a
# street-level lens passes through a crown. Leave side/background trees and
# the full model in the Blend intact. Reset per pass, including daylight.
foreground_species = ('Shahe · street trees', 'Shahe · poplars', 'Shahe · golden foliage', 'Shahe · evergreens')
cleared = []


def clear_sightline(eye, target, radius=4.3):
    start, end = eye.xy, target.xy
    delta = end - start
    for tree in scene.objects:
        if tree.type != 'MESH' or not tree.name.startswith(foreground_species):
            continue
        point = tree.matrix_world.translation.xy
        t = max(0, min(1, (point-start).dot(delta) / max(1, delta.length_squared)))
        if (point - start - delta*t).length < radius + 3.6*(1-t):
            cleared.append((tree, tree.hide_render))
            tree.hide_render = True



# Daylight reflected into the shaded street by the opposing pale facades.
# These are camera-specific fill lights. They do not change other plates.
fills = []
for u, v, h, target, power, size in [
    (124, 190, 9, (100, 194, 4), 5600, 15),
    (113, 200, 9, (99, 208, 6), 4900, 12),
    (109, 190, 7, (88, 174, 3), 4200, 14),
    (90, 191, 6, (86, 186, 3), 1450, 9),
]:
    light = bpy.data.lights.new('内街 · 漫反射', 'AREA')
    obj = bpy.data.objects.new(light.name, light)
    scene.collection.objects.link(obj)
    obj.location = local(u, v, h)[:3]
    obj.rotation_euler = (Vector(local(*target)[:3]) - obj.location).to_track_quat('-Z', 'Y').to_euler()
    light.shape = 'DISK'
    light.size = size
    light.energy = power * .135
    light.color = (.85, .927, 1)
    obj.visible_glossy = False
    fills.append(obj)

passes = args[3:] or [*lenses, 'daylight']
for mode in sorted(passes, key=lambda mode: mode=='daylight'):
    close = mode in ('view_innerstreet', 'view_twobridges', 'view_canteenwalk', 'view_foodterrace')
    for fill in fills:
        fill.hide_render = not close
    scene.view_settings.look = 'AgX - Base Contrast' if close else 'AgX - Medium High Contrast'
    scene.world.node_tree.nodes['Background'].inputs['Strength'].default_value = 1.59 if close else 1.36
    scene.cycles.max_bounces = 6 if close else 3
    for tree, hidden in cleared:
        tree.hide_render = hidden
    cleared.clear()
    scene.use_nodes = False
    if mode.startswith('door'):
        sun.location = Vector((-105, 90, 118)) if mode in ('door6','door8') else Vector((107, -112, 101))
        sun.data.energy = 5.35
        scene.view_settings.exposure = .74 if mode in ('door1','door2','door3') else .18
    elif mode in ('view_dininglawn', 'view_dining'):
        sun.location = local(88,-74,96)[:3]
        sun.data.energy = 4.36
        scene.view_settings.exposure = .08
    elif mode == 'view_west':
        sun.location = local(-85,-75,72)[:3]
        sun.data.energy = 4.33
        scene.view_settings.exposure = .24
    elif mode == 'view_westexit':
        sun.location = local(94,-68,71)[:3]
        sun.data.energy = 4.15
        scene.view_settings.exposure = .19
    elif mode == 'view_northlawn':
        sun.location = local(-81,96,98)[:3]
        sun.data.energy = 4.68
        scene.view_settings.exposure = .11
    elif mode == 'view_twobridges':
        sun.location = local(-56, -39, 126)[:3]
        sun.data.energy = 4.85
        scene.view_settings.exposure = .41
    elif mode == 'view_canteenwalk':
        sun.location = local(-81, -17, 119)[:3]
        sun.data.energy = 4.56
        scene.view_settings.exposure = .45
    elif mode == 'view_foodterrace':
        sun.location = local(68, -98, 109)[:3]
        sun.data.energy = 4.71
        scene.view_settings.exposure = .27
    elif mode == 'view_serviceplan':
        sun.location = local(55, -43, 157)[:3]
        sun.data.energy = 4.88
        scene.view_settings.exposure = .1
    elif mode == 'view_innerstreet':
        sun.location = local(-51,-46,36)[:3]
        sun.data.energy = 3.15
        scene.view_settings.exposure = .91
    elif mode in ('view_teachlink','view_teachwalk'):
        # Aim the courtyard light through the opening south of the link.
        sun.location = local(-12,-90,151)[:3]
        sun.data.energy = 4.63
        scene.view_settings.exposure = .53
    elif mode in ('view_labcourt','lab360'):
        # Northern and southern reveals should remain legible below the projecting frame.
        sun.location = Vector((88, -29, 62))
        sun.data.energy = 4.53
        scene.view_settings.exposure = .46
    elif mode in ('view_smart','view_engineering','view_office','view_west','view_laboratory','view_labwest','view_labstreet','view_s2','view_yannan'):
        sun.location = Vector((-104,65,118))
        sun.data.energy = 5.1
        scene.view_settings.exposure = .06
    elif mode in ('view_yanbei','view_yan5'):
        sun.location = Vector((83, 42, 138)) if mode=='view_yanbei' else Vector((-52, 102, 151))
        sun.data.energy = 5.6
        scene.view_settings.exposure = .22
    elif mode in ('view_gym','view_yanxi','view_activity','view_dormstreet'):
        sun.location = Vector((-31, -132, 103))
        sun.data.energy = 5.08
        scene.view_settings.exposure = -.035
    elif mode=='view_sciencecourt':
        sun.location = Vector((77, 89, 165))
        sun.data.energy = 5.56
        scene.view_settings.exposure = .35
    elif mode in ('view_labstreet', 'view_clinic','view_cybercourt'):
        sun.location = Vector((31,-85,125))
        sun.data.energy = 5.2
        scene.view_settings.exposure = .14
    elif mode=='view_automation':
        sun.location = local(-60,-110,97)[:3]
        sun.data.energy = 4.99
        scene.view_settings.exposure = .15
    elif mode=='view_teachstreet':
        sun.location = Vector((74, 107, 99))
        sun.data.energy = 5.4
        scene.view_settings.exposure = .09
    elif mode=='view_foodbridge':
        sun.location = Vector((27, -125, 103))
        sun.data.energy = 5.1
        scene.view_settings.exposure = .57
    elif mode in ('view_librarysteps','view_librarydeck','view_librarywalk'):
        sun.location = local(84,-119,94)[:3]
        sun.data.energy = 5.1
        scene.view_settings.exposure = .19
    elif mode=='view_librarysouth':
        sun.location = local(-118,-62,95)[:3]
        sun.data.energy = 5.25
        scene.view_settings.exposure = .25
    elif mode=='library360':
        sun.location = local(96,-89,105)[:3]
        sun.data.energy = 4.2
        scene.view_settings.exposure = .05
    else:
        sun.location = Vector((127, -51, 86))
        sun.data.energy = 5.63
        scene.view_settings.exposure = -.24
    sun.rotation_euler = (-sun.location).to_track_quat('-Z', 'Y').to_euler()
    if mode == 'daylight':
        # Shadow casters stay visible to secondary rays, including bounced skylight.
        for obj in scene.objects:
            if obj.type in {'MESH','CURVE','FONT'}:
                obj.visible_camera = '道路与绿地' in obj.name
        cam.data.type = 'ORTHO'
        cam.data.ortho_scale = 1536
        cam.location = (0, 0, 1800)
        cam.rotation_euler = (0, 0, 0)
        scene.render.resolution_x = scene.render.resolution_y = 4096
    elif len(lenses[mode]) == 4:
        x, y, height, upper = lenses[mode]
        cam.data.type = 'PANO'
        cam.data.panorama_type = 'EQUIRECTANGULAR'
        cam.data.latitude_max = upper
        cam.location = (x, y, height)
        cam.rotation_euler = (math.pi / 2, 0, 0)
        aerial = mode == 'sphere'
        scene.render.resolution_x = 8192 if aerial else 6144
        scene.render.resolution_y = round(scene.render.resolution_x*(upper+math.pi/2)/math.tau)
        scene.use_nodes = True
        scene.view_layers[0].use_pass_mist = True
        scene.world.mist_settings.start = 295 if aerial else 45
        scene.world.mist_settings.depth = 1550
        for node in scene.node_tree.nodes:
            if node.type == 'MATH' and node.operation == 'MULTIPLY':
                node.inputs[1].default_value = .976 if aerial else .17
    else:
        x, y, az, el, dist, tangent, *height = lenses[mode]
        # Keep high-contrast joints nearby and fade only the long sight lines.
        if mode not in ('top','view_campus') and not mode.startswith('door'):
            scene.use_nodes = True
            scene.view_layers[0].use_pass_mist = True
            scene.world.mist_settings.start = max(54,dist*.93)
            scene.world.mist_settings.depth = 1024
            for node in scene.node_tree.nodes:
                if node.type=='MATH' and node.operation=='MULTIPLY':
                    node.inputs[1].default_value = .47 if dist>100 else .27
        cam.data.type = 'PERSP'
        cam.data.lens = 16 / tangent
        # Height changes along the stepping roof should not introduce
        # perspective displacement into the plan registration view.
        if mode == 'view_northline':
            cam.data.type = 'ORTHO'
            cam.data.ortho_scale = 2 * dist * tangent
        offset = Vector((math.sin(az)*math.cos(el), -math.cos(az)*math.cos(el), math.sin(el)))
        cam.location = Vector((x,y,height[0] if height else 0)) + offset*dist
        cam.rotation_euler = (-offset).to_track_quat('-Z','Y').to_euler()
        if mode in ('view_labstreet', 'view_clinic', 'view_cybercourt', 'view_sciencecourt',
                     'view_engineering', 'view_librarysouth', 'view_automation', 'view_s2', 'view_dormstreet'):
            clear_sightline(cam.location, Vector((x, y, height[0])),
                            7.2 if mode == "view_automation" else 4.3)
        scene.render.resolution_x = 2240 if mode.startswith('view_') else 2560 if height else 4096
        scene.render.resolution_y = scene.render.resolution_x * 5 // 8
    # Keep the three 4K background plates at their full pixel dimensions.
    # Their grass/noise fields otherwise dominate the single-file HTML.
    scene.render.image_settings.quality = (83 if mode in ('overview', 'top', 'daylight') else
                                           91 if mode.startswith('view_lab') else 88)
    # Reserve device memory for large panoramas and daylight.
    if scene.cycles.device == 'GPU' and hasattr(scene.cycles, 'denoising_use_gpu'):
        scene.cycles.denoising_use_gpu = scene.render.resolution_x <= 2560
    scene.render.filepath = str(dst/(mode+'.jpg'))
    bpy.ops.render.render(write_still=True)
    if mode in portrait_views:
        # Extend the vertical sensor for the narrow desktop side panel.
        # Keep the optical centre and the horizontal field of view fixed.
        compact = mode in compact_portraits
        scene.render.resolution_x = 1120 if compact else 2240
        scene.render.resolution_y = 2000 if compact else 4000
        if cam.data.type == 'ORTHO':
            cam.data.ortho_scale *= 4000 / 1400
        else:
            cam.data.lens *= 1400 / 4000
        scene.render.image_settings.quality = 80 if compact else 90 if mode=='view_labwest' else 86
        scene.render.filepath = str(dst / (mode+'_tall.jpg'))
        bpy.ops.render.render(write_still=True)
