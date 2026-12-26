/* Shahe south forecourt. Street photograph, design perspective and plan
 * sources are listed in docs/shahe_landmark_refs.md. Proportions are visual
 * estimates. The curved wings are independent of the delivery graph. */
function shaheSouthGate(
  T,
  model,
  scene,
  g,
  boxes,
  towers,
  photos,
  frame,
  campusFrame,
  rand,
  surface,
  canvas,
) {
  const { sin, cos, PI: pi } = Math;
  const axis = 0.032;
  const origin = campusFrame(196, -246, axis);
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
  const pavers = canvas(512, 512),
    brush = pavers.getContext('2d');
  brush.drawImage(photos.concrete_tiles_02, 0, 0, 512, 512);
  brush.fillStyle = '#ccc4b88b';
  brush.fillRect(0, 0, 512, 512);
  const pale = layer('entrance paving', pavers, 0xfaf7f0, 6);
  const slate = layer('granite inlays', photos.concrete_tiles_02, 0xb5b4b1, 5.6);
  const sand = layer('warm granite', photos.concrete_tiles_02, 0xc3ab8c, 5.6);
  const limestone = layer('limestone caps', photos.concrete_tiles_02, 0xe9dfcd, 9);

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
  const stoneName = layer('sandstone name fascia', pearl, 0xf4ded7, 1.68);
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
    plane(
      b,
      [x - w / 2, y - d / 2],
      [x + w / 2, y - d / 2],
      [x + w / 2, y + d / 2],
      [x - w / 2, y + d / 2],
      h,
    );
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
  // Looking north from the circular forecourt. Keep the centre of the
  // drive open, with the name on the west return, as in the street view.
  // The eastern return is an estimate; photographs do not cover its back.
  rect(pale, 0, 66, 21.2, 92, 0.038);
  for (const side of [-1, 1]) {
    rect(slate, side * 9.96, 67, 0.3, 90, 0.047);
    rect(sand, side * 9.11, 67, 1.26, 90, 0.048);
  }
  ring(pale, 0, 38.3, 0.054);
  for (const r of [13.2, 23.2, 32.4, 37.8]) ring(stoneName, r - 0.53, r + 0.43, 0.065);
  for (let k = 1; k < 119; k++) {
    const r = 0.32 * k;
    ring(slate, r, r + 0.014, 0.06);
  }
  for (let i = 0; i < 76; i++) {
    const a = (i * 2 * pi) / 76;
    ring(i % 4 === 0 ? sand : limestone, 31.85, 32.81, 0.072, a, a + 0.081);
  }
  rect(slate, 0, 4, 14.24, 88, 0.081);
  for (const side of [-1, 1]) rect(sand, side * 7.26, 4, 0.22, 88, 0.085);
  rect(pale, 0, -49.4, 26.6, 31.7, 0.073);
  for (let i = 0; i < 27; i++) rect(limestone, 0, -34 - i * 1.17, 26.6, 0.06, 0.076);
  for (const y of [33.1, 41.6, -36.6]) {
    rect(slate, 0, y, 21, 0.23, 0.085);
    for (let j = -50; j <= 50; j++) box(0.204 * j, y, 0.093, 0.047, 0.22, 0.014, '#a29f98');
  }

  const trim = '#343839',
    stone = '#cdb4a5',
    glass = '#547481',
    metal = '#767b78';
  function curve(side, a, z, r, depth, lo, hi) {
    const steps = Math.ceil((z - a) / 0.078);
    const at = (theta, radius) => [side * radius * sin(theta), radius * cos(theta)];
    const left = at(a, r),
      right = at(z, r);
    wall(stoneName, left, at(a, r + depth), lo, hi);
    wall(stoneName, right, at(z, r + depth), lo, hi);
    for (let j = 0; j < steps; j++) {
      const angle = a + ((z - a) * (j + 0.5)) / steps,
        half = ((z - a) / steps) * 0.5;
      const p = at(angle - half, r),
        q = at(angle + half, r),
        d = at(angle - half, r + depth),
        e = at(angle + half, r + depth);
      wall(stoneName, p, q, lo, hi, r * (angle - half));
      wall(stoneName, d, e, lo, hi, r * (angle - half));
      plane(limestone, p, q, e, d, hi);
      plane(limestone, p, q, e, d, lo);
      const width = 2 * (r + 0.2) * sin(half);
      const [x, y] = at(angle, r - 0.044);
      box(x, y, hi + 0.05, width + 0.08, 0.23, 0.145, trim, -side * angle);
      for (let k = lo + 0.55; k < hi; k += 0.55) box(x, y, k, width, 0.041, 0.017, '#977e73', -side * angle);
      box(p[0], p[1], (lo + hi) / 2, 0.024, 0.039, hi - lo, '#a68d81', -side * angle);
    }
  }
  for (const side of [-1, 1]) {
    curve(side, 0.204, 0.979, 36.66, 6.45, 3.79, 6.28);
    curve(side, 0.208, 0.772, 38.98, 4.32, 6.28, 7.48);
    curve(side, 0.556, 1.203, 35.29, 7.83, 3.1, 5.05);
    const radial = (a, r, h, w, d, t, col) => box(side * r * sin(a), r * cos(a), h, w, d, t, col, -side * a);
    for (const a of [0.247, 0.436, 0.602, 0.846, 1.065]) {
      const r = a > 0.56 ? 35.35 : 36.66,
        w = a > 0.56 ? 1.91 : 1.63;
      radial(a, r + 3.01, 1.93, w, 6.07, 3.86, stone);
      for (let j = 1; j < 7; j++) radial(a, r - 0.038, j * 0.53, w + 0.02, 0.053, 0.024, '#968178');
      radial(a, r + 3.03, 0.21, w + 0.13, 6.16, 0.32, trim);
    }
    for (let k = 0; k < 15; k++) {
      const a = 0.43 + k * 0.043;
      radial(a, 40.14, 1.98, 1.8, 0.19, 3.65, glass);
      radial(a, 39.94, 0.29, 1.79, 0.27, 0.45, trim);
      radial(a + 0.0215, 39.97, 2.05, 0.092, 0.21, 3.55, '#414e51');
      radial(a, 39.97, 3.09, 1.81, 0.21, 0.067, '#364b53');
    }
    for (let j = 0; j < 24; j++) {
      const x = side * (5.85 + 0.14 * j);
      box(x, 36.37, 0.91, 0.049, 0.22, 1.69, metal);
      box(x, 36.37, 0.15, 0.126, 0.26, 0.22, trim);
    }
    box(side * 7.31, 36.37, 1.67, 3.16, 0.28, 0.088, metal);
    box(side * 5.58, 36.37, 0.84, 0.49, 0.52, 1.68, trim);
    for (const y of [47, 60, 73, 86, 99]) {
      box(side * 11.36, y, 2.9, 0.139, 0.139, 5.8, trim);
      box(side * 10.65, y, 5.74, 1.54, 0.14, 0.19, metal);
      box(side * 10.17, y, 5.64, 0.77, 0.33, 0.14, '#e8dfca');
    }
    // Angular returns on either side of the arch. The west name tablet is
    // the only one for which there is a clear frontal photograph.
    const angle = side * -1.116,
      xc = side * 36.46,
      yc = 6.53;
    const ref = campusFrame(
      196 + xc * cos(axis) - yc * sin(axis),
      -246 + xc * sin(axis) + yc * cos(axis),
      axis + angle,
    );
    ref.box(0, 2.68, 0, 18.5, 5.36, 1.65, stone);
    ref.box(0, 5.405, 0, 18.63, 0.19, 1.81, trim);
    for (let j = 0; j < 10; j++) ref.box(0, 0.35 + j * 0.52, 0.831, 18.52, 0.022, 0.023, '#987f77');
    for (let j = -8; j <= 8; j++) ref.box(j * 1.11, 2.63, 0.831, 0.016, 5.26, 0.024, '#b29a89');
    if (side < 0) {
      ref.sign(1.12, 3.11, 0.91, 7.83, 1.68, '北京邮电大学', '#59271e', '#00000000');
      ref.sign(
        1.12,
        1.89,
        0.91,
        7.84,
        0.44,
        'Beijing University of Posts and Telecommunications',
        '#49281e',
        '#00000000',
      );
      // Two concentric metal rings denote the badge, not an official seal.
      for (const r of [1.41, 1.15])
        for (let i = 0; i < 52; i++) {
          const a = (i * pi) / 26;
          ref.box(-4.76 + cos(a) * r, 2.77 + sin(a) * r, 0.92, 0.2, 0.188, 0.097, '#623129');
        }
      ref.sign(-4.76, 2.77, 0.99, 1.98, 0.69, 'BUPT', '#672d20', '#00000000');
    }
    for (let i = 0; i < 13; i++) {
      const a = side * (0.26 + i * 0.177),
        x = 30.67 * sin(a),
        y = 30.67 * cos(a);
      if (Math.abs(x) < 9) continue;
      box(x, y, 0.46, 0.23, 0.23, 0.81, '#807e78');
      box(x, y, 0.77, 0.24, 0.24, 0.1, '#dcdbcc');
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
