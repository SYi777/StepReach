/* Shahe public teaching building. The lake and street elevations are
 * different. The diagonal is an exposed portico, open to the courtyard.
 * See docs/shahe_teaching_refs.md for the photographs and inferred details.
 * Use the same geometry for orbit, export and the baked Cycles cameras. */
function shahePublicTeaching(T, model, scene, boxes, towers, photos, campusFrame, glazing, surface, canvas) {
  const first = boxes.length,
    pi = Math.PI;
  const parts = new Map(model.buildings.filter((b) => b.style === 'teaching').map((b) => [b.id, b]));
  const batches = [];
  const iron = '#35383b',
    zinc = '#797c7a',
    sill = '#bcb7aa',
    cream = '#e5dfce';
  const base = campusFrame(0, 0);
  const f = (u, v, theta = 0) => campusFrame(u, v, theta);
  const outline = (id) =>
    parts
      .get(id)
      .pts.map(([x, y]) => [
        x * Math.cos(0.33) + y * Math.sin(0.33),
        y * Math.cos(0.33) - x * Math.sin(0.33),
      ]);
  function edge(a, b) {
    const angle = Math.atan2(b[1] - a[1], b[0] - a[0]);
    return [f(...a, angle), Math.hypot(b[0] - a[0], b[1] - a[1])];
  }
  function batch(label, src, tint, tile, reflect = false) {
    const map = surface(src);
    map.wrapS = map.wrapT = T.RepeatWrapping;
    const mat = new T.MeshLambertMaterial({ color: tint, map, side: T.DoubleSide });
    if (reflect) glazing(mat);
    const item = { label, mat, tile, p: [], uv: [], ix: [] };
    batches.push(item);
    return item;
  }
  // Blend the orange CC0 brick toward the rose/brown firing of the real
  // face brick. Keep metre-sized joints continuous across window bays.
  const clay = canvas(1024, 1024),
    c = clay.getContext('2d');
  c.drawImage(photos.red_brick, 0, 0, 1024, 1024);
  c.fillStyle = 'rgba(119,65,65,.34)';
  c.fillRect(0, 0, 1024, 1024);
  const brick = batch('红砖', clay, 0xf0eefb, 1.56);
  const stone = batch('踏步与平台', photos.concrete_tiles_02, 0xf1ede8, 4);
  const topping = canvas(1024, 1024),
    t = topping.getContext('2d');
  t.drawImage(photos.concrete_tiles_02, 0, 0, 1024, 1024);
  t.fillStyle = 'rgba(218,211,192,.55)';
  t.fillRect(0, 0, 1024, 1024);
  // The southeast approach has dark granite treads, while the paving
  // outside the flight remains the pale concrete used across campus.
  const granite = batch('东南入口花岗石', photos.concrete_tiles_02, 0x777e88, 2.9);
  const roof = batch('屋面', topping, 0xfffef7, 7.8);
  const glazingTile = canvas(512, 512),
    ctx = glazingTile.getContext('2d');
  // Small shifts in transmittance, independent of the actual sky and
  // surrounding buildings reflected by the renderer.
  for (let j = 0; j < 4; j++)
    for (let i = 0; i < 4; i++) {
      const x = i * 128,
        y = j * 128,
        g = ctx.createLinearGradient(0, y, 0, y + 128);
      g.addColorStop(0, '#364b5c');
      g.addColorStop(0.66, '#668295');
      g.addColorStop(1, '#435966');
      ctx.fillStyle = g;
      ctx.fillRect(x, y, 128, 128);
      ctx.fillStyle = 'rgba(18,27,32,' + (0.07 + ((i * 3 + j * 7) % 5) * 0.055) + ')';
      ctx.fillRect(x, y, 128, 128);
      if ((3 * i + j) % 7 === 0) {
        ctx.fillStyle = '#887d6b50';
        ctx.fillRect(x, y, 128, 46 + 12 * j);
      }
    }
  const glass = batch('玻璃幕墙', glazingTile, 0xeff6ff, 6, true);
  // Local wall coordinates are (length, elevation, depth toward viewer).
  function quad(m, F, a, b, d, e, tex) {
    const n = m.p.length / 3;
    for (const pt of [a, b, d, e]) m.p.push(...F.xyz(...pt));
    if (!tex) {
      const l = (a, b) => Math.hypot(...a.map((x, i) => x - b[i])) / m.tile;
      const w = l(a, b),
        h = l(a, e);
      tex = [0, 0, w, 0, w, h, 0, h];
    }
    m.uv.push(...tex);
    m.ix.push(n, n + 1, n + 2, n, n + 2, n + 3);
  }
  function plane(F, l, r, lo, hi, z = 0, m = brick, offset = 0) {
    if (r - l < 0.001 || hi - lo < 0.001) return;
    const x = (l + offset) / m.tile,
      y = lo / m.tile,
      a = (r + offset) / m.tile,
      b = hi / m.tile;
    quad(m, F, [l, lo, z], [r, lo, z], [r, hi, z], [l, hi, z], [x, y, a, y, a, b, x, b]);
  }
  function wall(F, l, r, lo, hi, front = 0, rear = -0.36, m = brick) {
    plane(F, l, r, lo, hi, front, m);
    quad(m, F, [r, lo, rear], [l, lo, rear], [l, hi, rear], [r, hi, rear]);
    quad(m, F, [l, lo, rear], [l, lo, front], [l, hi, front], [l, hi, rear]);
    quad(m, F, [r, lo, front], [r, lo, rear], [r, hi, rear], [r, hi, front]);
    quad(m, F, [l, hi, front], [r, hi, front], [r, hi, rear], [l, hi, rear]);
    if (lo > 0.01) quad(stone, F, [l, lo, rear], [r, lo, rear], [r, lo, front], [l, lo, front]);
  }
  function slab(m, points, h, holes = [], underside = false) {
    const vec = (p) => p.map(([u, v]) => new T.Vector2(u, v));
    const faces = T.ShapeUtils.triangulateShape(vec(points), holes.map(vec));
    const n = m.p.length / 3;
    for (const [u, v] of [points, ...holes].flat()) {
      m.p.push(...base.xyz(u, h, -v));
      m.uv.push(u / m.tile, v / m.tile);
    }
    for (const [a, b, c] of faces) m.ix.push(n + a, n + (underside ? c : b), n + (underside ? b : c));
  }
  function trim(F, l, r, y, z, depth = 0.32, h = 0.095, color = iron) {
    F.box((l + r) / 2, y, z, r - l, h, depth, color);
  }
  function coping(F, l, r, h = 23) {
    trim(F, l, r, h + 0.05, -0.12, 0.33, 0.11);
    trim(F, l, r, h + 0.005, -0.15, 0.3, 0.33, '#73685f');
  }
  function curtain(F, l, r, lo, hi, z, cols, rows, doors = false) {
    plane(F, l, r, lo, hi, z, glass);
    for (let i = 0; i <= cols; i++)
      F.box(l + ((r - l) * i) / cols, (lo + hi) / 2, z + 0.048, 0.075, hi - lo, 0.124, iron);
    for (let j = 0; j <= rows; j++) trim(F, l, r, lo + ((hi - lo) * j) / rows, z + 0.04, 0.11, 0.074);
    if (!doors) return;
    trim(F, l, r, lo + 2.72, z + 0.13, 0.23, 0.11);
    trim(F, l, r, lo + 3.05, z + 0.55, 1.21, 0.1, zinc);
    for (let j = 1; j < cols; j += 2)
      for (const k of [-1, 1]) {
        F.box(l + ((r - l) * j) / cols + k * 0.12, lo + 1.17, z + 0.18, 0.034, 0.82, 0.055, sill);
      }
  }
  // A true opening, with the sash behind the return of the brickwork.
  function recess(F, l, r, lo, hi, inset, surfaceZ = 0) {
    const z = surfaceZ - inset;
    for (const x of [l, r]) quad(brick, F, [x, lo, z], [x, lo, surfaceZ], [x, hi, surfaceZ], [x, hi, z]);
    quad(stone, F, [l, hi, z], [r, hi, z], [r, hi, surfaceZ], [l, hi, surfaceZ]);
    trim(F, l - 0.035, r + 0.035, lo, surfaceZ - inset / 2, inset + 0.14, 0.082, zinc);
  }
  function classrooms(
    F,
    l,
    r,
    count,
    { top = 23, bottom = 0, levels = 5, wide = false, depth = 0, shop = false } = {},
  ) {
    const pitch = (top - bottom - 1.16) / levels;
    const w = (r - l) / count;
    for (let j = 0; j < levels; j++) {
      const y = bottom + j * pitch,
        lo = y + 0.76,
        hi = y + pitch - 0.58;
      if (shop && j === 0) {
        curtain(F, l, r, 0.09, pitch, depth - 0.32, Math.round((r - l) / 1.34), 3, true);
        continue;
      }
      plane(F, l, r, y, lo, depth);
      plane(F, l, r, hi, j === levels - 1 ? top : y + pitch, depth);
      const paired = wide && j === levels - 1;
      let prev = l;
      for (let i = 0; i < count; i++) {
        const center = l + (i + 0.5) * w;
        const ww = paired ? w * 0.74 : w * 0.268;
        for (const x of paired ? [center] : [center - w * 0.22, center + w * 0.22]) {
          const a = x - ww / 2,
            b = x + ww / 2,
            g = depth - 0.242;
          plane(F, prev, a, lo, hi, depth);
          recess(F, a, b, lo, hi, 0.242, depth);
          plane(F, a, b, lo, hi, g, glass, 1.5 * ((j + i) % 4));
          for (const s of [a + 0.033, b - 0.033])
            F.box(s, (lo + hi) / 2, g + 0.042, 0.063, hi - lo, 0.097, iron);
          trim(F, a, b, hi - 0.04, g + 0.04, 0.11, 0.074);
          trim(F, a, b, hi - 0.71, g + 0.046, 0.106, 0.069);
          if (paired)
            for (const t of [-1, 1])
              F.box(x + (t * ww) / 6, (lo + hi) / 2, g + 0.06, 0.062, hi - lo, 0.084, iron);
          if (paired || i % 3 === 1) trim(F, a, b, lo + 0.77, g + 0.06, 0.08, 0.048);
          prev = b;
        }
      }
      plane(F, prev, r, lo, hi, depth);
    }
  }
  function slot(F, l, r, depth, bottom = 0, top = 23, entry = false) {
    const hi = top - 2.12;
    plane(F, l, r, hi, top);
    plane(F, l, r, 0, bottom);
    recess(F, l, r, bottom, hi, depth);
    curtain(F, l, r, bottom, hi, -depth, Math.round((r - l) / 1.37), Math.round((hi - bottom) / 1.55), entry);
    trim(F, l, r, hi, -0.08, 0.32, 0.1, sill);
  }
  const west = outline('teach_w'),
    north = outline('teach_n'),
    east = outline('teach_e'),
    hall = outline('teach_hall'),
    link = outline('teach_mid'),
    canopy = outline('teach_pass');
  // The long skylight spans the elbow of a continuous L plan. The open
  // space south of the short north connector is left clear at all levels.
  slab(roof, west, 22.95);
  slab(roof, north, 22.95);
  slab(roof, link, 22.14);
  slab(stone, link, 4.6, [], true);
  const south = f(57.7, -21.7);
  plane(south, 0, 1.7, 0, 23);
  classrooms(south, 1.7, 6.2, 1, { wide: true });
  function singleLight(x) {
    for (let i = 0; i < 5; i++) {
      const y = i * 4.368;
      plane(south, x - 0.64, x + 0.64, y, y + 0.76);
      recess(south, x - 0.64, x + 0.64, y + 0.76, y + 3.788, 0.24);
      curtain(south, x - 0.64, x + 0.64, y + 0.76, y + 3.788, -0.24, 1, 2);
      plane(south, x - 0.64, x + 0.64, y + 3.788, i === 4 ? 23 : y + 4.368);
    }
  }
  singleLight(7.34);
  plane(south, 6.2, 6.7, 0, 23);
  plane(south, 7.98, 11.9, 0, 23);
  slot(south, 11.9, 23.3, 1.48, 0.18, 23, true);
  plane(south, 23.3, 28.16, 0, 23);
  singleLight(28.8);
  plane(south, 29.44, 30.4, 0, 23);
  classrooms(south, 30.4, 64.8, 8, { wide: true });
  plane(south, 64.8, 69.3, 0, 23);
  coping(south, 0, 69.3);
  const head = f(127, -21.7, pi / 2);
  plane(head, 0, 9.1, 0, 23);
  slot(head, 9.1, 15.84, 4.32, 4.62);
  plane(head, 15.84, 16.7, 0, 23);
  wall(head, 9.1, 15.84, 4.4, 4.64, -0.01, -4.32, stone);
  for (let k = 0; k <= 23; k++) head.box(9.15 + 0.288 * k, 5.15, -0.18, 0.035, 1.06, 0.035, iron);
  trim(head, 9.1, 15.84, 5.68, -0.18, 0.08, 0.08);
  coping(head, 0, 16.7);
  const back = f(127, -5, pi);
  classrooms(back, 0, 42.5, 10, { shop: true });
  coping(back, 0, 42.5);
  const inner = f(84.5, -5, pi / 2);
  // A second, lower crossing between the west wing and the short
  // return of the diagonal portico. Keep both landings in the same
  // storey and continue the paved passage underneath the soffit.
  const footbridge = parts.get('teach_link');
  const under = footbridge.lift, deck = under + .5;
  const crossing = f(84.5, 20.2);
  wall(crossing, 0, 7.5, under, deck, 0, -8.4, stone);
  for (const z of [-.11, -8.29]) {
    trim(crossing, 0, 7.5, under + .07, z, .26, .16, sill);
    trim(crossing, 0, 7.5, deck + .14, z, .085, .065);
    trim(crossing, 0, 7.5, deck + 1.06, z, .09, .08);
    for (let k = 0; k <= 50; k++) {
      const width = k % 10 ? .027 : .065;
      crossing.box(k * .15, deck + .526, z, width, 1.056, width, iron);
    }
  }
  function landing(F, a) {
    plane(F, a, a + 8.4, 0, deck);
    plane(F, a, a + 1.42, deck, deck + 3.38);
    plane(F, a + 6.98, a + 8.4, deck, deck + 3.38);
    recess(F, a + 1.42, a + 6.98, deck, deck + 3.38, .31);
    curtain(F, a + 1.42, a + 6.98, deck, deck + 3.38, -.31, 4, 1, true);
    plane(F, a, a + 8.4, deck + 3.38, 8.78);
  }
  classrooms(inner, 0, 25.2, 6, { shop: true });
  landing(inner, 25.2);
  classrooms(inner, 25.2, 33.6, 2, { bottom: 8.78, levels: 3 });
  classrooms(inner, 33.6, 58.4, 6, { shop: true });
  coping(inner, 0, 58.4);
  const street = f(57.7, 66, -pi / 2);
  classrooms(street, 0, 29, 7, { wide: true });
  slot(street, 29, 36.5, 1.74, 0, 23, true);
  classrooms(street, 36.5, 70.5, 8, { wide: true });
  plane(street, 70.5, 76, 0, 23);
  slot(street, 76, 79.8, 0.72, 0.7);
  plane(street, 79.8, 87.7, 0, 23);
  coping(street, 0, 87.7);
  const end = f(84.5, 66, pi);
  classrooms(end, 0, 26.8, 6);
  coping(end, 0, 26.8);
  for (const F of [f(102, 66, pi), f(84.5, 53.4)]) {
    classrooms(F, 0, 17.5, 4, { top: 22.2, bottom: 4.6, levels: 4, wide: true });
    trim(F, 0, 17.5, 4.87, -0.04, 0.4, 0.52, sill);
    coping(F, 0, 17.5, 22.2);
    for (const x of [1.26, 16.24]) F.box(x, 2.3, -0.47, 0.57, 4.6, 0.67, cream);
  }
  for (const F of [f(84.5, 53.4, pi / 2), f(102, 66, -pi / 2)]) {
    curtain(F, 0, 12.6, 0.04, 4.6, 0, 9, 3, true);
    plane(F, 0, 12.6, 22.2, 23);
  }
  // Short bridge under the northern window wall, not across the lake facade.
  const courtyard = f(84.5, 47.7);
  wall(courtyard, 0, 17.5, 4.17, 4.62, 0, -5.7, stone);
  // Low gallery seen through the gap in the two wings. There is a
  // separate parapet rail, a shadow joint and a doubled edge beam.
  trim(courtyard, 0, 17.5, 5.7, 0, 0.077, 0.077);
  trim(courtyard, 0, 17.5, 4.82, 0, 0.073, 0.077);
  trim(courtyard, 0, 17.5, 4.07, -0.22, 0.49, 0.27, '#bdbab2');
  courtyard.box(10.4, 4.28, 0.043, 0.16, 0.79, 0.11, '#525860');
  for (let i = 0; i <= 62; i++) courtyard.box((i * 17.5) / 62, 5.16, 0, 0.035, 1.08, 0.045, iron);

  // The east roof wraps around a lower service deck and a pair of light
  // wells. Keep their edges free of the campus-wide automatic roof props.
  const well = [
    [120.4, 27],
    [150, 27],
    [150, 60.7],
    [120.4, 60.7],
  ];
  slab(roof, east, 22.95, [well]);
  slab(roof, well, 20.28);
  for (let i = 0; i < 4; i++) {
    const [F, w] = edge(well[i], well[(i + 1) % 4]);
    plane(F, 0, w, 20.28, 22.98);
    trim(F, 0, w, 23, 0, 0.22, 0.1, zinc);
  }
  slab(roof, hall, 18.54);
  for (const [F, len] of [
    [f(102, 27), 18],
    [f(120, 53.4, pi), 18],
    [f(120, 27, pi / 2), 26.4],
  ]) {
    curtain(F, 0, len, 18.53, 21.6, 0, Math.round(len / 1.5), 2);
    plane(F, 0, len, 21.6, 23);
    coping(F, 0, len);
  }
  const hallFace = f(102, 53.4, -pi / 2);
  classrooms(hallFace, 0, 26.4, 6, { levels: 4, top: 18.6, shop: true });
  wall(hallFace, 9, 17.4, 18.56, 22.94, 0, -18);
  wall(hallFace, 9, 17.4, 22.94, 23, 0.06, -18, stone);
  curtain(hallFace, 9.55, 16.85, 19.18, 22.16, 0.035, 5, 2);
  coping(hallFace, 0, 9, 18.6);
  coping(hallFace, 17.4, 26.4, 18.6);
  const stub = f(102, 28.6, pi);
  plane(stub, 0, 10, 0, 23);
  coping(stub, 0, 10);
  plane(f(102, 27, pi / 2), 0, 1.6, 0, 23);
  const eastLanding = f(92, 28.6, -pi / 2);
  landing(eastLanding, 0);
  plane(eastLanding, 0, 8.4, 8.78, 23);
  coping(f(92, 28.6, -pi / 2), 0, 8.4);
  // Seven bays and a separate perforated eighth bay on the street photo.
  const streetEast = f(169, 20, pi / 2);
  plane(streetEast, 0, 1.41, 0, 23);
  for (let i = 0; i < 7; i++) {
    const l = 1.41 + i * 4.5,
      r = l + 3.1;
    recess(streetEast, l, r, 0.1, 20.85, 0.54);
    curtain(streetEast, l, r, 0.1, 20.85, -0.54, 1, 15);
    trim(streetEast, l, r, 20.84, -0.42, 1.31, 0.12, sill);
    plane(streetEast, r, l + 4.5, 0, 23);
    plane(streetEast, l, r, 20.85, 23);
    for (const s of [l - 0.155, r + 0.155]) wall(streetEast, s - 0.13, s + 0.13, 0, 20.84, 0.17, -0.03);
    trim(streetEast, l, r, 3.36, -0.45, 0.28, 0.13, zinc);
  }
  curtain(streetEast, 32.91, 36.16, 0.08, 3.68, -0.45, 3, 2, true);
  recess(streetEast, 32.91, 36.16, 0.08, 3.68, 0.45);
  plane(streetEast, 32.91, 36.16, 3.68, 23);
  for (let j = 0; j < 3; j++) {
    const bottom = 4.82 + j * 5.44;
    streetEast.box(34.535, bottom + 2.44, 0.023, 3.18, 4.88, 0.044, '#321f20');
    for (let k = 0; k <= 23; k++)
      streetEast.box(34.535, bottom + 0.21 * k, 0.097, 3.18, 0.113, 0.15, '#8a5042');
    for (let k = 0; k < 12; k++)
      streetEast.box(33.02 + 0.273 * k, bottom + 2.44, 0.082, 0.111, 4.88, 0.13, '#935849');
  }
  plane(streetEast, 36.16, 46, 0, 23);
  coping(streetEast, 0, 46);
  // The double-height opening and the short stair face Hongyan Road.
  const road = f(169, 66, pi);
  plane(road, 0, 3.7, 0, 23);
  recess(road, 3.7, 14.55, 4.66, 20.88, 3.44);
  plane(road, 3.7, 14.55, 20.88, 23);
  curtain(road, 3.7, 14.55, 9.14, 20.88, -2.6, 7, 7);
  curtain(road, 3.7, 14.55, 4.66, 9.14, -3.44, 8, 3, true);
  curtain(road, 3.7, 14.55, 0, 4.16, -1.04, 8, 3, true);
  recess(road, 3.7, 14.55, 0, 4.16, 1.04);
  plane(road, 3.7, 14.55, 4.16, 4.66);
  // At the northeast corner the pale projecting hoods turn onto the
  // north face above the portal, recessed stair and ground-floor glazing.
  trim(road, 3.43, 14.81, 20.9, 0.32, 0.87, 0.19, sill);
  trim(road, 15.28, 21.22, 20.9, 0.32, 0.87, 0.19, sill);
  trim(road, 3.46, 14.71, 4.14, 0.36, 0.96, 0.17, sill);
  for (const x of [14.72, 15.24]) road.box(x, 12.82, 0.16, 0.1, 15.86, 0.14, zinc);
  wall(road, 3.7, 14.55, 4.3, 4.66, 0, -3.5, stone);
  for (let i = 0; i <= 42; i++) road.box(3.82 + i * 0.252, 5.23, -0.16, 0.043, 1.14, 0.047, iron);
  trim(road, 3.7, 14.55, 5.78, -0.16, 0.08, 0.085);
  plane(road, 14.55, 15.47, 0, 23);
  slot(road, 15.47, 21, 5.3, 4.66);
  wall(road, 15.47, 21, 4.32, 4.66, -2.62, -5.3, stone);
  for (let i = 0; i < 28; i++)
    road.box(18.24, (i + 1) * 0.083, 6.4 - 0.33 * i, 5.52, (i + 1) * 0.166, 0.331, '#aaa69b');
  for (const u of [15.36, 21.1])
    for (let i = 0; i < 4; i++)
      wall(road, u - 0.21, u + 0.21, 0, 2.15 + 1.16 * i, 6.55 - i * 2.31, 4.24 - i * 2.31);
  classrooms(road, 21, 49, 7);
  slot(road, 49, 57.6, 2.74, 0, 23, true);
  classrooms(road, 57.6, 67, 2);
  coping(road, 0, 67);
  // Sweeping brick lintel. A single roof and a fully open soffit follow
  // the curved plan exported from Python. Clip each coffer to that plan.
  slab(roof, canopy, 22.95);
  slab(stone, canopy, 20.85, [], true);
  let offset = 0;
  for (let i = 0; i < canopy.length - 1; i++) {
    const [F, len] = edge(canopy[i], canopy[i + 1]);
    if (i > 0 && canopy[i][1] >= 19.99) break;
    plane(F, 0, len, 20.85, 23, 0, brick, offset);
    trim(F, 0, len, 20.87, -0.068, 0.228, 0.11, sill);
    coping(F, 0, len);
    offset += len;
  }
  const theta = -Math.atan(0.5),
    diag = f(92, 20.2, theta);
  const C = Math.cos(theta),
    S = Math.sin(theta);
  const toPlan = (s, t) => [92 + s * C - t * S, 20.2 + s * S + t * C];
  const local = canopy.map(([u, v]) => [(u - 92) * C + (v - 20.2) * S, (v - 20.2) * C - (u - 92) * S]);
  function joists(axis, start, stop) {
    for (let t = start; t < stop; t += 2.36) {
      const cuts = [];
      for (let i = 0; i < local.length; i++) {
        const p = local[i],
          q = local[(i + 1) % local.length];
        if (p[axis] > t === q[axis] > t) continue;
        cuts.push(p[1 - axis] + ((q[1 - axis] - p[1 - axis]) * (t - p[axis])) / (q[axis] - p[axis]));
      }
      cuts.sort((x, y) => x - y);
      for (let i = 1; i < cuts.length; i += 2) {
        const mid = (cuts[i - 1] + cuts[i]) / 2,
          w = cuts[i] - cuts[i - 1] - 0.22;
        if (w > 0.18)
          diag.box(
            axis ? mid : t,
            20.72,
            axis ? -t : -mid,
            axis ? w : 0.17,
            0.26,
            axis ? 0.17 : w,
            '#ada699',
          );
      }
    }
  }
  joists(0, 1.12, 76);
  joists(1, 0.25, 36);
  // The exposed west edge of the portico is a low brick retaining wall
  // with classroom windows below it, freestanding pale piers above.
  const face = f(...toPlan(0, 6.5), theta);
  const [jamb, jambWidth] = edge(east[east.length - 2], east[0]);
  plane(jamb, 0, jambWidth, 0, 23);
  for (let i = 0; i < 5; i++) {
    const x = i * 11.8;
    if (i === 1 || i === 3) curtain(face, x, x + 11.8, 4.59, 20.86, 0, 7, 11);
    else {
      plane(face, x, x + 11.8, 4.59, 20.86);
      for (const a of [x + 2.8, x + 5.9, x + 9]) {
        curtain(face, a - 0.84, a + 0.84, 4.62, 20.83, 0.05, 1, 11);
        wall(face, a - 1.04, a - 0.84, 4.62, 20.83, 0.42, 0);
      }
    }
  }
  for (let i = 0; i < 12; i++) diag.box(3.1 + 5.98 * i, 12.68, -0.89, 0.72, 16.14, 0.83, cream);
  wall(diag, 0, 59, 4.18, 4.62, 0, -6.56, stone);
  classrooms(diag, 0, 44, 11, { levels: 1, top: 4.24 });
  wall(diag, 0, 44, 4.24, 5.68, 0, -0.42);
  trim(diag, 0, 44, 5.7, -0.18, 0.52, 0.083);
  wall(diag, 44, 71.4, 0, 4.625, 6.28, -0.04);
  wall(diag, 44, 71.4, 4.625, 5.89, 6.28, 5.72);
  trim(diag, 44, 71.4, 5.9, 6, 0.68, 0.13, zinc);
  // Beyond the glass landing, the corner opens all the way to the
  // underside of the eave. The tall brick pier reads edge-on from the lake.
  wall(diag, 73.6, 75.25, 0, 20.85, 0.07, -1.24);
  // VI 1045 and 1077. The corner pier ends within the upper flight.
  // There is no centre kerb in the lower flight.
  wall(diag, 71.4, 73.6, 0, 4.82, 0.1, -1.3);
  wall(diag, 73.6, 75.25, 0, 4.62, 0.1, -1.3);
  diag.box(75.29, 12.28, -0.47, 0.092, 17.88, 0.126, '#93989a');
  wall(diag, 0, 0.93, 0, 20.85, 0, -6.54);
  const lobby = f(...toPlan(59, 6.5), theta + pi / 2);
  curtain(lobby, 0, 11.5, 4.61, 20.85, 0, 8, 10, true);
  for (let i = 2; i < 8; i++) {
    const [F, w] = edge(east[i], east[i + 1]);
    if (i === 2) {
      curtain(F, 0, w, 0.1, 20.86, 0, 3, 14);
      for (const x of [0.25, w - 0.25]) wall(F, x - 0.25, x + 0.25, 0, 20.85, 0.61, -0.04);
    } else if (i === 5) {
      // On the diagonal return in the southeast photograph the pale
      // balcony front sits between narrow windows and brick fins.
      curtain(F, 0, w, 0.08, 20.85, -0.14, 6, 14);
      for (const [l, r] of [[0, 0.95], [3.12, 5.2], [6.06, 6.48], [w - 0.51, w]])
        wall(F, l, r, 0, 20.85, 0.47, -0.16);
      wall(F, 0.86, 3.21, 9.63, 9.86, 1.28, -0.16, stone);
      F.box(2.04, 10.39, 1.19, 2.4, 1.11, 0.18, cream);
      for (const x of [0.93, 3.14]) F.box(x, 10.39, 0.64, 0.17, 1.11, 1.13, cream);
    } else if (i === 4 || i === 6) {
      curtain(F, 0, w, 0.08, 20.88, 0, i === 4 ? 3 : 7, 14);
      for (let j = 0; j < 4; j++) wall(F, (j * w) / 4, (j * w) / 4 + 0.37, 0, 20.85, 0.89, -0.04);
    } else plane(F, 0, w, 0, 20.86);
  }
  wall(diag, 59, 71.4, 0, 4.62, 0.03, -14.97, stone);
  wall(diag, 59, 63.8, 0, 4.62, -14.97, -18, stone);
  // Two upper access lanes wrap the pier. The landing and the bottom
  // steps are continuous from the lake-side parapet to the eastern cheek.
  const stairStart = 71.4, run = 0.37, gap = 1.88;
  for (let i = 0; i < 28; i++) {
    const rise = 4.62 * (1 - i / 28);
    const x = stairStart + i * run + (i >= 14 ? gap : 0);
    const strips = i < 11 ? [[5.76, 0.1], [-1.3, -9.3]] : [[5.76, -9.3]];
    for (const [outer, inner] of strips) {
      wall(diag, x, x + run, 0, rise, outer, inner, granite);
      diag.box(x + run - 0.036, rise - 0.013, (outer + inner) / 2, 0.074, 0.028, outer - inner, '#999c9c');
    }
  }
  wall(diag, 76.58, 78.46, 0, 2.31, 5.76, -9.3, granite);
  // The lake side stays high. On the right the wall drops in two
  // stages and ends short of the foot of the stairs.
  for (const [z, l, r, h] of [
    [6, 71.4, 83.64, 5.89], [-9.44, 71.4, 78.2, 5.85], [-9.44, 78.2, 82.4, 3.38],
  ]) {
    wall(diag, l, r, 0, h, z + 0.28, z - 0.28);
    trim(diag, l, r, h + 0.046, z, 0.63, 0.1, zinc);
  }
  wall(diag, 71.4, 78.2, 0, 4.68, -9.62, -14.99);
  wall(diag, 78.2, 82.4, 0, 2.36, -9.62, -14.99);
  // Large granite paving joints continue across the stair approach.
  const forecourt = [toPlan(83.64, -6.9), [161, -38.2], [182.45, -38.2], [182.45, -6], toPlan(83.64, 15.15)];
  slab(stone, forecourt, 0.055);
  // Green strips along the two sides of the opening. Leave the two
  // projected stair edges and the route to the crossing unobstructed.
  const turf = batch('东南台阶两侧绿地', photos.grass, 0xcae19c, 4.2);
  for (const [a, b, l, r] of [[78.9, 89.4, -9.64, -6.52], [83, 91.3, 10.77, 15.08]]) {
    slab(turf, [toPlan(a, l), toPlan(b, l), toPlan(b, r), toPlan(a, r)], 0.119);
    for (const z of [l, r]) trim(diag, a, b, 0.127, -z, 0.15, 0.15, sill);
    for (const x of [a, b]) diag.box(x, 0.127, -(l + r) / 2, 0.15, 0.15, r - l, sill);
  }
  const path = (u, v, x, y, height = 0.04) =>
    slab(
      stone,
      [
        [u, v],
        [x, v],
        [x, y],
        [u, y],
      ],
      height,
    );
  path(65, -26.1, 127, -21.6);
  path(69.4, -38, 81, -26.1);
  path(80.99, -32.5, 164, -29.9, 0.031);
  path(169, -6, 182.45, 11);
  path(169, 11, 175.2, 69);
  path(175.2, 11, 182.45, 15);
  path(175.2, 52, 182.45, 57);
  path(175.2, 65, 182.45, 69);
  path(179.5, 15, 182.45, 65, 0.028);
  path(59, 66, 169, 72);
  path(145, 72, 167, 95.2);
  path(88.4, 53, 99, 95.2, 0.032);
  path(84.5, -5, 102, 53.4, 0.052);
  slab(
    stone,
    [
      [102, -5],
      [127, -5],
      [127, 3],
      [102, 20],
    ],
    0.052,
  );
  // Edge bands, bollards and blue-painted luminaire bases along the
  // forecourt. Their spacing is illustrative, not a measured road layout.
  for (const x of [144, 168]) {
    base.box(x, 0.12, -83.6, 0.17, 0.23, 22.8, '#bab4a5');
    for (let i = 0; i < 4; i++) {
      const v = 75 + i * 5.73;
      base.box(x, 0.49, -v, 0.22, 0.98, 0.22, iron);
      base.box(x, 0.83, -v, 0.23, 0.056, 0.23, cream);
    }
  }
  for (const [u, v] of [
    [164, -34],
    [181.3, -10],
    [181.3, 14],
    [181.3, 42],
    [181.3, 70],
    [141, 91],
    [114, 91],
    [91, -35],
    [125, -35],
  ]) {
    const post = f(u, v, pi / 2);
    post.box(0, 4.57, 0, 0.105, 9.14, 0.105, zinc);
    post.box(0, 1.46, 0, 0.165, 2.92, 0.165, '#326690');
    post.box(0, 0.17, 0, 0.39, 0.34, 0.39, '#a2a098');
    for (const side of [-1, 1]) {
      post.box(side * 0.53, 8.41, 0, 1.06, 0.072, 0.09, '#325678');
      post.box(side * 1.28, 8.48, 0, 0.66, 0.122, 0.27, '#475f73');
      post.box(side * 1.28, 8.41, 0, 0.52, 0.042, 0.21, cream);
    }
  }

  // Granite curb, short bollards and drainage grates along the two walks.
  for (const [v, start, stop] of [
    [15, 175.2, 179.5],
    [52, 175.2, 179.5],
    [57, 175.2, 179.5],
    [65, 175.2, 179.5],
  ]) {
    trim(base, start, stop, 0.087, -v, 0.17, 0.17, sill);
  }
  for (const x of [175.2, 179.5]) {
    for (const [a, b] of [
      [15, 52],
      [57, 65],
    ])
      base.box(x, 0.09, -(a + b) / 2, 0.18, 0.19, b - a, sill);
  }
  for (const v of [13, 54.5, 67]) {
    base.box(179.82, 0.052, -v, 0.44, 0.032, 2.6, zinc);
    for (let k = 0; k < 22; k++) base.box(179.82, 0.071, 1.19 - v - 0.115 * k, 0.35, 0.012, 0.053, iron);
  }
  // Long north-south skylight and the grouped roof equipment seen from
  // above. The height of the upstands and service runs is inferred.
  const ridge = f(70.1, -17, pi / 2);
  wall(ridge, 0, 71.3, 22.94, 23.25, 3.5, -3.5, stone);
  for (const sign of [-1, 1]) {
    const a = sign * 3.38;
    quad(glass, ridge, [0, 23.27, a], [71.3, 23.27, a], [71.3, 23.69, 0], [0, 23.69, 0]);
    trim(ridge, 0, 71.3, 23.33, a, 0.16, 0.18, zinc);
    trim(ridge, 0, 71.3, 23.51, a / 2, 0.076, 0.09, zinc);
  }
  trim(ridge, 0, 71.3, 23.72, 0, 0.145, 0.12, zinc);
  for (let i = 0; i <= 46; i++) {
    const u = (71.3 * i) / 46;
    for (const s of [-1, 1]) {
      const x = s * 3.42;
      quad(
        stone,
        ridge,
        [u - 0.05, 23.31, x],
        [u + 0.05, 23.31, x],
        [u + 0.05, 23.74, 0],
        [u - 0.05, 23.74, 0],
      );
      if (i === 0 || i === 46) quad(stone, ridge, [u, 23.24, x], [u, 23.31, x], [u, 23.74, 0], [u, 23.24, 0]);
    }
  }
  function plant(x, v, y, n) {
    const F = f(x, v);
    for (const side of [-1, 1]) {
      trim(F, -1.1, n * 2.26 - 1.11, y + 0.11, side * 0.84, 0.19, 0.23, zinc);
      for (let i = 0; i < n; i++) {
        const u = i * 2.26,
          d = side * 1.2;
        F.box(u, y + 0.87, d, 1.68, 1.29, 1.89, '#b2b5b3');
        F.box(u, y + 1.54, d, 1.76, 0.08, 1.96, sill);
        F.box(u, y + 1.6, d, 1.21, 0.065, 1.21, iron);
        F.box(u, y + 1.62, d, 1.04, 0.052, 1.04, iron, pi / 4);
        F.box(u, y + 1.69, d, 0.26, 0.094, 0.26, zinc);
        for (let k = 0; k < 5; k++)
          F.box(u, y + 0.42 + 0.19 * k, d + side * 0.953, 1.47, 0.094, 0.048, '#55595a');
      }
    }
  }
  plant(94, -15, 22.96, 6);
  plant(62, -14, 22.96, 2);
  plant(124, 57.9, 20.28, 10);
  for (let i = 0; i < 3; i++) base.box(83.7, 23.23 + i * 0.11, 17.8 + i * 0.44, 18.86, 0.18, 0.24, zinc);
  for (let i = 0; i < 4; i++) {
    const F = f(123.8 + i * 8.35, 22);
    wall(F, -3.92, 3.92, 22.95, 23.34, 10.4, -1, stone);
    for (const x of [-3.84, 3.84]) F.box(x, 23.45, 4.7, 0.12, 0.24, 11.4, sill);
  }
  // Batch opaque surfaces by finish. This preserves actual window depth
  // and independent glass shading without one draw call per opening.
  for (const m of batches) {
    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.Float32BufferAttribute(m.p, 3));
    geo.setAttribute('uv', new T.Float32BufferAttribute(m.uv, 2));
    geo.setIndex(m.ix);
    geo.computeVertexNormals();
    const mesh = new T.Mesh(geo, m.mat);
    mesh.name = '公共教学楼 · ' + m.label;
    scene.add(mesh);
    towers.push(mesh);
  }
  for (let i = first; i < boxes.length; i++) boxes[i][8] = '公共教学楼 · 窗框与檐下构件';
}
