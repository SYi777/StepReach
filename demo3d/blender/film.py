"""Render the winter entrance dolly from the editable scene, with no audio.

blender -b BUPT-Shahe.blend -P film.py -- library.mp4
"""
import sys
from pathlib import Path
import bpy
from mathutils import Vector

scene = bpy.context.scene
target = Path(sys.argv[sys.argv.index('--')+1]).resolve()
camera = bpy.data.objects['Library']
scene.camera = camera
scene.render.filepath = str(target)
scene.render.image_settings.file_format = 'FFMPEG'
scene.render.ffmpeg.format = 'MPEG4'
scene.render.ffmpeg.codec = 'H264'
scene.render.ffmpeg.constant_rate_factor = 'HIGH'
scene.render.ffmpeg.audio_codec = 'NONE'
scene.render.use_file_extension = True
scene.render.resolution_percentage = 100
scene.render.resolution_x = 1920
scene.render.resolution_y = 1080
scene.render.fps = 24
scene.frame_start = 1
scene.frame_end = 120
scene.render.use_persistent_data = True
scene.cycles.samples = 12
scene.cycles.adaptive_threshold = .04
scene.cycles.seed = 41
try:
    cycles = bpy.context.preferences.addons['cycles'].preferences
    cycles.compute_device_type = 'OPTIX'
    cycles.get_devices()
    for d in cycles.devices:
        d.use = d.type == 'OPTIX'
    scene.cycles.device = 'GPU' if any(d.use for d in cycles.devices) else 'CPU'
except Exception:
    scene.cycles.device = 'CPU'
eye = camera.location.copy()
axis = camera.matrix_world.to_3x3()
side = axis @ Vector((1,0,0))
forward = axis @ Vector((0,0,-1))
for frame in range(1,121):
    t = (frame-1)/119
    s = (3-2*t)*t*t
    camera.location = eye + side*(s-.5)*4.9 + forward*(s-1)*1.65 + Vector((0,0,(1-s)*.55))
    look_at = eye + forward*22 + side*(s-.5)*.54
    camera.rotation_euler = (look_at-camera.location).to_track_quat('-Z','Y').to_euler()
    camera.keyframe_insert(data_path='location', frame=frame)
    camera.keyframe_insert(data_path='rotation_euler', frame=frame)
scene.frame_set(1)
bpy.ops.render.render(animation=True)
