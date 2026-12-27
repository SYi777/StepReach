"""Render selected camera bookmarks from the packed Shahe file in Cycles.

blender -b BUPT-Shahe.blend -P render.py -- OUTPUT_DIR [percentage samples Camera...]
"""
import sys
from pathlib import Path
import bpy

args = sys.argv[sys.argv.index('--') + 1:]
dst = Path(args[0]).resolve()
dst.mkdir(exist_ok=True, parents=True)
scene = bpy.context.scene
scene.render.resolution_percentage = int(args[1]) if len(args) > 1 else 100
scene.cycles.samples = int(args[2]) if len(args)>2 else 48
try:
    cycles = bpy.context.preferences.addons['cycles'].preferences
    cycles.compute_device_type = 'OPTIX'
    cycles.get_devices()
    for device in cycles.devices:
        device.use = device.type == 'OPTIX'
    scene.cycles.device = 'GPU' if any(d.use for d in cycles.devices) else 'CPU'
except Exception:
    scene.cycles.device = 'CPU'

# Keep the full-quality denoiser on the rendering device for the 2K gallery.
if scene.cycles.device == 'GPU' and hasattr(scene.cycles, 'denoising_use_gpu'):
    scene.cycles.denoising_use_gpu = True
views = args[3:] or ['Library','Drum','Gate1','Residence','Athletics','Campus']
scene.render.use_persistent_data = True
sun=next(o for o in scene.objects if o.type=='LIGHT' and o.data.type=='SUN')
sun_power, sun_color = sun.data.energy, tuple(sun.data.color)
sky=scene.world.node_tree.nodes.get('Background').inputs['Strength']
ambient, look = sky.default_value, scene.view_settings.look
for name in sorted(views, key=lambda key: key != 'Library'):
    scene.camera = next(c for c in scene.objects
                        if c.type=='CAMERA' and c.name.split(' · ')[0]==name)
    if name != 'Library':
        from mathutils import Vector
        sun.data.energy, sun.data.color = sun_power, sun_color
        sky.default_value, scene.view_settings.look = ambient, look
        scene.world.mist_settings.start, scene.world.mist_settings.depth = 65,1450
        sun.location=Vector((114,-70,119)) if name!='Gate6' else Vector((-35,125,109))
        sun.rotation_euler=(-sun.location).to_track_quat('-Z','Y').to_euler()
        scene.view_settings.exposure=.57 if name.startswith('Gate') else .1
        if name in {'Campus','Roofs','Athletics','SouthGate','Lakes','Lakeside','Laboratory','Residence'}:
            sun.location = Vector((127, -51, 86))
            sun.rotation_euler = (-sun.location).to_track_quat('-Z','Y').to_euler()
            sun.data.energy = 5.8
            sun.data.color = (1, .87, .71)
            scene.world.node_tree.nodes.get('Background').inputs['Strength'].default_value = 1.24
            scene.view_settings.exposure = -.19
            scene.view_settings.look = 'AgX - Medium High Contrast'
            scene.world.mist_settings.start = 190
            scene.world.mist_settings.depth = 2300
        # Remove the snow layer for the green-season overview presets.
        for mat in bpy.data.materials:
            if 'forecourt' in mat.name:
                for nd in mat.node_tree.nodes:
                    if nd.type=='MAP_RANGE':
                        nd.inputs[3].default_value=-1
                        nd.inputs[4].default_value=-1
    scene.render.filepath = str(dst/(name+'.png'))
    scene.render.image_settings.file_format='PNG'
    bpy.ops.render.render(write_still=True)
    scene.render.image_settings.file_format='JPEG'
    scene.render.image_settings.quality=94
    bpy.data.images['Render Result'].save_render(str(dst/(name+'.jpg')),scene=scene)
