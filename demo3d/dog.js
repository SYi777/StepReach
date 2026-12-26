/**
 * StepReach courier, +X forward, +Y up. Approximate Go2-W proportions from
 * https://www.unitree.com/go2-w/ (70 × 43 × 50 cm, 7-inch pneumatic tyres).
 * Independent procedural geometry, not a CAD model or control parameters.
 * The insulated case, mounts and fleet markings are project additions.
 * Rigid parts are drawn in mm, then baked into indexed meshes in metres.
 */
function createDog(THREE, color, id) {
  const T = THREE, PI = Math.PI, TAU = 2 * PI, sides = [-1, 1];
  const number = String(id == null ? '1' : id).match(/\d+$/);
  const code = number ? number[0].padStart(2, '0') : String(id).slice(-3);
  const paint = new T.Color(color == null ? 0x14aec1 : color);
  const phase = (Number(code) || 0) * 1.67;
  const R = 7 * 25.4 / 2000, TRACK = 0.183;
  const HIP = 0.189, UPPER = 0.211, LOWER = 0.217, HEIGHT = 0.425;
  const thighZ = 0.120, calfZ = 0.129, BOX = -15;
  const white = 0xe1e5e7, pearl = 0xb4bcc2, silver = 0x929aa1;
  const gun = 0x414851, trim = 0x2b3036, black = 0x161a20, ink = 0x090d12;

  // Bake local transforms and vertex colours into one indexed mesh per finish
  // per rigid link. The four legs then share the same three sets of geometries.
  function batch(parent, material) {
    const pos = [],
      nor = [],
      rgb = [],
      idx = [];
    const pt = new T.Vector3(),
      c = new T.Color(),
      q = new T.Quaternion();
    const ang = new T.Euler();
    function put(g, col, x, y, z, rx = 0, ry = 0, rz = 0) {
      const base = pos.length / 3;
      q.setFromEuler(ang.set(rx, ry, rz, 'ZYX'));
      c.set(col);
      const a = g.attributes;
      for (let i = 0; i < a.position.count; ++i) {
        pt.fromBufferAttribute(a.position, i).applyQuaternion(q);
        pos.push((pt.x + x) / 1000, (pt.y + y) / 1000, (pt.z + z) / 1000);
        pt.fromBufferAttribute(a.normal, i).applyQuaternion(q);
        nor.push(pt.x, pt.y, pt.z);
        if (material.vertexColors) rgb.push(c.r, c.g, c.b);
      }
      if (g.index) {
        for (let i = 0; i < g.index.count; ++i) idx.push(base + g.index.getX(i));
      } else {
        for (let i = 0; i < a.position.count; ++i) idx.push(base + i);
      }
      g.dispose();
    }
    function box(col, x, y, z, w, h, d, r = 0, rz = 0, ry = 0, rx = 0) {
      // A rounded cuboid with planar panels. Only the bevels get extra segments.
      const n = r > 0 ? (r >= 9 ? 5 : 3) : 1;
      const g = new T.BoxGeometry(w, h, d, n, n, n);
      if (r > 0) {
        r = Math.min(r, w * 0.499, h * 0.499, d * 0.499);
        const p = g.attributes.position,
          norm = g.attributes.normal;
        const dx = w / 2 - r,
          dy = h / 2 - r,
          dz = d / 2 - r;
        // Move every interior grid vertex to its nearest bevel boundary.
        // Each edge shares the exact same normal on adjoining panels.
        for (let i = 0; i < p.count; i++) {
          const x0 = p.getX(i),
            y0 = p.getY(i),
            z0 = p.getZ(i);
          const bx = Math.sign(x0) * dx,
            by = Math.sign(y0) * dy,
            bz = Math.sign(z0) * dz;
          pt.set(
            Math.sign(x0) * Math.round((Math.abs(x0) * n) / w - 0.5),
            Math.sign(y0) * Math.round((Math.abs(y0) * n) / h - 0.5),
            Math.sign(z0) * Math.round((Math.abs(z0) * n) / d - 0.5),
          ).normalize();
          p.setXYZ(i, bx + r * pt.x, by + r * pt.y, bz + r * pt.z);
          norm.setXYZ(i, pt.x, pt.y, pt.z);
        }
      }
      put(g, col, x, y, z, rx, ry, rz);
    }
    function cyl(col, x, y, z, r, d, axis = 'z', n = 24, top = r) {
      put(
        new T.CylinderGeometry(top, r, d, n),
        col,
        x,
        y,
        z,
        axis === 'z' ? PI / 2 : 0,
        0,
        axis === 'x' ? -PI / 2 : 0,
      );
    }
    function ring(col, x, y, z, r, t, axis = 'z', n = 28) {
      put(new T.TorusGeometry(r, t, 6, n), col, x, y, z, axis === 'y' ? PI / 2 : 0, axis === 'x' ? PI / 2 : 0);
    }
    // A series of bevelled sections lofted along X. Smooth normals continue
    // across the perimeter seam. End caps have their own flat normals.
    function loft(col, sections, exponent = 0.68, n = 24, x = 0, y = 0, z = 0, rz = 0) {
      const coords = [], tris = [];
      const f = v => Math.sign(v) * Math.pow(Math.abs(v), exponent);
      const end = (sections.length - 1) * n;
      sections.forEach(([px, cy, cz, ry, rz], j) => {
        for (let i = 0; i < n; i++) {
          const a = i * TAU / n;
          coords.push(px, cy + ry * f(Math.cos(a)), cz + rz * f(Math.sin(a)));
          if (j) {
            const b = (j - 1) * n, u = b + i, v = b + (i + 1) % n;
            tris.push(u, v, v + n, u, v + n, u + n);
          }
        }
      });
      for (const base of [0, end]) {
        const first = coords.length / 3;
        coords.push(...coords.slice(base * 3, (base + n) * 3));
        for (let i = 1; i < n - 1; i++) {
          const p = first + i;
          if (base) tris.push(first, p, p + 1);
          else tris.push(first, p + 1, p);
        }
      }
      const g = new T.BufferGeometry();
      g.setAttribute('position', new T.Float32BufferAttribute(coords, 3));
      g.setIndex(tris);
      g.computeVertexNormals();
      put(g, col, x, y, z, 0, 0, rz);
    }
    function hose(col, points, radius, n = 16) {
      const path = new T.CatmullRomCurve3(points.map(p => new T.Vector3(...p)));
      put(new T.TubeGeometry(path, n, radius, 8, false), col, 0, 0, 0);
    }
    function finish(name, shadow = true) {
      if (!idx.length) return;
      const g = new T.BufferGeometry();
      g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
      g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3));
      if (material.vertexColors) g.setAttribute('color', new T.Float32BufferAttribute(rgb, 3));
      g.setIndex(idx);
      const mesh = new T.Mesh(g, material);
      mesh.name = name;
      mesh.castShadow = shadow;
      mesh.receiveShadow = shadow;
      parent.add(mesh);
    }
    return { put, box, cyl, ring, loft, hose, finish };
  }

  function canvasTexture(w, h, paintTexture) {
    if (typeof document === 'undefined') return null;
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    paintTexture(ctx, w, h);
    const map = new T.CanvasTexture(canvas);
    map.colorSpace = T.SRGBColorSpace;
    map.anisotropy = 4;
    return map;
  }

  // The five vehicles share the expensive chassis and linkage meshes.
  // The small switchable displays and fleet colours stay per vehicle.
  function hardware() {
    const body = new T.Group(), locker = new T.Group();
    const thigh = new T.Group(), calf = new T.Group(), wheel = new T.Group();
    const mapDog = new T.Group(), mapCase = new T.Group();
    // A small, neutral outdoor reflection probe for machined metal and
    // polished optics. Shared across the portrait and campus render passes.
    const sky = canvasTexture(256, 128, (c, w, h) => {
      const gradient = c.createLinearGradient(0, 0, 0, h);
      for (const [u, shade] of [[0, '#8da9c9'], [.465, '#eff6ff'], [.51, '#829186'], [.535, '#5e6469'], [1, '#b0a899']]) {
        gradient.addColorStop(u, shade);
      }
      c.fillStyle = gradient;
      c.fillRect(0, 0, w, h);
      c.fillStyle = '#feffff';
      c.fillRect(32, 24, 34, 36);
      c.fillRect(171, 21, 8, 40);
      c.fillStyle = '#464e5a';
      for (let x = 0; x < w; x += 33) c.fillRect(x, 53 + Math.sin(x) * 6, 22, 16);
    });
    if (sky) sky.mapping = T.EquirectangularReflectionMapping;
    const finish = (roughness, metalness, reflection = 0) =>
      new T.MeshStandardMaterial({ vertexColors: true, roughness, metalness,
        envMap: reflection ? sky : null, envMapIntensity: reflection });
    const enamel = finish(.36, .24, .32), metal = finish(.31, .68, .73);
    const rubber = finish(.76, .025), lens = finish(.095, .58, .8);
    const shell = batch(body, enamel), alloy = batch(body, metal);
    const glass = batch(body, lens), lights = batch(body, new T.MeshBasicMaterial({ vertexColors: true }));

    // Continuous spine, high shoulder arches, battery belly and cooling fins.
    shell.loft(trim, [
      [-247, -3, 0, 31, 45], [-235, -3, 0, 51, 57], [-193, -3, 0, 55, 65],
      [-125, -6, 0, 58, 69], [-75, -9, 0, 59, 73], [88, -8, 0, 60, 73],
      [160, -3, 0, 55, 65], [224, -3, 0, 51, 62], [261, -4, 0, 36, 41]
    ], .57);
    shell.loft(pearl, [
      [-244, 18, 0, 25, 54], [-235, 19, 0, 36, 61], [-189, 20, 0, 39, 66],
      [-121, 21, 0, 42, 70], [-94, 12, 0, 52, 75], [-67, 8, 0, 57, 76],
      [69, 8, 0, 57, 76], [122, 17, 0, 47, 70], [186, 20, 0, 40, 66],
      [236, 20, 0, 34, 56], [247, 16, 0, 27, 48]
    ], .46);
    shell.box(black, 0, -57, 0, 221, 24, 140, 11);
    alloy.box(gun, 0, -67, 0, 195, 9, 120, 4);
    for (let i = -5; i <= 5; i++) alloy.box(trim, i * 15, -72, 0, 7, 2, 87);
    alloy.box(gun, 0, 66, 0, 304, 11, 87, 5);
    for (const s of sides) {
      shell.box(trim, -1, 1, 75 * s, 196, 76, 6, 3);
      shell.box(silver, -1, 1, 78 * s, 189, 68, 4, 2);
      shell.box(black, 45, -7, 80 * s, 68, 42, 4, 2);
      for (let i = 0; i < 9; i++) alloy.box(gun, 21 + i * 6, -7, 83 * s, 2.5, 35, 4, 0, -.28);
      for (const h of sides) {
        const x = h * HIP * 1000;
        // The axial joint attaches to a rounded lateral hip yoke.
        alloy.cyl(trim, x, 0, 68 * s, 49, 62, 'x', 36);
        alloy.cyl(black, x + 25 * h, 0, 68 * s, 47, 16, 'x', 36);
        alloy.cyl(silver, x + 34 * h, 0, 68 * s, 41, 4, 'x', 36);
        shell.cyl(gun, x + 37 * h, 0, 68 * s, 37, 4, 'x', 36);
        alloy.ring(black, x + 39 * h, 0, 68 * s, 31, 1.8, 'x');
        for (let i = 0; i < 6; i++) {
          const a = (i + .5) * TAU / 6;
          alloy.cyl(ink, x + 40 * h, 27 * Math.cos(a), s * (68 + 27 * Math.sin(a)), 2.35, 2, 'x', 6);
        }
        shell.cyl(silver, x, 0, s * 101, 49, 24, 'z', 36);
        alloy.cyl(black, x, 0, s * 111, 46, 12, 'z', 36);
        alloy.cyl(black, h * 83, 22, s * 81, 3, 3, 'z', 6);
        alloy.cyl(black, h * 83, -20, s * 81, 3, 3, 'z', 6);
      }
      alloy.box(black, 0, 63, 46 * s, 273, 13, 15, 5);
      alloy.cyl(silver, 0, 69, 46 * s, 4, 271, 'x', 12);
      shell.box(black, -224, 18, s * 22, 19, 42, 15, 5);
      lights.box(0xff4936, -248, 14, s * 32, 5, 10, 19, 2);
    }
    shell.box(black, -245, -5, 0, 9, 57, 49, 4);
    for (let k = -3; k <= 3; k++) alloy.box(gun, -250, k * 6 - 4, 0, 3, 2, 40);
    alloy.cyl(trim, -249, -33, 0, 11, 9, 'x');
    alloy.cyl(ink, -254, -33, 0, 8, 3, 'x');
    for (const s of sides) alloy.cyl(0xe9b864, -256, -33, s * 3.6, 2, 3, 'x', 10);

    // Go2-W nose: single wide-angle camera in a tapered black visor,
    // arced brow, white lamp and a downward-canted panoramic range sensor.
    shell.loft(pearl, [
      [190, 20, 0, 28, 42], [229, 22, 0, 41, 48], [255, 23, 0, 46, 52],
      [276, 17, 0, 56, 53], [288, 13, 0, 60, 52], [299, 11, 0, 61, 50], [302, 11, 0, 60, 49]
    ], .70, 40);
    shell.loft(gun, [
      [302, 11, 0, 60, 49], [305, 11, 0, 60, 49], [314, 11, 0, 58, 47], [323, 11, 0, 54, 43],
      [326, 12, 0, 51, 41]
    ], .70, 40);
    glass.loft(ink, [
      [326, 12, 0, 51, 41], [333, 14, 0, 46, 37], [339, 16, 0, 40, 29], [340, 16, 0, 36, 24]
    ], .70, 40);
    alloy.cyl(black, 341, 27, 0, 16, 4, 'x', 36);
    alloy.ring(silver, 343, 27, 0, 14.5, .8, 'x', 36);
    alloy.cyl(ink, 344, 27, 0, 11, 3, 'x', 32);
    glass.put(new T.SphereGeometry(9.5, 24, 16).scale(.49, 1, 1), 0x17375a, 343, 27, 0);
    lights.cyl(0xd3f2ff, 347.5, 30, -3, 1.25, .6, 'x', 12);
    alloy.box(silver, 340.5, -6, 0, 3, 11, 37, 1.4);
    lights.box(0xe8f7ff, 342.4, -6, 0, 2.2, 7, 33, .9);
    for (const s of sides) {
      shell.box(trim, 270, 27, 52 * s, 40, 13, 4, 2, -.14);
      for (let i = -3; i <= 3; i++) alloy.cyl(ink, 270 + i * 4, 27 - i * .56, 54 * s, 1.3, 2, 'z', 8);
    }
    alloy.loft(black, [[-38,0,0,30,30],[-17,0,0,43,43],[-4,0,0,43,43],[0,0,0,39,39]],
      1, 40, 317, -45, 0, -.99);
    glass.loft(0x102336, [[0,0,0,40,40],[9,0,0,40,40],[21,0,0,35,35],[30,0,0,24,24],[35,0,0,11,11],[36,0,0,2,2]],
      1, 40, 317, -45, 0, -.99);
    alloy.loft(gun, [[-4,0,0,44,44],[-1,0,0,45,45],[2,0,0,43,43]],
      1, 40, 317, -45, 0, -.99);
    shell.finish('Cast spine, battery and nose');
    alloy.finish('Transverse actuators, vents and hardware');
    glass.finish('Wide-angle camera and inclined lidar');
    lights.finish('Front light and rear markers', false);

    // Each link starts at its proximal pivot. The thigh is moulded over
    // the hip gearbox, with a sloped return and a recessed black knee.
    const arm = batch(thigh, enamel), caps = batch(thigh, metal);
    const a = UPPER * 1000, b = LOWER * 1000;
    arm.loft(pearl, [
      [-49,0,9,13,12],[-40,0,10,34,22],[-20,0,10,47,28],[0,0,10,51,29],
      [32,1,9,49,28],[59,4,8,43,26],[104,7,6,36,24],[142,8,5,29,21],
      [190,6,3,24,18],[213,2,3,23,17],[227,1,3,17,14]
    ], .72);
    arm.loft(trim, [
      [53,-32,1,7,14],[66,-32,1,8,15],[105,-26,0,7,15],[161,-21,1,7,14],
      [190,-17,1,10,17],[211,-10,1,14,16]
    ], .78, 16);
    arm.cyl(pearl, 0, 0, 29, 48.5, 15, 'z', 40);
    caps.cyl(silver, 0, 0, 36, 46, 6, 'z', 40);
    caps.ring(gun, 0, 0, 39, 43, 1.2, 'z', 40);
    arm.cyl(pearl, 0, 0, 39, 41, 5, 'z', 40, 39);
    caps.cyl(gun, 0, 0, 41, 28, 2.5, 'z', 32);
    caps.cyl(trim, 0, 0, 42.5, 24, 2, 'z', 32);
    caps.cyl(black, 0, 0, 43.5, 15, 1.5, 'z', 32);
    caps.cyl(silver, 0, 0, 44.5, 6, 2, 'z', 6);
    for (let i = 0; i < 6; i++) {
      const t = i * TAU / 6, x = 34 * Math.cos(t), y = 34 * Math.sin(t);
      caps.cyl(gun, x, y, 41.5, 3.4, 1.75, 'z', 12);
      caps.cyl(black, x, y, 42.5, 1.9, 1, 'z', 6);
    }
    arm.box(gun, 103, 5, 31, 53, 14, 3, 1.3, 0, .094);
    for (let i = 0; i < 4; i++) caps.box(silver, 86 + 6 * i, 5, 34 - .55 * i, 2, 10, 2, 0, -.4, .1);
    arm.cyl(trim, a, 0, 0, 30, 49, 'z', 32);
    caps.cyl(black, a, 0, 24, 29, 10, 'z', 32);
    caps.cyl(gun, a, 0, 29, 25, 4, 'z', 32);
    caps.ring(silver, a, 0, 31, 22, 1, 'z');
    caps.cyl(trim, a, 0, 31.5, 20, 2, 'z', 32);
    caps.cyl(ink, a, 0, 33, 10, 2, 'z', 20);
    caps.cyl(gun, a, 0, 34, 6, 1.5, 'z', 6);
    arm.finish('Tapered magnesium thigh');
    caps.finish('Hip and knee drive covers');

    // Offset the shin inboard at the knee, then sweep outward to the
    // hub motor on the inside of the tyre. The loom follows the casting.
    const strut = batch(calf, enamel), bracket = batch(calf, metal);
    strut.loft(trim, [
      [-18,0,-25,12,10],[0,0,-24,25,15],[24,3,-24,25,14],
      [44,7,-20,20,15],[75,10,-14,16,13],[105,11,-9,14,12],
      [140,8,-5,12,11],[184,3,-1,11,10],[216,0,0,15,11],[229,0,0,8,7]
    ], .60, 20);
    strut.cyl(black, 0, 0, -29, 27, 24, 'z', 28);
    bracket.cyl(gun, 0, 0, -41, 23, 4, 'z', 28);
    bracket.cyl(black, 0, 0, -44, 13, 3);
    bracket.loft(gun, [[24,3,-8,14,1],[43,7,-4,12,2],[83,10,1,9,1.5],[135,8,6,6,1.5],[183,3,10,4,1]],
      .55, 12);
    strut.hose(ink, [[7, -19, -17], [39, -21, -14], [92, -11, -6],
      [142, -8, -3], [179, -10, 1], [210, -14, 1]], 3.1);
    bracket.box(silver, 94, -10, -6, 5, 12, 9, 1.5, .1);
    bracket.box(silver, 177, -9, 1, 5, 11, 9, 1.5, -.07);
    bracket.cyl(gun, b, 0, 6, 23, 27);
    bracket.cyl(black, b, 0, 19, 30, 13, 'z', 28);
    bracket.cyl(silver, b, 0, 26, 25, 7);
    bracket.cyl(gun, b, 0, 32, 18, 13);
    bracket.cyl(ink, b, 0, -8, 17, 5);
    bracket.cyl(silver, b, 0, -11, 10, 3, 'z', 8);
    for (const s of sides) bracket.cyl(ink, b, 15 * s, -8, 2, 5, 'z', 6);
    strut.finish('Arched lower leg and motor loom');
    bracket.finish('Axle carrier and bracing');

    // Tyre casing and three staggered rows of tread. A rounded carcass,
    // fine sidewall beads, valve, sunken fasteners and machined lip remain
    // visible even at an oblique view. Axle is local Z.
    const tyre = batch(wheel, rubber), hub = batch(wheel, metal);
    const profile = [
      [54,-21],[59,-24],[66,-26],[74,-26.5],[81,-24],[85,-19],
      [86,-13],[86.5,0],[86,13],[85,19],[81,24],[74,26.5],
      [66,26],[59,24],[54,21],[54,-21]
    ].map(([r, z]) => new T.Vector2(r, z));
    tyre.put(new T.LatheGeometry(profile, 56), 0x1b1c20, 0, 0, 0, PI/2);
    for (let i = 0; i < 40; i++) {
      const a = i * TAU / 40;
      tyre.box(0x24262a, 86.8 * Math.cos(a), 86.8 * Math.sin(a), 0, 3.7, 9, 14, 0, a, 0, .24);
      for (const s of sides) {
        const t = a + s * .044;
        tyre.box(0x222429, 85.2 * Math.cos(t), 85.2 * Math.sin(t), s * 15.5, 3.7, 9, 17,
          0, t, -.19 * s, -.31 * s);
      }
    }
    tyre.ring(0x2c2f34, 0, 0, 26.2, 67, .75, 'z', 52);
    tyre.ring(0x303136, 0, 0, 25, 78, .85, 'z', 52);
    for (let i = 0; i < 36; i++) {
      const t = i * TAU / 36;
      tyre.box(0x282a2c, 72 * Math.cos(t), 72 * Math.sin(t), 26.5, 7, 1.8, 1, 0, t + .4);
    }
    hub.cyl(black, 0, 0, 0, 57, 45, 'z', 48);
    hub.ring(gun, 0, 0, -22, 55, 2.4, 'z', 44);
    hub.ring(silver, 0, 0, 22, 55, 1.8, 'z', 48);
    hub.cyl(gun, 0, 0, 23, 51, 4, 'z', 48, 49);
    hub.cyl(black, 0, 0, 25, 46, 3, 'z', 48, 44);
    hub.ring(gun, 0, 0, 26.5, 40, 1, 'z', 40);
    hub.cyl(trim, 0, 0, 27, 38, 4, 'z', 40, 36);
    hub.cyl(black, 0, 0, 29, 29, 1.4, 'z', 40);
    hub.cyl(gun, 0, 0, 30, 12, 2, 'z', 28);
    hub.cyl(ink, 0, 0, 31, 7, 2, 'z', 6);
    for (let i = 0; i < 8; i++) {
      const t = i * TAU / 8;
      hub.cyl(ink, 47 * Math.cos(t), 47 * Math.sin(t), 25, 2.7, 2, 'z', 12);
      hub.cyl(silver, 47 * Math.cos(t), 47 * Math.sin(t), 26, 1.7, 1, 'z', 6);
    }
    hub.cyl(0xba9560, 42, 17, 27, 2.4, 6, 'z', 10);
    hub.cyl(0x15161a, 42, 17, 30, 2.9, 3, 'z', 12);
    tyre.finish('Seven-inch pneumatic tyres');
    hub.finish('Recessed hub motor and valve');

    // Two independently secured lockers, twin gasketed lids and steel
    // locating rails. The case is removable as a complete assembly.
    const tub = batch(locker, enamel), mount = batch(locker, metal);
    for (const s of sides) {
      mount.box(gun, BOX, 80, s * 47, 290, 18, 26, 4);
      for (const q of sides) {
        mount.box(trim, BOX + q * 105, 74, s * 57, 42, 28, 24, 4);
        mount.cyl(silver, BOX + q * 105, 75, s * 69, 6, 4, 'z', 14);
        mount.cyl(black, BOX + q * 105, 75, s * 72, 3, 2, 'z', 6);
      }
      mount.box(silver, BOX + 109 * s, 89, 0, 42, 10, 245, 3);
      mount.box(trim, BOX, 95, 115 * s, 341, 14, 16, 4);
    }
    tub.box(trim, BOX, 100, 0, 349, 13, 263, 5);
    tub.box(pearl, BOX, 176, 0, 346, 148, 259, 14);
    tub.box(white, BOX, 179, 0, 350, 134, 263, 13);
    tub.box(black, BOX, 246, 0, 352, 7, 266, 3);
    for (const s of sides) {
      const x = BOX + s * 89.5;
      tub.box(trim, BOX, 177, s * 132, 4, 129, 3);
      tub.box(white, x, 259, 0, 176, 21, 271, 8);
      tub.box(pearl, x, 269, 0, 152, 5, 242, 2.3);
      tub.box(white, x, 271, 0, 147, 3, 237, 1.45);
      // Flush pull on each end panel.
      tub.box(gun, BOX + 175 * s, 177, 0, 6, 49, 118, 2.8);
      tub.box(ink, BOX + 179 * s, 177, 0, 4, 43, 108, 1.8);
      mount.box(silver, BOX + 184 * s, 188, 0, 12, 12, 109, 5);
      for (const q of sides) {
        tub.box(trim, x, 175, q * 132, 146, 88, 4, 1.9);
        mount.box(silver, BOX + 167 * s, 177, q * 130, 8, 128, 7, 3);
        for (const y of [123, 232]) mount.cyl(gun, BOX + 167 * s, y, q * 134, 2.25, 2, 'z', 6);
        tub.box(trim, x, 242, q * 135, 39, 37, 8, 3);
        mount.box(silver, x, 240, q * 139, 29, 26, 5, 2);
        mount.cyl(gun, x, 251, q * 142, 3.5, 29, 'x', 14);
        mount.cyl(black, x, 236, q * 142, 5, 3, 'z', 14);
        mount.cyl(silver, x, 237, q * 144, 1.75, 2, 'z', 10);
        tub.box(gun, x - 38, 234, q * 132, 33, 11, 6, 2);
        mount.box(silver, x, 272, 109 * q, 112, 5, 8, 2.4);
      }
    }
    tub.finish('Independent insulated bins and gaskets');
    mount.finish('Quick-release runners, pulls and latches');

    // At map scale the dog is only a few dozen pixels high. Collapse the
    // parked silhouette into a single draw call, plus the optional case.
    const far = batch(mapDog, enamel), farBox = batch(mapCase, enamel);
    far.box(pearl, 0, 427, 0, 460, 114, 144, 7);
    far.box(pearl, 255, 438, 0, 123, 108, 108, 8);
    far.box(black, 320, 420, 0, 47, 120, 80, 7);
    for (const side of sides) for (const front of sides) {
      const [hx, wx] = [HIP * front * 1000, axle(front) * 1000];
      const [kx, ky] = knee(hx / 1000, HEIGHT, wx / 1000).map((v) => v * 1000);
      far.cyl(gun, hx, 425, 100 * side, 50, 109, 'z', 12);
      far.box(pearl, (kx + hx) / 2, (ky + 425) / 2, 130 * side, a + 46, 66, 47, 0, Math.atan2(ky - 425, kx - hx));
      far.box(trim, (kx + wx) / 2, (ky + R*1000) / 2, 128 * side, b, 34, 26, 0, Math.atan2(R*1000 - ky, wx - kx));
      far.cyl(black, wx, R * 1000, TRACK * side * 1000, R * 1000, 54, 'z', 16);
      far.cyl(gun, wx, R * 1000, 209 * side, 53, 8, 'z', 12);
    }
    far.finish('Map-scale rolling chassis');
    farBox.box(trim, BOX, 510, 0, 340, 28, 248);
    farBox.box(white, BOX, 606, 0, 350, 161, 264, 7);
    farBox.box(gun, BOX, 682, 0, 356, 10, 271);
    for (const s of sides) farBox.box(white, BOX + 90 * s, 692, 0, 174, 11, 273);
    farBox.finish('Map-scale lockers');
    return { body, thigh, calf, wheel, locker, mapDog, mapCase };
  }

  // Both knee axes fold aft. Solving the link triangle from each moving
  // shoulder to its wheel rather than rotating the foot keeps all four
  // tyres touching the ground during acceleration, squat and rebound.
  function axle(front) { return front === 1 ? .218 : -.169; }
  function knee(hx, hy, wx) {
    const dx = wx - hx, dy = R - hy;
    const d = Math.hypot(dx, dy);
    const a = (UPPER * UPPER - LOWER * LOWER + d * d) / (2 * d);
    const h = Math.sqrt(Math.max(0, UPPER * UPPER - a * a));
    return [hx + (a * dx + h * dy) / d, hy + (a * dy - h * dx) / d];
  }

  const cache = createDog.cache ??= new WeakMap();
  if (!cache.has(T)) cache.set(T, hardware());
  const assets = cache.get(T);
  const robot = new T.LOD(), near = new T.Group(), far = assets.mapDog.clone();
  const body = assets.body.clone(), locker = assets.locker.clone(), mapCase = assets.mapCase.clone();
  body.name = 'Sprung chassis';
  locker.name = 'StepReach two-bin carrier';
  robot.name = 'StepReach SR-' + code;
  robot.addLevel(near, 0);
  robot.addLevel(far, 12, .1);
  near.add(body);
  body.add(locker);
  far.add(mapCase);
  far.visible = false;
  const stripe = new T.MeshStandardMaterial({ color: paint, roughness: .46, metalness: .12 });
  const trimBand = batch(locker, stripe);
  for (const s of sides) {
    trimBand.box(white, BOX + 89.5 * s, 256, 0, 177, 7, 273, 3);
    trimBand.box(white, BOX + 89.5 * s, 271.5, 0, 28, 3, 201, 1);
  }
  trimBand.box(white, BOX, 115, 0, 353, 14, 266, 6);
  trimBand.finish('Fleet stripe');
  const mapStripe = batch(mapCase, stripe);
  mapStripe.box(white, BOX, 612, 0, 355, 95, 269);
  mapStripe.box(white, BOX, 698, 0, 326, 3, 95);
  mapStripe.finish('Fleet identification', false);

  function plate(parent, texture, x, y, z, w, h, side) {
    if (!texture) return;
    const material = new T.MeshStandardMaterial({ map: texture, roughness: .43, metalness: .07 });
    const mesh = new T.Mesh(new T.PlaneGeometry(w / 1000, h / 1000), material);
    mesh.position.set(x / 1000, y / 1000, z / 1000);
    if (side === 0) mesh.rotation.x = -PI / 2;
    if (side < 0) mesh.rotation.y = PI;
    mesh.name = 'SR-' + code + ' identification';
    parent.add(mesh);
  }
  const badge = canvasTexture(256, 128, (c, w, h) => {
    c.fillStyle = '#b4bcc2';
    c.fillRect(0, 0, w, h);
    c.fillStyle = '#1e232a';
    c.font = 'italic bold 103px Arial';
    c.fillText(code, 8, 92);
    c.fillRect(136, 10, 4, 88);
    c.font = 'bold 32px Arial';
    c.fillText('SR', 159, 43);
    c.fillText('4WD', 159, 88);
  });
  for (const s of sides) plate(body, badge, -32, -2, 81 * s, 87, 43.5, s);
  const status = new T.MeshBasicMaterial({ color: paint });
  const signals = batch(body, status);
  signals.cyl(white, 341, 7, 0, 2.2, 2, 'x', 12);
  for (const s of sides) signals.box(white, -29, 24, 81 * s, 72, 3, 2, .9);
  signals.finish('Drive status', false);
  const empty = new T.Color(0x628197), loaded = new T.Color(0xffb22b);
  const doors = ['A', 'B'].map((name, i) => {
    const x = BOX + (i ? -89.5 : 89.5);
    const led = new T.MeshBasicMaterial({ color: empty });
    const beacon = batch(locker, led);
    const stamp = canvasTexture(512, 256, (c, w, h) => {
      c.fillStyle = '#edf1f4';
      c.fillRect(0, 0, w, h);
      c.fillStyle = '#' + paint.getHexString();
      c.fillRect(0, 0, 177, h);
      c.fillStyle = '#ffffff';
      c.font = 'italic 900 191px Arial';
      c.fillText(name, 16, 197);
      c.fillStyle = '#1b2637';
      c.font = '900 84px Arial';
      c.fillText('SR-' + code, 199, 103, 301);
      c.font = 'bold 60px "Microsoft YaHei", sans-serif';
      c.fillText('越达配送', 202, 197, 291);
    });
    plate(locker, stamp, x, 273.4, 0, 130, 65, 0);
    const labels = [false, true].map((full) => canvasTexture(512, 300, (c, w, h) => {
      c.fillStyle = '#eff3f6';
      c.fillRect(0, 0, w, h);
      c.fillStyle = '#' + paint.getHexString();
      c.beginPath();
      c.moveTo(0, 0); c.lineTo(168, 0); c.lineTo(135, 185); c.lineTo(0, 185);
      c.fill();
      c.fillStyle = '#fff';
      c.font = 'italic 900 151px Arial';
      c.fillText(name, 15, 148);
      c.fillStyle = '#182a3b';
      c.font = 'italic 900 61px Arial';
      c.fillText('StepReach', 182, 76, 312);
      c.font = 'bold 55px "Microsoft YaHei",sans-serif';
      c.fillText('越达  SR-' + code, 182, 151, 300);
      c.fillStyle = '#162130';
      c.fillRect(0, 185, w, 115);
      c.fillStyle = full ? '#ffb22b' : '#a6bed3';
      c.fillRect(25, 220, 44, 43);
      c.font = 'bold 54px "Microsoft YaHei",sans-serif';
      c.fillText(full ? '已装载  LOADED' : '空舱  EMPTY', 96, 261, 389);
    }));
    const display = labels[0] ? new T.MeshBasicMaterial({map: labels[0]}) : null;
    for (const s of sides) {
      beacon.box(white, x - 38, 234, 135.4 * s, 27, 6, 2, .9);
      if (display) {
        const panel = new T.Mesh(new T.PlaneGeometry(.139, .0815), display);
        panel.position.set(x / 1000, .175, .1346 * s);
        if (s < 0) panel.rotation.y = PI;
        panel.name = 'Locker ' + name + ' display';
        locker.add(panel);
      }
    }
    beacon.finish('Locker ' + name + ' status', false);
    return full => {
      led.color.copy(full ? loaded : empty);
      if (display) display.map = labels[Number(full)];
    };
  });
  let previous = -1;
  // Two bits keep the remaining parcel in its original bay after pickup.
  robot.userData.setCompartments = (count, onlyB = false) => {
    const mask = Number(count) >= 2 ? 3 : Number(count) > 0 ? (onlyB ? 2 : 1) : 0;
    if (mask === previous) return;
    doors.forEach((set, i) => set(Boolean(mask & (1 << i))));
    previous = mask;
  };
  robot.userData.setCaseVisible = visible => {
    locker.visible = mapCase.visible = Boolean(visible);
  };

  const legs = [];
  for (const front of sides) for (const side of sides) {
    const thigh = assets.thigh.clone(), calf = assets.calf.clone(), wheel = assets.wheel.clone();
    const tag = (front === 1 ? 'Front' : 'Rear') + (side === 1 ? ' right' : ' left');
    thigh.name = tag + ' hip';
    calf.name = tag + ' knee';
    wheel.name = tag + ' wheel';
    thigh.scale.z = calf.scale.z = wheel.scale.z = side;
    near.add(thigh, calf, wheel);
    legs.push({front, side, thigh, calf, wheel});
  }

  const pivot = new T.Vector3(), green = new T.Color(0x40f2a4), warning = new T.Color(0xff382e);
  // Absolute distances drive the hubs. Scrubbing and replaying a segment
  // return precisely the same pose, without an accumulated frame delta.
  robot.userData.animate = function(timeSec, speedMps, carrying, state, distanceM, onlyB = false) {
    const t = Number.isFinite(timeSec) ? timeSec : 0;
    const speed = Number.isFinite(speedMps) ? speedMps : 0;
    const travel = Number.isFinite(distanceM) ? distanceM : t * speed;
    const fault = /FAULT|OFFLINE|RECOVERY/.test(state), charging = state === 'CHARGING';
    const drive = fault || charging || state === 'IDLE' ? 0 : Math.min(1, Math.abs(speed) / 1.15);
    const swing = travel * 5.1 + phase;
    const rest = fault ? .047 : charging ? .035 : 0;
    const payload = locker.visible && carrying ? (Number(carrying) > 1 ? .008 : .004) : 0;
    body.position.y = HEIGHT - rest - payload + drive * .0036 * Math.sin(swing);
    body.rotation.x = drive * .011 * Math.sin(swing * .5);
    body.rotation.z = fault ? -.026 : drive * .014 * Math.cos(swing * .75);
    for (const {front, side, thigh, calf, wheel} of legs) {
      pivot.set(front * HIP, 0, side * thighZ).applyQuaternion(body.quaternion).add(body.position);
      const wx = axle(front) + drive * front * side * .003 * Math.sin(swing * .5);
      const [kx, ky] = knee(pivot.x, pivot.y, wx);
      thigh.position.copy(pivot);
      thigh.rotation.z = Math.atan2(ky - pivot.y, kx - pivot.x);
      calf.position.set(kx, ky, side * calfZ);
      calf.rotation.z = Math.atan2(R - ky, wx - kx);
      wheel.position.set(wx, R, side * TRACK);
      wheel.rotation.z = -(travel + wx - axle(front)) / R;
    }
    status.color.copy(fault ? warning : charging ? green : paint);
    if (fault) status.color.multiplyScalar(Math.sin(t * 8) > 0 ? 1 : .14);
    if (charging) status.color.multiplyScalar(.65 + .35 * Math.sin(t * 3.3));
    robot.userData.setCompartments(carrying, onlyB);
  };
  robot.userData.animate(0, 0, false, 'IDLE', 0);
  return robot;
}
