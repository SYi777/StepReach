"""Render the teaching frontages, low bridge and courtyard, without audio.

blender -b BUPT-Shahe.blend -P teaching_walk.py -- Shahe-Teaching.mp4
"""
import sys
from math import cos, pi, sin
from pathlib import Path

import bpy
from mathutils import Vector


def local(u, v, height):
    return Vector((cos(.33) * u - sin(.33) * v, sin(.33) * u + cos(.33) * v, height))


def framing(frame):
    # Separate cuts at 3.5 and 7 seconds. Approach along the open court
    # instead of moving through the walls to reach the low viewpoint.
    if frame <= 84:
        t = (frame - 1) / 83
        q = t * t * (3 - 2 * t)
        eye = local(205 - 48 * q, 25 - 89 * q, 313 - 83 * q)
        return eye, local(205 - 32 * q, 26, 6), 46
    if frame <= 168:
        t = (frame - 85) / 83
        q = t * t * (3 - 2 * t)
        eye = local(94 - 7 * q, 15 - 12 * q, 61 - 33 * q)
        return eye, local(89, 24.4, 4.7), 39
    t = (frame - 169) / 119
    q = .5 * t + .5 * t * t * (3 - 2 * t)
    v = .2 + 32 * q
    eye = local(88.7 - .78 * q, v, 1.81 + .33 * (1 - q))
    return eye, local(88.25, v + 14, 4.88 - 2.98 * q + 1.18 * sin(t * pi)), 30


scene = bpy.context.scene
target = Path(sys.argv[sys.argv.index('--') + 1]).resolve()
target.parent.mkdir(exist_ok=True, parents=True)
camera = bpy.data.objects.new('Teaching Walk', bpy.data.cameras.new('Teaching Walk'))
scene.collection.objects.link(camera)
scene.camera = camera
camera.data.clip_start = .08
camera.data.clip_end = 4800
camera.data.sensor_fit = 'VERTICAL'
camera.data.sensor_height = 32
scene.render.resolution_percentage = 100
scene.render.resolution_x, scene.render.resolution_y = 1920, 1080
scene.render.fps = 24
scene.render.use_persistent_data = True
scene.use_nodes = False
scene.cycles.samples = 12
scene.cycles.adaptive_threshold = .035
scene.cycles.seed = 58
scene.cycles.max_bounces = 3
scene.cycles.transparent_max_bounces = 8
scene.cycles.use_auto_tile = False
try:
    cycles = bpy.context.preferences.addons['cycles'].preferences
    cycles.compute_device_type = 'OPTIX'
    cycles.get_devices()
    for device in cycles.devices:
        device.use = device.type == 'OPTIX'
    scene.cycles.device = 'GPU' if any(d.use for d in cycles.devices) else 'CPU'
except Exception:
    scene.cycles.device = 'CPU'
scene.cycles.denoising_use_gpu = scene.cycles.device == 'GPU'

for obj in scene.objects:
    if any(c.name.startswith('08') for c in obj.users_collection):
        obj.hide_render = True
for mat in bpy.data.materials:
    if 'forecourt' in mat.name:
        for node in mat.node_tree.nodes:
            if node.type == 'MAP_RANGE':
                node.inputs[3].default_value = node.inputs[4].default_value = -1
sun = next(o for o in scene.objects if o.type == 'LIGHT' and o.data.type == 'SUN')
sun.data.angle = .046
sun.data.color = (1, .91, .82)
sun.data.energy = 4.2
sun.location = local(-12, -90, 145)
sun.rotation_euler = (-sun.location).to_track_quat('-Z', 'Y').to_euler()
scene.world.node_tree.nodes.get('Background').inputs['Strength'].default_value = 1.55
scene.view_settings.view_transform = 'AgX'
scene.view_settings.look = 'AgX - Medium High Contrast'
scene.view_settings.exposure = .46
scene.frame_start, scene.frame_end = 1, 288
for frame in range(scene.frame_start, scene.frame_end + 1):
    eye, aim, lens = framing(frame)
    camera.location = eye
    camera.rotation_euler = (aim - eye).to_track_quat('-Z', 'Y').to_euler()
    camera.data.lens = lens
    camera.keyframe_insert(data_path='location', frame=frame)
    camera.keyframe_insert(data_path='rotation_euler', frame=frame)
    camera.data.keyframe_insert(data_path='lens', frame=frame)

scene.frame_set(1)
scene.render.filepath = str(target)
scene.render.image_settings.file_format = 'FFMPEG'
scene.render.ffmpeg.format = 'MPEG4'
scene.render.ffmpeg.codec = 'H264'
scene.render.ffmpeg.constant_rate_factor = 'HIGH'
scene.render.ffmpeg.audio_codec = 'NONE'
bpy.ops.render.render(animation=True)
