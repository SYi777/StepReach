/* Shahe's paired landscape lakes. Shorelines start at the map polygons.
 * Bridge, pavilion, plantings and low granite edge are visual reconstructions
 * from the university's 2021 construction tour and 2025 lakeside walk photos.
 */
function shaheWaterfront(T, model, scene, g, boxes, towers, photos, frame, campusFrame, rand, surface, canvas) {
  const lakes = model.areas.filter((a) => a.kind === 'water');
  if (!lakes.length) return;
  const { sin, cos, PI: pi, hypot } = Math,
    c = cos(0.33),
    s = sin(0.33);
  const local = ([x, y]) => [c * x + s * y, c * y - s * x];
  const xyz = ([u, v], h) => [u * c - v * s, h, -u * s - v * c];
  const mix = (a, b, t) => [a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])];
  const shift = ([x, y], angle, r) => [x + cos(angle) * r, y + sin(angle) * r];
  const dir = (a, b) => Math.atan2(b[1] - a[1], b[0] - a[0]);
  const len = (a, b) => hypot(b[0] - a[0], b[1] - a[1]);
  let seed = 232194;
  function rnd() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  const paths = [];
  for (const line of [...model.roads, ...model.edges]) {
    const pts = (line.points || line.pts).map(local),
      width = line.width || Math.max(3.5, line.width_m || 2);
    for (let k = 1; k < pts.length; k++) {
      const [x, y] = pts[k - 1],
        [u, v] = pts[k];
      if (Math.max(x, u) < 65 || Math.min(x, u) > 330 || Math.min(y, v) > -25 || Math.max(y, v) < -133)
        continue;
      paths.push({ x, y, dx: u - x, dy: v - y, q: (u - x) ** 2 + (v - y) ** 2 || 1, r: width * 0.5 });
    }
  }
  function clearance([u, v]) {
    let d = 100;
    for (const { x, y, dx, dy, q, r } of paths) {
      const t = Math.min(1, Math.max(0, ((u - x) * dx + (v - y) * dy) / q));
      d = Math.min(d, hypot(u - x - dx * t, v - y - dy * t) - r);
    }
    return d;
  }
  // A small set of indexed-by-material surfaces, including a separate water
  // object to let offline renderers replace the sky lookup with ray tracing.
  const layers = [];
  function layer(name, color, image, scale, lit = true) {
    const params = { color, side: T.DoubleSide };
    if (image) {
      const t = surface(image);
      t.wrapS = t.wrapT = T.RepeatWrapping;
      params.map = t;
    }
    const m = lit ? new T.MeshLambertMaterial(params) : new T.MeshBasicMaterial(params);
    const b = { m, name, vs: [], uv: [], scale: scale || 4 };
    layers.push(b);
    return b;
  }
  const ripple = canvas(1024, 512),
    ctx = ripple.getContext('2d');
  const grad = ctx.createLinearGradient(0, 0, 0, 512);
  for (const [y, col] of [
    [0, '#53736c'],
    [0.27, '#5a817e'],
    [0.62, '#648889'],
    [1, '#53736c'],
  ])
    grad.addColorStop(y, col);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1024, 512);
  for (let i = 0; i < 21000; i++) {
    const u = rnd() * 1024,
      v = rnd() * 512;
    ctx.fillStyle = i % 2 ? '#e0faf921' : '#1b383830';
    ctx.beginPath();
    ctx.ellipse(u, v, 1 + rnd() * 15, 0.3 + rnd() * 0.95, 0.08 * sin(v * 0.06 + u * 0.015), 0, 2 * pi);
    ctx.fill();
  }
  const water = layer('landscape lake', 0xffffff, ripple, 24, false);
  const sky = surface(photos.sky);
  water.m.onBeforeCompile = (shader) => {
    shader.uniforms.lakeSky = { value: sky };
    shader.vertexShader =
      'varying vec3 lakeWorld;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nlakeWorld=(modelMatrix*vec4(position,1.)).xyz;',
      );
    shader.fragmentShader =
      'uniform sampler2D lakeSky; varying vec3 lakeWorld;\n' +
      shader.fragmentShader.replace(
        '#include <map_fragment>',
        `
      #include <map_fragment>
      vec3 p=normalize(lakeWorld-cameraPosition);
      float d=diffuseColor.g-.19;
      vec3 v=reflect(p,normalize(vec3(.14*d,1.,.37*d)));
      vec2 q=vec2(fract(atan(v.z,v.x)*.159155+.57),.50+.4*max(0.,v.y));
      vec3 ref=texture2D(lakeSky,q).rgb;
      diffuseColor.rgb=mix(diffuseColor.rgb,ref*vec3(.53,.72,.77),.1+.49*pow(1.-abs(p.y),3.));
    `,
      );
  };
  const edge = layer('granite revetment', 0x958b78, photos.concrete_tiles_02, 1.8);
  const grass = layer('meadow', 0xacc796, photos.grass, 4.7);
  const walk = layer('promenade', 0xd6c8b4, photos.concrete_tiles_02, 5);
  const border = layer('path edging', 0x928879, photos.concrete_tiles_02, 2);
  const reeds = [layer('sedge', 0x687b38), layer('rushes', 0x89904a), layer('seed heads', 0xb59b67)];
  function tri(b, p, q, r) {
    b.vs.push(...p, ...q, ...r);
    for (const [x, y, z] of [p, q, r]) b.uv.push(x / b.scale, (z + y) / b.scale);
  }
  function quad(b, p, q, r, t) {
    tri(b, p, q, r);
    tri(b, p, r, t);
  }
  function strip(b, a, z) {
    for (let k = 0; k < a.length; k++) {
      const j = (k + 1) % a.length;
      quad(b, a[k], z[k], z[j], a[j]);
    }
  }
  function surfaceAt(b, points, h) {
    const pts = points.map(([x, y]) => new T.Vector2(x, y));
    const faces = T.ShapeUtils.triangulateShape(pts, []);
    for (const face of faces) tri(b, ...face.map((i) => xyz(points[i], h)));
  }
  // Do not plant through the timber decks, bridge landings or pavilion.
  const features = [
    [101.5, 114.6, -72, -47],
    [242, 255, -78, -51],
    [145, 170, -71, -54],
    [258, 280, -54, -44],
    [116, 134, -54, -45],
  ];
  const reserved = ([x, y]) => features.some(([a, b, d, e]) => x > a && x < b && y > d && y < e);
  function tuft(p, h, size) {
    for (let i = 0; i < 11; i++) {
      const a = rnd() * pi * 2,
        w = 0.016 + 0.018 * rnd(),
        t = size * (0.42 + 0.73 * rnd());
      const start = shift(p, a, rnd() * 0.17),
        top = shift(start, a, t * (0.18 + rnd() * 0.51));
      const one = xyz(shift(start, a - pi / 2, w), h),
        two = xyz(shift(start, a + pi / 2, w), h);
      tri(reeds[i % 2], one, two, xyz(top, h + t));
      if (i === 1 || i === 7)
        tri(
          reeds[2],
          xyz(shift(top, a, 0.027), h + t * 0.88),
          xyz(shift(top, a, -0.027), h + t * 0.88),
          xyz(top, h + t * 1.18),
        );
    }
  }
  // Two corner-cutting passes keep the surveyed inlets and soften their bends.
  for (const lake of lakes) {
    let p = lake.polygon.map(local);
    if (len(p[0], p[p.length - 1]) < 0.15) p.pop();
    const area = p.reduce((total, a, i) => {
      const b = p[(i + 1) % p.length];
      return total + a[0] * b[1] - a[1] * b[0];
    }, 0);
    if (area < 0) p.reverse();
    for (let n = 0; n < 2; n++)
      p = p.flatMap((a, i) => {
        const z = p[(i + 1) % p.length];
        return [mix(a, z, 0.23), mix(a, z, 0.77)];
      });
    const ring = p.map((pt, i) => {
      const angle = dir(p[(i + p.length - 1) % p.length], p[(i + 1) % p.length]) - pi / 2;
      const gap = clearance(pt),
        inset = Math.max(0.45 + 0.23 * sin(i * 0.47), 2.8 - gap);
      const base = shift(pt, angle, -Math.min(2.45, inset));
      const room = Math.max(1.1, Math.min(4.5, clearance(base) - 0.26));
      const zone = reserved(base);
      const d = Math.min(room, zone ? 1.65 : 4.3);
      const height = zone ? 0.18 : 0.25 + 0.09 * sin(i * 0.16) + 0.14 * rnd();
      const pt3 = (offset, h) => xyz(shift(base, angle, offset), h);
      return { base, angle, room, zone, height, pt3, d };
    });
    surfaceAt(
      water,
      ring.map((t) => t.base),
      0.062,
    );
    const line = (f) => ring.map((t) => f(t, t.pt3));
    const banks = [
      [edge, line((t, a) => a(-0.07, 0.041))],
      [edge, line((t, a) => a(0.04, 0.18))],
      [grass, line((t, a) => a(0.31, 0.19))],
      [grass, line((t, a) => a(0.25 * t.d, t.height))],
      [border, line((t, a) => a(0.44 * t.d, 0.135))],
      [walk, line((t, a) => a(0.47 * t.d, 0.14))],
      [border, line((t, a) => a(0.94 * t.d, 0.14))],
      [grass, line((t, a) => a(t.d, 0.09))],
      [grass, line((t, a) => a(t.d + 0.16, 0.014))],
    ];
    for (let k = 1; k < banks.length; k++) strip(banks[k - 1][0], banks[k - 1][1], banks[k][1]);
    for (let j = 0; j < ring.length; j++) {
      const { base, angle, zone, height, d } = ring[j];
      if (zone) continue;
      if (sin(j * 0.32) + sin(j * 0.92) > 0.12) {
        const z = ring[(j + 1) % ring.length].base;
        for (let k = 0; k < 7; k++) {
          const f = rnd(),
            q = shift(mix(base, z, f), angle, (rnd() - 0.19) * 0.68);
          if (clearance(q) > 0.82) tuft(q, 0.08, 0.42 + rnd() * 0.76);
        }
      }
      if (j % 6 === 2 && clearance(base) > 1.15) {
        const f = campusFrame(...shift(base, angle, 0.19), angle);
        for (let k = 0; k < 3; k++)
          f.box(
            rnd() * 0.47,
            0.11,
            rnd() * 0.53 - 0.24,
            0.24 + rnd() * 0.55,
            0.18 + rnd() * 0.19,
            0.42 + rnd() * 0.43,
            k ? '#938978' : '#7b7568',
            rnd() * 2,
          );
      }
      if (j % 13 === 0) {
        const q = shift(base, angle, d * 0.39);
        if (clearance(q) < 1 || reserved(q)) continue;
        const f = campusFrame(...q, angle);
        f.box(0, 0.45, 0, 0.116, 0.76, 0.116, '#373d39');
        f.box(0, 0.79, 0, 0.155, 0.13, 0.155, '#ede5ca');
        f.box(0, 0.89, 0, 0.19, 0.07, 0.19, '#3c4545');
      }
    }
  }

  // Red-brown timber boardwalk and pale stone supports at the smaller western inlet.
  const walnut = '#764738',
    dark = '#593a31',
    light = '#98664a';
  function rail(f, x, z, width, y) {
    const n = Math.ceil(width / 1.55);
    for (let i = 0; i <= n; i++) {
      const q = x + width * (i / n - 0.5);
      f.box(q, y + 0.5, z, 0.095, 1.04, 0.1, dark);
      if (i < n)
        for (let k = 1; k < 4; k++) f.box(q + (k * width) / (4 * n), y + 0.48, z, 0.039, 0.71, 0.039, walnut);
    }
    f.box(x, y + 0.18, z, width, 0.086, 0.105, dark);
    f.box(x, y + 0.89, z, width, 0.094, 0.116, walnut);
    f.box(x, y + 1.04, z, width + 0.09, 0.097, 0.16, light);
  }
  function deck(a, b, width, y = 0.56, rails = true) {
    const f = campusFrame(...mix(a, b, 0.5), dir(a, b)),
      length = len(a, b);
    const n = Math.ceil(length / 0.21),
      step = length / n;
    f.box(0, y - 0.19, 0, length, 0.27, width, dark);
    for (let i = 0; i < n; i++)
      f.box(
        -length / 2 + (i + 0.5) * step,
        y - 0.037,
        0,
        step - 0.009,
        0.074,
        width + 0.05,
        ['#9d684e', '#996349', '#925d45', '#a37152'][Math.floor(4 * rnd())],
      );
    for (const side of [-1, 1]) {
      for (let t = 0.57; t < length; t += 3.15)
        f.box(t - length / 2, y / 2 - 0.05, side * (width / 2 - 0.32), 0.32, y, 0.38, '#91897d');
      if (rails) rail(f, 0, side * (width / 2 - 0.075), length, y);
    }
    return f;
  }
  const westBridge = [
    [103.6, -69.5],
    [103.6, -61.1],
    [113, -61.1],
    [113, -48.4],
  ];
  const width = 2.55;
  for (let j = 1; j < westBridge.length; j++) {
    const a = westBridge[j - 1],
      b = westBridge[j],
      angle = dir(a, b);
    deck(j === 1 ? a : shift(a, angle, width / 2), j === 3 ? b : shift(b, angle, -width / 2), width);
  }
  for (const j of [1, 2]) {
    const [u, v] = westBridge[j];
    const f = deck([u - width / 2, v], [u + width / 2, v], width, 0.56, false);
    const side = j === 1 ? -1 : 1;
    rail(f, 0, side * (width / 2 - 0.075), width, 0.56);
    const t = campusFrame(u, v, pi / 2);
    rail(t, 0, side * (width / 2 - 0.075), width, 0.56);
  }
  for (const [u, v, sign] of [
    [103.6, -69.5, 1],
    [113, -48.4, -1],
  ]) {
    const f = campusFrame(u, v);
    for (let i = 0; i < 3; i++)
      f.box(0, 0.07 * (i + 1), sign * (0.89 - 0.35 * i), 2.59, 0.14 * (i + 1), 0.35, '#bcb2a2');
  }

  // Pier on the north shore and open concrete shade frame. The pale fascia,
  // fine rafters and slim paired columns follow the campus construction photos.
  const shade = deck([148.5, -63.7], [166.8, -63.7], 5.05, 0.51, false);
  const cream = '#e5e1d6';
  for (const x of [-8.4, -4.2, 0, 4.2, 8.4])
    for (const z of [-1.95, 1.95]) {
      shade.box(x, 2.14, z, 0.24, 3.26, 0.23, cream);
      shade.box(x, 0.72, z, 0.34, 0.39, 0.35, '#adb0aa');
      if (z > 0) shade.box(x, 3.81, 0, 0.28, 0.34, 4.83, cream);
    }
  for (const d of [-2.22, 0, 2.22]) shade.box(0, 3.92, d, 18.68, 0.39, 0.23, '#d8d7ce');
  for (let j = -22; j <= 22; j++) shade.box(j * 0.41, 4.14, 0, 0.14, 0.23, 5.03, cream);
  for (const x of [-6.3, -2.1, 2.1, 6.3]) shade.box(x, 0.95, 1.89, 3.48, 0.14, 0.52, light);
  rail(shade, 0, 2.35, 18.2, 0.51);
  deck([151, -61.15], [151, -57.32], 2.2, 0.51, false);
  deck([162.6, -61.15], [162.6, -60.0], 2.2, 0.51, false);
  const east = deck([259, -52.7], [278, -52.7], 5.8, 0.41, false);
  for (const z of [-1.08, 0.28]) east.box(0, 0.25, 3.84 + z, 18.45, 0.24, 1.35, walnut);
  for (const x of [-8.24, -4, 0, 4, 8.24]) east.box(x, 0.25, 3.54, 0.29, 0.36, 1.56, dark);
  for (const x of [-7.13, 7.13]) rail(east, x, 2.69, 4.25, 0.41);
  for (const u of [262, 274]) deck([u, -49.78], [u, -47.84], 2.24, 0.41, false);
  const spur = deck([253, -76.1], [253, -69.7], 2.68, 0.42, false);
  for (const side of [-1, 1]) rail(spur, 0, side * 1.26, 6.37, 0.42);
  const endDeck = deck([249.2, -68.36], [256.8, -68.36], 2.66, 0.42, false);
  rail(endDeck, 0, -1.22, 7.49, 0.42);

  // Granite edging along the lake-facing artery. Break at intersections and
  // locate furniture only where there is room beyond the travelled surface.
  const markings = layer('crosswalk paint', 0xe6e2d4, null, 1, false);
  function paint(x, y, w, h) {
    surfaceAt(
      markings,
      [
        [x, y],
        [x + w, y],
        [x + w, y + h],
        [x, y + h],
      ],
      0.032,
    );
  }
  for (const [x, y] of [
    [192, -48.8],
    [192.4, -116],
  ]) {
    for (let k = 0; k < 7; k++) paint(x - 2.24 + k * 0.68, y - 1.7, 0.37, 3.4);
  }
  for (const [x, y] of [
    [182, -41.13],
    [202, -41.1],
    [181.4, -123.2],
    [203, -123.65],
  ]) {
    for (let k = 0; k < 7; k++) paint(x - 1.46, y - 2.08 + k * 0.635, 2.92, 0.34);
  }
  for (const [u, v, yaw] of [
    [140, -46.8, 0],
    [173, -56.8, 0.28],
    [202, -77, pi / 2],
    [232, -50.9, 0.25],
    [289, -47.3, 0.1],
    [263, -94.3, pi],
  ]) {
    if (clearance([u, v]) < 2.4) continue;
    const f = campusFrame(u, v, yaw);
    for (const d of [-0.19, 0, 0.19]) f.box(0, 0.47, d, 2.25, 0.07, 0.166, light);
    for (const h of [0.72, 0.91]) f.box(0, h, -0.265, 2.25, 0.15, 0.063, walnut);
    for (const x of [-0.86, 0.86]) {
      f.box(x, 0.235, 0, 0.095, 0.45, 0.44, '#343e3c');
      f.box(x, 0.67, -0.3, 0.065, 0.67, 0.063, '#343e3c');
    }
  }
  for (const b of layers) {
    if (!b.vs.length) continue;
    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.Float32BufferAttribute(b.vs, 3));
    geo.setAttribute('uv', new T.Float32BufferAttribute(b.uv, 2));
    geo.computeVertexNormals();
    const mesh = new T.Mesh(geo, b.m);
    mesh.name = 'Shahe · ' + b.name;
    scene.add(mesh);
    if (b !== water && b !== markings) towers.push(mesh);
    mesh.receiveShadow = true;
  }
}
