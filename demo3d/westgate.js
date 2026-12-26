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
    f.box(0, 11.01, 0, 19.67, 0.132, 5.06, '#d3d4d1');
    f.box(0, 6.118, 0, 4.85, 0.102, 4.86, '#adaea8');
  }
  const f = campusFrame(-445.6, 125.9, -Math.PI / 2);
  f.box(0, 1.432, 0, 21.82, 2.86, 1.22, wall);
  f.box(0, 2.887, 0, 21.976, 0.078, 1.36, cap);
  f.box(0, 0.205, 0, 21.94, 0.41, 1.39, '#645e58');
  f.sign(0.58, 1.923, 0.63, 15.48, 1.45, '北 京 邮 电 大 学', '#e8bc62', '#00000000');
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
  const post = campusFrame(-443.6, 105.42, -Math.PI / 2);
  for (const side of [-1, 1]) {
    const x = side * 6.83;
    post.box(x, 1.46, -0.72, 2.2, 2.92, 3.17, '#705b4c');
    post.box(x, 1.83, -0.72, 2.267, 1.52, 3.21, '#415c69');
    for (const k of [-1, 0, 1]) post.box(x + k * 1.104, 1.85, 0.901, 0.059, 1.48, 0.072, '#a6a295');
    post.box(x, 3, -0.72, 2.77, 0.205, 3.81, '#535154');
    for (let j = 0; j < 6; j++) {
      const u = side * (5.238 - 0.263 * j);
      post.box(u, 0.682, 0.59, 0.074, 1.38, 0.305, '#727778');
      post.box(u, 0.107, 0.607, 0.121, 0.151, 0.324, '#383b3b');
    }
    for (let h of [0.274, 0.789, 1.32]) post.box(side * 4.59, h, 0.602, 1.489, 0.069, 0.074, '#aeaeaa');
    post.box(side * 5.58, 0.58, 1.3, 0.43, 1.16, 0.435, '#8d3631');
  }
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
  for (let k = from; k < boxes.length; k++) boxes[k][8] = '西门 · 校名墙和双门架';
}
