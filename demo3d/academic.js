/* Study of the U-shaped teaching complex and the four-building dining cluster.
 * The architectural sections and built views (4.1/4.3) are visual references:
 * https://tuijb.lsnu.edu.cn/info/1069/1476.htm
 * All dimensions here are illustrative metres fitted to shahe_scene.py.
 * These embellishments never add destinations or alter the routing graph. */
function shaheAcademic(
  T,
  model,
  scene,
  g,
  rand,
  surface,
  canvas,
  boxes,
  towers,
  photos,
  frame,
  campusFrame,
  glazing,
) {
  const pi = Math.PI,
    ends = [-1, 1],
    ivory = '#ede7da',
    concrete = '#c5bbab',
    brick = '#974f3e',
    iron = '#4b514e';
  const panes = [],
    solids = [],
    colors = [];
  // Batch curved glazing, skylight facets and oblique handrails by material.
  function patch(f, a, b, c, d, color) {
    const dest = color ? solids : panes;
    for (const p of [a, b, c, a, c, d]) dest.push(...f.xyz(...p));
    if (color) {
      const tint = new T.Color(color).toArray();
      for (let i = 0; i < 6; i++) colors.push(...tint);
    }
  }
  function glass(f, x, z, w, h, bottom = 0) {
    const a = x - w / 2,
      b = x + w / 2;
    patch(f, [a, bottom, z], [b, bottom, z], [b, bottom + h, z], [a, bottom + h, z]);
  }
  function railing(f, x, h, z, w) {
    const n = Math.ceil(w / 1.5);
    for (const y of [0.25, 0.65, 1.04]) f.box(x, h + y, z, w, 0.055, 0.05, iron);
    for (let i = 0; i <= n; i++) f.box(x + (i / n - 0.5) * w, h + 0.53, z, 0.065, 1.06, 0.065, iron);
  }
  // Straight stair flights with landings and spandrels. The direction of travel
  // is +u, and a single flight rises 3 m over eighteen risers.
  function stairs(f, x, z, start, flights, w) {
    const run = 5.4,
      n = 18;
    for (let i = 0; i < flights; i++) {
      const a = x + i * (run + 1.2),
        h = start + 3 * i;
      for (let k = 0; k < n; k++) {
        const y = (3 * (k + 1)) / n;
        f.box(
          a + (run * (k + 0.5)) / n,
          h + y - 0.14,
          z,
          run / n + 0.002,
          0.28,
          w,
          k % 3 === 0 ? '#b9afa2' : '#c9c0b3',
        );
      }
      f.box(a + run + 0.6, h + 2.83, z, 1.2, 0.34, w, ivory);
      if (i < flights - 1)
        for (const side of ends) {
          f.box(
            a + run + 0.6,
            (h + 3 + start) / 2,
            z + side * (w / 2 - 0.39),
            0.36,
            h + 3 - start,
            0.38,
            '#a89888',
          );
        }
      for (const s of ends) {
        const d = z + s * w * 0.5,
          b = a + run;
        for (const t of [0, 0.5, 1]) f.box(a + run * t, h + 0.58 + 3 * t, d, 0.08, 1.07, 0.08, iron);
        for (const [y, t, color] of [
          [-0.16, 0.42, ivory],
          [1.08, 0.09, iron],
          [0.61, 0.06, iron],
        ]) {
          patch(f, [a, h + y, d], [b, h + y + 3, d], [b, h + y + 3 + t, d], [a, h + y + t, d], color);
        }
        f.box(b + 0.6, h + 4.12, d, 1.22, 0.085, 0.085, iron);
      }
    }
  }
  function portal(f, width, label) {
    const bays = Math.ceil(width / 1.45);
    glass(f, 0, 0.51, width, 4.15);
    for (let k = 0; k <= bays; k++) f.box(width * (k / bays - 0.5), 2.05, 0.55, 0.104, 4.1, 0.17, iron);
    f.box(0, 2.8, 0.56, width, 0.097, 0.17, iron);
    f.box(0, 4.21, 1.52, width + 1.25, 0.31, 3.54, ivory);
    f.box(0, 4.02, 2.93, width + 0.98, 0.14, 0.29, iron);
    for (const s of ends) {
      f.box(s * (width / 2 - 0.14), 2, 2.73, 0.28, 4, 0.28, iron);
      f.box(s * 0.25, 1.19, 0.75, 0.04, 0.78, 0.05, ivory);
    }
    if (label) f.sign(0, 3.43, 0.69, Math.min(width, 9), 1.09, label, '#f4e3be', '#323b3c');
  }
  function planter(f, x, h, z, w, b) {
    f.box(x, h + 0.2, z, w, 0.4, b, '#c6b7a3');
    f.box(x, h + 0.44, z, w - 0.34, 0.19, b - 0.34, '#61733e');
    for (let k = 0; k < Math.floor(w * 1.5); k++)
      f.box(
        x - w * 0.5 + 0.5 + rand() * (w - 1),
        h + 0.6,
        z + (rand() - 0.5) * (b - 0.7),
        0.5 + rand() * 0.45,
        0.34 + rand() * 0.4,
        0.57,
        rand() < 0.5 ? '#778e3d' : '#526d41',
        rand() * 0.56,
      );
  }
  // The laboratory wings follow a slightly rotated OSM grid. Facing west
  // means looking at the stepping end walls from the campus axis.
  const tilt = -0.0162,
    lab = campusFrame(221.9, -5.2, tilt);
  const facing = (x, v, angle = 0) =>
    campusFrame(
      221.9 + x * Math.cos(tilt) - v * Math.sin(tilt),
      -5.2 + x * Math.sin(tilt) + v * Math.cos(tilt),
      tilt + angle,
    );
  for (const v of [14.27, 69.9]) {
    const front = facing(0, v, -pi / 2);
    const width = v < 40 ? 28.4 : 30;
    // Recessed visual bays framed by pale rectangular piers at the wing ends.
    glass(front, 0, 0.46, width - 0.44, 9.58, 4.5);
    for (let j = 0; j <= 14; j++) {
      const u = width * (j / 14 - 0.5);
      front.box(
        u,
        9.41,
        0.71,
        j % 2 === 0 ? 0.32 : 0.11,
        10.48,
        j % 2 === 0 ? 1.61 : 0.4,
        j % 2 === 0 ? ivory : iron,
      );
    }
    for (const y of [4.25, 7.65, 11.15, 14.63]) front.box(0, y, 0.64, width + 0.28, 0.35, 1.76, ivory);
    for (const u of [-12.8, -8.54, 8.54, 12.8]) front.box(u, 2.17, 1.02, 0.54, 4.34, 0.56, concrete);
    // Garden roof and upper stair to the main 24 m ring.
    lab.box(13.94, 15.06, -v, 26.15, 0.12, width - 1.58, '#bdb8a8');
    stairs(lab, 8.35, -v, 15.1, 3, 4);
    for (const s of ends) {
      planter(lab, 11.38, 15.09, -v + s * 7.23, 17.8, 5.52);
      railing(lab, 14, 15.12, -v + s * (width / 2 - 0.42), 27.43);
    }
    railing(front, 0, 15.15, -0.42, width - 0.6);
  }
  for (const v of [30.7, 52.48]) stairs(lab, -5.14, -v, 0, 5, 4.14);
  // Open galleries frame the report hall and a second court to its east.
  for (const v of [30.14, 52.96]) {
    for (const h of [4.04, 8.08, 12.12]) {
      lab.box(68.35, h, -v, 81.3, 0.3, 3.25, ivory);
      lab.box(68.35, h - 0.21, -v, 81.3, 0.19, 3.02, '#8a847a');
      railing(lab, 68.35, h + 0.15, -v + (v < 40 ? -1.53 : 1.53), 81.3);
    }
    for (let i = 0; i < 13; i++) lab.box(28.14 + i * 6.68, 6, -v, 0.45, 12, 0.46, concrete);
  }
  const end = facing(108.82, 41.56, -pi / 2);
  glass(end, 0, 0.53, 22.65, 19.58, 3.9);
  for (let i = -7; i <= 7; i++) end.box(i * 1.59, 13.69, 0.76, 0.18, 19.98, 0.99, ivory);
  for (let i = 1; i <= 6; i++) end.box(0, 4 * i - 0.19, 0.78, 23.03, 0.37, 1.3, ivory);
  portal(end, 13.49);
  // A bowed curtain wall encloses the west lobby below a dark auditorium roof.
  const hall = campusFrame(263.23, 36.5, -pi / 2 - 0.0037);
  function point(i, h, extra = 0) {
    const t = pi * (i / 28 - 0.5);
    return [10.2 * Math.sin(t), h, (5.54 + extra) * Math.cos(t)];
  }
  for (let i = 0; i < 28; i++) {
    const a = point(i, 0),
      b = point(i + 1, 0),
      c = point(i + 1, 12.72),
      d = point(i, 12.72);
    patch(hall, a, b, c, d);
    patch(hall, [0, 12.72, 0], d, c, [0, 12.72, 0], '#777e7f');
    hall.box(a[0], 6.45, a[2] + 0.08, 0.125, 12.9, 0.18, ivory);
    for (const h of [4.15, 8.3, 12.69]) {
      const w = Math.hypot(b[0] - a[0], b[2] - a[2]);
      hall.box(
        (a[0] + b[0]) / 2,
        h,
        (a[2] + b[2]) / 2,
        w + 0.05,
        0.23,
        0.42,
        ivory,
        Math.atan2(a[2] - b[2], b[0] - a[0]),
      );
    }
  }
  const lobby = campusFrame(257.83, 36.53, -pi / 2);
  portal(lobby, 8.4, '报告厅');
  for (let k = 0; k < 4; k++)
    lobby.box(0, 0.07 * (4 - k), 3.95 + 0.43 * k, 10.75, 0.14 * (4 - k), 0.46, concrete);
  // Long cream lintels, red piers and inset window ribbons articulate the
  // two principal street elevations. Keep the base façade between bands.
  for (const [v, angle] of [
    [0, 0],
    [85.26, pi],
  ]) {
    const side = facing(80.29, v, angle);
    for (let j = -8; j <= 8; j++) {
      side.box(j * 6.33, 12.3, 0.21, 0.74, 23.52, 0.71, brick);
      side.box(j * 6.33 + 0.42, 12.3, 0.37, 0.11, 23.52, 0.46, '#dcc9ad');
    }
    for (let k = 1; k <= 6; k++) {
      side.box(0, k * 4 - 0.28, 0.31, 104.4, 0.34, 1.03, ivory);
      side.box(0, k * 4 - 0.55, 0.32, 104.4, 0.15, 0.71, '#69463a');
    }
    portal(side, 13.7, angle ? '教学实验综合楼' : '');
  }
  // Inlaid paving lies within the west and east courtyards, away from roads.
  g.save();
  g.translate(221.9 * Math.cos(0.33) + 5.2 * Math.sin(0.33), 221.9 * Math.sin(0.33) - 5.2 * Math.cos(0.33));
  g.rotate(0.33 + tilt);
  for (const [x, w] of [
    [-12, 53],
    [81, 28],
  ]) {
    g.fillStyle = '#b9b2a687';
    g.fillRect(x, 28.7, w, 25.5);
    g.strokeStyle = '#514f462b';
    g.lineWidth = 0.28;
    for (let i = 1; i * 2 < w; i++) g.strokeRect(x + i * 2, 28.7, 0.02, 25.5);
    for (let j = 1; j < 13; j++) g.strokeRect(x, 28.7 + j * 2, w, 0.02);
  }
  g.restore();
  for (let i = 0; i < 2; i++)
    for (const s of ends) planter(lab, 88.45 + i * 11.21, 0, -41.45 + s * 5.2, 8.44, 3.17);

  // Courtyards of the canteens, student centre and office block. Support
  // pairs flank the existing paths, leaving clear space below both decks.
  function bridge(u, v, angle, length, width, posts, doubleDeck) {
    const f = campusFrame(u, v, angle);
    const floors = doubleDeck ? [4.38, 8.61] : [4.38];
    for (const h of floors) {
      f.box(0, h, 0, length, 0.41, width, ivory);
      f.box(0, h - 0.26, 0, length, 0.19, width - 0.4, '#8c847a');
      for (const s of ends) {
        const z = (width / 2 - 0.1) * s;
        f.box(0, h - 0.18, z, length, 0.69, 0.26, brick);
        railing(f, 0, h + 0.2, z, length);
      }
    }
    for (const x of posts) {
      const h = floors[floors.length - 1];
      f.box(x, h - 0.38, 0, 0.49, 0.43, width - 0.14, concrete);
      for (const s of ends) f.box(x, h / 2, (width / 2 - 0.48) * s, 0.42, h, 0.42, '#b5aca0');
    }
  }
  bridge(68.5, 202.34, pi / 2, 15.53, 6.41, [-4.58, 5.21], true);
  bridge(91.33, 177.58, 0, 24.52, 5.72, [-7.46, 7.36], true);
  bridge(103.15, 226.33, 0, 15.52, 4.45, [-4.45, 5.41], false);
  bridge(131.2, 199.29, pi / 2, 15.48, 4.9, [-4.81, 6.63], false);

  // Terracotta screens above an open colonnade. The fins stand proud of the
  // tiled walls to preserve real depth and gaps at street level.
  function screen(f, width, h, count, lower = 4.53) {
    glass(f, 0, 0.44, width, h - lower, lower);
    for (let j = 0; j <= count; j++) {
      const x = width * (j / count - 0.5);
      f.box(x, (lower + h) / 2, 0.94, 0.38, h - lower, 1.18, j % 4 === 0 ? '#803d30' : brick);
      f.box(x - 0.16, (lower + h) / 2, 1.54, 0.055, h - lower, 0.066, '#c38662');
      if (j % 4 === 0) f.box(x, lower / 2, 1.01, 0.46, lower, 0.5, concrete);
    }
    for (const y of [lower, h]) f.box(0, y, 0.84, width + 0.44, 0.39, 1.92, ivory);
    for (let y = lower + 4.05; y < h - 1; y += 4.05) f.box(0, y, 0.58, width, 0.23, 0.52, iron);
  }
  // West dining block. The elliptical atrium lantern uses an annular frame,
  // diagonal glass panels and visible radial ribs rather than a flat decal.
  screen(campusFrame(45.46, 166.9, -pi / 2 - 0.0032), 55.24, 20.73, 40);
  screen(campusFrame(62.3, 138.46, -0.0032), 33.35, 20.78, 24);
  const diningEntry = campusFrame(62.34, 137.05, -0.0032);
  portal(diningEntry, 11.18, '教工餐厅');
  const light = campusFrame(62.5, 166.5, -0.0032);
  const segment = (i, r, h) => {
    const a = (2 * pi * i) / 40;
    return [11.6 * r * Math.cos(a), h, 17 * r * Math.sin(a)];
  };
  for (let j = 0; j < 40; j++) {
    const a = segment(j, 1, 21.55),
      b = segment(j + 1, 1, 21.55);
    const c = segment(j + 1, 0.66, 23.76),
      d = segment(j, 0.66, 23.76);
    patch(light, a, b, c, d);
    patch(light, d, c, [0, 23.76, 0], [0, 23.76, 0], '#4c6671');
    patch(light, a, d, [d[0], d[1] + 0.21, d[2]], [a[0], a[1] + 0.21, a[2]], ivory);
    for (const [p, q, w] of [
      [a, b, 0.92],
      [d, c, 0.25],
    ]) {
      light.box(
        (p[0] + q[0]) / 2,
        p[1] - w * 0.5 + 0.13,
        (p[2] + q[2]) / 2,
        Math.hypot(p[0] - q[0], p[2] - q[2]) + 0.08,
        w,
        0.32,
        ivory,
        Math.atan2(p[2] - q[2], q[0] - p[0]),
      );
    }
  }
  for (let j = -4; j <= 4; j++) {
    const x = j * 1.66;
    light.box(x, 23.83, 0, 0.1, 0.14, 22.38 * Math.sqrt(1 - (x / 7.66) ** 2), ivory);
  }

  const northwest = campusFrame(48.54, 226.94, -pi / 2 - 0.0194);
  screen(northwest, 32.64, 20.71, 24);
  portal(campusFrame(47.18, 226.93, -pi / 2 - 0.0194), 10.24, '风味餐厅');
  const northSouth = campusFrame(71.83, 209.85, -0.0194);
  for (let i = 0; i <= 8; i++) northSouth.box((i - 4) * 5.7, 10.44, 0.48, 0.64, 20.88, 0.94, brick);
  for (let i = 1; i <= 5; i++) northSouth.box(0, i * 4.2 - 0.27, 0.76, 47.54, 0.37, 2.04, ivory);

  // East office and activity blocks: overhanging upper floors above a
  // lighter two-storey foyer and an open exterior stair at the inner street.
  const office = campusFrame(162, 224.39, pi / 2 + 0.021);
  screen(office, 33.3, 18.81, 24, 7.68);
  portal(office, 12.75, '综合办公楼');
  const activity = campusFrame(125.72, 135.2, -0.0061);
  glass(activity, 0, 0.5, 44.93, 8.93);
  for (let i = -6; i <= 6; i++) {
    // Existing pedestrian path meets the facade at the second eastern bay.
    if (i !== 2) activity.box(i * 3.67, 4.59, 1.35, 0.37, 9.18, 0.58, ivory);
    activity.box(i * 3.67, 13.35, 0.69, 0.62, 8.44, 0.99, brick);
  }
  for (const h of [4.54, 9.02, 17.62]) activity.box(0, h, 0.96, 45.8, 0.46, 2.46, ivory);
  portal(campusFrame(116.1, 134.24, -0.0061), 12.8, '学生活动中心');
  screen(campusFrame(167.19, 160.87, pi / 2 - 0.0061), 41.3, 17.72, 28, 8.85);
  const stair = campusFrame(100.12, 144.31, pi / 2);
  stairs(stair, 0, 0, 0, 3, 4.66);
  stair.box(20.83, 8.87, -0.62, 2.21, 0.32, 6.34, ivory);
  for (const x of [1.14, 7.46, 13.83, 20.17]) stair.box(x, 4.36, -3.33, 0.46, 8.72, 0.44, concrete);

  function materialBatch(verts, mat, attr) {
    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.Float32BufferAttribute(verts, 3));
    if (attr) geo.setAttribute('color', new T.Float32BufferAttribute(attr, 3));
    geo.computeVertexNormals();
    const mesh = new T.Mesh(geo, mat);
    mesh.name = 'Campus atria and galleries';
    scene.add(mesh);
    towers.push(mesh);
  }
  const windows = new T.MeshLambertMaterial({ side: T.DoubleSide, color: 0x537182 });
  glazing(windows);
  materialBatch(panes, windows);
  materialBatch(solids, new T.MeshLambertMaterial({ side: T.DoubleSide, vertexColors: true }), colors);
}
