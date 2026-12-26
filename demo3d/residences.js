/* Dormitories. The sill, louvre and sash positions are registered to the
 * 256-pixel bays of architecture.js. Use real reveals for silhouette edges,
 * texture detail for the smallest perforations. All dimensions in metres.
 * https://zsb.bupt.edu.cn/info/1044/1698.htm
 * https://hq.bupt.edu.cn/info/1010/1613.htm
 * https://commons.wikimedia.org/wiki/File:BUPT_shahe_dormitory.jpg
 * The colour and scale of details are estimates, not a facade survey. */
function shaheWindowDetails(f, b, end, n, bay, dy, floors, nearDoor, start, seed) {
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
      if (nearDoor(u, 0.3)) continue;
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
      if (y < 4.87 && nearDoor(x, bay)) continue;
      if (end) {
        if (sash !== 2) {
          box(x, y + dy * 0.36, 0.119, bay * 0.4, 0.068, 0.302, apron);
          box(x, y + dy * 0.64, 0.045, 0.048, dy * 0.55, 0.093, '#3b4242');
        }
        continue;
      }
      const pane = x - (bay * 27) / 256;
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
      if (k < 2 && Math.sin(seed + 3 * j) > -0.45) {
        for (let l = 0; l < 8; l++)
          box(
            x + 0.332 * bay,
            y + dy * (0.162 + l * 0.098),
            0.093,
            0.144 * bay,
            0.034,
            0.12,
            north ? '#b69057' : west ? '#965749' : '#865244',
          );
      }
      if (k > 0 && Math.sin(j * 5.71 + k * 1.76 + seed) > 0.52) {
        // Trim on the transom and unevenly drawn blinds.
        const w = bay * (0.075 + 0.057 * Math.cos(j + k + seed));
        box(
          pane + (sash % 2 ? -1 : 1) * (0.276 * bay - w / 2),
          y + dy * 0.61,
          0.012,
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
