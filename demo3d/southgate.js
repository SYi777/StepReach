/* South gate facades follow the built gate (Wikimedia Commons, Faranten,
 * BUPT_shahe_gate.jpg) and the university's 2021 campus tour. The geometry
 * and tile patterns are procedural, with the circular forecourt fitted to
 * the road axis in campus coordinates.
 */
function shaheSouthGate(T, model, scene, g, boxes, towers, photos, frame, campusFrame, rand, surface, canvas) {
  const { sin, cos, PI: pi } = Math;
  const axis = 0.032;
  const origin = campusFrame(195.5, -201, axis);
  const xyz = ([x, y], h) => origin.xyz(x, h, -y);
  const box = (x, y, h, w, d, t, color, yaw = 0) => origin.box(x, h, -y, w, t, d, color, yaw);
  const batches = [];
  function layer(name, image, color, scale) {
    const map = surface(image);
    map.wrapS = map.wrapT = T.RepeatWrapping;
    const material = new T.MeshLambertMaterial({ map, color, side: T.DoubleSide });
    const layer = { name, material, scale, p: [], uv: [] };
    batches.push(layer);
    return layer;
  }
  const pale = layer('entrance paving', photos.concrete_tiles_02, 0xe4ded0, 7);
  const slate = layer('granite inlays', photos.concrete_tiles_02, 0x858d92, 5.6);
  const sand = layer('warm granite', photos.concrete_tiles_02, 0xc3ab8c, 5.6);
  const limestone = layer('limestone caps', photos.concrete_tiles_02, 0xe9dfcd, 9);
  const red = layer('brickwork', photos.red_brick, 0xd7b9a5, 2);
  const grille = canvas(512, 512),
    pen = grille.getContext('2d');
  pen.drawImage(photos.red_brick, 0, 0, 512, 512);
  for (let row = 0; row < 16; row++)
    for (let col = 0; col < 8; col++) {
      const x = col * 64 + (row % 2) * 32,
        y = row * 32;
      pen.fillStyle = '#471f18';
      pen.fillRect(x + 5, y + 8, 20, 17);
      pen.fillStyle = '#b97960';
      pen.fillRect(x + 5, y + 25, 20, 3);
      pen.fillStyle = '#2d211f';
      pen.fillRect(x + 7, y + 8, 17, 11);
    }
  const screen = layer('perforated brick', grille, 0xc29f8d, 2.7);
  function tile(b, a, z, p, q, w, h, u = 0, v = 0) {
    b.p.push(...a, ...z, ...p, ...a, ...p, ...q);
    b.uv.push(u, v, u + w, v, u + w, v + h, u, v, u + w, v + h, u, v + h);
  }
  function plane(b, a, z, p, q, h) {
    for (const point of a[0] === q[0] && a[1] === q[1] ? [a, z, p] : [a, z, p, a, p, q]) {
      b.p.push(...xyz(point, h));
      b.uv.push(point[0] / b.scale, point[1] / b.scale);
    }
  }
  function wall(b, a, z, lo, hi, u = 0) {
    const w = Math.hypot(z[0] - a[0], z[1] - a[1]);
    tile(
      b,
      xyz(a, lo),
      xyz(z, lo),
      xyz(z, hi),
      xyz(a, hi),
      w / b.scale,
      (hi - lo) / b.scale,
      u / b.scale,
      lo / b.scale,
    );
  }
  function rect(b, x, y, w, d, h) {
    plane(b, [x - w / 2, y - d / 2], [x + w / 2, y - d / 2], [x + w / 2, y + d / 2], [x - w / 2, y + d / 2], h);
  }
  // Concentric stone courses interrupted by two broad longitudinal bands.
  function ring(b, inner, outer, h, start = 0, end = 2 * pi) {
    const count = Math.ceil((end - start) * 20);
    const p = (r, i) => [
      r * cos(start + (i * (end - start)) / count),
      r * sin(start + (i * (end - start)) / count),
    ];
    for (let i = 0; i < count; i++) plane(b, p(inner, i), p(outer, i), p(outer, i + 1), p(inner, i + 1), h);
  }
  rect(pale, 0, 18.5, 20.5, 110, 0.039);
  rect(pale, 0, -48, 26, 49, 0.04);
  rect(pale, 0, -67, 70, 14, 0.044);
  for (const side of [-1, 1]) {
    rect(slate, side * 9.97, 17, 0.45, 113, 0.054);
    rect(sand, side * 8.39, 17, 2.5, 113, 0.055);
    rect(slate, side * 6.97, 17, 0.32, 113, 0.056);
  }
  for (const [a, z, b] of [
    [0, 2.7, sand],
    [2.7, 3.02, slate],
    [3.02, 23.6, pale],
    [23.6, 24, slate],
    [24, 27.6, sand],
    [27.6, 28.15, slate],
    [28.15, 34.6, pale],
    [34.6, 35.3, slate],
    [35.3, 36.2, pale],
    [36.2, 36.5, slate],
  ])
    ring(b, a, z, 0.069);
  for (let i = 0; i < 48; i++) ring(slate, 24, 27.6, 0.078, (i * pi) / 24, (i * pi) / 24 + 0.006);
  for (const side of [-1, 1]) {
    rect(slate, side * 7.0, -4, 0.28, 60, 0.083);
    rect(sand, side * 8.11, -4, 1.83, 60, 0.084);
    rect(slate, side * 9.18, -4, 0.28, 60, 0.085);
  }
  // Side approaches stay outside the travel lane. The focal axis remains open.
  for (const sign of [-1, 1]) {
    for (let k = 0; k < 8; k++) {
      const a = (k - 3.5) * 0.261 + (sign < 0 ? pi : 0);
      // The north-west gap meets the existing east–west campus footpath.
      if (k === 3 || k === 4 || (sign < 0 && k === 0)) continue;
      for (let j = -3; j <= 3; j++) {
        const u = a + j * 0.032,
          t = u + pi / 2;
        box(35.51 * cos(u), 35.51 * sin(u), 0.251, 1.15, 0.8, 0.4, '#a79883', t);
        box(35.51 * cos(u), 35.51 * sin(u), 0.493, 1.17, 0.84, 0.11, '#dccfba', t);
        box(37.3 * cos(u), 37.3 * sin(u), 0.31, 1.21, 2.02, 0.6, '#637438', t);
        box(37.5 * cos(u), 37.5 * sin(u), 0.63, 1.21, 1.6, 0.26, '#768842', t);
      }
    }
  }
  const cream = '#e1d5bd',
    dark = '#373838',
    glass = '#496574';
  function pier(x, y, w, d, lo, hi, b) {
    const p = [
      [x - w / 2, y - d / 2],
      [x + w / 2, y - d / 2],
      [x + w / 2, y + d / 2],
      [x - w / 2, y + d / 2],
    ];
    for (let i = 0; i < 4; i++) wall(b, p[i], p[(i + 1) % 4], lo, hi);
    plane(limestone, ...p, hi);
    plane(b, ...p, lo);
  }
  // Each wing is a set of offset arcs, with a heavy brick fascia, undercut
  // soffits and white coping. A second higher strip steps in towards the opening.
  function wing(side, start, stop, offset, depth, lo, hi, b) {
    const n = Math.ceil((stop - start) / 1.3);
    const curve = (i, d) => {
      const x = start + ((stop - start) * i) / n;
      return [side * x, -68 + offset + Math.pow(x - 9, 2) * 0.0072 + d];
    };
    for (let i = 0; i < n; i++) {
      const a = curve(i, 0),
        z = curve(i + 1, 0),
        p = curve(i + 1, depth),
        q = curve(i, depth);
      wall(b, a, z, lo, hi, a[0] * side);
      wall(b, q, p, lo, hi, a[0] * side);
      plane(limestone, a, z, p, q, hi);
      plane(limestone, a, z, p, q, lo);
      if (i === 0) wall(b, a, q, lo, hi);
      if (i === n - 1) wall(b, z, p, lo, hi);
    }
  }
  for (const side of [-1, 1]) {
    wing(side, 9.4, 46.3, 0, 7.8, 3.94, 6.76, red);
    wing(side, 9.23, 46.53, -0.12, 8.04, 6.76, 6.93, limestone);
    wing(side, 10.4, 30.5, 1.34, 5.9, 6.93, 8.59, red);
    wing(side, 10.32, 30.7, 1.24, 6.13, 8.59, 8.73, limestone);
    wing(side, 8.8, 24.3, 3.25, 3.36, 8.73, 9.91, red);
    wing(side, 8.68, 24.43, 3.12, 3.6, 9.91, 10.09, limestone);
    wing(side, 13.5, 40.7, -0.14, 1.12, 3.79, 3.94, limestone);
    // Deep screen wall, individual granite plinth, glazed security station.
    pier(side * 9.92, -64.23, 1.27, 7.44, 0.04, 4.51, screen);
    pier(side * 15.66, -64.11, 1.18, 6.9, 0.04, 4.23, red);
    for (const x of [9.92, 15.66]) box(side * x, -64.11, 0.25, 1.46, 7.64, 0.41, '#b8a98f');
    box(side * 12.8, -63.78, 1.85, 4.53, 4.94, 3.58, glass);
    box(side * 12.8, -63.78, 0.53, 4.72, 5.14, 0.81, '#4e4b48');
    for (let k = -2; k <= 2; k++) box(side * 12.8 + k * 1.02, -66.3, 2.07, 0.077, 0.16, 2.74, dark);
    for (const y of [0.97, 2.83, 3.36]) box(side * 12.8, -66.33, y, 4.8, 0.17, 0.105, dark);
    box(side * 12.8, -66.46, 3.57, 5.04, 1.4, 0.16, cream);
    for (const x of [23.2, 29.9, 37.4, 43.2]) {
      const y = -64.35 + (x - 9) ** 2 * 0.0072;
      pier(side * x, y, 1.36, 5.8, 0.01, 4.02, x === 23.2 ? screen : red);
      box(side * x, y, 0.14, 1.54, 6.14, 0.28, '#aa9b86');
    }
    for (let j = 0; j < 4; j++) {
      const x = 17.1 + j * 1.34;
      box(side * x, -64.72, 0.55, 0.4, 1.68, 1.05, '#85898a');
      box(side * x, -64.72, 1.11, 0.42, 1.7, 0.12, '#334149');
      box(side * x, -65.64, 1.39, 0.16, 0.09, 0.32, '#243238');
    }
    // The retractable fence is shown folded back into either side.
    for (let j = 0; j < 14; j++) {
      box(side * (8.68 - j * 0.174), -65.1, 0.65, 0.062, 0.23, 1.19, '#a7a39c');
      box(side * (8.68 - j * 0.174), -65.1, 1.3, 0.14, 0.29, 0.14, dark);
    }
    for (const h of [0.28, 0.83, 1.15]) box(side * 7.47, -65.1, h, 2.46, 0.13, 0.095, '#79736b');
    for (const x of [5.4, 6.05, 8.72]) {
      box(side * x, -69.06, 0.46, 0.204, 0.2, 0.83, '#67645e');
      box(side * x, -69.06, 0.81, 0.217, 0.22, 0.055, '#ded8c3');
    }
  }
  box(0, -63.93, 5.84, 19.15, 6.35, 0.54, cream);
  box(0, -63.93, 5.5, 19.09, 6.31, 0.19, '#81705d');
  box(0, -67.14, 5.79, 19.35, 0.12, 0.65, '#eee1cb');
  for (let i = -17; i <= 17; i++) box(i * 0.53, -63.9, 5.35, 0.09, 6.1, 0.13, '#554a41');
  for (const x of [-7.8, -5.3, 5.3, 7.8]) box(x, -65.4, 5.27, 0.18, 1.58, 0.08, '#fffcdd');
  box(0, -67.03, 5.31, 18.96, 0.16, 0.39, '#594c42');
  origin.sign(0, 5.82, 67.22, 8.45, 0.64, '北 京 邮 电 大 学', '#733927', '#00000000');
  origin.sign(
    0,
    5.25,
    67.13,
    8.7,
    0.31,
    'BEIJING UNIVERSITY OF POSTS AND TELECOMMUNICATIONS',
    '#e5dac4',
    '#00000000',
  );

  for (const side of [-1, 1]) {
    for (const y of [-43, -31, -16, 0, 16, 31, 41, 53, 65]) {
      if (side < 0 && y === 31) continue;
      const x = side * (Math.abs(y) < 37.2 ? Math.sqrt(34 * 34 - y * y) : 11.35);
      box(x, y, 0.32, 0.44, 0.44, 0.59, '#6e7169');
      box(x, y, 2.92, 0.131, 0.131, 5.74, '#5b6565');
      box(x - side * 0.63, y, 5.7, 1.46, 0.12, 0.145, '#495c64');
      box(x - side * 1.03, y, 5.62, 0.76, 0.33, 0.14, '#d9d9ca');
    }
    // Low planting beds alongside the approach, with breaks at the square.
    for (let i = 0; i < 4; i++) {
      const y = 42.6 + i * 8.3;
      box(side * 12.6, y, 0.17, 2.26, 7.28, 0.31, '#a8a292');
      box(side * 12.6, y, 0.46, 2, 7.05, 0.58, '#687b42');
      box(side * 12.86, y, 0.78, 1.26, 6.93, 0.26, '#748747');
    }
  }
  for (const b of batches) {
    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.Float32BufferAttribute(b.p, 3));
    geo.setAttribute('uv', new T.Float32BufferAttribute(b.uv, 2));
    geo.computeVertexNormals();
    const mesh = new T.Mesh(geo, b.material);
    mesh.name = 'South gate · ' + b.name;
    mesh.receiveShadow = true;
    scene.add(mesh);
    if (![pale, slate, sand].includes(b)) towers.push(mesh);
  }
}
