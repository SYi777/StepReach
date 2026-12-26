/* Street-facing openwork screens. BUPT Shahe, Jun 2019
 * https://www.bilibili.com/video/BV1zJ411y7ch/?t=114
 * https://www.bilibili.com/video/BV1bh411o7Rz/?t=13
 * Inspired by the metal panels, with decorative, non-encoded cells. */
function shaheWestEntry(T, scene, boxes, campusFrame, canvas, surface) {
  const from = boxes.length;
  const pattern = canvas(512, 512),
    ctx = pattern.getContext('2d');
  ctx.fillStyle = '#ecece7';
  ctx.fillRect(0, 0, 512, 512);
  let seed = 113;
  const rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  for (let i = 0; i < 27; i++)
    for (let j = 0; j < 27; j++) {
      const x = 13 + 18 * i,
        y = 13 + 18 * j;
      const ix = i > 19 ? i - 20 : i,
        iy = j > 19 ? j - 20 : j;
      const finder = ix < 7 && iy < 7 && (i < 7 || j < 7);
      if (finder) {
        if ([0, 2, 3].includes(Math.max(Math.abs(ix - 3), Math.abs(iy - 3)))) ctx.clearRect(x, y, 18, 18);
      } else if (rand() > 0.487) {
        ctx.clearRect(x, y, rand() > 0.55 ? 18 : 16, rand() > 0.42 ? 18 : 16);
      }
    }
  // Narrow structural webs keep islands attached to the frame.
  for (let j = 0; j < 28; j++) {
    ctx.fillRect(12 + j * 18, 0, 1, 512);
    ctx.fillRect(0, 12 + j * 18, 512, 1);
  }
  const tex = surface(pattern);
  tex.wrapS = tex.wrapT = T.RepeatWrapping;
  const skin = new T.MeshStandardMaterial({
    map: tex,
    roughness: 0.35,
    metalness: 0.24,
    side: T.DoubleSide,
    alphaTest: 0.46,
    transparent: true,
  });
  const vertices = [],
    uvs = [];
  const wall = '#874737',
    cap = '#b6a99a',
    steel = '#b6bab9';
  function skinPanel(f, x, z, y, w, h, side = false) {
    const cols = Math.max(1, Math.round(w / 2.36)),
      rows = Math.max(1, Math.round(h / 2.36));
    const point = (i, j) => f.xyz(x + (side ? 0 : i * w), y + j * h, z + (side ? i * w : 0));
    for (const [i, j] of [
      [0, 0],
      [1, 0],
      [1, 1],
      [0, 0],
      [1, 1],
      [0, 1],
    ]) {
      vertices.push(...point(i, j));
      uvs.push(i * cols, j * rows);
    }
    for (let i = 0; i <= cols; i++) {
      const a = (i * w) / cols;
      f.box(x + (side ? 0 : a), y + h * 0.5, z + (side ? a : 0), 0.079, h + 0.08, 0.079, steel);
    }
    for (let i = 0; i <= rows; i++)
      f.box(
        x + (side ? 0 : w / 2),
        y + (i * h) / rows,
        z + (side ? w / 2 : 0),
        side ? 0.096 : w,
        0.075,
        side ? w : 0.096,
        steel,
      );
  }
  for (const s of [-1, 1]) {
    const f = campusFrame(-442.1, 105.4 + s * 20.5, -Math.PI / 2);
    const depth = 2.43;
    for (const d of [-depth, depth]) {
      skinPanel(f, -9.72, d, 6.14, 19.44, 4.86);
      for (const x of [-9.72, 2.43]) skinPanel(f, x, d, 1.28, 7.29, 4.86);
    }
    for (const x of [-9.72, 9.72, -2.43, 2.43]) {
      skinPanel(f, x, -depth, 1.28, depth * 2, Math.abs(x) > 3 ? 9.72 : 4.86, true);
    }
    for (const x of [-6.075, 6.075]) {
      f.box(x, 0.676, 0, 7.47, 1.352, 5.04, wall);
      f.box(x, 1.317, 0, 7.54, 0.096, 5.16, cap);
      for (const d of [-2.3, 2.3])
        for (const i of [-1, 1]) f.box(x + i * 3.49, 5.896, d, 0.227, 10.23, 0.22, '#c2c4bf');
    }
    for (const side of [-1, 1]) {
      f.box(side * 2.39, 3.06, 0, 0.126, 6.12, 4.89, '#c4c5bc');
      for (const level of [1.38, 3.76, 6.19, 8.58, 10.91]) {
        for (const x of [-6.075, 6.075]) f.box(x, level, side * 2.295, 7.29, 0.082, 0.181, '#d6d8d0');
      }
      for (const z of [-2.39, 2.39]) f.box(side * 9.67, 5.77, z, 0.153, 10.63, 0.14, '#e0e2dd');
    }
    for (let j = -7; j <= 7; j++) f.box(j * 1.215, 10.78, 0, 0.085, 0.35, 4.77, '#acb4b4');
    f.box(0, 11.01, 0, 19.67, 0.132, 5.06, '#d3d4d1');
    f.box(0, 6.118, 0, 4.85, 0.102, 4.86, '#adaea8');
  }
  const f = campusFrame(-445.6, 125.9, -Math.PI / 2);
  f.box(0, 1.432, 0, 21.82, 2.86, 1.22, wall);
  f.box(0, 2.887, 0, 21.976, 0.078, 1.36, cap);
  f.box(0, 0.205, 0, 21.94, 0.41, 1.39, '#645e58');
  for (let i = -4; i <= 4; i++) f.box(i * 2.398, 2.931, 0, 0.015, 0.018, 1.36, '#857669');
  f.sign(0.58, 1.923, 0.649, 15.48, 1.45, '北 京 邮 电 大 学', '#e8bc62', '#00000000');
  f.sign(
    0.58,
    0.994,
    0.635,
    15.48,
    0.447,
    'BEIJING UNIVERSITY OF POSTS AND TELECOMMUNICATIONS',
    '#e9c577',
    '#00000000',
  );
  // From outside, +x points south. The simulated pickup lies at x=3.97,
  // so the two lanes need open space from |x|=1.5 to 6.5 m. The gates are
  // folded back beside the guard booths, not across the marked pickup.
  const post = campusFrame(-443.6, 105.42, -Math.PI / 2);
  const dark = '#303b40',
    silver = '#a9b4b2',
    light = '#d3d4cb';
  const rails = [];
  function strut(x, h, d, dx, dh, r) {
    const n = Math.hypot(dx, dh),
      ux = (-dh * r) / n,
      uy = (dx * r) / n;
    for (const z of [d - r, d + r]) {
      for (const [a, b] of [
        [0, -1],
        [1, -1],
        [1, 1],
        [0, -1],
        [1, 1],
        [0, 1],
      ])
        rails.push(...post.xyz(x + dx * a + ux * b, h + dh * a + uy * b, z));
    }
    for (const s of [-1, 1]) {
      for (const [a, b] of [
        [0, -1],
        [1, -1],
        [1, 1],
        [0, -1],
        [1, 1],
        [0, 1],
      ])
        rails.push(...post.xyz(x + dx * a + ux * s, h + dh * a + uy * s, d + r * b));
    }
  }
  for (const side of [-1, 1]) {
    const x = side * 8.26;
    // Sill, weatherboards, corner mullions, sliding service window and
    // layered metal fascia. The door faces the interior of the campus.
    post.box(x, 0.08, -0.72, 2.4, 0.16, 3.46, '#817a70');
    post.box(x, 1.47, -0.72, 2.2, 2.76, 3.17, '#645746');
    post.box(x, 1.79, -0.72, 2.238, 1.53, 3.21, '#374f59');
    post.box(x, 0.985, -0.72, 2.33, 0.094, 3.31, silver);
    for (const z of [-2.34, 0.912]) {
      for (const k of [-1, 0, 1]) post.box(x + k * 1.093, 1.49, z, 0.074, 2.68, 0.083, silver);
      for (const y of [1.11, 2.28, 2.57]) post.box(x, y, z, 2.23, 0.047, 0.084, dark);
    }
    for (const t of [-1, 1]) {
      for (const y of [1.095, 2.28, 2.57]) post.box(x + t * 1.125, y, -0.72, 0.073, 0.04, 3.21, dark);
      for (let j = -1; j <= 1; j++)
        post.box(x + t * 1.13, 1.81, -0.72 + 1.05 * j, 0.061, 1.48, 0.047, silver);
    }
    for (let j = 0; j < 7; j++) post.box(x, 0.23 + j * 0.1, 0.885, 2.14, 0.021, 0.035, '#927e63');
    post.box(x, 2.82, -0.72, 2.52, 0.124, 3.61, dark);
    post.box(x, 2.94, -0.72, 2.65, 0.16, 3.77, '#635e58');
    post.box(x, 3.05, -0.72, 2.7, 0.069, 3.86, silver);
    post.box(x, 1.021, 1.04, 1.89, 0.068, 0.34, '#c5c0b6');
    post.box(x, 2.65, 1.03, 1.13, 0.39, 0.14, '#224350');
    post.sign(x, 2.65, 1.11, 1.07, 0.34, '门 卫', '#f4eee0', '#224350');
    // Partly retracted concertina rail on rubber rollers and its drive unit.
    for (let j = 0; j < 7; j++) {
      const u = side * (6.79 + 0.195 * j);
      post.box(u, 0.742, 1.53, 0.049, 1.33, 0.21, '#88908f');
      post.box(u, 0.104, 1.53, 0.137, 0.208, 0.236, '#20282b');
      post.box(u, 1.423, 1.53, 0.084, 0.07, 0.258, dark);
      if (j < 5) for (const k of [-1, 1]) strut(u, 0.753 + k * 0.398, 1.66, side * 0.39, -k * 0.796, 0.022);
    }
    const cab = side * 8.35;
    post.box(cab, 0.724, 1.57, 0.73, 1.43, 0.52, '#592c24');
    post.box(cab, 0.9, 1.85, 0.59, 0.71, 0.05, dark);
    for (let j = -2; j <= 2; j++) post.box(cab, 0.914 + j * 0.121, 1.882, 0.49, 0.028, 0.019, '#894f2e');
    post.box(cab, 1.521, 1.57, 0.193, 0.183, 0.18, '#d49738');
    // Vertical arms in their fully raised position.
    const pole = side * 0.83;
    post.box(pole, 0.512, 1.33, 0.34, 1.024, 0.42, '#aa4c2d');
    post.box(pole, 1.047, 1.33, 0.383, 0.126, 0.47, dark);
    post.box(pole, 2.678, 1.32, 0.092, 3.226, 0.112, light);
    for (let i = 0; i < 5; i++) post.box(pole, 1.378 + 0.6 * i, 1.32, 0.099, 0.277, 0.123, '#ab3928');
    post.box(side * 0.64, 1.01, -0.56, 0.084, 2.02, 0.084, silver);
    post.box(side * 0.64, 2.035, -0.56, 0.302, 0.23, 0.464, light);
    post.box(side * 0.64, 2.035, -0.312, 0.202, 0.146, 0.045, dark);
  }
  // The interior photograph shows a small two-by-two perforated screen
  // on its own centre island. The existing pick-up line is 3.97 m south.
  post.box(0, 0.094, -2.39, 3.56, 0.188, 2.15, '#b6aea1');
  post.box(0, 0.85, -2.39, 3.16, 1.47, 1.16, wall);
  post.box(0, 1.62, -2.39, 3.26, 0.14, 1.28, cap);
  for (const z of [-2.63, -2.15]) {
    for (const x of [-1.52, 0]) for (const y of [1.69, 3.21]) skinPanel(post, x, z, y, 1.52, 1.52);
    for (const x of [-1.53, 0, 1.53]) post.box(x, 3.21, z, 0.082, 3.08, 0.097, light);
    for (const y of [1.69, 3.21, 4.73]) post.box(0, y, z, 3.13, 0.094, 0.09, silver);
  }
  // Covered elevated alignment along Nanfeng Road. Keep the street-facing
  // camera between piers, clear of both campus lanes and the pickup point.
  const rail = campusFrame(-466, 106, Math.PI / 2);
  rail.box(0, 8.38, 0, 959, 1.47, 9.62, '#98999b');
  for (const sign of [-1, 1]) {
    rail.box(0, 9.36, sign * 4.68, 959, 0.87, 0.42, '#babdbb');
    rail.box(0, 11.71, sign * 4.47, 959, 0.13, 0.12, '#6c7879');
    rail.box(0, 10.46, sign * 4.61, 959, 0.09, 0.09, '#666d70');
    for (let j = -28; j <= 28; j++) {
      const x = (j + 0.5) * 16.8;
      if (j % 2 === 0 && Math.abs(x) > 16) {
        rail.box(x, 3.34, 0, 1.79, 6.68, 2.17, '#aaa79f');
        rail.box(x, 6.82, 0, 3.04, 0.59, 3.72, '#96938b');
        rail.box(x, 7.34, 0, 4.36, 0.61, 6.13, '#9d9b96');
      }
      for (let k = -2; k < 2; k++) {
        rail.box(x + 4.2 * k, 10.37, sign * 4.61, 0.116, 2.38, 0.11, '#757d7e');
        rail.box(x + 4.2 * k, 11.65, sign * 4.5, 0.11, 0.18, 0.41, '#707879');
      }
    }
  }
  const railGeo = new T.BufferGeometry();
  railGeo.setAttribute('position', new T.Float32BufferAttribute(rails, 3));
  railGeo.computeVertexNormals();
  const railMesh = new T.Mesh(railGeo, new T.MeshLambertMaterial({ color: silver, side: T.DoubleSide }));
  railMesh.name = '西门 · 收拢式伸缩门';
  railMesh.castShadow = true;
  scene.add(railMesh);

  // The demo's locker bank sits by the south verge, clear of both lanes.
  // The simulated pickup and its navigation coordinates are unchanged.
  const lockerStart = boxes.length;
  const dock = campusFrame(-436.09, 96.14, Math.PI);
  dock.box(0, 0.068, 0.27, 5.65, 0.136, 2.48, '#a5a096');
  dock.box(0, 1.181, -0.18, 5.02, 2.12, 0.83, dark);
  dock.box(0, 2.48, 0.22, 5.56, 0.19, 2.24, '#385869');
  dock.box(0, 2.584, 0.22, 5.63, 0.07, 2.32, '#d8d9d1');
  for (const side of [-1, 1]) {
    dock.box(side * 2.593, 1.26, 0.6, 0.131, 2.39, 0.132, silver);
    dock.box(side * 2.593, 1.26, -0.51, 0.131, 2.39, 0.132, silver);
    dock.box(side * 2.593, 2.31, 0.22, 0.155, 0.154, 2.13, dark);
    for (let i = 0; i < 4; i++)
      for (let j = 0; j < 4; j++) {
        const x = side * (0.618 + i * 0.536),
          y = 0.514 + j * 0.463;
        dock.box(x, y, 0.273, 0.521, 0.447, 0.109, j === 3 ? '#577582' : '#c5c9c1');
        dock.box(x + 0.196, y, 0.336, 0.058, 0.088, 0.033, dark);
        dock.box(x - 0.155, y + 0.123, 0.33, 0.119, 0.059, 0.018, '#e6eadf');
      }
  }
  dock.box(0, 1.18, 0.272, 0.59, 2.044, 0.111, '#39596b');
  dock.box(0, 1.356, 0.343, 0.434, 0.636, 0.054, '#142f39');
  dock.box(0, 1.405, 0.376, 0.36, 0.421, 0.015, '#537c86');
  dock.box(0, 0.873, 0.365, 0.306, 0.062, 0.057, dark);
  dock.box(0, 2.364, 1.342, 5.47, 0.405, 0.061, '#315669');
  dock.sign(0, 2.364, 1.38, 3.86, 0.378, 'StepReach    西门取货站', '#f3f1dc', '#315669');
  const lockerEnd = boxes.length;
  // Kerb stones, separate zebra stripes and a silver guide rail run beside
  // the road. The crossing does not interfere with the robot's pickup path.
  const verge = campusFrame(-453.18, 106, Math.PI / 2);
  for (let i = -39; i <= 39; i++) {
    if (Math.abs(i) < 10) continue;
    verge.box(i * 1.01, 0.066, 0, 1.001, 0.132, 0.32, i % 4 ? '#aaa69c' : '#97938a');
  }
  for (let j = -18; j <= -1; j++) verge.box(9.17, 0.018, j * 0.62, 4.4, 0.023, 0.341, '#e1dfce');
  for (let j = -9; j <= 9; j++) {
    const x = j * 2.71;
    verge.box(x, 0.023, -7.69, 1.63, 0.023, 0.12, '#ebe6da');
    if (Math.abs(j) <= 4) continue;
    verge.box(x, 0.45, -13, 0.083, 0.9, 0.09, '#c5c6b8');
    verge.box(x, 0.09, -13, 0.373, 0.178, 0.54, '#a69364');
    for (const h of [0.2, 0.84]) verge.box(x + 1.348, h, -13, 2.72, 0.061, 0.066, '#b6b6ad');
    for (let k = 1; k < 13; k++) verge.box(x + k * 0.209, 0.51, -13, 0.029, 0.64, 0.038, '#b8bbb3');
  }
  // The road through the centre stays open to the simulated fleet.
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(vertices, 3));
  geo.setAttribute('uv', new T.Float32BufferAttribute(uvs, 2));
  geo.computeVertexNormals();
  const screen = new T.Mesh(geo, skin);
  screen.castShadow = screen.receiveShadow = true;
  screen.name = '西门 · 穿孔金属屏风';
  scene.add(screen);
  for (let k = from; k < boxes.length; k++)
    boxes[k][8] = k >= lockerStart && k < lockerEnd ? '西门 · 演示取货柜' : '西门 · 校名墙和双门架';
}
