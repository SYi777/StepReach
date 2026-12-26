/* Dormitories. The sill, louvre and sash positions are registered to the
 * 256-pixel bays of architecture.js. Use real reveals for silhouette edges,
 * texture detail for the smallest perforations. All dimensions in metres.
 * https://zsb.bupt.edu.cn/info/1044/1698.htm
 * https://hq.bupt.edu.cn/info/1010/1613.htm
 * https://commons.wikimedia.org/wiki/File:BUPT_shahe_dormitory.jpg
 * The colour and scale of details are estimates, not a facade survey. */
// One atlas shared by all residential blocks. Coordinates refer to panes,
// not entire bays, so the true window jambs remain registered to the grid.
function shahePanes(canvas, surface, mat, glazing) {
  const image = canvas(1024, 1024),
    c = image.getContext('2d');
  let state = 873097;
  const rng = () => (state = (Math.imul(1664525, state) + 1013904223) >>> 0) / 4294967296;
  const rect = (x, y, w, h, color) => {
    c.fillStyle = color;
    c.fillRect(x, y, w, h);
  };
  for (let i = 0; i < 64; i++) {
    c.save();
    c.translate(128 * (i % 8), 128 * Math.floor(i / 8));
    c.beginPath();
    c.rect(0, 0, 128, 128);
    c.clip();
    const top = ['#123c52', '#244459', '#264e66', '#183e53', '#476279', '#293e4c'][i % 6];
    const sky = c.createLinearGradient(0, 0, rng() * 24, 120);
    sky.addColorStop(0, top);
    sky.addColorStop(
      0.58,
      ['#376277', '#3c8196', '#6191a7', '#244555', '#314958', '#7399a8'][Math.floor(6 * rng())],
    );
    sky.addColorStop(1, ['#1f3846', '#283c49', '#384750', '#2e434d'][i % 4]);
    rect(0, 0, 128, 128, sky);
    // Interior shadow, folded curtains, awning light and reflected horizon.
    rect(0, 0, 128, 8 + rng() * 25, '#0c1c3240');
    rect(0, 120 - rng() * 8, 128, 27, '#1c273442');
    if (rng() > 0.51) rect(23 + rng() * 31, 17 + rng() * 13, 25, 1.5, '#f6ffe8a1');
    const reflect = 45 + rng() * 54;
    for (let j = 0; j < 8; j++) rect(j * 16, reflect - rng() * 9, 16, 87, '#22384821');
    for (const side of [-1, 1]) {
      const w = Math.floor(rng() ** 2 * 61);
      const color = ['#c6c3ac', '#81a0a9', '#7897a4', '#d6ccaf', '#8cb8c7', '#c1c4bc'][Math.floor(rng() * 6)];
      for (let x = 0; x < w; x += 2) {
        c.globalAlpha = 0.45 + 0.19 * Math.sin(0.5 * x) + 0.14 * rng();
        rect(side < 0 ? x : 126 - x, 4, 2.25, 124 - rng() * 4, color);
      }
      c.globalAlpha = 1;
    }
    rect(0, 0, 128, 6, '#11192166');
    rect(0, 0, 4, 128, '#11192155');
    rect(0, 121, 128, 2, '#c3dcef4a');
    c.restore();
  }
  const material = mat({ map: surface(image) });
  glazing(material);
  return function pane(faces, frame, x, low, high, width, key) {
    if (!faces.has(material)) faces.set(material, { vs: [], uv: [] });
    const { vs, uv } = faces.get(material);
    const a = frame.xyz(x - width / 2, low, 0.008),
      b = frame.xyz(x + width / 2, low, 0.008);
    const c = frame.xyz(x + width / 2, high, 0.008),
      d = frame.xyz(x - width / 2, high, 0.008);
    vs.push(...a, ...b, ...c, ...a, ...c, ...d);
    const slot = Math.floor((0.5 + 0.49999 * Math.sin(key * 19.833)) * 64);
    const l = ((slot % 8) + 0.026) / 8,
      r = l + 0.1185,
      t = 1 - (Math.floor(slot / 8) + 0.026) / 8,
      v = t - 0.1185;
    uv.push(l, v, r, v, r, t, l, v, r, t, l, t);
  };
}

// The short ends of the new graduate residences are mostly solid. A slim
// vertical band of stair lights runs through the wall from plinth to attic.
function shaheStairEnd({ box }, length, h, dy, floors, flip) {
  const mid = flip * length * 0.129,
    slot = Math.min(1.79, length * 0.128);
  box(0, h / 2, 0.146, length, h, 0.37, '#454343');
  for (const s of [-1, 1]) {
    const edge = mid + (s * slot) / 2,
      span = length / 2 - s * edge,
      x = edge + (s * span) / 2;
    box(x, h * 0.5, 0.228, span, h, 0.376, s === flip ? '#b5a294' : '#bba899');
    box(x, 0.36, 0.36, span, 0.72, 0.2, '#59534d');
    box(x, h - 0.21, 0.3, span, 0.43, 0.36, '#d2c7b8');
    box(edge + s * 0.083, h * 0.5, 0.427, 0.103, h, 0.113, '#caafa0');
  }
  for (let k = 0; k < floors; k++) {
    box(mid, dy * (k + 0.54), 0.346, slot, 0.739 * dy, 0.06, k % 3 === 1 ? '#436170' : '#344a57');
    box(mid, dy * (k + 0.54), 0.397, 0.057, 0.739 * dy, 0.076, '#887f71');
    box(mid, dy * (k + 0.25), 0.43, slot + 0.07, 0.065, 0.297, '#ada395');
    box(mid, dy * (k + 0.72), 0.397, slot, 0.075, 0.076, '#aba28f');
  }
}

// The ground floor is set back from the colonnade. Side returns close the
// ends, allowing a real shadow line and a continuous, walkable gallery.
function shaheLoggia({ box }, l, r, h) {
  const d = r - l,
    n = Math.max(1, Math.round(d / 4.9)),
    w = d / n;
  box((l + r) / 2, h * 0.5, -2.35, d, h, 0.24, '#a59780');
  box((l + r) / 2, h - 0.114, -1.02, d, 0.23, 2.79, '#aca697');
  box((l + r) / 2, 0.023, -0.32, d, 0.05, 4.52, '#b8b5a7');
  for (const side of [l, r]) box(side, h / 2, -1.07, 0.28, h, 2.6, '#aea28b');
  for (let i = 0; i <= n; i++) {
    const u = l + i * w;
    box(u, h / 2, 0.025, 0.51, h, 0.61, '#b5a889');
    box(u, 0.161, 0.025, 0.55, 0.32, 0.655, '#736e61');
    if (i === n) break;
    box(u + w / 2, 0.39 * h, -2.184, 0.685 * w, 0.78 * h, 0.12, '#304554');
    for (let j = 1; j <= 3; j++)
      box(u + w * (0.5 + (j - 2) * 0.17), 0.391 * h, -2.104, 0.054, 0.78 * h, 0.057, '#a09782');
    box(u + w / 2, h - 0.249, -1.025, 1.22, 0.053, 0.22, '#ece2c9');
  }
}
// Match the long rooftop bands and transverse service towers to the Oct 2024
// oblique. Positions use exactly the same west-grid skew as shahe_expansion.
function shaheResidenceCourts(model, boxes, campusFrame) {
  const grid = (u, v, a = 0) => campusFrame(u - 0.044 * (v + 162), v + 0.044 * (u + 217), Math.atan(0.044) + a);
  const group = (from, name) => {
    for (let k = from; k < boxes.length; k++) boxes[k][8] = name;
  };
  for (const [num, x, y, span, hand] of [
    [1, -155, -117, 80, 1],
    [2, -155, -203, 80, 1],
    [3, -248, -117, 80, -1],
    [4, -248, -203, 80, -1],
    [5, -351, -99.5, 59, -1],
    [6, -359.5, -165, 42, 1],
  ]) {
    const b = model.buildings.find((v) => v.id === 'yanxi_' + num);
    const start = boxes.length,
      h = b.h,
      { box } = grid(x, y, num === 6 ? -Math.PI / 4 : 0);
    const shaft = hand * (span * 0.5 - 13.2);
    const n = Math.floor((span - 22) / 2);
    for (let i = -2; i <= 2; i++) {
      const offset = -hand * 8.48,
        d = i * 3.32;
      for (const s of [-1, 1]) box(offset, h + 0.2, d + s * 0.78, n * 2, 0.4, 0.131, '#6d7376');
      box(offset, h + 0.471, d, n * 2, 0.129, 2.085, '#354b60');
      for (let k = 0; k <= n; k++) box(offset + (k - n / 2) * 2, h + 0.54, d, 0.033, 0.045, 2.086, '#b4b8b6');
      for (let z of [-1, 0, 1]) box(offset, h + 0.54, d + z * 1.023, n * 2, 0.038, 0.038, '#939fa2');
    }
    box(shaft, h + 1.59, 0, 6.37, 3.18, 15.85, '#b3a697');
    box(shaft, h + 3.21, 0, 6.78, 0.22, 16.18, '#ddd6c9');
    for (const s of [-1, 1]) {
      box(shaft, h + 1.61, s * 7.932, 3.58, 1.93, 0.122, '#4d504e');
      for (let j = -4; j <= 4; j++) box(shaft, h + 1.61 + j * 0.21, s * 8, 3.58, 0.071, 0.178, '#898885');
      box(shaft + s * 3.19, h + 0.3, 0, 0.16, 0.581, 15.88, '#81786b');
    }
    if (num < 5) {
      const f = grid(x + hand * 30.3, y + (num % 2 ? -1 : 1) * (num <= 2 ? 16 : 21), Math.PI / 2);
      for (let z of [-6, -3, 0, 3, 6]) {
        const w = num <= 2 ? 9 : 17;
        f.box(0, h + 0.39, z, w, 0.245, 2.05, '#435365');
        for (let k = -w / 2; k <= w / 2; k += 1.5) f.box(k, h + 0.546, z, 0.052, 0.067, 2.04, '#a7adab');
        for (let k of [-0.7, 0.7]) f.box(0, h + 0.15, z + k, w, 0.3, 0.142, '#646a6a');
      }
    }
    group(start, b.name + ' · 屋面板带与楼梯间');
  }
  // Low stone edging and pedestrian paving in the residential courtyards.
  const gardenStart = boxes.length;
  for (const [x, y, w, d, angle] of [
    [-30, 164.4, 38, 11.2, 0.049],
    [-20, 45, 50, 28, 0.012],
    [-18, -64, 49, 26, 0],
    [-31, 230, 53, 25, 0],
  ]) {
    const { box } = campusFrame(x, y, angle);
    const n = Math.ceil(w / 1.12);
    for (let j = 0; j < n; j++) {
      const u = ((j + 0.5) * w) / n - w / 2;
      for (const side of [-1, 1]) {
        box(u, 0.037, side * 0.564, w / n - 0.012, 0.052, 1.12, j % 3 ? '#aaa698' : '#b0afa1');
        box(u, 0.089, side * (d / 2), w / n - 0.01, 0.169, 0.18, '#a79e8b');
        if (j % 2 === 1) box(u, 0.091, side * 1.22, 1.09, 0.171, 0.123, '#a79d86');
      }
    }
    for (let j = 0; j < Math.floor(d / 1.01); j++) {
      const z = -d / 2 + 0.52 + j * 1.01;
      for (const u of [-w * 0.285, w * 0.215]) box(u, 0.044, z, 1.28, 0.043, 0.87, '#b0ada1');
      for (const u of [-w / 2, w / 2]) box(u, 0.089, z, 0.18, 0.169, 1.009, '#ac9f88');
    }
    for (const u of [-w * 0.38, w * 0.4])
      for (const s of [-1, 1]) {
        for (const a of [-1, 1]) box(u + a * 0.714, 0.241, s * 1.97, 0.12, 0.375, 0.59, '#61615d');
        for (let i = -2; i <= 2; i++) box(u, 0.472, s * 1.97 + i * 0.121, 2.23, 0.092, 0.112, '#885a3b');
      }
  }
  // Access ramp canopy on the east side of the north residential lawn.
  const n = campusFrame(-6.33, 163, 0.04);
  for (const s of [-1, 1]) {
    n.box(s * 1.976, 0.456, 0, 0.247, 0.926, 11.2, '#b9ae99');
    for (let i = 0; i <= 7; i++) n.box(s * 1.98, 1.443, (i - 3.5) * 1.56, 0.058, 1.054, 0.061, '#9c9d95');
    for (let j = 0; j < 4; j++) n.box(s * 1.98, 1.231 + j * 0.233, 0, 0.074, 0.061, 11, '#999b95');
    for (let i of [-5.27, 0, 5.27]) n.box(s * 1.96, 2.07, i, 0.097, 2.285, 0.109, '#8d9594');
    n.box(s * 1.966, 3.265, 0, 0.127, 0.208, 11.16, '#666f6f');
  }
  for (let j = -5; j <= 5; j++) {
    n.box(0, 3.323, j, 4.35, 0.081, 0.968, '#71909b');
    n.box(0, 3.386, j + 0.5, 4.45, 0.111, 0.057, '#c1c5be');
  }
  group(gardenStart, '公寓内庭 · 花园与坡道雨棚');
}

function shaheWindowDetails(f, b, end, n, bay, dy, floors, nearDoor, start, seed, panes, faces, gallery) {
  const { box } = f,
    { lift = 0, h, style } = b;
  const west = style === 'dorm',
    north = style === 'north';
  const apron = north ? '#91816b' : west ? '#a8a198' : '#94837c';
  const length = n * bay;
  if (length < 6) return;
  // Flashing, collars and drain shoes. Don't leave downpipes hanging over a passage.
  if (!lift)
    for (let j = 0; j < n; j += 6) {
      const u = (j + 0.013) * bay - length / 2 + 0.31;
      if (nearDoor(u, 0.3) || gallery(u)) continue;
      box(u, h / 2 + 0.08, 0.353, 0.102, h - 0.23, 0.112, apron);
      box(u, 0.42, 0.402, 0.148, 0.77, 0.18, '#555a5b');
      for (let k = 1; k < floors; k++) box(u, k * dy + 0.08, 0.39, 0.16, 0.047, 0.095, '#625e59');
      box(u, h - 0.19, 0.34, 0.31, 0.265, 0.22, '#76736b');
    }
  for (let j = 0; j < n; j++) {
    const x = (j + 0.5) * bay - length / 2;
    const sash = (j + 4 * start) % 4;
    for (let k = 0; k < floors; k++) {
      const y = lift + k * dy;
      if ((k === 0 && gallery(x)) || (y < 4.87 && nearDoor(x, bay))) continue;
      if (end) {
        if (sash !== 2) {
          box(x, y + dy * 0.36, 0.119, bay * 0.4, 0.068, 0.302, apron);
          box(x, y + dy * 0.64, 0.045, 0.048, dy * 0.55, 0.093, '#3b4242');
        }
        continue;
      }
      const pane = x - (bay * 27) / 256;
      const aspect = !west && sash === 2;
      panes(
        faces,
        f,
        pane,
        y + dy * (aspect ? 0.16 : 0.411),
        y + 0.904 * dy,
        0.569 * bay,
        seed + j * 3.245 + k * 17.189,
      );
      if (west) {
        box(
          pane + (sash % 2 ? -1 : 1) * 0.13 * bay,
          y + 0.654 * dy,
          0.031,
          0.052,
          dy * 0.495,
          0.076,
          '#43413f',
        );
        box(pane, y + 0.807 * dy, 0.036, 0.57 * bay, 0.037, 0.072, '#404143');
        box(pane, y + 0.267 * dy, 0.086, 0.59 * bay, 0.215 * dy, 0.143, '#78675c');
        box(pane, y + 0.16 * dy, 0.225, 0.81 * bay, 0.091, 0.53, '#d3c8b3');
      }
      const u = pane + (bay * (sash % 2 ? 31 : -33)) / 256;
      box(u, y + dy * 0.664, 0.036, 0.052, dy * 0.49, 0.076, '#343738');
      if (!west) box(pane, y + dy * 0.808, 0.041, bay * 0.59, 0.047, 0.084, '#3c4447');
      if (!west && sash === 2) {
        for (let m = -4; m <= 4; m++)
          box(pane + m * bay * 0.054, y + 0.246 * dy, 0.171, 0.021, 0.27 * dy, 0.025, '#4b4f4e');
      }
      // Individual metal louvre reveals, recessed balustrades on the west wings.
      if (west) {
        box(pane, y + dy * 0.515, 0.192, bay * 0.606, 0.042, 0.046, '#444442');
        for (let m of [-1, 0, 1])
          box(pane + m * bay * 0.286, y + dy * 0.45, 0.19, 0.037, dy * 0.134, 0.045, '#4f4e4a');
      }
      // Blue fins in the older courtyard (2019, 02:07) and alternating
      // orange and russet in the southern court (2022 cycling film, 04:57).
      const vent = north
        ? ['yb5', 'yb6', 'yb56'].includes(b.id)
          ? '#457ca4'
          : '#be9757'
        : west
          ? '#995e48'
          : b.id === 'yn5'
            ? ['#b0683d', '#d69d42', '#893f34'][(j + k + 1) % 3]
            : '#854838';
      if (!west) {
        box(x + 0.332 * bay, y + 0.524 * dy, 0.03, bay * 0.14, 0.785 * dy, 0.047, vent);
        if (k === 0 && !lift) {
          const lo = aspect ? 0.16 : 0.39;
          // Projected bars and side returns, from 02:48 of the cycling film.
          for (let s of [-1, 1])
            box(
              pane + s * bay * 0.311,
              y + (dy * (lo + 0.916)) / 2,
              0.234,
              0.036,
              dy * (0.916 - lo),
              0.398,
              '#989d9c',
            );
          for (let a = 0; a <= 10; a++)
            box(
              pane + (a - 5) * bay * 0.061,
              y + (dy * (lo + 0.916)) / 2,
              0.438,
              0.018,
              dy * (0.916 - lo),
              0.025,
              '#b1b4ac',
            );
          for (let t of [lo, 0.79, 0.916]) box(pane, y + dy * t, 0.438, bay * 0.639, 0.047, 0.051, '#a3a39d');
        }
      }
      if (k < 2 && Math.sin(seed + 3 * j) > -0.45) {
        for (let l = 0; l < 8; l++)
          box(x + 0.332 * bay, y + dy * (0.162 + l * 0.098), 0.093, 0.144 * bay, 0.034, 0.12, vent);
      }
      if (k > 0 && Math.sin(j * 5.71 + k * 1.76 + seed) > 0.52) {
        // Trim on the transom and unevenly drawn blinds.
        const w = bay * (0.075 + 0.057 * Math.cos(j + k + seed));
        box(
          pane + (sash % 2 ? -1 : 1) * (0.276 * bay - w / 2),
          y + dy * 0.61,
          0.021,
          w,
          0.367 * dy,
          0.019,
          k % 2 ? '#9a9c9b' : '#b3aea0',
        );
      }
    }
  }
}

// The hand-drawn ground floor plan only locates the openings. The older
// porticoes and the west metal ceilings are modelled separately.
function shaheThreshold(T, scene, f, p, planter) {
  const { box, xyz, sign } = f,
    west = p.id.includes('yanxi'),
    north = p.id.includes('yanbei'),
    covered = p.number <= 3;
  const name = p.title.slice(0, 3),
    num = p.title[3];
  const frame = west ? '#646661' : north ? '#827661' : '#715850',
    steel = '#a5a6a3';
  const pier = west ? '#99968f' : north ? '#b4a68e' : '#ab9081';
  const signBase = west ? '#204f98' : north ? '#174c73' : '#5f2b23';
  // Thin metal rainscreen with expressed joints. A flush corridor keeps the
  // first three sideways approaches clear of columns, furniture and flowers.
  for (let side of [-1, 1]) {
    const col = side * 3.638;
    box(col, 1.83, 0.624, 0.872, 3.66, 0.492, '#393c3c');
    for (let k = 0; k < 5; k++) box(col, k * 0.737 + 0.368, 0.878, 0.853, 0.725, 0.032, pier);
    box(col, 0.17, 0.907, 0.874, 0.318, 0.06, '#585854');
    for (let j of [-1, 1]) box(col + j * 0.416, 1.97, 0.916, 0.026, 3.29, 0.029, steel);
    box(side * 2.135, 1.55, 0.76, 0.056, 2.78, 0.062, '#a5a197');
    for (let z of [1.07, 1.68]) box(side * 0.237, z, 0.812, 0.059, 0.054, 0.129, '#b3ae97');
    if (!covered) {
      box(side * 3.33, 0.32, 3.6, 1.52, 0.58, 0.94, '#624639');
      box(side * 3.33, 0.63, 3.6, 1.59, 0.095, 1, '#a5947c');
      for (let n = 0; n < 13; n++)
        box(side * 3.33 - 0.706 + 0.118 * n, 0.336, 4.076, 0.103, 0.473, 0.062, '#93664b');
      for (let d of [-1, 1]) box(side * 3.33 + d * 0.7, 0.33, 4.098, 0.06, 0.53, 0.064, '#494644');
      planter(xyz, side, north ? '#d7bc78' : num % 2 ? '#ef7666' : '#f9bf61');
      // Short railing to each side of the level approach.
      for (let d of [1.24, 2.946, 4.51]) {
        box(side * 2.33, 0.492, d, 0.057, 0.988, 0.057, steel);
        box(side * 2.33, 0.072, d, 0.132, 0.14, 0.132, '#686e70');
      }
      for (let z of [0.375, 0.689, 0.996]) box(side * 2.33, z, 2.87, 0.048, 0.048, 3.32, steel);
    }
    box(side * 4.1, 4.05, 1.633, 0.14, 0.857, 3.13, frame);
    // Two tube lights in the older galleries.
    if (!west) {
      box(side * 2.04, 3.57, 1.95, 1.76, 0.105, 0.22, '#424b4c');
      box(side * 2.04, 3.516, 1.95, 1.634, 0.033, 0.144, '#fff5da');
    }
  }
  // Brushed metal fascia and soffit, using a darker backing to pick up seams.
  box(0, 4.047, 1.624, 8.29, 0.84, 3.161, '#3d3e3d');
  for (let j = 0; j < 9; j++)
    for (let i = 0; i < 3; i++)
      box((j - 4) * 0.912, 3.619, 0.639 + i * 1.019, 0.904, 0.035, 1.008, west ? '#787a78' : '#ada393');
  box(0, 4.526, 1.659, 8.44, 0.124, 3.368, steel);
  box(0, 3.702, 3.238, 8.336, 0.053, 0.079, steel);
  box(0, 4.091, 3.223, 8.326, 0.712, 0.08, frame);
  for (let j = -3; j <= 3; j++) box(j * 1.06, 4.091, 3.27, 0.009, 0.714, 0.009, '#383733');
  if (west) {
    const disk = new T.CylinderGeometry(0.157, 0.157, 0.087, 32);
    const diffuser = new T.MeshStandardMaterial({
      color: 0xffefd5,
      emissive: 0xfff8da,
      emissiveIntensity: 0.52,
    });
    for (const x of [-2.72, 0, 2.72]) {
      const o = new T.Mesh(disk, diffuser);
      o.name = '雁西园 · 筒灯';
      o.position.set(...xyz(x, 3.56, 2.166));
      scene.add(o);
    }
  }
  // Repeated metal letters replace the former dispatch title and the sequence
  // number printed on the building. A plaque always carries the building number.
  sign(0, 4.09, 3.278, 4.36, 0.48, name + '  ' + num + ' 号楼', '#f6f2df', '#00000000');
  sign(3.637, 2.143, 0.94, 0.622, 0.435, num + '号', '#ffffff', signBase);
  sign(3.637, 1.855, 0.94, 0.622, 0.173, name, '#ffffff', signBase);
  sign(-3.638, 2.06, 0.941, 0.605, 0.229, '访客登记', '#153a5d', '#e0e4d9');
  box(-3.638, 1.47, 0.969, 0.253, 0.412, 0.104, '#353837');
  box(-3.638, 1.48, 1.028, 0.189, 0.321, 0.028, '#14202a');
  box(-3.638, 1.39, 1.046, 0.144, 0.043, 0.012, '#4dd2b5');
  box(-3.638, 1.589, 1.046, 0.056, 0.055, 0.012, '#658da5');
  box(0, 3.237, 0.777, 1.442, 0.371, 0.086, '#214c42');
  sign(0, 3.237, 0.828, 1.374, 0.34, '安全出口   EXIT', '#e5f8eb', '#255146');
  // Granite threshold, recessed mat and drainage grate, flush to the apron.
  box(0, 0.017, 1.264, 6.35, 0.028, 0.994, '#948d84');
  box(0, 0.035, 1.28, 2.68, 0.011, 0.843, '#4a4140');
  for (let k = 0; k < 22; k++) box(0, 0.042, 0.91 + k * 0.034, 2.641, 0.004, 0.012, '#766962');
  box(0, 0.012, 1.899, 6.58, 0.018, 0.121, '#393c3a');
  for (let k = 0; k < 80; k++) box(-3.226 + k * 0.082, 0.025, 1.899, 0.041, 0.008, 0.119, steel);
}

function shaheResidences(T, model, scene, boxes, towers, frame, campusFrame) {
  shaheResidenceCourts(model, boxes, campusFrame);
  // The old model was open to the sky underneath the residential bridges.
  // Fit soffits, transverse beams, services and lights above the clear height.
  for (const b of model.buildings.filter((b) => b.lift && ['north', 'south'].includes(b.style))) {
    const from = boxes.length,
      [a, c, d] = b.pts;
    const len = Math.hypot(c[0] - a[0], c[1] - a[1]),
      depth = Math.hypot(d[0] - c[0], d[1] - c[1]);
    const f = frame((a[0] + d[0]) / 2, (a[1] + d[1]) / 2, Math.atan2(c[1] - a[1], c[0] - a[0]));
    const h = b.lift;
    f.box(0, h, 0, len, 0.21, depth, '#ada596');
    const spans = Math.ceil(len / 5.28);
    for (let i = 0; i <= spans; i++) {
      const u = (i / spans - 0.5) * (len - 0.44);
      f.box(u, h - 0.318, 0, 0.426, 0.521, depth, '#b4a995');
      if (i === spans) continue;
      for (let s of [-1, 1]) {
        f.box(u + (len / spans) * 0.5, h - 0.225, s * depth * 0.233, 1.52, 0.192, 0.344, '#797871');
        f.box(u + (len / spans) * 0.5, h - 0.338, s * depth * 0.233, 1.418, 0.062, 0.268, '#ffefd1');
      }
    }
    for (let k = 0; k < 3; k++)
      f.box(0, h - 0.681, depth * 0.344 - k * 0.21, len, 0.111, 0.111, k ? '#77746d' : '#7f4334');
    for (let i = from; i < boxes.length; i++) boxes[i][8] = b.name + ' · 架空层';
  }
  for (const p of model.walkins) {
    const from = boxes.length,
      f = frame(...p.wall, p.angle);
    if (p.id === 'yb5' || p.id === 'yn3' || p.id === 'yn5') {
      f.box(0, 1.733, 0.117, 2.67, 3.47, 0.363, '#b1a58d');
      f.box(0, 1.196, 0.341, 1.982, 2.392, 0.127, '#324248');
      f.box(0, 2.96, 0.31, 1.348, 0.632, 0.092, '#364d5c');
      for (const y of [0.126, 2.331]) f.box(0, y, 0.414, 2.043, 0.087, 0.105, '#82857c');
      for (const u of [-0.975, 0, 0.975]) f.box(u, 1.17, 0.413, 0.067, 2.385, 0.105, '#72746c');
      for (const u of [-0.155, 0.155]) f.box(u, 1.17, 0.492, 0.032, 0.42, 0.076, '#c2c1b0');
      f.box(0, 3.654, 0.891, 3.126, 0.104, 1.799, '#94a4a4');
      for (const u of [-1.383, 0, 1.383]) f.box(u, 3.599, 0.891, 0.07, 0.109, 1.854, '#818586');
      f.sign(0, 2.509, 0.402, 1.502, 0.22, p.title);
      for (let i = from; i < boxes.length; i++) boxes[i][8] = p.title + ' · 人行入口';
      continue;
    }
    f.box(0, 1.82, 0.32, 5.8, 3.64, 0.72, '#716d61');
    f.box(0, 1.678, 0.71, 4.74, 3.33, 0.083, '#304951');
    f.box(0, 3.74, 1.18, 6.28, 0.296, 2.56, '#515354');
    f.box(0, 3.83, 1.18, 6.33, 0.093, 2.62, '#b2ada1');
    for (let j = -2; j <= 2; j++) f.box(1.147 * j, 1.622, 0.792, 0.063, 3.28, 0.096, '#a6a9a2');
    for (let y of [0.184, 1.243, 2.71, 3.32]) f.box(0, y, 0.794, 4.733, 0.072, 0.084, '#a8a799');
    for (let s of [-1, 1]) f.box(0.247 * s, 1.417, 0.896, 0.05, 0.693, 0.108, '#c6bd9e');
    f.sign(0, 3.437, 0.827, 2.31, 0.323, p.title);
    for (let i = from; i < boxes.length; i++) boxes[i][8] = p.title + ' · 人行入口';
  }
}

// Give the glass a genuine second depth layer, including the side returns,
// reception counter and interior circulation. Layout is an illustrative fit-out.
function shaheLobby({ box, sign }, p) {
  const left = p.number % 2 ? -1 : 1;
  const finish = p.number > 4 ? '#c1b4a0' : p.number === 2 ? '#b9b9a5' : '#c8b7a5';
  box(0, 4.01, 0.185, 7.94, 0.98, 0.748, '#504d47');
  box(0, 3.55, -2.51, 6.71, 0.152, 6.42, finish);
  box(0, 0.019, -2.5, 6.684, 0.043, 6.41, '#8a877e');
  box(0, 1.79, -5.78, 6.672, 3.63, 0.221, finish);
  for (let side of [-1, 1]) {
    box(side * 3.274, 1.79, -2.49, 0.319, 3.61, 6.42, finish);
    box(side * 3.59, 1.72, 0.09, 0.778, 3.43, 0.591, '#73645a');
    box(side * 3.167, 1.83, 0.726, 0.107, 3.52, 0.113, '#4d5051');
    box(side * 3.084, 0.21, -2.58, 0.098, 0.39, 6.12, '#65635e');
    for (let k = 0; k < 4; k++) box(side * 1.475, 3.452, -0.138 - k * 1.566, 1.172, 0.068, 0.322, '#fffbe1');
    for (let k = 0; k < 6; k++) box(side * 3.081, 1.84, -0.464 - k * 0.877, 0.074, 2.83, 0.03, '#867d71');
  }
  // Rear doorway, side stair, illuminated lintel and desk.
  box(-left * 0.212, 1.32, -5.61, 2.76, 2.69, 0.194, '#383e41');
  for (let i = 0; i < 7; i++)
    box(-left * 0.212, 0.093 + i * 0.158, -3.864 - i * 0.244, 2.484, 0.173, 0.255, '#b0a899');
  for (let s of [-1, 1]) box(-left * 0.212 + s * 1.32, 1.32, -5.415, 0.11, 2.69, 0.126, '#96928a');
  box(-left * 0.212, 2.81, -5.375, 1.667, 0.293, 0.15, '#215a43');
  box(left * 2.217, 0.57, -1.519, 1.716, 1.094, 2.591, '#7a523b');
  box(left * 2.217, 1.121, -1.519, 1.833, 0.096, 2.662, '#daceb9');
  box(left * 2.192, 1.337, -0.742, 0.098, 0.32, 0.15, '#3f4246');
  box(left * 2.192, 1.527, -0.742, 0.65, 0.389, 0.072, '#25292b');
  for (let i = 0; i < 4; i++) {
    const u = (i - 1.5) * 0.916;
    box(u, 0.54, -2.867, 0.161, 1.043, 1.342, '#808a8e');
    box(u, 1.108, -2.867, 0.169, 0.122, 1.379, '#262d31');
    box(u, 1.117, -2.161, 0.122, 0.068, 0.024, '#57d7b1');
  }
  // Concrete forecourt with distinct aggregate, run-off joints and narrow edging.
  for (let i = 0; i < 14; i++)
    for (let j = 0; j < 11; j++) {
      const d = 0.373 + j * 0.742,
        u = (i - 6.5) * 0.743;
      const shade = ['#aba79e', '#acaba6', '#b6afa5', '#b0aca4', '#b4ada5'][
        (i * 5 + j * 11 + i * j + p.number) % 5
      ];
      box(u, 0.001, d, 0.736, 0.008, 0.736, shade);
    }
}
