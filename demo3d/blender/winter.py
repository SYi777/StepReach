"""Editable leafless courtyard planting for Blender 4.5, in metres.

Use add_winter_garden(uv, link) with the campus builder, or run this file
directly in an empty Blender scene to inspect just the planting collection.
"""
from math import cos, pi, sin
from random import Random

import bpy
from mathutils import Vector

GROUP = "09 · 冬季庭院 / Winter garden"


def _material(name, color, roughness=.78, bark=False):
    mat = bpy.data.materials.new(name)
    mat.diffuse_color = (*color, 1)
    mat.use_nodes = True
    nt = mat.node_tree
    bs = nt.nodes.get("Principled BSDF")
    bs.inputs["Base Color"].default_value = mat.diffuse_color
    bs.inputs["Roughness"].default_value = roughness
    if bark:
        tex = nt.nodes.new("ShaderNodeTexNoise")
        tex.location = (-640, 80)
        tex.inputs["Scale"].default_value = 42
        tex.inputs["Detail"].default_value = 3
        coords = nt.nodes.new("ShaderNodeTexCoord")
        coords.location = (-860, 80)
        nt.links.new(coords.outputs["Object"], tex.inputs["Vector"])
        relief = nt.nodes.new("ShaderNodeBump")
        relief.location = (-330, 80)
        relief.inputs["Strength"].default_value = .34
        relief.inputs["Distance"].default_value = .003
        nt.links.new(tex.outputs["Fac"], relief.inputs["Height"])
        nt.links.new(relief.outputs["Normal"], bs.inputs["Normal"])
    return mat


def add_winter_garden(uv, link):
    """Add separate, movable plant specimens without modifying the camera."""
    rng = Random(8733)
    rand = rng.uniform
    bark = _material("国槐 · 冬季树皮", (.075, .049, .032), bark=True)
    wood = _material("灌木 · 褐枝", (.095, .049, .027))
    pods = _material("枝梢 · 残果", (.046, .026, .014))
    objects = []
    up = Vector((0, 0, 1))

    def plant(name, u, v, mat, angle=0, vertical_scale=1):
        curve = bpy.data.curves.new(name, "CURVE")
        curve.dimensions = "3D"
        curve.bevel_depth = 1
        curve.bevel_resolution = 1
        curve.use_fill_caps = True
        curve.materials.append(mat)
        curve.materials.append(pods)
        obj = link(name, curve, GROUP)
        obj.location = uv(u, v, 0)
        obj.rotation_euler.z = angle
        obj.scale.z = vertical_scale
        objects.append(obj)

        def branch(points, r, end, fruit=False):
            line = curve.splines.new("POLY")
            line.points.add(len(points) - 1)
            line.material_index = int(fruit)
            for i, (point, pos) in enumerate(zip(line.points, points)):
                point.co = (*uv(*pos), 1)
                point.radius = r + (end-r) * i / (len(points)-1)

        return branch

    def side(direction):
        return Vector((-direction.y, direction.x, 0)).normalized()

    def grow(branch, root, axis, radius, depth):
        # Independently taper each leader. Shorter laterals alternate along
        # the stem and turn towards the sky at their tips.
        length = axis.length
        direction = axis.normalized()
        cross = side(direction)
        curve = [root]
        n = 7 if depth else 4
        for i in range(n):
            twist = cross*rand(-.2, .2) + up*(.065*i + rand(-.09, .09))
            curve.append(curve[-1] + (direction+twist).normalized()*(length/n))
        branch(curve, radius, max(.0018, radius*.12))
        if depth:
            for j in range(2, n):
                d = direction*rand(.42, .98) + up*rand(.05, .62)
                d += cross*rand(.26, .91)*(-1 if j % 2 else 1)
                k = rand(.34, .65)*(1-.45*j/n)
                grow(branch, curve[j], d.normalized()*length*k,
                     max(.0026, radius*rand(.28, .49)), depth-1)
        elif rng.random() < .25:
            # A few dark hanging seed pods break the uniform twig silhouette.
            tip = curve[-1]
            bottom = tip - up*rand(.06, .18)
            branch([tip, bottom], .0014, .001)
            branch([bottom, bottom-up*.018, bottom-up*.043], .009, .012, True)

    tree = plant("庭院 · 落叶乔木", 332.63, 166.41, bark, .645, .81)
    trunk = [Vector(p) for p in (
        (0, 0, -.04), (-.04, .06, .78), (-.09, .04, 1.55),
        (-.2, .11, 2.14), (-.34, .18, 2.65), (-.29, .27, 3.18),
        (-.38, .21, 3.77), (-.43, .32, 4.48))]
    tree(trunk, .155, .049)
    # The forward scaffold frames the upper left. Keep the residual canopy
    # behind the trunk instead of spreading across the library lettering.
    for index, dx, dy, dz, r in (
        (3, -.72, 3.07, 1.05, .055), (4, .25, 3.04, 1.45, .049),
        (5, -1.02, 2.45, 1.99, .043), (6, .33, 2.31, 2.32, .034),
        (4, 2.36, -.34, 2.78, .051), (5, .33, -2.35, 2.36, .051),
        (5, -2.01, -.52, 2.8, .048), (7, .22, .24, 2.72, .039)):
        grow(tree, trunk[index], Vector((dx, dy, dz)), r, 2)

    for index, dx, dy, dz in ((3, -.62, 2.97, 1.21), (4, -.1, 2.55, 2.82),
                              (5, -1.37, 1.94, 2.15), (6, -.86, 2.65, 1.52)):
        grow(tree, trunk[index], Vector((dx, dy, dz)), .026, 2)

    # Multi-stem shrubs outside the sweep of the stair. Leave the central
    # paving and the southern edge of the outer handrail clear.
    for i, (u, v, height) in enumerate((
        (320.45, 156.42, 5.18), (320.91, 155.14, 4.13),
        (321.47, 154.61, 3.08), (322.02, 153.77, 2.58), (322.87, 153.11, 1.94)
    )):
        shrub = plant(f"庭院 · 丛生花木 {i+1:02d}", u + 1, v - 2.8, wood)
        for j in range(58):
            a = j*2.4 + rand(-.25, .25)
            spread = rand(.16, .42)
            root = Vector((.23*cos(a), .23*sin(a), .012))
            axis = Vector((spread*cos(a), spread*sin(a), 1))*height*rand(.48, 1.02)
            grow(shrub, root, axis, rand(.014, .029), 1)

    # Boxwood: sprays of individually folded leaves, not a clipped solid.
    # One mesh shares all four leaf materials to keep the Outliner small.
    hedge_uv, angle = (323.74, 154.33), -.746
    hedge = plant("庭院 · 绿篱枝干", *hedge_uv, wood, angle)
    verts, faces, tints = [], [], []
    palette = [(.049, .062, .012), (.074, .097, .018),
               (.122, .142, .024), (.178, .172, .036)]
    for i in range(760):
        x = rand(-2.48, 2.47)
        y = -.26*x + rand(-.24, .24)
        height = rand(.44, .62) + .024*sin(x*7)
        start = Vector((x, y, .016))
        end = start + Vector((rand(-.15, .15), rand(-.11, .11), height))
        hedge([start, start.lerp(end, .6)+Vector((.036, 0, .017)), end], .008, .0018)
        for j in range(20):
            a = j*2.4 + x*8
            offset = Vector((cos(a), sin(a), rand(-.32, .92)))
            base = start.lerp(end, .04+.96*(j/19)**.72)
            tip = base + offset*rand(.061, .103)
            middle = base.lerp(tip, .54)
            wing = side(offset)*rand(.017, .029)
            ridge = middle + up*rand(.005, .014)
            k = len(verts)
            verts.extend(uv(*p) for p in (base, middle+wing, tip, middle-wing, ridge))
            faces.extend([(k, k+4, k+1), (k+1, k+4, k+2),
                          (k+2, k+4, k+3), (k+3, k+4, k)])
            tints.extend([int(rand(0, 2.2) + 1.65*j/19)]*4)

    leaves = bpy.data.meshes.new("黄杨 · 冬叶")
    leaves.from_pydata(verts, [], faces)
    for i, rgb in enumerate(palette):
        leaves.materials.append(_material(f"黄杨叶色 {i+1}", rgb, .57))
    leaves.polygons.foreach_set("material_index", tints)
    leaves.update()
    obj = link("庭院 · 黄杨绿篱", leaves, GROUP)
    obj.location = uv(*hedge_uv, 0)
    obj.rotation_euler.z = angle
    objects.append(obj)
    return objects


if __name__ == "__main__":
    group = bpy.data.collections.new(GROUP)
    bpy.context.scene.collection.children.link(group)

    def _link(name, data, _group):
        obj = bpy.data.objects.new(name, data)
        group.objects.link(obj)
        return obj

    add_winter_garden(lambda u, v, h: Vector((u, v, h)), _link)
