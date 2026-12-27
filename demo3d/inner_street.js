// Life street. Looking west from the student centre, x runs across the
// photograph (campus v), z comes towards the viewer (campus u). Dimensions
// below are estimates in metres. See docs/shahe_inner_street.md.
// x0, x1, z0, z1, finished floor, span runs along z
const SHAHE_COURT_BRIDGES = [
  [184.6, 188.5, 90.9, 106, 4.585, true],
  [204.65, 207.4, 96.8, 117.48, 8.815, true],
  [188.5, 203.3, 86, 90, 4.585, false],
  [191.8, 207, 129, 133.5, 4.585, false],
];

function shaheInnerStreet(T, scene, model, boxes, campusFrame, surface, canvas) {
  const [du, dv] = model.buildings.find((b) => b.id === '685054785').detailOffset;
  const F = campusFrame(du, dv, Math.PI / 2);
  const group = new T.Group();
  group.name = '生活内街';
  group.rotation.y = Math.PI / 2 + 0.33;
  group.position.set(...F.xyz(0, 0, 0));
  scene.add(group);
  const steel = '#333d45',
    trim = '#53606a',
    gold = '#9b835d',
    sill = '#c2bbb1';
  const low = 4.585,
    high = 8.815;
  let start = boxes.length;
  function finish(label) {
    for (; start < boxes.length; start++) boxes[start][8] = label;
  }
  function block(x0, x1, z0, z1, y0, y1, color) {
    F.box((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, x1 - x0, y1 - y0, z1 - z0, color);
  }
  // Each finish shares one draw call. Texture coordinates measured in
  // metres preserve brick course heights around corners and below slabs.
  const layers = [];
  function layer(name, map, roughness = 0.84, metalness = 0.05) {
    const layer = { name, map, roughness, metalness, vertices: [], uv: [] };
    layers.push(layer);
    return layer;
  }
  let state = 24697;
  const rnd = () => (state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 4294967296;
  function tiles(name, base, nx, ny, w, h, bond, contrast) {
    const a = canvas(512, 512),
      g = a.getContext('2d');
    g.fillStyle = base;
    g.fillRect(0, 0, 512, 512);
    const dx = 512 / nx,
      dy = 512 / ny;
    for (let j = 0; j < ny; j++) {
      for (let i = -1; i < nx; i++) {
        const x = (i + (bond ? 0.5 * (j % 2) : 0)) * dx,
          y = j * dy;
        g.fillStyle = rnd() < 0.51 ? '#40200f' : '#fff6ed';
        g.globalAlpha = rnd() * contrast;
        g.fillRect(x, y, dx, dy);
        g.globalAlpha = 1;
        g.strokeStyle = bond ? '#fff3e741' : '#38373a56';
        g.lineWidth = bond ? 1.24 : 0.82;
        g.strokeRect(x, y, dx, dy);
      }
    }
    for (let i = 0; i < 19000; i++) {
      g.fillStyle = i % 2 ? '#392b201d' : '#ffffff18';
      g.fillRect(rnd() * 512, rnd() * 512, rnd() * 2.4, rnd() * 2);
    }
    return Object.assign(layer(name, surface(a)), { w, h });
  }
  // Keep uv scales separate from the texture source for the glazed bays.
  const red = tiles('双餐厅 · 红砖', '#a36858', 12, 40, 2.88, 2.92, true, 0.078);
  const brown = tiles('办公楼 · 深色横砖', '#714a42', 10, 44, 2.45, 2.48, true, 0.09);
  const stone = tiles('内街 · 石材', '#ccc6b9', 4, 6, 4.8, 4.8, false, 0.05);
  const grey = tiles('内街 · 花岗岩 paving', '#bdbbb5', 8, 12, 6.4, 6, false, 0.077);
  const paver = tiles('内街 · 红砖铺地 paving', '#996f60', 16, 32, 3.68, 3.68, true, 0.125);
  function glass(day) {
    const a = canvas(512, 256),
      g = a.getContext('2d');
    const sky = g.createLinearGradient(0, 0, 0, 256);
    const colors = day
      ? ['#46789a', '#84bfe3', '#5999c1', '#aac5d2']
      : ['#17212c', '#334450', '#454c4e', '#1d292f'];
    colors.forEach((c, i) => sky.addColorStop(i / 3, c));
    g.fillStyle = sky;
    g.fillRect(0, 0, 512, 256);
    for (let i = 0; i < 18; i++) {
      g.fillStyle = rnd() < 0.4 ? '#ffebb411' : '#101e3014';
      g.fillRect(rnd() * 512, 256 - rnd() * 140, 7 + rnd() * 53, 160);
    }
    return layer(day ? '餐厅 · 蓝色玻璃' : '商铺 · 深色玻璃', surface(a), 0.23, 0.19);
  }
  const blue = glass(true),
    dark = glass(false);
  function quad(m, a, b, c, d, u0, v0, u1, v1) {
    m.vertices.push(...a, ...b, ...c, ...a, ...c, ...d);
    m.uv.push(u0, v0, u1, v0, u1, v1, u0, v0, u1, v1, u0, v1);
  }
  // A masonry shell with a continuous soffit, including exposed returns.
  function clad(m, a, b, l, r, y, t) {
    const u = a / m.w,
      v = y / m.h,
      U = b / m.w,
      V = t / m.h;
    const L = l / m.w,
      R = r / m.w;
    quad(m, [a, y, r], [b, y, r], [b, t, r], [a, t, r], u, v, U, V);
    quad(m, [b, y, l], [a, y, l], [a, t, l], [b, t, l], U, v, u, V);
    quad(m, [a, y, l], [a, y, r], [a, t, r], [a, t, l], L, v, R, V);
    quad(m, [b, y, r], [b, y, l], [b, t, l], [b, t, r], R, v, L, V);
    quad(m, [a, t, r], [b, t, r], [b, t, l], [a, t, l], u, -r / m.h, U, -l / m.h);
    quad(m, [a, y, l], [b, y, l], [b, y, r], [a, y, r], u, l / m.h, U, r / m.h);
  }
  function deck(a, b, l, r, top, thick = 0.57) {
    clad(stone, a, b, l, r, top - thick, top);
    block(a - 0.03, b + 0.03, l - 0.03, r + 0.03, top, top + 0.038, '#9f9d97');
  }
  // Glazing either faces east (+z) or wraps the corner towards the street.
  function pane(m, a, b, z, y, t, n, side = 0) {
    const p = (x, h, d) => (side ? [z + side * d, h, x] : [x, h, z + d]);
    const bar = (x, h, d, w, ht, depth) => F.box(...p(x, h, d), side ? depth : w, ht, side ? w : depth, steel);
    quad(m, p(a, y, 0), p(b, y, 0), p(b, t, 0), p(a, t, 0), 0, 0, (b - a) / 6.5, 1);
    for (let i = 0; i <= n; i++) bar(a + (i * (b - a)) / n, (y + t) / 2, 0.036, 0.059, t - y, 0.105);
    for (const f of [0, 0.72, 1]) bar((a + b) / 2, y + (t - y) * f, 0.046, b - a + 0.06, 0.068, 0.093);
  }
  function ribbon(a, b, z, y, t, windows) {
    let prev = a;
    for (const [mid, width, count] of windows) {
      const l = mid - width / 2,
        r = mid + width / 2;
      clad(red, prev, l, z - 0.42, z, y, t);
      pane(blue, l, r, z - 0.12, y, t, count);
      prev = r;
    }
    clad(red, prev, b, z - 0.42, z, y, t);
  }
  // Shared section profiles for level bridges and the return stair.

  function stringer(x, y, z, dx, dy, w, d, color) {
    const v = new T.Vector3(dx, dy, 0),
      len = v.length();
    const mesh = new T.Mesh(new T.BoxGeometry(len, w, d), new T.MeshStandardMaterial({ color }));
    mesh.rotation.z = Math.atan2(dy, dx);
    mesh.position.set(x + dx / 2, y + dy / 2, z);
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.name = '风味餐厅 · 楼梯斜梁与扶手';
    group.add(mesh);
  }
  function rails(a, b, z, h, alongZ = false, rise = 0) {
    const dx = b - a,
      n = Math.ceil(dx / 1.68);
    function bar(x, y, w, t, color) {
      if (alongZ) F.box(z, y, x, 0.055, t, w, color);
      else F.box(x, y, z, w, t, 0.055, color);
    }
    for (let i = 0; i <= n; i++) bar(a + (i * dx) / n, h + (rise * i) / n + 0.525, 0.056, 1.13, steel);
    for (const s of [0.18, 0.42, 0.66, 0.9, 1.09]) {
      const top = s > 1,
        color = top ? gold : trim,
        w = top ? 0.062 : 0.031;
      if (rise) stringer(a, h + s, z, dx, rise, w, w, color);
      else bar(a + dx / 2, h + s, dx + 0.05, w, color);
    }
  }
  for (const [x0, x1, z0, z1, h, along] of SHAHE_COURT_BRIDGES) {
    const [a, b, l, r] = along ? [z0, z1, x0, x1] : [x0, x1, z0, z1];
    const box = (u, v, s, t, y, k, c) => (along ? block(s, t, u, v, y, k, c) : block(u, v, s, t, y, k, c));
    box(a, b, l, r, h - 0.21, h, '#848887');
    for (const x of [l + 0.12, r - 0.12]) {
      box(a, b, x - 0.05, x + 0.05, h - 0.89, h - 0.16, steel);
      for (const y of [h - 0.88, h - 0.22]) box(a, b, x - 0.17, x + 0.17, y - 0.04, y + 0.04, trim);
      rails(a, b, x, h, along);
    }
    const n = Math.ceil((b - a) / 1.74);
    for (let j = 0; j <= n; j++) {
      const u = a + ((b - a) * j) / n;
      box(u - 0.032, u + 0.032, l - 0.02, r + 0.02, h - 0.835, h - 0.25, trim);
    }
  }
  finish('生活内街 · 四跨钢桥');

  // Staff dining hall. The two galleries turn the corner independently.
  // Only the lower landing projects out to meet both steel bridges.
  clad(red, 138.35, 195.06, 78.7, 79.59, 0.05, 21);
  for (const y of [0.28, low + 0.18, high + 0.16]) {
    pane(dark, 139, 165.9, 79.69, y, y + 3.54, 15);
    pane(dark, 167.1, 193.65, 79.69, y, y + 3.54, 14);
  }
  for (const h of [low, high, 13.02, 17.12, 21]) deck(138.3, 195.12, 79.16, 80.06, h, 0.34);
  deck(166.74, 189, 79.92, 85.65, low);
  deck(181.2, 188.52, 85.63, 90.99, low, 0.83);
  deck(188.98, 196.11, 79.95, 84.31, low);
  for (const x of [166.95, 173.18, 180.47, 187.92, 194.29])
    clad(stone, x - 0.42, x + 0.42, 84.08, 84.91, 0.05, 12.75);
  for (const x of [182.2, 187.89]) clad(stone, x - 0.39, x + 0.39, 89.87, 90.76, 0.04, low - 0.7);
  rails(166.81, 181.2, 85.53, low);
  rails(85.6, 90.87, 181.32, low, true);
  rails(181.31, 184.59, 90.88, low);
  rails(189, 195.91, 84.16, low);
  deck(153.87, 192.74, 79.9, 85.5, high, 0.87);
  deck(184.4, 194.88, 85.49, 87.35, high, 0.87);
  rails(153.89, 184.46, 85.41, high);
  rails(184.46, 194.81, 87.24, high);
  rails(79.91, 87.21, 194.81, high, true);
  // Ground floor storefronts, shadowed reveals and fins between shops.
  clad(brown, 166.68, 181.21, 80.11, 85.06, 0.07, 4.06);
  pane(dark, 166.8, 178.08, 85.19, 0.28, 3.96, 8);
  for (let i = 0; i < 30; i++) F.box(178.36 + i * 0.087, 2.17, 85.18, 0.05, 3.67, 0.13, '#503933');
  for (const [i, txt] of ['面馆', '盖浇饭', '小笼包', '手擀面', '饺子'].entries())
    F.sign(167.83 + i * 2.22, 2.77, 85.31, 2.12, 0.44, txt, '#fff9db', '#263138').name = '教工餐厅 · 店招';
  clad(red, 168.65, 185.37, 80.15, 84.55, low, 12.71);
  for (const h of [low, high]) {
    for (const x of [171.4, 174.6, 178.57, 181.1, 183.36])
      pane(h < 6 ? dark : blue, x - 0.58, x + 0.58, 84.65, h + 0.23, h + 3.46, 1);
  }
  deck(140.23, 191.03, 79.89, 88.37, 13.19, 0.78);
  ribbon(140.4, 190.88, 88.11, 13.17, 16.41, [
    [144.2, 3.21, 3],
    [150.2, 1.64, 2],
    [156.1, 5.8, 5],
    [164.7, 1.2, 1],
    [171.76, 4.4, 4],
    [177.87, 3.44, 3],
    [182.72, 2.48, 2],
    [187.78, 1.08, 1],
  ]);
  for (const x of [140.41, 190.49]) clad(red, x, x + 0.39, 79.93, 87.69, 13.2, 16.42);
  pane(blue, 81.12, 86.23, 190.96, 13.31, 16.31, 4, 1);
  deck(140.24, 191.03, 79.9, 88.35, 17.19, 0.83);
  rails(140.4, 190.97, 88.16, 17.22);
  rails(80, 88.12, 190.96, 17.22, true);
  ribbon(142.4, 190.57, 85.45, 17.18, 20.19, [
    [147.44, 2.4, 2],
    [154.03, 1.2, 1],
    [159.34, 2.4, 2],
    [163.63, 1.14, 1],
    [172.31, 2.4, 2],
    [177.75, 1.2, 1],
    [183.31, 1.2, 1],
    [185.77, 1.2, 1],
  ]);
  for (const x of [142.4, 190.16]) clad(red, x, x + 0.4, 79.96, 85.03, 17.22, 20.19);
  deck(142.1, 190.96, 79.87, 85.72, 21.21, 1.05);
  finish('教工餐厅 · 内街挑廊与铺面');

  // Flavour restaurant. Columns are behind the boarding edge so there is
  // a clear view from street level through to the glazed stair core.
  clad(red, 209.75, 210.78, 48.19, 94.81, 0.04, 21);
  for (const h of [low, high, 13.12, 17.14, 21]) {
    pane(h < 9 ? dark : blue, 49.1, 81.6, 209.62, h - 3.88, h - 0.68, 18, -1);
    pane(dark, 82.38, 94.99, 209.62, h - 3.88, h - 0.68, 7, -1);
    deck(207.33, 209.81, 48.27, 95.5, h, 0.41);
    if (h === low) {
      rails(48.4, 60.48, 207.44, h, true);
      rails(61.69, 78.65, 207.44, h, true);
    } else if (h === high) rails(48.4, 78.65, 207.44, h, true);
  }
  deck(204.83, 207.37, 60.52, 61.69, low, 0.31);
  rails(60.53, 61.65, 204.91, low, true);
  // Narrow upper ribbon lights along the wing beyond the glazed box.
  clad(red, 207.15, 209.83, 48.28, 79.67, high + 0.045, 20.77);
  for (const y of [10.33, 14.23, 18.56]) {
    pane(blue, 50.1, 60.39, 207.03, y, y + 1.01, 6, -1);
    pane(blue, 63.44, 78.31, 207.03, y, y + 1.01, 9, -1);
  }
  for (const z of [48.81, 56.72, 64.1, 72.07, 79.81, 87.93, 94.88]) {
    clad(stone, 206.94, 207.69, z - 0.39, z + 0.39, z > 91 ? low : 0.01, 13);
  }
  for (const [x, z] of [
    [204.23, 82.57],
    [204.36, 89.97],
    [204.74, 94.18],
    [211.3, 94.13],
  ]) {
    clad(stone, x - 0.41, x + 0.41, z - 0.42, z + 0.42, z > 92 ? low : 0.02, 12.75);
  }
  deck(203.28, 209.62, 78.65, 95.16, low, 0.82);
  rails(78.71, 85.98, 203.39, low, true);
  rails(89.99, 95.11, 203.4, low, true);
  // Corner cafe at the foot of the stair. The two faces of the shopfront
  // are glazed separately; the fascia wraps around above the glazing.
  clad(brown, 203.61, 217.52, 91.61, 94.87, 0.08, 3.63);
  pane(dark, 203.64, 211.99, 95.07, 0.16, 3.11, 6);
  pane(dark, 91.64, 95.06, 203.49, 0.16, 3.11, 3, -1);
  clad(stone, 203.25, 217.58, 91.31, 95.32, 3.05, 4.46);
  block(203.21, 217.63, 95.32, 95.37, 3.02, 3.085, steel);
  block(203.21, 217.63, 95.32, 95.37, 4.43, 4.49, trim);
  function shop(x, y, w, h, text, ink, bg, z = 95.385) {
    F.sign(x, y, z, w, h, text, ink, bg).name = '风味餐厅 · 首层店面';
  }
  shop(206.37, 3.69, 4.95, 0.85, 'KCOFFEE', '#52626c', '#d5d2cb');
  shop(210.52, 3.69, 3.22, 1.18, 'KFC', '#8a2427', '#d5d2cb');
  shop(205.08, 2.33, 1.13, 0.46, '现磨咖啡', '#f7eee1', '#293440', 95.19);
  shop(205.08, 1.54, 1.14, 1.09, '☕', '#eace9a', '#36515d', 95.195);
  shop(205.08, 0.83, 1.14, 0.25, 'KCOFFEE', '#ceb68f', '#1d2f39', 95.195);
  shop(210.83, 1.62, 1.98, 0.88, 'I ♥ BUPT', '#9f2433', '#eeeae2', 95.19);
  for (let j = 0; j < 7; j++)
    F.box(213.33 + j * 0.605, 3.73, 95.39, 0.608, 1.36, 0.08, j % 2 ? '#f1e9dc' : '#bb2332');
  for (const x of [204.36, 205.74, 207.12, 208.5, 209.88, 211.26])
    F.box(x, 0.39, 95.139, 1.34, 0.13, 0.024, '#263136');
  for (const x of [210.44, 210.6]) F.box(x, 1.32, 95.25, 0.046, 0.57, 0.062, '#a8acb2');
  block(203.48, 211.99, 94.69, 95.33, 0.08, 0.28, '#717274');
  clad(brown, 215.01, 223.59, 95, 97.84, 0.13, 14.8);
  deck(209.64, 217.24, 95.04, 97.47, low, 0.2);
  rails(203.43, 209.54, 95.06, low);
  // Two flights with an intermediate landing, side strings and continuous
  // sloping handrails. Each tread has a horizontal top and a recessed riser.
  const half = (high + low) / 2,
    rise = (half - low) / 13,
    run = 3.96 / 13;
  function flight(dir, z, y) {
    const x = dir > 0 ? 209.32 : 213.28;
    for (let i = 0; i < 13; i++) {
      const top = y + (i + 1) * rise;
      F.box(x + dir * (i + 0.5) * run, top - 0.136, z, run + 0.014, 0.272, 1.76, sill);
      F.box(x + dir * i * run, top - 0.02, z, 0.064, 0.042, 1.78, '#8d9395');
    }
    stringer(x, y - 0.168, z, dir * 3.96, half - low, 0.27, 1.77, '#bab6ad');
    for (const side of [-0.83, 0.83]) rails(209.32, 213.28, z + side, half + 0.06, false, dir * (half - low));
  }
  flight(-1, 96.15, low);
  flight(1, 97.96, half);
  deck(207.55, 209.33, 95.22, 98.88, half, 0.39);
  rails(207.63, 209.32, 98.79, half);
  rails(95.39, 98.77, 207.63, half, true);
  deck(213.27, 216.65, 95.27, 98.88, high, 0.38);
  rails(213.27, 214.62, 98.79, high);
  deck(204.11, 214.38, 89.8, 95.18, high, 0.68);
  deck(204.11, 207.43, 95.18, 96.91, high, 0.68);
  deck(203.77, 209.6, 78.67, 89.79, high, 0.55);
  rails(78.85, 89.74, 203.88, high, true);
  rails(89.85, 96.79, 204.23, high, true);
  rails(207.46, 213.24, 95.12, high);
  deck(201.03, 215.11, 79.64, 97.68, 13.13, 0.89);
  pane(blue, 201.13, 211.37, 97.55, 13.14, 16.36, 7);
  pane(blue, 79.77, 97.55, 201.14, 13.14, 16.36, 12, -1);
  pane(blue, 201.12, 209.55, 79.69, 13.13, 16.43, 5);
  clad(red, 211.42, 215.33, 95.46, 97.49, 13.14, 16.36);
  deck(201.04, 215.37, 79.6, 97.73, 17.18, 0.88);
  rails(79.81, 97.52, 201.16, 17.19, true);
  rails(201.16, 204.59, 97.52, 17.19);
  deck(204.73, 220.42, 89.32, 101.37, 17.4, 0.86);
  ribbon(204.94, 220.24, 101.03, 17.39, 20.38, [
    [206.72, 1.24, 2],
    [213.16, 2.41, 2],
    [218.1, 1.2, 1],
  ]);
  clad(red, 204.94, 205.29, 79.83, 100.64, 17.21, 20.42);
  clad(red, 219.83, 220.23, 95.38, 100.64, 17.21, 20.4);
  pane(blue, 82.81, 98.18, 204.87, 17.46, 20.17, 9, -1);
  deck(204.69, 220.52, 79.7, 101.32, 21.54, 1.22);
  for (const x of [206.72, 210.6, 214.43, 218.25]) F.box(x, 16.516, 99.58, 0.17, 0.08, 0.17, '#ffffde');
  // Parapets continue around the projected roof rather than shading
  // the lightwell. The roof membrane has raised seams and a drain curb.
  for (const [a, b, l, r, y] of [
    [204.75, 220.43, 79.8, 101.23, 21.58],
    [142.18, 190.86, 79.97, 85.63, 21.25],
  ]) {
    for (const x of [a, b]) F.box(x, y + 0.14, (l + r) / 2, 0.18, 0.31, r - l, sill);
    for (const z of [l, r]) F.box((a + b) / 2, y + 0.14, z, b - a, 0.31, 0.18, sill);
    for (let x = a + 1.5; x < b - 0.5; x += 1.51) F.box(x, y + 0.014, (l + r) / 2, 0.045, 0.034, r - l, '#8d8b85');
  }
  finish('风味餐厅 · 悬挑玻璃厅与折返梯');

  // Student activity hall: narrow copper return over an open corner.
  // The rest of the slot windows are on the long wall facing the office.
  const copper = tiles('学生活动中心 · 金属板', '#b67c66', 4, 5, 8.6, 7.9, false, 0.034);
  clad(copper, 177.75, 178.7, 101, 105.48, 8.93, 20.39);
  clad(brown, 180.83, 182.92, 102.91, 118.73, 0.08, 8.72);
  pane(dark, 103.13, 118.5, 183.01, 0.16, 4.07, 6, 1);
  pane(dark, 103.16, 118.55, 183.02, 4.64, 8.67, 6, 1);
  deck(180.12, 187.28, 105.69, 118.66, low, 0.56);
  rails(106.09, 118.62, 187.18, low, true);

  clad(copper, 177.75, 187.24, 105.48, 118.79, 8.93, 20.39);
  deck(177.74, 187.25, 105.47, 118.8, 8.94, 0.22);
  block(177.68, 187.28, 105.41, 118.84, 20.39, 20.49, '#795447');
  for (const z of [110.94, 113.32]) pane(dark, z - 0.24, z + 0.24, 187.31, 14.4, 17.82, 1, 1);
  clad(copper, 186.89, 193.89, 118.61, 118.89, 8.86, 20.39);
  clad(brown, 182.83, 192.67, 118.57, 118.84, 0.13, 8.86);
  pane(dark, 178.13, 182.71, 102.84, 0.17, 4.18, 3);
  clad(stone, 186.85, 187.21, 116.74, 117.33, 0.04, low);
  clad(brown, 177.81, 180.86, 102.92, 105.39, 0.03, 8.96);
  // Recessed bridge doors and the bronze edge of the soffit.
  for (const z of [106.44, 107.76, 116.93]) F.box(183.13, 5.98, z, 0.072, 0.69, 0.044, sill);
  F.box(187.26, 8.83, 112.14, 0.065, 0.2, 13.32, '#644035');
  // The office stair tower stops at the bridge: glass landing recessed
  // behind the jamb, with a clear opening between the bridge rails.
  clad(brown, 206.28, 213.65, 111.08, 122.35, 0.06, 19.48);
  clad(brown, 208.87, 213.68, 110.34, 121.98, 0.08, 19.63);
  deck(204.54, 207.48, 117.42, 117.79, high, 0.49);
  pane(dark, 114.62, 117.44, 206.16, 8.87, 12.36, 3, -1);
  rails(117.52, 117.74, 204.65, high, true);
  deck(206.19, 213.79, 111.01, 122.18, 19.77, 0.19);
  finish('学活与办公 · 内街桥头');

  // Paving follows the long axis of the street. Keep the central strip
  // stone and inset the brick rectangles flush either side of the planter.
  clad(grey, 166.53, 218.2, 78.94, 112.42, 0.035, 0.105);
  clad(grey, 183.57, 207.3, 112.42, 144.8, 0.034, 0.105);
  clad(grey, 190.81, 208.33, 47.2, 78.94, 0.034, 0.105);
  for (let j = 0; j < 6; j++) {
    const z = 111.29 + j * 5.13;
    for (const x of [184.1, 192.29, 200.48]) clad(paver, x, x + 7.54, z, z + 4.48, 0.107, 0.114);
  }
  for (let i = 0; i < 5; i++) {
    for (const x of [167.3 + i * 5.23, 202.18 + i * 5.23]) {
      if (x > 212.7) continue;
      clad(paver, x, x + 4.81, 85.82, 99.37, 0.106, 0.113);
    }
  }
  for (let i = 0; i < 4; i++) {
    const z = 65.3 + 4.8 * i;
    clad(paver, 194.45, 204.26, z, z + 4.39, 0.106, 0.113);
  }
  for (const [x, z, s, main] of [
    [197.3, 105, 1.14, true],
    [202.85, 61, 0.65, false],
    [196.08, 52, 0.54, false],
  ]) {
    const [u, , v] = F.xyz(x, 0, z);
    const tree = shaheCourtTree(T, scene, u, v, s, main ? 154 : Math.floor(z), main);
    tree.rotation.y = group.rotation.y;
    tree.position.y = 0.113;
  }
  function lamp(x, z, dir) {
    F.box(x, 1.88, z, 0.086, 3.6, 0.086, steel);
    F.box(x, 0.4, z, 0.146, 0.63, 0.146, trim);
    const arc = new T.QuadraticBezierCurve3(
      new T.Vector3(x, 2.42, z),
      new T.Vector3(x, 4.01, z),
      new T.Vector3(x + dir * 1.07, 3.49, z),
    );
    const pole = new T.Mesh(
      new T.TubeGeometry(arc, 12, 0.039, 6, false),
      new T.MeshStandardMaterial({ color: steel }),
    );
    pole.name = '内街 · 弯臂灯';
    group.add(pole);
    for (const [r, y, c] of [
      [0.23, 3.4, trim],
      [0.17, 3.36, '#fff7db'],
    ]) {
      const hood = new T.Mesh(new T.SphereGeometry(r, 14, 8), new T.MeshStandardMaterial({ color: c }));
      hood.scale.y = 0.47;
      hood.position.set(x + dir * 1.07, y, z);
      hood.name = '内街 · 路灯灯罩';
      group.add(hood);
    }
  }
  lamp(203.32, 113.54, -1);
  lamp(203.18, 91.76, -1);
  lamp(185.71, 92.76, 1);
  // Linear slot drains and two access covers between paving bands.
  for (const [x, z] of [
    [196.97, 113.66],
    [201.86, 101.31],
  ]) {
    F.box(x, 0.122, z, 0.62, 0.018, 0.44, trim);
    for (let i = 0; i < 9; i++) F.box(x - 0.264 + i * 0.066, 0.134, z, 0.026, 0.01, 0.394, '#959595');
  }
  for (const x of [188.46, 202.41]) F.box(x, 0.12, 93.56, 0.052, 0.012, 15.28, '#737472');
  // Four stream recycling bank on the office side.
  const bin = campusFrame(du + 119.32, dv + 203.72, Math.PI / 2 - 1.14);
  bin.box(0, 1.01, 0, 3.1, 1.84, 0.96, '#203b62');
  bin.box(0, 2.02, 0.04, 3.21, 0.33, 1.14, '#284e80');
  bin.sign(0, 2.02, 0.619, 3.09, 0.29, '生活垃圾投放站', '#e4f4ff', '#284e80').name = '内街 · 分类投放站';
  for (const [i, [color, label]] of [
    ['#ba2834', '有害垃圾'],
    ['#378557', '厨余垃圾'],
    ['#1375ae', '可回收物'],
    ['#5f6871', '其他垃圾'],
  ].entries()) {
    const x = (i - 1.5) * 0.75;
    bin.box(x, 0.625, 0.48, 0.713, 1.02, 0.16, trim);
    bin.sign(x, 0.625, 0.562, 0.713, 1.02, ' ', color, color).name = '内街 · 分类箱门板';
    bin.box(x, 1.47, 0.49, 0.58, 0.44, 0.033, '#0b151d');
    bin.sign(x, 0.64, 0.57, 0.62, 0.2, label, '#fcfdfb', color).name = '内街 · 分类箱';
  }
  for (const [x, z] of [
    [179.74, 92.63],
    [187.31, 85.63],
    [183.3, 99.98],
  ]) {
    clad(stone, x - 1.76, x + 1.76, z - 0.56, z + 0.56, 0.1, 0.52);
    for (let j = 0; j < 8; j++) F.box(x, 0.56, z + j * 0.143 - 0.49, 3.64, 0.087, 0.131, '#704436');
  }
  finish('生活内街 · 树池广场与街具');

  for (const { name, vertices, uv, map, roughness, metalness } of layers) {
    if (!vertices.length) continue;
    map.wrapS = map.wrapT = T.RepeatWrapping;
    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.Float32BufferAttribute(vertices, 3));
    geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
    geo.computeVertexNormals();
    const mesh = new T.Mesh(geo, new T.MeshStandardMaterial({ map, roughness, metalness, side: T.DoubleSide }));
    mesh.name = name;
    mesh.castShadow = mesh.receiveShadow = true;
    group.add(mesh);
  }
}
