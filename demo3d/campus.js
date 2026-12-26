/* Campus renderer. Map (east, north) becomes Three (x, height, -z). */
function buildCampus(T, model, renderer) {
  const scene = new T.Scene(),
    V = T.Vector3,
    pi = Math.PI,
    tau = pi * 2;
  const size = 1240,
    res = 4096,
    scale = res / size;
  let seed = 843;
  function rand() {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  const canvas = (w, h) => {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    return c;
  };
  const ground = canvas(res, res),
    g = ground.getContext('2d');
  g.setTransform(scale, 0, 0, -scale, res / 2, res / 2);
  function path(pts, closed = false) {
    g.beginPath();
    pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
    if (closed) g.closePath();
  }
  function fill(c) {
    g.fillStyle = c;
    g.fill();
  }
  function stroke(c, w) {
    g.lineWidth = w;
    g.strokeStyle = c;
    g.stroke();
  }
  function oval(x, y, a, b, c) {
    g.beginPath();
    g.ellipse(x, y, a, b, 0, 0, tau);
    fill(c);
  }
  function box(x, y, w, h, c) {
    g.fillStyle = c;
    g.fillRect(x, y, w, h);
  }
  function surface(c) {
    let t = new T.CanvasTexture(c);
    t.colorSpace = T.SRGBColorSpace;
    t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    return t;
  }
  function add(geom, mat, parent = scene) {
    let m = new T.Mesh(geom, mat);
    parent.add(m);
    return m;
  }
  const basic = (opts) => new T.MeshBasicMaterial(opts);
  const lambert = (opts) => new T.MeshLambertMaterial(opts);
  function plane(size, h, mat) {
    const o = add(new T.PlaneGeometry(size, size, size > 500 ? 48 : 1, size > 500 ? 48 : 1), mat);
    o.rotation.x = -pi / 2;
    o.position.y = h;
    return o;
  }
  scene.fog = new T.FogExp2(0xe4eff6, 0.00046);
  const hemi = new T.HemisphereLight(0xf2f7ff, 0xd6d1bb, 1.93);
  const sun = new T.DirectionalLight(0xfff2d5, 2.15);
  sun.position.set(-220, 390, 210);
  const rim = new T.DirectionalLight(0xb7d7ff, 0.8);
  rim.position.set(160, 160, -240);
  scene.add(hemi, sun, rim);
  const sky = add(
    new T.SphereGeometry(4200, 32, 24),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      vertexShader:
        'varying vec3 dir;void main(){dir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader:
        'varying vec3 dir;void main(){float k=smoothstep(-.06,.45,normalize(dir).y);gl_FragColor=vec4(mix(vec3(.92,.96,.99),vec3(.43,.70,.98),k),1.);}',
    }),
  );
  sky.renderOrder = -5;
  plane(7200, -2.5, basic({ color: 0xd9e3e5 }));
  g.lineCap = g.lineJoin = 'round';
  box(-620, -620, size, size, '#dbe5e5');
  g.save();
  g.rotate(0.33);
  for (let i = -820; i <= 840; i += 55) {
    path([
      [i, -960],
      [i, 960],
    ]);
    stroke('#eef3f3', 1.4);
    path([
      [-960, i],
      [960, i],
    ]);
    stroke('#eef3f3', 1.4);
  }
  g.restore();
  path(model.border, true);
  stroke('#f5f7f8', 11);
  fill('#add3aa');
  g.save();
  g.clip();
  // Gentle landscaping, paths and the west sports fields.
  for (let i = 0; i < 2000; i++) {
    let x = rand() * 1080 - 540,
      y = rand() * 800 - 400;
    oval(x, y, rand() * 32 + 12, rand() * 27 + 11, rand() < 0.5 ? '#90bf891a' : '#e6edc019');
  }
  for (const b of model.buildings) {
    path(b.pts, true);
    stroke('#e1e2cf', 12);
    fill('#e6e5d8');
  }
  for (const a of model.areas) {
    path(a.polygon, true);
    if (a.kind === 'water') {
      stroke('#e1e7d0', 6);
      fill('#6dbbcb');
      g.save();
      g.clip();
      for (let i = 0; i < 700; i++)
        box(93 + rand() * 225, -63 + rand() * 125, 2 + rand() * 8, 0.45, '#c4f8fa7a');
      g.restore();
    } else {
      fill(a.kind === 'sports' ? '#78b78d' : '#9ccda3');
      stroke('#e9efda', 2);
    }
  }
  g.save();
  g.translate(-299, 169);
  g.rotate(0.31);
  for (let i = 0; i < 6; i++) {
    g.beginPath();
    g.roundRect(-38 + i * 1.4, -83 + i * 1.4, 76 - i * 2.8, 166 - i * 2.8, 38 - i * 1.4);
    fill('#db8265');
    stroke('#ffe1d0', 0.38);
  }
  g.beginPath();
  g.roundRect(-29, -74, 58, 148, 29);
  fill('#529f77');
  for (let i = 0; i < 6; i++) box(-26, -47 + i * 16, 52, 8, '#66b087');
  g.strokeStyle = '#eff5d6';
  g.lineWidth = 0.55;
  g.strokeRect(-26, -47, 52, 94);
  g.strokeRect(-26, -47, 52, 47);
  g.beginPath();
  g.arc(0, 0, 8, 0, tau);
  g.stroke();
  for (let j of [-1, 1]) {
    g.strokeRect(-14, 32 * j, 28, 15 * j);
    g.strokeRect(-7, 42 * j, 14, 5 * j);
  }
  g.restore();
  for (let j = 0; j < 6; j++) {
    g.save();
    g.translate(-212 - j * 7.4, 106 + j * 24);
    g.rotate(0.307);
    box(-14, -9, 28, 18, j % 2 ? '#5d9dba' : '#679fae');
    g.strokeStyle = '#fffae5';
    g.lineWidth = 0.46;
    g.strokeRect(-13, -8, 26, 16);
    g.strokeRect(-13, -8, 13, 16);
    g.beginPath();
    g.arc(0, 0, 2.8, 0, tau);
    g.stroke();
    g.restore();
  }
  g.restore();
  const roads = model.roads.map((r) => ({
    pts: r.points,
    w: Math.max(r.width_m || 2, 3.5),
    small: ['path', 'footway', 'steps'].includes(r.kind),
  }));
  for (const e of model.edges)
    roads.push({ pts: e.pts, w: e.single ? 4.2 : Math.max(e.width || 5, 7), small: e.single });
  for (const r of roads) {
    path(r.pts);
    stroke('#d8ddd2', r.w + 3.7);
    stroke('#f5f4e8', r.w + 2.65);
  }
  for (const r of roads) {
    path(r.pts);
    stroke(r.small ? '#bfc1b7' : '#9ca9ae', r.w);
  }
  for (const r of roads) {
    if (r.small || r.w < 5) continue;
    g.setLineDash([2.6, 4.4]);
    path(r.pts);
    stroke('#f7f6e7', 0.35);
    g.setLineDash([]);
  }
  for (const e of model.edges) {
    if (e.terrain !== 'steps') continue;
    g.setLineDash([0.45, 0.35]);
    path(e.pts);
    stroke('#fff9dd', 4.1);
    g.setLineDash([]);
  }
  // Instance ornamental plantings, using the same exclusion mask as the ground.
  const mask = canvas(1240, 1240),
    ctx = mask.getContext('2d');
  ctx.setTransform(1, 0, 0, -1, 620, 620);
  function maskShape(pts, w, area, c = '#000') {
    ctx.strokeStyle = c;
    ctx.fillStyle = c;
    ctx.lineWidth = w;
    ctx.lineJoin = ctx.lineCap = 'round';
    ctx.beginPath();
    for (const [x, y] of pts) ctx.lineTo(x, y);
    if (area) {
      ctx.closePath();
      ctx.fill();
    }
    ctx.stroke();
  }
  maskShape(model.border, 1, true, '#fff');
  for (const b of model.buildings) maskShape(b.pts, 7, true);
  for (const a of model.areas) maskShape(a.polygon, 5, true);
  for (const r of roads) maskShape(r.pts, r.w + 5, false);
  let pixels = ctx.getImageData(0, 0, 1240, 1240).data;
  const trees = [],
    used = new Set();
  function plant(x, y, sz) {
    let k = Math.floor(x / 5) + '/' + Math.floor(y / 5);
    if (!pixels[(Math.floor(620 - y) * 1240 + Math.floor(x + 620)) * 4] || used.has(k)) return;
    used.add(k);
    trees.push([x, y, sz]);
    oval(x + sz * 0.35, y + sz * 0.45, sz * 0.66, sz * 0.54, '#42674926');
    oval(x + 0.4, y + 0.4, sz * 0.34, sz * 0.34, '#446b4820');
  }
  for (const r of roads) {
    for (let j = 1; j < r.pts.length; j++) {
      const [x, y] = r.pts[j - 1],
        [a, b] = r.pts[j],
        d = Math.hypot(a - x, b - y),
        u = (a - x) / d,
        v = (b - y) / d;
      if (!d) continue;
      for (let l = 3; l < d; l += 10.5)
        for (let side of [-1, 1]) {
          const off = (r.w * 0.5 + 3.8 + rand()) * side;
          plant(x + u * l - v * off, y + v * l + u * off, 5 + rand() * 3.7);
        }
    }
  }
  for (let i = 0; i < 260; i++) {
    const x = rand() * 1080 - 540,
      y = rand() * 760 - 380;
    for (let j = 0; j < 8; j++) plant(x + (rand() - 0.5) * 42, y + (rand() - 0.5) * 42, 4.6 + rand() * 6);
  }
  const treeBatches = [];
  const tr = new T.Object3D(),
    color = new T.Color();
  function batch(geo, n, draw, mat = lambert({ color: 0xffffff })) {
    const o = new T.InstancedMesh(geo, mat, n);
    let idx = 0;
    draw((x, y, z, w, h, d, tint, angle = 0) => {
      tr.position.set(x, y, z);
      tr.scale.set(w, h, d);
      tr.rotation.set(0, angle, 0);
      tr.updateMatrix();
      o.setMatrixAt(idx, tr.matrix);
      o.setColorAt(idx++, color.set(tint));
    });
    o.count = idx;
    if (idx) scene.add(o);
    if (geo.type !== 'BoxGeometry') treeBatches.push([o, o.instanceMatrix.array.slice()]);
    return o;
  }
  const foliage = ['#508666', '#75a86a', '#85ac60', '#338567', '#549960', '#639850', '#9eb65d'];
  batch(new T.CylinderGeometry(0.6, 1, 1, 6), trees.length, (put) =>
    trees.forEach(([x, y, h]) => put(x, h * 0.24, -y, 0.19, h * 0.48, 0.19, '#79604c')),
  );
  batch(
    new T.IcosahedronGeometry(1, 0),
    trees.length * 2,
    (put) =>
      trees.forEach(([x, y, h]) => {
        const tint = foliage[Math.floor(rand() * foliage.length)],
          w = h * (0.27 + rand() * 0.14);
        put(x, h * 0.66, -y, w, h * 0.39, w, tint, rand() * pi);
        put(x + w * 0.45, h * 0.57, -y + w * 0.25, w * 0.84, h * 0.28, w * 0.85, tint, rand() * pi);
      }),
    new T.MeshStandardMaterial({ flatShading: true, roughness: 1 }),
  );
  // White parapets, glazed window bays and repeating red-brick facade panels.
  function facade(warm) {
    let a = canvas(256, 256),
      c = a.getContext('2d');
    function block(x, y, w, h, col) {
      c.fillStyle = col;
      c.fillRect(x, y, w, h);
    }
    block(0, 0, 256, 256, warm ? '#c7856b' : '#e6dfcd');
    block(0, 0, 256, 14, '#fcf6e9');
    block(0, 15, 256, 10, '#9e9185');
    block(0, 0, 16, 256, '#f6eddc');
    block(39, 41, 195, 148, '#fff9eb');
    const grad = c.createLinearGradient(0, 45, 0, 179);
    grad.addColorStop(0, '#2d4759');
    grad.addColorStop(0.35, '#608596');
    grad.addColorStop(1, '#8db6be');
    block(45, 46, 183, 134, grad);
    block(45, 48, 183, 13, '#364c6250');
    block(45, 75, 183, 4, '#eceddf');
    for (let x of [103, 165]) block(x, 45, 5, 138, '#d5dece');
    block(33, 183, 206, 7, '#fcf6eb');
    block(36, 191, 204, 13, '#5a4e4844');
    const tex = surface(a);
    tex.wrapS = tex.wrapT = T.RepeatWrapping;
    return tex;
  }
  const facadeMats = [true, false].map((flag) => lambert({ map: facade(flag), side: T.DoubleSide }));
  const roofMat = lambert({ color: 0xb4c3cc, side: T.DoubleSide });
  const boxes = [],
    towers = [];
  // Scaled roadside lights and a station canopy next to the west gate.
  for (const e of model.edges) {
    if (e.single) continue;
    for (let i = 1; i < e.pts.length; i++) {
      let [x, y] = e.pts[i - 1],
        [a, b] = e.pts[i],
        d = Math.hypot(a - x, b - y),
        u = (a - x) / d,
        v = (b - y) / d;
      const ang = Math.atan2(v, u);
      for (let l = 13; l < d - 5; l += 32) {
        let X = x + u * l - v * 4.5,
          Y = y + v * l + u * 4.5;
        boxes.push(
          [X, 2.65, -Y, 0.102, 5.3, 0.102, '#5b6873', ang],
          [X + 0.44 * v, 5.26, -Y + 0.44 * u, 0.14, 0.1, 1.03, '#52616e', ang],
          [X + 0.87 * v, 5.17, -Y + 0.87 * u, 0.34, 0.12, 0.75, '#fffaeb', ang],
          [X, 0.25, -Y, 0.23, 0.5, 0.23, '#344050', ang],
        );
      }
    }
  }
  const west = model.pois.find((p) => p.type === 'PICKUP');
  if (west) {
    const x = west.x - 4,
      z = -west.y + 1.35;
    boxes.push([x, 0.05, z, 3.2, 0.1, 9.4, '#dfe3e5', 0.33], [x, 3.3, z, 3.2, 0.22, 9.4, '#3c5fbb', 0.33]);
    for (let i = -3; i <= 3; i += 1.5) {
      boxes.push([x - 0.8 + 0.324 * i, 1.16, z + 0.3 + 0.946 * i, 1.6, 2.32, 1.44, '#e6eaf0', 0.33]);
      for (let j of [0.64, 1.3, 1.96])
        boxes.push([x + 0.324 * i, j, z + 0.1 + 0.946 * i, 0.08, 0.57, 1.25, '#64799a', 0.33]);
    }
    for (let i of [-4, 4]) boxes.push([x + i * 0.324, 1.66, z + i * 0.946, 0.24, 3.3, 0.24, '#415572', 0.33]);
  }
  // Shrink individual occluding canopies and trunks along the follow-camera ray.
  // Restore the instancing matrices when returning to the aerial view.
  let hidden = new Set();
  function cutTrees(a, b) {
    const now = new Set();
    if (a) {
      const vx = b.x - a.x,
        vz = b.z - a.z,
        den = vx * vx + vz * vz || 1;
      for (let i = 0; i < trees.length; i++) {
        let [x, y, h] = trees[i],
          dx = x - a.x,
          dz = -y - a.z;
        const u = Math.max(0, Math.min(1, (dx * vx + dz * vz) / den));
        if ((dx - u * vx) ** 2 + (dz - u * vz) ** 2 < (h * 0.51 + 1.1) ** 2 && a.y + (b.y - a.y) * u < h + 1.3)
          now.add(i);
      }
    }
    if (now.size === hidden.size && [...now].every((i) => hidden.has(i))) return;
    for (const [o, data] of treeBatches) {
      const m = o.instanceMatrix.array,
        stride = o.count === trees.length ? 16 : 32;
      for (const i of hidden) m.set(data.subarray(i * stride, (i + 1) * stride), i * stride);
      for (const i of now) for (let k = 0; k < stride; k += 16) m[i * stride + k + 13] = -50;
      o.instanceMatrix.needsUpdate = true;
    }
    hidden = now;
  }
  for (const b of model.buildings) {
    const pts = b.pts,
      h = b.h * 1.16;
    let verts = [],
      uv = [];
    const shape = new T.Shape(pts.map(([x, y]) => new T.Vector2(x, y)));
    const roof = add(new T.ShapeGeometry(shape), roofMat);
    roof.rotation.x = -pi / 2;
    roof.position.y = h;
    towers.push(roof);
    path(pts, true);
    stroke('#50666c36', 3);
    for (let i = 0; i < pts.length; i++) {
      let [x, y] = pts[i],
        [a, z] = pts[(i + 1) % pts.length],
        d = Math.hypot(a - x, z - y);
      if (d < 0.01) continue;
      const u = Math.max(1, Math.round(d / 4.2)),
        v = Math.round(h / 3.5);
      verts.push(x, 0, -y, a, 0, -z, a, h, -z, x, 0, -y, a, h, -z, x, h, -y);
      uv.push(0, 0, u, 0, u, v, 0, 0, u, v, 0, v);
      const rot = Math.atan2(z - y, a - x);
      boxes.push([(a + x) * 0.5, h + 0.18, -(z + y) * 0.5, d + 0.28, 0.66, 0.58, '#fcf9ed', rot]);
      if (d > 20) boxes.push([(a + x) * 0.5, 0.55, -(z + y) * 0.5, d, 1.1, 0.4, '#8a8884', rot]);
    }
    // Rooftop plant rooms and service units remain within each footprint.
    function inside(x, y) {
      let ok = false;
      for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
        let [a, b] = pts[i],
          [u, v] = pts[j];
        if (b > y !== v > y && x < ((u - a) * (y - b)) / (v - b) + a) ok = !ok;
      }
      return ok;
    }
    const X = pts.map((p) => p[0]),
      Y = pts.map((p) => p[1]);
    for (let x = Math.min(...X) + 12; x < Math.max(...X); x += 32)
      for (let y = Math.min(...Y) + 10; y < Math.max(...Y); y += 33) {
        if (![-8, 8].every((dx) => [-6, 6].every((dy) => inside(x + dx, y + dy)))) continue;
        boxes.push(
          [x, h + 0.74, -y, 9, 1.5, 5, '#9cabb2', 0.32],
          [x, h + 1.6, -y, 9.3, 0.28, 5.3, '#ebf0ef', 0.32],
          [x + 1, h + 0.037, -y - 1.4, 10, 0.06, 6, '#809099', 0.32],
        );
        for (let j = 0; j < 3; j++)
          boxes.push([x + j * 2.35 - 2.1, h + 1.95, -y - j * 0.77 + 0.7, 1.6, 0.5, 2.6, '#81969f', 0.32]);
      }
    const geom = new T.BufferGeometry();
    geom.setAttribute('position', new T.Float32BufferAttribute(verts, 3));
    geom.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
    geom.computeVertexNormals();
    towers.push(add(geom, facadeMats[/园|食堂|教学|建筑组/.test(b.name) ? 0 : 1]));
    // Baked footprint shadows do not require an expensive campus-wide shadow map.
    const shadow = pts.map(([x, y]) => [x + h * 0.85, y + h * 0.62]);
    path(shadow, true);
    fill('#263d555e');
  }
  batch(new T.BoxGeometry(), boxes.length, (put) => boxes.forEach((p) => put(...p)));
  for (const p of model.pois) {
    oval(p.x, p.y, 5, 5, '#fcfdfc');
    oval(p.x, p.y, 4.4, 4.4, '#99a4b6');
  }
  plane(size, 0, basic({ map: surface(ground) }));
  // Fabricated road texture, kept subtle for the robot-level camera.
  const grain = canvas(256, 256),
    gc = grain.getContext('2d'),
    buf = gc.createImageData(256, 256);
  for (let i = 0; i < buf.data.length; i += 4) {
    let v = rand() * 255;
    buf.data.set([v, v, v, 255], i);
  }
  gc.putImageData(buf, 0, 0);
  const grainTex = surface(grain);
  grainTex.wrapS = grainTex.wrapT = T.RepeatWrapping;
  grainTex.repeat.set(160, 160);
  const noise = plane(
    size,
    0.012,
    basic({ map: grainTex, transparent: true, opacity: 0.11, depthWrite: false }),
  );
  noise.renderOrder = 1;
  const grid = new T.GridHelper(4100, 82, 0xc6d4de, 0xccdadf);
  grid.position.y = -0.19;
  scene.add(grid);
  // Road ribbons are independently toggleable and can reflect closures at time t.
  function strip(pts, width, tint, y, opacity) {
    const vertices = [];
    for (let j = 1; j < pts.length; j++) {
      let [x, z] = pts[j - 1],
        [a, b] = pts[j],
        n = (width * 0.5) / (Math.hypot(a - x, b - z) || 1),
        u = (z - b) * n,
        v = (a - x) * n;
      const p = [x + u, y, -z - v],
        q = [x - u, y, -z + v],
        r = [a + u, y, -b - v],
        s = [a - u, y, -b + v];
      vertices.push(...p, ...q, ...r, ...r, ...q, ...s);
    }
    const geom = new T.BufferGeometry();
    geom.setAttribute('position', new T.Float32BufferAttribute(vertices, 3));
    const o = add(
      geom,
      basic({ color: tint, side: T.DoubleSide, transparent: true, opacity, depthWrite: false }),
    );
    o.renderOrder = 2;
    return o;
  }
  const routes = model.edges.map((e) => {
    const center = e.pts[Math.floor(e.pts.length / 2)];
    const a = e.pts[0],
      b = e.pts[1];
    const gate = new T.Group();
    gate.rotation.y = Math.atan2(b[1] - a[1], b[0] - a[0]);
    gate.position.set((a[0] + b[0]) / 2, 0.05, -(a[1] + b[1]) / 2);
    for (let j = -4; j <= 4; j++) {
      let m = add(new T.BoxGeometry(0.15, 0.38, 0.42), lambert({ color: j % 2 ? 0xfff7ec : 0xff502e }), gate);
      m.position.set(0, 0.85, j * 0.42);
    }
    for (let j of [-1, 1]) {
      let m = add(new T.BoxGeometry(0.18, 1.1, 0.16), lambert({ color: 0x4d5a65 }), gate);
      m.position.set(0, 0.52, j * 1.5);
    }
    scene.add(gate);
    return {
      edge: e,
      gate,
      center,
      wide: strip(e.pts, 7.3, 0xf7fbff, 0.11, 0.87),
      narrow: strip(e.pts, 4.6, 0x4a74f5, 0.16, 1),
    };
  });
  const neutral = new T.Color(0x3559e8),
    restricted = new T.Color(0xe28519);
  function roadState(blocked, distant, show) {
    for (const r of routes) {
      const closed = blocked.has(r.edge.id);
      r.gate.visible = closed;
      r.wide.visible = show && distant;
      r.narrow.visible = show && (distant || closed);
      r.narrow.material.color.copy(closed ? new T.Color(0xeb4b31) : r.edge.single ? restricted : neutral);
    }
  }
  function dogShadow() {
    const a = canvas(128, 128),
      c = a.getContext('2d'),
      grad = c.createRadialGradient(64, 64, 0, 64, 64, 64);
    grad.addColorStop(0, '#10182ab8');
    grad.addColorStop(0.6, '#1421346a');
    grad.addColorStop(1, '#0d243100');
    c.fillStyle = grad;
    c.fillRect(0, 0, 128, 128);
    const sh = plane(1, 0.045, basic({ map: surface(a), transparent: true, depthWrite: false }));
    sh.renderOrder = 4;
    return sh;
  }
  return { scene, sky, ground, size, noise, roadState, dogShadow, towers, cutTrees };
}
