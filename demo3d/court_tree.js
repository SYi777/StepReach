/**
 * Four-building court, viewed from the centre aisle. The low elbows and
 * pollarded bole follow the supplied winter view. All branches are tapered
 * solids, including the small shoots seen from the elevated walkways.
 * Local axes are Three.js X, Y up, Z. Bench runs along X. No camera sprites.
 */
function shaheCourtTree(T, group, x, z, scale = 1, seed = 154, bench = true) {
  const tree = new T.Group();
  tree.name = 'Shahe · 内街冬树';
  tree.position.set(x, 0, z);
  tree.scale.setScalar(scale);
  group.add(tree);
  const hero = bench && scale >= 0.72;
  const V = (x, y, z) => new T.Vector3(x, y, z);
  const { sin, cos, PI } = Math;
  const random = () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const pick = (a, b) => a + random() * (b - a);
  const radial = (a, r, y) => V(cos(a) * r, y, sin(a) * r);
  const pos = [],
    uv = [],
    col = [],
    idx = [];
  const bark = new T.Color(0x62605d),
    twig = new T.Color(0x655c52);
  const lime = new T.Color(0xfffcf8);
  function vertex(p, c, l, u, v) {
    // Keep the crown inside the aisle even where the fine twigs reach
    // beyond the structural boughs, without clipping or flattening its tips.
    const d = Math.hypot(p.x, p.z);
    const taper = d > 3.8 ? 0.72 + 1.064 / d : 1;
    pos.push(p.x * taper, p.y, p.z * taper);
    col.push(c.r * l, c.g * l, c.b * l);
    uv.push(u, v);
    return pos.length / 3 - 1;
  }
  // Parallel-transport the cross section through the elbows. The ridges turn
  // gently up the trunk and the chalk edge is uneven around the circumference.
  function limb(points, radii, sides, chalk = false) {
    const first = pos.length / 3,
      end = points.length - 1;
    const phase = pick(0, 2 * PI),
      hue = Math.round(pick(0.85, 1.1) * 26) / 26;
    const grain = sides >= 6,
      ridged = sides >= 12;
    const tip = radii[end] < 0.016;
    let distance = 0,
      u = V(1, 0, 0);
    const color = grain ? bark : twig;
    for (let i = 0; i <= end; i++) {
      const p = points[i],
        a = points[Math.max(i - 1, 0)],
        b = points[Math.min(i + 1, end)];
      if (tip && i === end) {
        const apex = vertex(p, color, hue, 0.85, 0.5);
        const prev = first + sides * (end - 1);
        for (let j = 0; j < sides; j++) idx.push(prev + j, prev + ((j + 1) % sides), apex);
        break;
      }
      const dir = b.clone().sub(a).normalize();
      if (i) distance += p.distanceTo(a);
      if (Math.abs(u.dot(dir)) > 0.99) u = V(0, 0, 1);
      u.addScaledVector(dir, -u.dot(dir)).normalize();
      const v = dir.clone().cross(u);
      for (let j = 0; j < sides; j++) {
        const angle = (2 * PI * j) / sides,
          w = angle + distance * 0.055;
        const ripple = ridged ? 0.051 * sin(w * 5 + phase) + 0.032 * sin(w * 13) + 0.015 * cos(27 * w) : 0;
        const radius = radii[i] * (1 + ripple);
        const k = p
          .clone()
          .addScaledVector(u, cos(angle) * radius)
          .addScaledVector(v, sin(angle) * radius);
        if (chalk && (i === 4 || i === 5)) k.y += 0.024 * sin(5 * angle) + 0.017 * cos(angle * 11);
        const paint = chalk && i <= 4;
        const lum = hue * (1 + ripple * 3) * (paint && p.y < 0.62 ? 0.58 : 1);
        vertex(
          k,
          paint ? lime : color,
          lum,
          grain ? 0.015 + (0.708 * j) / sides : 0.85,
          grain ? 1 - (distance * 0.57 + phase) : 0.5,
        );
        if (!i) continue;
        const c = first + (i - 1) * sides,
          l = c + j,
          r = c + ((j + 1) % sides);
        idx.push(l, r, l + sides, r, r + sides, l + sides);
      }
    }
    if (!tip) {
      const k = first + sides * end;
      for (let i = 1; i < sides - 1; i++) idx.push(k, k + i, k + i + 1);
    }
  }
  function cluster(origin, dir, length, radius, level) {
    const count = level === 2 ? 4 : level === 1 ? 3 : length > 0.35 ? 2 : 1;
    const points = [origin],
      radii = [radius];
    const bend = pick(0, 2 * PI),
      pull = pick(-0.1, 0.15);
    const drift = radial(bend, 0.129, pull);
    for (let i = 1; i <= count; i++) {
      dir
        .add(drift)
        .add(radial(pick(0, 2 * PI), 0.14, pick(-0.1, 0.15)))
        .normalize();
      const t = i / count;
      points.push(points[i - 1].clone().addScaledVector(dir, length / count));
      radii.push(radius * (1 - t * (level ? 0.69 : 0.81)));
    }
    limb(points, radii, level === 2 ? 4 : 3);
    if (!level) return;
    const shoots = level === 2 ? 4 : hero ? 3 : 2;
    for (let i = 0; i < shoots; i++) {
      const j = count - i;
      const start = points[j - 1].clone().lerp(points[j], pick(0.29, 0.95));
      const aim = points[j]
        .clone()
        .sub(points[j - 1])
        .normalize();
      const lateral = radial(bend + i * 2.4, pick(0.5, 0.95), pick(-0.45, 0.52));
      cluster(start, aim.add(lateral).normalize(), length * pick(0.38, 0.58), radius * 0.48, level - 1);
    }
  }
  // Principal limbs are not rotational copies. Include two stubs left by
  // pruning and the low, nearly horizontal western fork above the bridge.
  function branch(path, sides = 9, sprouts = true) {
    const points = path.map(([a, b, c]) => V(a, b, c));
    const radii = path.map((p, i) => p[3] * (sprouts ? Math.max(0.71, 1 - i * 0.075) : 1));
    limb(points, radii, hero ? sides : Math.min(sides, 7));
    if (!sprouts) return;
    const phase = pick(0, PI * 2);
    for (let i = 2; i < points.length; i++) {
      const stem = points[i]
        .clone()
        .sub(points[i - 1])
        .normalize();
      const angle = phase + i * 2.4 + pick(-0.28, 0.28);
      const branches = hero ? 4 : 1;
      for (let j = 0; j < branches; j++) {
        const root = points[i - 1].clone().lerp(points[i], (j + pick(0.08, 0.92)) / branches);
        const dir = radial(angle + j * 2.7, pick(0.45, 1.21), pick(-0.42, 0.47))
          .add(stem)
          .normalize();
        const size = Math.max(
          0.63,
          Math.min(2.85, (15.3 - root.y) * 0.61, (7.8 - Math.hypot(root.x, root.z)) * 0.69),
        );
        cluster(
          root,
          dir,
          size * pick(0.54, 1.1),
          Math.min(0.034, radii[i - 1] * 0.65),
          hero && size > 1.15 ? 2 : 1,
        );
      }
    }
  }
  const bole = [
    [0, 0.0, 0, 0.418],
    [0, 0.36, 0, 0.38],
    [-0.018, 0.54, 0.016, 0.344],
    [-0.03, 0.91, 0, 0.314],
    [-0.047, 1.27, 0.018, 0.296],
    [-0.047, 1.29, 0.018, 0.296],
    [-0.065, 1.61, 0.04, 0.293],
    [-0.1, 2.33, 0.056, 0.265],
    [-0.107, 3.08, 0.032, 0.257],
    [-0.105, 3.68, 0.043, 0.27],
    [-0.142, 3.99, 0.1, 0.355],
    [-0.204, 4.24, 0.093, 0.41],
    [-0.237, 4.5, 0.092, 0.35],
    [-0.25, 4.82, 0.06, 0.217],
    [-0.27, 5.26, 0.075, 0.185],
  ];
  limb(
    bole.map(([a, b, c]) => V(a, b, c)),
    bole.map((p) => p[3]),
    hero ? 48 : 14,
    true,
  );
  branch(
    [
      [-0.105, 3.91, 0.03, 0.21],
      [0.26, 4.27, -0.02, 0.154],
      [0.33, 4.43, -0.025, 0.119],
    ],
    12,
    false,
  );
  branch(
    [
      [-0.11, 4.15, 0.12, 0.174],
      [-0.44, 4.52, 0.33, 0.105],
      [-0.49, 4.69, 0.35, 0.091],
    ],
    10,
    false,
  );
  branch([
    [-0.12, 4.17, 0.07, 0.17],
    [-0.73, 4.48, 0.25, 0.122],
    [-1.52, 5.23, 0.45, 0.093],
    [-2.06, 5.67, 0.43, 0.063],
    [-3.18, 5.84, 0.65, 0.044],
    [-4.29, 5.98, 0.65, 0.03],
    [-5.14, 6.4, 0.72, 0.017],
    [-6.09, 6.64, 0.86, 0.004],
  ]);
  branch([
    [-1.45, 5.17, 0.44, 0.067],
    [-2.08, 5.91, 0.6, 0.05],
    [-2.44, 6.62, 0.35, 0.043],
    [-2.98, 7.18, 0.12, 0.022],
    [-3.63, 7.94, 0.18, 0.015],
    [-4.08, 8.23, 0.29, 0.005],
  ]);
  branch(
    [
      [-0.23, 4.4, 0.03, 0.153],
      [-0.41, 5.43, -0.12, 0.127],
      [-0.83, 6.62, -0.17, 0.111],
      [-1.4, 7.65, -0.28, 0.091],
      [-1.94, 8.47, -0.37, 0.07],
      [-2.44, 9.38, -0.19, 0.052],
      [-2.89, 10.16, 0.07, 0.031],
      [-3.33, 11.16, 0.0, 0.013],
      [-3.57, 12.19, 0.21, 0.004],
    ],
    13,
  );
  branch([
    [-1.93, 8.43, -0.35, 0.059],
    [-2.89, 9.07, -0.66, 0.051],
    [-3.68, 9.61, -0.57, 0.038],
    [-4.51, 10.07, -0.12, 0.026],
    [-5.24, 10.21, 0.19, 0.017],
    [-6.09, 10.77, 0.43, 0.005],
  ]);
  branch([
    [-0.66, 6.18, -0.15, 0.091],
    [-1.63, 6.89, -0.92, 0.072],
    [-2.21, 7.3, -1.67, 0.054],
    [-3.14, 7.46, -2.14, 0.04],
    [-4.12, 7.64, -2.58, 0.021],
    [-5.17, 7.8, -2.73, 0.005],
  ]);
  branch(
    [
      [-0.27, 5.07, 0.07, 0.167],
      [-0.35, 5.86, 0.15, 0.146],
      [-0.45, 6.81, 0.25, 0.111],
      [-0.52, 7.65, 0.19, 0.093],
      [-0.64, 8.64, 0.15, 0.064],
      [-0.94, 9.42, 0.12, 0.048],
      [-1.26, 10.27, 0.35, 0.032],
      [-1.94, 11.39, 0.64, 0.021],
      [-2.28, 12.14, 0.92, 0.014],
      [-2.67, 12.94, 1.09, 0.005],
    ],
    13,
  );
  branch([
    [-0.71, 8.81, 0.15, 0.051],
    [-0.49, 9.63, -0.17, 0.039],
    [-0.49, 10.35, -0.49, 0.029],
    [-0.71, 11.78, -0.61, 0.023],
    [-1.12, 12.89, -0.95, 0.014],
    [-1.02, 14.02, -0.86, 0.004],
  ]);
  branch(
    [
      [-0.25, 4.3, 0.03, 0.188],
      [-0.14, 5.23, 0.11, 0.154],
      [0.018, 6.21, 0.12, 0.127],
      [0.19, 6.76, 0.23, 0.1],
      [0.35, 7.55, 0.48, 0.084],
      [0.48, 8.28, 0.62, 0.064],
      [0.57, 9.51, 0.71, 0.055],
      [0.54, 10.89, 1.12, 0.034],
      [0.63, 12.01, 1.52, 0.024],
      [0.98, 13.34, 1.51, 0.014],
      [1.11, 14.73, 1.75, 0.004],
    ],
    13,
  );
  branch([
    [0.43, 8.16, 0.62, 0.062],
    [0.36, 9.24, 0.53, 0.05],
    [0.27, 10.29, 0.19, 0.033],
    [0.17, 11.13, 0.1, 0.024],
    [-0.14, 12.37, -0.19, 0.018],
    [-0.11, 13.69, -0.11, 0.005],
  ]);
  branch([
    [-0.04, 6.08, 0.09, 0.088],
    [0.67, 7.11, -0.03, 0.067],
    [1.24, 8.02, -0.21, 0.061],
    [1.92, 8.97, -0.22, 0.042],
    [2.75, 9.75, -0.12, 0.029],
    [3.51, 10.42, 0.19, 0.02],
    [4.09, 11.01, 0.42, 0.012],
    [4.54, 11.81, 0.33, 0.004],
  ]);
  branch([
    [-0.15, 4.91, 0.06, 0.128],
    [0.43, 5.07, -0.16, 0.088],
    [0.94, 5.23, -0.18, 0.077],
    [1.68, 5.86, -0.34, 0.052],
    [2.32, 6.57, -0.52, 0.049],
    [3.15, 7.54, -0.55, 0.026],
    [3.65, 8.44, -0.41, 0.014],
    [4.56, 9.43, -0.37, 0.004],
  ]);
  branch([
    [0.12, 4.53, -0.07, 0.081],
    [0.69, 5.45, -0.32, 0.069],
    [1.17, 6.37, -0.57, 0.049],
    [1.58, 7.32, -0.91, 0.028],
    [2.15, 7.93, -1.12, 0.013],
    [2.67, 8.46, -1.45, 0.004],
  ]);
  branch([
    [-0.27, 4.3, 0.03, 0.163],
    [-0.13, 5.01, 1.2, 0.121],
    [-0.27, 6.28, 1.93, 0.102],
    [-0.04, 7.15, 2.61, 0.071],
    [-0.2, 7.89, 3.64, 0.054],
    [-0.02, 8.89, 4.44, 0.037],
    [0.22, 9.83, 5.07, 0.021],
    [0.14, 10.84, 5.48, 0.005],
  ]);
  branch([
    [-0.14, 5.07, 1.22, 0.107],
    [-0.84, 5.74, 2.01, 0.077],
    [-1.39, 6.9, 2.63, 0.068],
    [-1.97, 8.31, 2.91, 0.049],
    [-2.08, 9.5, 3.61, 0.034],
    [-2.46, 10.76, 3.75, 0.021],
    [-2.84, 11.77, 4.36, 0.005],
  ]);
  branch([
    [-0.19, 4.16, 0.02, 0.175],
    [0.21, 4.92, -1.17, 0.124],
    [0.74, 5.68, -2.28, 0.093],
    [1.11, 6.32, -3.23, 0.074],
    [1.65, 7.14, -3.85, 0.047],
    [2.17, 8.2, -4.72, 0.027],
    [2.98, 9.08, -5.37, 0.012],
    [3.7, 10.06, -5.71, 0.005],
  ]);
  branch([
    [0.67, 5.62, -2.17, 0.074],
    [0.21, 6.89, -2.48, 0.063],
    [-0.31, 7.9, -3.2, 0.053],
    [-0.62, 8.81, -3.66, 0.041],
    [-1.02, 10.24, -4.13, 0.023],
    [-1.68, 11.38, -4.35, 0.005],
  ]);
  if (bench) {
    // Recessed toe, concrete box and slatted hardwood cap. Split the long
    // fascia into real planks, including narrow recessed shadow joints.
    function box(cx, y, cz, w, h, d, tint, wood = false) {
      const c = new T.Color(tint);
      const corners = [];
      for (let i = 0; i < 8; i++)
        corners.push(V(cx + (i & 1 ? 0.5 : -0.5) * w, y + (i & 2 ? h : 0), cz + (i & 4 ? 0.5 : -0.5) * d));
      for (const [p, q, r, s] of [
        [0, 2, 3, 1],
        [4, 5, 7, 6],
        [0, 4, 6, 2],
        [1, 3, 7, 5],
        [0, 1, 5, 4],
        [2, 6, 7, 3],
      ]) {
        const first = pos.length / 3;
        const offset = random();
        for (const i of [p, q, r, s]) {
          const a = corners[i];
          const cross = (w > d ? a.z : a.x) + a.y;
          const along = w > d ? a.x : a.z;
          const u = wood
            ? 0.37 + (cross - (w > d ? cz : cx) - y) * 0.33
            : Math.max(0.787, Math.min(0.963, 0.861 + cross * 0.054));
          const v = along * 0.39 + offset;
          vertex(a, c, a.y < 0.09 ? 0.31 : i & 2 ? 1 : 0.81, u, v);
        }
        idx.push(first, first + 1, first + 2, first, first + 2, first + 3);
      }
    }
    box(0, 0, 0, 3.53, 0.109, 2.43, 0x45413f);
    box(0, 0.104, 0, 3.586, 0.238, 2.493, 0x837e77);
    box(0, 0.342, 0, 3.607, 0.023, 2.502, 0x2d241f);
    box(0, 0.363, 0, 2.93, 0.025, 1.85, 0x584735);
    for (const sign of [-1, 1]) {
      for (let i = 0; i < 5; i++) {
        const stain = [0x9a5031, 0x8a482f, 0x87402c, 0x85452e, 0x894731][i];
        box(0, 0.36, sign * (1.269 - i * 0.081), 3.7, 0.124, 0.076, stain, true);
        box(sign * (1.812 - i * 0.081), 0.36, 0, 0.076, 0.124, 1.795, stain, true);
      }
      box(0, 0.34, sign * 1.304, 3.68, 0.106, 0.015, 0x652f24, true);
      box(sign * 1.847, 0.34, 0, 0.015, 0.106, 2.596, 0x642e22, true);
      for (const xx of [-1.42, 0, 1.42]) box(xx, 0.107, sign * 1.247, 0.009, 0.234, 0.009, 0x3f3830);
    }
    // Soil and fallen fragments sit below the seating surface. A few chunky
    // exposed roots tie the lime-painted base to the ground.
    for (let i = 0; i < 8; i++) {
      const a = (i * PI) / 4 + pick(-0.19, 0.19);
      limb(
        [radial(a, 0.23, 0.65), radial(a + 0.07, 0.365, 0.468), radial(a, pick(0.6, 0.88), 0.345)],
        [0.111, 0.078, 0.041],
        7,
        true,
      );
    }
    for (let i = 0; i < 220; i++) {
      const p = V(pick(-1.42, 1.42), pick(0.389, 0.394), pick(-0.89, 0.89));
      if (p.lengthSq() < 0.3) continue;
      const c = new T.Color([0x97735b, 0xb3946f, 0x6d4933, 0x403227, 0xd1c9b6][i % 5]);
      const a = pick(0, PI),
        v = radial(a, pick(0.02, 0.066), 0),
        l = radial(a + 1.57, pick(0.01, 0.03), 0);
      const k = vertex(p.clone().sub(v), c, 0.62, 0.95, 0.25);
      vertex(p.clone().add(l), c, 0.88, 0.92, 0.25);
      vertex(
        p
          .clone()
          .add(v)
          .add(V(0, 0.013, 0)),
        c,
        1,
        0.87,
        0.21,
      );
      vertex(p.clone().sub(l), c, 0.7, 0.9, 0.28);
      idx.push(k, k + 1, k + 2, k, k + 2, k + 3);
    }
  }

  // Two grey modulation strips, furrowed bark / wood and stone grit. Bake
  // the actual UVs and vertex colours into the existing Blender exporter.
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  geometry.setAttribute('color', new T.Float32BufferAttribute(col, 3));
  geometry.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  geometry.setIndex(idx);
  geometry.computeVertexNormals();
  geometry.computeBoundingSphere();
  if (!shaheCourtTree.material) {
    const data = new Uint8Array(256 * 256 * 4);
    for (let j = 0; j < 256; j++) {
      const a = (j * PI) / 128;
      for (let i = 0; i < 256; i++) {
        const k = (j * 256 + i) * 4;
        const g = i + 0.61 * sin(3 * a + i * 0.31) + 1.5 * sin(a * 4 + i * 0.08) + 0.38 * cos(2 * i + a * 14);
        const ridge = sin(1.48 * g + sin(g * 0.62 + 2 * a)) + 0.51 * cos(0.73 * g);
        const value =
          i < 192
            ? 207 +
              ridge * 22 -
              57 * Math.max(0, -ridge - 0.46) +
              12 * sin(5.03 * g + cos(7 * a)) +
              14 * sin(5 * a + g)
            : 223 + 7 * sin(a * 3);
        data[k] =
          data[k + 1] =
          data[k + 2] =
            Math.max(28, Math.min(255, Math.round((value + pick(-28, 28)) / 6) * 6));
        data[k + 3] = 255;
      }
    }
    const tex = new T.DataTexture(data, 256, 256);
    tex.flipY = true;
    tex.wrapT = T.RepeatWrapping;
    tex.colorSpace = T.SRGBColorSpace;
    tex.minFilter = T.LinearMipmapLinearFilter;
    tex.magFilter = T.LinearFilter;
    tex.generateMipmaps = true;
    tex.needsUpdate = true;
    shaheCourtTree.material = new T.MeshStandardMaterial({ map: tex, roughness: 0.92, vertexColors: true });
  }
  const mesh = new T.Mesh(geometry, shaheCourtTree.material);
  mesh.name = bench ? 'Shahe · 内街冬树与木座' : 'Shahe · 内街冬树';
  mesh.castShadow = mesh.receiveShadow = true;
  tree.add(mesh);
  return tree;
}
