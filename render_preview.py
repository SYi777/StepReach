"""Render the generated MJCF from two useful inspection angles."""
from pathlib import Path
import mujoco
from PIL import Image

root=Path(__file__).resolve().parent
asset=root/"assets"
model=mujoco.MjModel.from_xml_path(str(asset/"shahe_campus.xml"))
data=mujoco.MjData(model)
mujoco.mj_forward(model,data)

def render(filename,lookat,distance,azimuth,elevation,width=1600,height=1000):
    cam=mujoco.MjvCamera()
    cam.type=mujoco.mjtCamera.mjCAMERA_FREE
    cam.lookat[:]=lookat
    cam.distance=distance
    cam.azimuth=azimuth
    cam.elevation=elevation
    with mujoco.Renderer(model,width=width,height=height) as renderer:
        renderer.update_scene(data,camera=cam)
        Image.fromarray(renderer.render()).save(asset/filename)

render("shahe_3d_preview.png",(0,-30,0),1350,108,-64)
render("shahe_3d_topdown.png",(0,8,0),1400,90,-90,width=1485,height=1171)
render("shahe_building_detail.png",(120,40,0),540,110,-47)
render("shahe_test_course_preview.png",(-40,-355,0),700,90,-76)
print("Rendered overview, building detail and terrain course previews")
