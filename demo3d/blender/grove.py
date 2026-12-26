"""Detailed shared tree meshes for the existing Shahe Blender planting.

Only the source meshes of the three deciduous species are exchanged. The
importer's object matrices (including anisotropic scale and yaw) remain intact.
"""
from math import cos, pi, sin
from random import Random

import bpy
from mathutils import Vector

# Canopy radius, then shaded and sunlit leaf pigments in scene-linear RGB.
SPECIES = {
    "Shahe · street trees": (.38, (.044, .10, .022), (.21, .31, .064)),
    "Shahe · poplars": (.285, (.031, .092, .032), (.132, .266, .081)),
    "Shahe · golden foliage": (.39, (.097, .121, .018), (.383, .36, .051)),
}
UP = Vector((0, 0, 1))


def _tissue(name, foliage):
    """A shared attribute carries the pigmentation of each leaf and bark ring."""
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()

    def node(kind, x, y):
        n = nt.nodes.new("ShaderNode"+kind)
        n.location = (x, y)
        return n

    wire = nt.links.new
    output = node("OutputMaterial", 520, 80)
    pigment = node("VertexColor", -710, 120)
    pigment.layer_name = "Pigment"
    bs = node("BsdfPrincipled", -110, 110)
    wire(pigment.outputs["Color"], bs.inputs["Base Color"])
    bs.inputs["Roughness"].default_value = .64 if foliage else .88
    bs.inputs["Specular IOR Level"].default_value = .21
    if foliage:
        # Real, double-sided folded blades, with a small contribution from
        # light transmitted through the blade. No alpha cards or texture atlas.
        trans = node("BsdfTranslucent", -110, 380)
        wire(pigment.outputs["Color"], trans.inputs["Color"])
        mix = node("MixShader", 240, 110)
        mix.inputs[0].default_value = .34
        wire(bs.outputs[0], mix.inputs[1])
        wire(trans.outputs[0], mix.inputs[2])
        wire(mix.outputs[0], output.inputs[0])
    else:
        tex = node("TexCoord", -1130, -140)
        stretch = node("VectorMath", -930, -140)
        stretch.operation = "MULTIPLY"
        stretch.inputs[1].default_value = (1, .15, 1)
        wire(tex.outputs["Object"], stretch.inputs[0])
        ridges = node("TexNoise", -710, -140)
        ridges.inputs["Scale"].default_value = 244
        ridges.inputs["Detail"].default_value = 3
        wire(stretch.outputs[0], ridges.inputs["Vector"])
        bump = node("Bump", -410, -140)
        bump.inputs["Strength"].default_value = .38
        bump.inputs["Distance"].default_value = .0035
        wire(ridges.outputs["Fac"], bump.inputs["Height"])
        wire(bump.outputs["Normal"], bs.inputs["Normal"])
        wire(bs.outputs[0], output.inputs[0])
    return mat


def _specimen(kind, original, variant, bark, leaf):
    width, dark, light = SPECIES[kind]
    upright = width < .3
    rng = Random(1099 + list(SPECIES).index(kind)*29 + variant*7)
    between = rng.uniform
    points, faces, colors, slots = [], [], [], []

    def vertex(p, color, level=1):
        points.append(p)
        colors.extend((*[c * level for c in color], 1.0))

    def face(vertices, index=0):
        faces.append(vertices)
        slots.append(index)

    def branch(path, radii, segments, trunk=False):
        # Transport one radial axis along the whole bough, with no breaks at
        # elbows. A short transition band gives the limewash an uneven top edge.
        ribs = [between(.86, 1.15) for _ in range(segments)]
        axis = (path[1]-path[0]).orthogonal().normalized()
        for i, (p, r) in enumerate(zip(path, radii)):
            tangent = (path[min(i+1, len(path)-1)] - path[max(0, i-1)]).normalized()
            normal = tangent.cross(axis).normalized()
            axis = normal.cross(tangent)
            offset = len(points)
            tint = (.53, .49, .397) if trunk and i < 3 else (.084, .051, .031)
            for k in range(segments):
                a = 2*pi*k/segments
                v = p + (axis*cos(a)+normal*sin(a))*r*ribs[k]
                if trunk and i == 0:
                    v.z = 0
                elif trunk and i in (2, 3):
                    v.z += .012*(ribs[k]-1)
                vertex(v, tint, ribs[k]*between(.76, 1.17))
                if i:
                    a0, a1 = offset+k, offset+(k+1)%segments
                    face((a0-segments, a1-segments, a1, a0))

    def tuft(base, tip, hue):
        branch([base, tip], [.0019, .00046], 3)
        tangent = (tip-base).normalized()
        side = tangent.orthogonal().normalized()
        edge = tangent.cross(side)
        spin = between(0, 2*pi)
        for i in range(18):
            # Alternate leaves around a flexible terminal shoot. A twisted
            # diagonal across the blade catches light at different angles.
            t = (i+1)/18
            yaw = spin + 2.4*i
            radial = cos(yaw)*side + sin(yaw)*edge
            base_pt = base.lerp(tip, t)
            axis = (radial + tangent*between(.15, 1.17) - UP*between(.1, .7)).normalized()
            length = between(.026, .051) * (.8 if upright else 1)
            wing = axis.cross(UP + side*between(-.5, .5)).normalized()*length*between(.22, .415)
            mid = base_pt+axis*(.47*length)
            end = base_pt+axis*length-UP*length*between(.02, .21)
            hue_shift = min(1, max(0, hue+between(-.27, .27)))
            tint = [a+(b-a)*hue_shift for a, b in zip(dark, light)]
            k = len(points)
            vertex(base_pt, tint, .71)
            vertex(mid-wing, tint, .92)
            vertex(end, tint, 1.12)
            vertex(mid+wing, tint, 1.03)
            face((k, k+1, k+2, k+3), 1)

    # Generate trunk, scaffold limbs, subsidiary forks and terminal sprays
    # in a right-handed Z-up frame. Each specimen has its own branching habit.
    wash = between(.12, .17)
    heights = (0, .038, wash, wash+.002, .24, .31, .39, .47, .55, .63, .72, .81, .87)
    stem = [Vector((sin(z*9)*.012, sin(z*13)*.007, z)) for z in heights]
    branch(stem, (.032, .022, .018, .018, .017, .016, .014, .013, .011, .009, .007, .005, .002), 10, True)
    for j in range(12):
        level = j/11
        start = stem[5+int(level*6)]
        azimuth = j*2.39996 + between(-.35, .35)
        radial = Vector((cos(azimuth), sin(azimuth), 0))
        tangent = UP.cross(radial)
        spread = width*between(.47, .73)*(1-.54*level**3)
        lift = (.49+.4*level if upright else .48+.39*level) + between(-.035, .035)
        tip = radial*spread+UP*lift
        limb = [start, start.lerp(tip, .34)+tangent*between(-.033, .033),
                start.lerp(tip, .66)-UP*.047, tip]
        branch(limb, (.010, .007, .005, .0026), 5)
        for h in range(4):
            side = 1 if h%2 else -1
            anchor = limb[2].lerp(tip, .1+.29*h)
            offset = (tangent*side*between(.13, .45)+radial*between(-.22, .31))*width
            fork = anchor + offset + UP*between(.035, .146)
            elbow = anchor.lerp(fork, .49)+radial*between(-.031, .031)
            branch([anchor, elbow, fork], (.0041, .0027, .0015), 4)
            hue = .25 + (fork.z-.4)*.85 + between(-.21, .21)
            for q in range(4):
                launch = elbow.lerp(fork, q/3)
                a = q*pi*.5+between(-.36, .36)
                extent = width*between(.14, .31)
                spray = launch+Vector((cos(a)*extent, sin(a)*extent, between(-.035, .096)))
                tuft(launch, spray, hue+between(-.09, .09))

    # Fit the old local extents, including its precise ground level and top.
    # The existing objects carry the Three.js Y-up to Blender Z-up rotation.
    source_y = [v.co.y for v in original.vertices]
    ground = min(source_y)
    height = max(source_y)-ground
    top = max(p.z for p in points)
    sx = max(abs(v.co.x) for v in original.vertices)/max(abs(p.x) for p in points)
    sy = max(abs(v.co.z) for v in original.vertices)/max(abs(p.y) for p in points)
    vertices = [(p.x*sx, ground + p.z*height/top, -p.y*sy) for p in points]
    mesh = bpy.data.meshes.new(f"{kind} · canopy {variant+1}")
    mesh.from_pydata(vertices, [], faces)
    mesh.materials.append(bark)
    mesh.materials.append(leaf)
    mesh.polygons.foreach_set("material_index", slots)
    mesh.polygons.foreach_set("use_smooth", [i == 0 for i in slots])
    attr = mesh.color_attributes.new(name="Pigment", type="FLOAT_COLOR", domain="POINT")
    attr.data.foreach_set("color", colors)
    mesh.update()
    return mesh


def add_grove(scene, link):
    """Reuse exactly the existing objects, including collection and transforms."""
    groups = {key: [] for key in SPECIES}
    for obj in scene.objects:
        if obj.type == "MESH" and obj.data.name in groups and obj.name.partition(".")[0] == obj.data.name:
            groups[obj.data.name].append(obj)
    if not any(groups.values()):
        return 0
    bark = _tissue("行道树 · 树皮与涂白", False)
    leaf = _tissue("行道树 · 透光叶片", True)
    rng = Random(497)
    grove = []
    for kind, trees in groups.items():
        if not trees:
            continue
        prototypes = [_specimen(kind, trees[0].data, i, bark, leaf) for i in range(2)]
        grove.extend(prototypes)
        for obj in trees:
            obj.data = rng.choice(prototypes)
    # The outer woodland is normalized to radius one in the browser. Fit the
    # same crown models back into those bounds without duplicating leaf meshes.
    extents = {m: (max(abs(v.co.x) for v in m.vertices),
                   max(v.co.y for v in m.vertices)-min(v.co.y for v in m.vertices),
                   max(abs(v.co.z) for v in m.vertices)) for m in grove}
    for obj in scene.objects:
        if obj.type == 'MESH' and obj.name.startswith("Shahe · 校外林带"):
            obj.data = rng.choice(grove)
            radius_x, height, radius_z = extents[obj.data]
            obj.scale.x /= radius_x
            obj.scale.y /= height
            obj.scale.z /= radius_z
    return sum(map(len, groups.values()))
