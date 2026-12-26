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
  const red = layer('brickwork', photos.red_brick, 0xd8bbb0, 2);
  // Fine stone of the name fascia has much smaller aggregate than the
  // forecourt. Its joints follow the cladding rather than the paving grid.
  const pearl = canvas(128, 128),
    grain = pearl.getContext('2d');
  grain.fillStyle = '#e9e1d1';
  grain.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 5000; i++) {
    grain.fillStyle = i % 2 ? '#67504226' : '#fffefa68';
    grain.fillRect((i * 29.77) % 128, (i * 18.0623) % 128, 1, 0.8 + Math.abs(sin(i)));
  }
  const stoneName = layer('sandstone name fascia', pearl, 0xfffdfa, 1.68);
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
    const p = (r, i) => [r * cos(start + (i * (end - start)) / count), r * sin(start + (i * (end - start)) / count)];
    for (let i = 0; i < count; i++) plane(b, p(inner, i), p(outer, i), p(outer, i + 1), p(inner, i + 1), h);
  }
  rect(pale, 0, 18.5, 20.5, 110, 0.039);
  rect(pale, 0, -48, 26, 49, 0.04);
  rect(pale, 0, -67, 70, 14, 0.044);
  // Cut stone at the outer threshold. Stop at the campus-side curb,
  // before the public carriageway. Keep the two drive lanes level.
  rect(pale, 0, -88, 79, 31, 0.059);
  rect(pale, 0, -108, 29, 10, 0.061);
  for (const side of [-1, 1]) {
    rect(slate, side * 7.75, -85, 0.46, 54, 0.075);
    rect(sand, side * 8.93, -85, 1.84, 54, 0.074);
    rect(slate, side * 10.1, -85, 0.31, 54, 0.075);
    for (let i = 0; i < 7; i++) rect(slate, side * (13.6 + 4 * i), -88, 0.12, 31, 0.071);
  }
  for (let i = 0; i < 8; i++) rect(slate, 0, -73.1 - i * 4.2, 79, 0.14, 0.072);
  for (const y of [-66.9, -68.6, -83.4]) {
    rect(slate, 0, y, 45, 0.29, 0.087);
    for (let k = -96; k <= 96; k++) box(k * 0.23, y, 0.092, 0.041, 0.278, 0.012, '#999a8f');
  }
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
    // The higher red band steps back from the outer brick cheek, as in
    // Faranten's front photograph. The course under the cap casts a reveal.
    wing(side, 9.4, 46.3, 0, 7.8, 4.02, 7.09, red);
    wing(side, 9.29, 46.42, -0.075, 7.95, 7.09, 7.19, slate);
    wing(side, 9.23, 46.53, -0.14, 8.04, 7.19, 7.34, limestone);
    wing(side, 10.4, 34.5, 2.24, 5.4, 7.34, 9.45, red);
    wing(side, 10.32, 34.7, 2.14, 5.63, 9.45, 9.59, limestone);
    wing(side, 9.4, 12.6, -0.14, 4.12, 4.0, 8.56, red);
    wing(side, 9.31, 12.7, -0.23, 4.32, 8.56, 8.7, limestone);
    wing(side, 9.38, 46.25, 0.065, 7.6, 3.79, 4.02, slate);
    wing(side, 13.5, 43.7, -0.09, 1.12, 3.84, 3.96, limestone);
    for (const x of [17.8, 24.4, 30.9, 37.5, 43.3]) {
      const y = -68 + (x - 9) ** 2 * 0.0072;
      box(side * x, y, 5.55, 0.024, 0.033, 3.06, '#654133');
      box(side * x, y + 3.94, 3.77, 0.37, 7.7, 0.19, '#947d67');
    }
    // Deep screen wall, individual granite plinth, glazed security station.
    pier(side * 10.97, -64.23, 3.12, 7.64, 0.04, 4.51, screen);
    pier(side * 10.97, -68.22, 3.12, 0.26, 0.18, 4.08, screen);
    box(side * 10.97, -68.36, 0.19, 3.23, 0.4, 0.23, '#9b9081');
    for (let row = 0; row < 17; row++)
      for (let k = 0; k < 7; k++)
        box(
          side * (9.62 + k * 0.431 + (row % 2) * 0.14),
          -68.386,
          0.46 + row * 0.208,
          0.31,
          0.127,
          0.079,
          ['#8d4a35', '#9f543c', '#a25f48', '#914d39'][(row + k) % 4],
        );
    pier(side * 15.66, -64.11, 1.18, 6.9, 0.04, 4.23, red);
    for (const x of [9.92, 15.66]) box(side * x, -64.11, 0.25, 1.46, 7.64, 0.41, '#b8a98f');
    const guard = side * 13.82;
    box(guard, -63.78, 1.87, 2.61, 5.04, 3.68, glass);
    box(guard, -63.78, 0.55, 2.65, 5.14, 0.88, '#56514b');
    for (const face of [-1, 1]) {
      const y = -63.78 + face * 2.548;
      for (let k = -2; k <= 2; k++) {
        box(guard + k * 0.638, y, 2.23, 0.061, 0.128, 2.58, dark);
        if (k < 2)
          box(guard + k * 0.638 + 0.319, y + face * 0.008, 1.92, 0.557, 0.032, 1.45, k % 2 ? '#2b4550' : '#3d5964');
      }
      for (const h of [0.98, 1.16, 2.7, 3.41]) box(guard, y, h, 2.65, 0.18, 0.09, dark);
      for (let k = 0; k < 9; k++) box(guard, y + face * 0.034, 2.8 + k * 0.069, 2.56, 0.105, 0.028, '#a3a79c');
      box(guard, y + face * 0.05, 1.03, 2.75, 0.39, 0.065, '#aaa698');
      box(guard, y + face * 0.22, 3.57, 2.98, 1.48, 0.163, cream);
    }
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
      box(side * x, -65.706, 1.41, 0.107, 0.065, 0.146, '#81b0b5');
      box(side * x, -65.601, 0.76, 0.216, 0.15, 0.06, '#73ab8c');
      if (j < 3) box(side * (x + 0.67), -64.59, 0.59, 1.16, 0.054, 0.67, '#6b8689');
    }
    // Partly extended sliding gates frame a six-metre opening.
    for (let j = 0; j < 24; j++) {
      const x = side * (9.19 - j * 0.26);
      box(x, -65.1, 0.824, 0.051, 0.22, 1.41, '#aaa6a1');
      box(x, -65.1, 1.55, 0.117, 0.27, 0.087, dark);
      if (j % 3 === 0) box(x, -65.1, 0.152, 0.163, 0.29, 0.19, dark);
    }
    for (const h of [0.29, 0.71, 1.36]) box(side * 6.21, -65.1, h, 6.11, 0.19, 0.075, '#7f807c');
    box(side * 3.08, -65.1, 0.93, 0.49, 0.42, 1.68, '#43515a');
    box(side * 3.08, -65.34, 1.23, 0.35, 0.084, 0.54, '#758593');
    for (const [start, end] of [
      [24, 29.12],
      [30.67, 36.6],
      [38.16, 42.44],
    ]) {
      const mid = (start + end) * 0.5,
        yaw = side * Math.atan(0.0144 * (mid - 9)),
        width = (end - start) / cos(yaw);
      const y = -64.8 + 0.0072 * (mid - 9) ** 2;
      for (const h of [0.26, 1.6, 1.89]) box(side * mid, y, h, width, 0.078, 0.073, dark, yaw);
      for (let u = -width / 2; u < width / 2; u += 0.167)
        box(side * mid + u * cos(yaw), y + u * sin(yaw), 1.1, 0.04, 0.05, 1.94, dark, yaw);
    }
    for (const x of [5.4, 6.05, 8.72]) {
      box(side * x, -69.06, 0.46, 0.204, 0.2, 0.83, '#67645e');
      box(side * x, -69.06, 0.81, 0.217, 0.22, 0.055, '#ded8c3');
    }
  }
  box(0, -63.93, 6.76, 19.15, 6.35, 1.56, cream);
  box(0, -63.93, 5.84, 19.09, 6.31, 0.29, '#504b44');
  pier(0, -67.13, 18.86, 0.24, 5.96, 7.56, stoneName);
  box(0, -67.2, 7.57, 18.98, 0.31, 0.092, '#d4cebf');
  for (let i = -5; i <= 5; i++) box(i * 1.69, -67.265, 6.74, 0.014, 0.02, 1.56, '#b3ab9a');
  for (let i = -17; i <= 17; i++) box(i * 0.53, -63.9, 5.62, 0.09, 6.1, 0.17, '#302f2f');
  for (const x of [-7.8, -5.3, 5.3, 7.8]) box(x, -65.4, 5.52, 0.18, 1.58, 0.08, '#fffcdd');
  box(0, -67.13, 5.73, 18.96, 0.23, 0.46, '#383934');
  // A shallow reveal, recessed lights and slim conduit boxes behind the
  // bridge are visible in the close-up, never across the school's name.
  for (const side of [-1, 1]) {
    for (const h of [6.12, 7.39]) box(side * 9.25, -67.287, h, 0.22, 0.16, 0.108, '#938d7b');
    for (const u of [16.7, 21.5, 26.3, 31.1, 35.9, 40.7]) {
      const y = -67.86 + (u - 9) ** 2 * 0.0072,
        yaw = side * Math.atan(0.0144 * (u - 9));
      box(side * u, y + 0.73, 3.77, 0.63, 0.38, 0.072, '#4d443b', yaw);
      box(side * u, y + 0.73, 3.73, 0.5, 0.27, 0.038, '#f8eed0', yaw);
      box(side * u, y + 3.74, 7.43, 1.1, 0.17, 0.17, '#b5afa6', yaw);
    }
    // Bollards on the pedestrian approaches do not obstruct the drive.
    for (let k = 0; k < 9; k++) {
      const x = side * (11.9 + k * 1.41);
      box(x, -70.1, 0.39, 0.161, 0.161, 0.63, '#696d6c');
      box(x, -70.1, 0.59, 0.174, 0.174, 0.081, '#e9e1d4');
      box(x, -70.1, 0.718, 0.168, 0.168, 0.057, '#c8cccc');
      box(x, -70.1, 0.124, 0.211, 0.211, 0.068, '#535658');
    }
  }
  origin.sign(0, 6.75, 67.32, 10.6, 1.61, '北 京 邮 电 大 学', '#782c20', '#00000000');
  origin.sign(0, 5.74, 67.29, 11.4, 0.41, 'BEIJING UNIVERSITY OF POSTS AND TELECOMMUNICATIONS', '#e5dac4', '#00000000');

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
