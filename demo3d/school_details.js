/* School buildings. Built photographs, design references and the public
 * campus plans are guides to proportion rather than measured elevations:
 * https://vi.bupt.edu.cn/info/1092/1045.htm (public teaching building)
 * https://vi.bupt.edu.cn/info/1092/1043.htm and
 * https://tuijb.lsnu.edu.cn/info/1069/1476.htm §4.1 (laboratory building)
 * https://news.sina.com.cn/c/2021-05-25/doc-ikmxzfmm4621265.shtml
 * (S1–S3 photos, science and faculty project views). The Humanities,
 * Marxism and office elevations interpolate the neighbouring buildings.
 * Entrance details are visual only. No delivery point or route is added.
 */
function shaheSchoolDetails(
  T,
  model,
  scene,
  boxes,
  towers,
  photos,
  frame,
  campusFrame,
  rand,
  surface,
  canvas,
) {
  const pi = Math.PI,
    both = [-1, 1];
  const buildings = new Map(model.buildings.filter((b) => b.status !== '在建').map((b) => [b.id, b]));
  const types = {
    teach_w: 'lecture',
    teach_n: 'lecture',
    teach_e: 'lecture',
    teach_hall: 'brick',
    teach_mid: 'atrium',
    teach_pass: 'atrium',
    12463933: 'lab',
    lab_n: 'lab',
    lab_s: 'lab',
    919010294: 'brick',
    smart: 'sandstone',
    human: 'human',
    marx: 'human',
    east_a: 'engineering',
    east_b: 'engineering',
    east_c: 'engineering',
    east_d: 'atrium',
    1101746101: 'science',
    1099680763: 'cyber',
    1099680764: 'arts',
    685054786: 'office',
    919010297: 'office',
    ynInfo: 'human',
    ynInfo2: 'office',
  };
  let seed = 6331;
  const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  const cache = new Map();
  // The eastern precinct uses grey masonry with set-back, nearly black
  // windows. Keep the wall atlas and the physical reveals on the same grid.
  const openings = {
    lecture: [
      [29, 33, 57, 111],
      [106, 33, 57, 111],
    ],
    science: [
      [24, 24, 49, 128],
      [119, 24, 49, 128],
    ],
    sandstone: [[36, 25, 120, 130]],
    human: [[39, 26, 113, 119]],
    engineering: [
      [28, 23, 61, 129],
      [103, 23, 61, 129],
    ],
    arts: [[44, 38, 104, 107]],
    cyber: [[41, 28, 110, 126]],
    lab: [[13, 21, 168, 119]],
    office: [[20, 12, 153, 148]],
  };
  const darkWall = new Set(['science', 'sandstone', 'human', 'engineering', 'cyber']);
  const greyTile = canvas(192, 192),
    ctx = greyTile.getContext('2d');
  ctx.fillStyle = '#b6b3ad';
  ctx.fillRect(0, 0, 192, 192);
  for (let j = 0; j < 48; j++)
    for (let k = -1; k < 16; k++) {
      const tone = Math.round(127 + random() * 35);
      ctx.fillStyle = 'rgb(' + tone + ',' + tone + ',' + (tone + 1) + ')';
      ctx.fillRect(k * 12 + (j % 2) * 6, j * 4, 11.5, 3.59);
    }
  function skin(type) {
    if (cache.has(type)) return cache.get(type);
    // Six structural bays by three floor types. Reuse the existing exterior
    // wall UVs while giving the piers, reveals and interior blinds real depth.
    const a = canvas(1152, 576),
      c = a.getContext('2d');
    function fill(x, y, w, h, color) {
      c.fillStyle = color;
      c.fillRect(x, y, w, h);
    }
    function masonry(tint) {
      c.drawImage(photos.red_brick, 0, 0, 192, 192);
      fill(0, 0, 192, 192, tint);
      for (let y = 0; y < 192; y += 8) {
        fill(0, y, 192, 0.68, '#eed4bc35');
      }
    }
    function panes(x, y, w, h, n, bright = false) {
      const sky = c.createLinearGradient(0, y, 0, y + h);
      sky.addColorStop(0, bright ? '#65879c' : '#354956');
      sky.addColorStop(0.56, bright ? '#a5bbc3' : '#728d9c');
      sky.addColorStop(1, bright ? '#597888' : '#283942');
      fill(x - 5, y - 6, w + 9, h + 10, '#463e3899');
      fill(x - 2, y - 2, w + 5, h + 5, '#242c31');
      fill(x, y, w, h, sky);
      for (let k = 0; k < n; k++) {
        const t = x + (k * w) / n;
        fill(t, y, w / n, h, 'rgba(21,36,46,' + random() * 0.35 + ')');
        if (!bright && random() < 0.54) {
          const drop = (0.15 + 0.67 * random()) * h;
          fill(t, y, w / n, drop, random() < 0.65 ? '#dfd5b785' : '#adb8bd82');
          for (let s = 4; s < drop; s += 5) fill(t, y + s, w / n, 0.65, '#51493b60');
        }
        fill(t, y, 3, h, '#273138');
        fill(t + 3, y, 1.3, h, '#c9cfcb');
        if (k % 2) fill(t + 6, y + h * 0.74, 2, h * 0.15, '#9aa8ac');
      }
      fill(x, y, w, h * 0.09, '#11161c42');
      fill(x, y + 0.24 * h, w, 3, '#2c373f');
      fill(x, y + 0.24 * h + 3, w, 1, '#a7b7bb');
      fill(x - 3, y + h + 2, w + 6, 3, '#b7aa97');
    }
    for (let k = 0; k < 18; k++) {
      c.save();
      c.translate((k % 6) * 192, Math.floor(k / 6) * 192);
      c.beginPath();
      c.rect(0, 0, 192, 192);
      c.clip();
      if (darkWall.has(type)) {
        c.drawImage(greyTile, 0, 0);
        fill(
          0,
          0,
          192,
          192,
          type === 'cyber' ? '#41455550' : type === 'engineering' ? '#555d6933' : '#c7c3ba24',
        );
      } else masonry(type === 'lecture' ? '#68382764' : type === 'arts' ? '#9c4a364d' : '#8b493967');
      switch (type) {
        case 'lecture':
        case 'arts':
        case 'science':
        case 'sandstone':
        case 'human':
        case 'engineering':
        case 'cyber':
          for (const [x, y, w, h] of openings[type]) {
            panes(x, y, w, h, w > 80 ? 2 : 1);
            fill(x, y, w, h, '#0f22323b');
            fill(x, y, w, 9, '#151c25aa');
            if (type === 'lecture' || type === 'engineering') fill(x, y + h - 19, w, 19, '#26292f75');
            if (type === 'sandstone' || type === 'cyber') {
              fill(x, y + h - 31, w, 31, '#52585df0');
              fill(x, y + h - 31, w, 2, '#afb5b8');
              if (k % 4 === 2) for (let i = 4; i < w; i += 8) fill(x + i, y + h - 30, 2, 30, '#2b3335');
            }
          }
          break;
        case 'lab':
          panes(13, 21, 168, 119, 4);
          fill(0, 154, 192, 12, '#eadac6');
          fill(0, 166, 192, 9, '#784639');
          break;
        case 'office':
          panes(20, 12, 153, 148, 4);
          fill(13, 126, 163, 43, '#483c33b7');
          for (let x = 20; x < 172; x += 9) fill(x, 130, 2, 33, '#cc9473');
          break;
        case 'atrium':
          panes(1, 0, 190, 190, 3, true);
          fill(0, 146, 192, 39, '#322d2c79');
          fill(0, 179, 192, 7, '#778289');
          break;
        default:
          if (k % 3 !== 1) panes(73, 23, 46, 129, 1);
      }
      c.restore();
    }
    const map = surface(a);
    map.wrapS = map.wrapT = T.RepeatWrapping;
    cache.set(type, map);
    return map;
  }
  const byOwner = new Map();
  for (const [id, type] of Object.entries(types)) {
    const b = buildings.get(id);
    if (b) byOwner.set(b.name, type);
  }
  let glassShader;
  for (const m of towers) {
    if (!m.name.endsWith(' · 外墙')) continue;
    const type = byOwner.get(m.name.split(' · ')[0]);
    if (!type) continue;
    const mat = m.material.clone();
    glassShader = mat.onBeforeCompile = m.material.onBeforeCompile;
    mat.map = skin(type);
    const uv = m.geometry.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) * 4) / 6, uv.getY(i) / 3);
    uv.needsUpdate = true;
    m.material = mat;
  }
  // Remove the generic applied piers on these facades. They bisected some
  // windows and hid the joints of the grey brickwork.
  let kept = 0;
  for (const p of boxes) {
    const type = byOwner.get(p[8]);
    if (type && openings[type]) {
      if (
        (p[3] === 0.56 && p[5] === 0.62) ||
        (p[3] === 0.15 && p[5] === 0.66) ||
        (p[3] === 0.57 && p[5] === 0.43) ||
        (p[4] === 2.2 && p[5] === 2.6) ||
        (p[4] === 0.43 && p[5] === 0.83)
      )
        continue;
      if (p[4] === 0.52 && p[5] === 0.46) p[6] = darkWall.has(type) ? '#807f7d' : '#a4897b';
    }
    boxes[kept++] = p;
  }
  boxes.length = kept;
  const groups = [];
  function batch(name, image, tint) {
    const map = image.isTexture ? image : surface(image);
    map.wrapS = map.wrapT = T.RepeatWrapping;
    const m = new T.MeshLambertMaterial({ map, color: tint, side: T.DoubleSide });
    const b = { name, m, p: [], uv: [] };
    groups.push(b);
    return b;
  }
  const brick = batch('陶砖墙与挑檐', photos.red_brick, 0xb99f96);
  const grey = batch('东区灰砖', greyTile, 0xe4e4e6);
  const panels = batch('学院幕墙 · 外墙', skin('atrium'), 0xcbd6db);
  if (glassShader) panels.m.onBeforeCompile = glassShader;
  const stone = batch('外廊与大台阶', photos.concrete_tiles_02, 0xe4d9c8);
  function quad(b, f, a, z, p, q) {
    const span = (s, t) => Math.hypot(...s.map((v, i) => v - t[i]));
    const w = span(a, z) / (b === panels ? 24 : b === grey ? 4.2 : b === brick ? 2.8 : 6),
      h = span(a, q) / (b === panels ? 12 : b === grey ? 4.2 : b === brick ? 2.8 : 6);
    for (const v of [a, z, p, a, p, q]) b.p.push(...f.xyz(...v));
    b.uv.push(0, 0, w, 0, w, h, 0, 0, w, h, 0, h);
  }
  function solid(b, f, x, y, z, w, h, d) {
    const a = x - w / 2,
      t = x + w / 2,
      u = z - d / 2,
      v = z + d / 2;
    const base = [
        [a, y, v],
        [t, y, v],
        [t, y, u],
        [a, y, u],
      ],
      cap = base.map(([i, j, k]) => [i, j + h, k]);
    for (let i = 0; i < 4; i++) {
      const k = (i + 1) % 4;
      quad(b, f, base[i], base[k], cap[k], cap[i]);
    }
    quad(b === panels ? stone : b, f, ...cap);
    quad(stone, f, ...base);
  }
  const cream = '#e5d9c4',
    metal = '#50595b',
    sand = '#acaaa6',
    clay = '#934d3e';
  const lowerGlazing = new WeakMap();
  function curtain(f, x, w, lo, hi, d, step = 1.64, spacing = 4) {
    if (lo < 4.3) lowerGlazing.set(f, Math.max(d, lowerGlazing.get(f) || 0));
    solid(panels, f, x, lo, d / 2, w, hi - lo, d);
    const n = Math.ceil(w / step);
    for (let k = 0; k <= n; k++)
      f.box(x + w * (k / n - 0.5), (hi + lo) / 2, d + 0.052, 0.087, hi - lo, 0.13, metal);
    for (let h = lo + spacing; h < hi - 0.7; h += spacing) f.box(x, h, d + 0.06, w, 0.13, 0.24, metal);
  }
  function entry(f, x, w, label, accent, depth = 3.4, steps = 3) {
    // Put the door leaves, pull handles and pin lettering in front of the
    // deepest glazing, including the projecting stair towers at S1–S3.
    const front = Math.max(0.87, (lowerGlazing.get(f) || 0) + 0.25);
    curtain(f, x, w, 0.1, 4.28, front, 1.26);
    const e = steps * 0.13;
    solid(stone, f, x, 0, front + 0.48, w + 1.6, e, 1);
    for (let k = 1; k < steps; k++)
      solid(stone, f, x, 0, front + 0.8 + k * 0.36, w + 1.6, e - k * 0.13, 0.36);
    for (const side of both) {
      f.box(x + side * (w / 2 - 0.19), 2.1, depth - 0.33, 0.28, 4.2, 0.28, metal);
      f.box(x + side * 0.19, e + 1.11, front + 0.17, 0.046, 0.74, 0.08, cream);
      f.box(x + side * (w / 2 + 0.28), 2.18, front * 0.5, 0.52, 4.36, front + 0.38, accent);
      f.box(x + side * w * 0.25, e + 1.03, front + 0.04, w * 0.49, 0.065, 0.024, '#d8c08a');
    }
    f.box(x, 3.18, front + 0.14, w, 0.1, 0.19, metal);
    f.box(x, 4.31, depth * 0.5, w + 1.8, 0.28, depth + 0.16, accent);
    f.box(x, 4.12, depth - 0.08, w + 1.73, 0.1, 0.19, metal);
    f.box(x, 3.67, front + 0.23, w * 0.8, 0.78, 0.17, accent === clay ? '#753c32' : '#38454a');
    f.sign(x, 3.67, front + 0.33, w * 0.78, 0.79, label, '#ecdfc7', '#00000000');
  }
  function edge(id, index) {
    const b = buildings.get(id),
      a = b.pts[index],
      p = b.pts[(index + 1) % b.pts.length];
    return frame((a[0] + p[0]) * 0.5, (a[1] + p[1]) * 0.5, Math.atan2(p[1] - a[1], p[0] - a[0]));
  }
  function mark(name, draw) {
    const first = boxes.length;
    draw();
    for (let i = first; i < boxes.length; i++) boxes[i][8] = name;
  }

  // The aperture returns and narrow sills are open quads, batched by
  // material. A west-facing facade and a courtyard elevation share one
  // atlas, but their panes cast different shadows in the afternoon.
  const trim = batch('窗台石与内衬', photos.concrete_tiles_02, 0x807e7b);
  for (const [id, type] of Object.entries(types)) {
    const b = buildings.get(id),
      layout = openings[type];
    if (!layout || !b) continue;
    const base = b.lift || 0,
      rows = Math.round((b.h - base) / 4.05),
      pitch = (b.h - base) / rows;
    const material = darkWall.has(type) ? grey : brick;
    const depth = type === 'arts' ? 0.28 : type === 'lab' ? 0.15 : 0.21;
    for (let i = 0; i < b.pts.length; i++) {
      const a = b.pts[i],
        z = b.pts[(i + 1) % b.pts.length],
        length = Math.hypot(z[0] - a[0], z[1] - a[1]);
      if (length < 3) continue;
      const cols = Math.round(length / 4.5),
        bay = length / cols,
        f = edge(id, i);
      for (let j = 0; j < cols; j++)
        for (let row = 0; row < rows; row++)
          for (const [u, v, w, h] of layout) {
            const l = -length / 2 + (j + u / 192) * bay,
              r = l + (bay * w) / 192;
            const t = base + (row + 1 - v / 192) * pitch,
              y = t - (pitch * h) / 192;
            const d = depth;
            quad(material, f, [l, t, 0], [r, t, 0], [r, t, d], [l, t, d]);
            quad(material, f, [l, y, 0], [l, y, d], [l, t, d], [l, t, 0]);
            quad(material, f, [r, y, d], [r, y, 0], [r, t, 0], [r, t, d]);
            quad(trim, f, [l, y, d + 0.085], [r, y, d + 0.085], [r, y, 0], [l, y, 0]);
            quad(
              trim,
              f,
              [l, y - 0.089, d + 0.085],
              [r, y - 0.089, d + 0.085],
              [r, y, d + 0.085],
              [l, y, d + 0.085],
            );
          }
    }
  }
  // Box window, with a projecting metal perimeter on the exterior glazing.
  function oriel(f, x, base, w, h, d = 1.26) {
    curtain(f, x, w, base, base + h, d, 1.41, 3.95);
    for (const sign of both) f.box(x + (sign * w) / 2, base + h / 2, d / 2, 0.15, h + 0.23, d + 0.31, metal);
    for (const y of [base, base + h]) f.box(x, y, d / 2, w + 0.25, 0.19, d + 0.35, metal);
  }
  // Solid frame with an open path beneath the lintel.
  function surround(f, x, w, h, d, t, color, base = 0) {
    for (const side of both) f.box(x + (side * (w - t)) / 2, (base + h) / 2, d / 2, t, h - base, d, color);
    f.box(x, h - t / 2, d / 2, w, t, d, color);
  }
  // Tall recessed corner facing the lake. The giant light piers, dark ribs,
  // deep red hood and broad stair contrast with the west classroom elevation.
  mark('公共教学楼 · 门阶与外廊', () => {
    const south = campusFrame(92.35, -21.7);
    curtain(south, -18, 10.1, 0, 21.05, 1.23, 1.56, 4.45);
    entry(south, -18, 8.4, '公共教学楼', clay);
    for (const d of both) solid(brick, south, -18 + d * 5.42, 0, 0.77, 0.93, 22.36, 1.7);
    solid(brick, south, -18, 21.07, 0.84, 11.81, 1.6, 1.82);
    const corner = campusFrame(156, 5);
    curtain(corner, 0, 17.62, 0.02, 20.1, 0.93, 1.52);
    for (let j = -4; j <= 4; j++) {
      if (Math.abs(j) > 2) solid(brick, corner, j * 1.95, 0.06, 2.76, 0.54, 19.65, 4.69);
    }
    solid(brick, corner, 0, 19.7, 2.88, 18.16, 2.54, 5.86);
    for (let k = 0; k < 9; k++) corner.box(0, 19.57, 0.6 + k * 0.6, 17.45, 0.15, 0.09, metal);
    entry(corner, 0, 9.75, '公共教学楼东区', cream, 4.86, 6);
    const east = campusFrame(169, 42, pi / 2);
    curtain(east, -2, 32, 0.15, 20.1, 0.85, 1.97);
    for (let k = -4; k <= 4; k++) solid(brick, east, -2 + k * 3.98, 0, 1.37, 0.78, 20.03, 2.84);
    // A radius in plan, modelled as an annulus. The deep soffit sweeps
    // from the high lake-side portal to the east-facing brick blades.
    const arc = campusFrame(148, 23.95);
    const vertex = (i, r, y) => [r * Math.sin((i * pi) / 48), y, r * Math.cos((i * pi) / 48)];
    for (let i = 0; i < 24; i++) {
      const a = vertex(i, 24.78, 19.67),
        b = vertex(i + 1, 24.78, 19.67),
        c = vertex(i + 1, 24.78, 22.27),
        d = vertex(i, 24.78, 22.27);
      quad(brick, arc, a, b, c, d);
      quad(stone, arc, vertex(i, 15, 19.67), vertex(i + 1, 15, 19.67), b, a);
      quad(brick, arc, d, c, vertex(i + 1, 15, 22.27), vertex(i, 15, 22.27));
      if (i % 3 === 0)
        arc.box(
          19.84 * Math.sin((i * pi) / 48),
          19.53,
          19.84 * Math.cos((i * pi) / 48),
          0.27,
          0.29,
          9.63,
          metal,
          (i * pi) / 48,
        );
    }
    solid(brick, east, 19.98, 0, 1.14, 11.93, 22.22, 2.43);
    oriel(east, 16.8, 3.08, 1.72, 16.01, 2.52);
    solid(brick, east, -2, 19.84, 1.44, 33.12, 2.27, 3.07);
    const north = campusFrame(132.5, 66, pi);
    curtain(north, 10, 32, 4.53, 20.64, 1.05);
    for (let i = -4; i <= 4; i++) solid(brick, north, 10 + i * 3.98, 4.51, 1.01, 0.51, 16.2, 2.06);
    entry(north, 10, 10.3, '公共教学楼', cream);
    const hall = campusFrame(93.5, 65, pi);
    solid(brick, hall, 0, 6.55, 1.14, 17.24, 9.48, 2.37);
    for (let k = -8; k <= 8; k++) hall.box(k * 0.85, 11.3, 2.44, 0.21, 7.6, 0.48, clay);
    for (const x of [-7.42, 7.42]) hall.box(x, 3.36, 1.07, 0.67, 6.72, 0.73, cream);
    // The lake-side gallery climbs from the forecourt to the elevated
    // entrance landing. Long cheek walls guard the open flight.
    const stair = campusFrame(142.5, 5.0);
    for (let k = 0; k < 26; k++) {
      const rise = 0.168 * (k + 1);
      stair.box(0, rise / 2, 9.88 - k * 0.35, 6.2, rise, 0.36, '#bfb3a3');
    }
    for (const dir of both) {
      solid(brick, stair, 3.39 * dir, 0, 4.32, 0.54, 4.71, 9.52);
      stair.box(3.39 * dir, 4.84, 4.32, 0.6, 0.19, 9.52, cream);
    }
    solid(stone, stair, 0, 0, -4.59, 7.11, 4.37, 11.14);
    for (const j of [-1, 0, 1]) {
      const f = edge('teach_e', 1);
      f.box(j * 6.24, 10.6, 1, 0.37, 20.96, 1.99, cream);
    }
    const eastReturn = edge('teach_e', 5);
    for (let i = -3; i <= 3; i++) solid(brick, eastReturn, i * 1.73, 0.2, 0.83, 0.45, 20.17, 2.16);
    solid(brick, eastReturn, 0, 20.37, 0.86, 13.91, 1.65, 2.26);
    const west = edge('teach_w', 3);
    solid(brick, west, 0, 0.04, 0.19, 16.95, 22.95, 0.55);
    oriel(west, -3.91, 1.26, 3.38, 20.01, 0.87);
    const over = edge('teach_mid', 3);
    for (let i = -4; i <= 4; i++) over.box(i * 3.29, 12.74, 0.68, 0.31, 13.6, 1.4, cream);
    for (const h of [6, 10.5, 15, 19.5]) over.box(0, h, 0.62, 28.27, 0.31, 1.49, cream);
    const gallery = edge('teach_pass', 1);
    for (let k = -8; k <= 8; k++) gallery.box(k * 3.7, 11.5, 0.52, 0.16, 8.9, 0.46, cream);
    for (const y of [7.08, 11.45, 15.84]) gallery.box(0, y, 0.47, 66.2, 0.26, 1.21, cream);
  });
  mark('教学实验综合楼 · 实验室采光带', () => {
    const east = edge('12463933', 6);
    for (const x of [-26.7, 0, 26.7]) {
      curtain(east, x, 8.17, 0.84, 23.04, 0.46, 1.47);
      for (const side of both) east.box(x + side * 4.19, 12.01, 0.39, 0.34, 23.5, 0.64, cream);
    }
    for (let k = 1; k <= 5; k++) {
      east.box(0, k * 4 - 0.06, 0.23, 84.7, 0.29, 0.61, cream);
      east.box(0, k * 4 - 0.31, 0.21, 84.7, 0.17, 0.33, metal);
    }
    for (const index of [1, 3]) {
      const court = edge('12463933', index);
      for (const x of [-31.4, 28.7]) oriel(court, x, 13.1, 7.18, 9.85, 1.11);
      for (const h of [15.97, 19.96, 23.86]) court.box(0, h, 0.39, 80.33, 0.29, 0.86, cream);
    }
    const south = edge('12463933', 5);
    for (let k = -7; k <= 7; k++) {
      if (Math.abs(k) < 2) continue;
      for (let i = 0; i < 6; i++) south.box(k * 6.33, 4 * i + 3.22, 0.38, 5.45, 0.14, 0.84, cream);
    }
  });
  // S1–S3. The survey photos show a grey brick precinct, free-standing
  // stair flights and deeply notched ends overlooking the forecourts.
  mark('智慧教学楼与工程实验楼 · 庭院和外梯', () => {
    const pale = '#d9d8d1',
      stoneGrey = '#8b8c8c';
    function terrace(f, x, y, w, d, tone) {
      f.box(x, y, d / 2, w, 0.31, d, tone);
      f.box(x, y - 0.2, d - 0.16, w, 0.08, 0.29, metal);
      f.box(x, y + 0.53, d - 0.1, w, 1.02, 0.28, tone);
      f.box(x, y + 1.08, d - 0.1, w, 0.072, 0.34, metal);
    }
    function flight(f, x, y, length, rise, z, w) {
      const n = Math.ceil(Math.abs(rise) / 0.171);
      for (let i = 0; i < n; i++) {
        const t = (i + 0.5) / n;
        f.box(x + length * t, y + rise * t - 0.14, z, length / n + 0.011, 0.28, w, pale);
      }
      for (const s of both) {
        const d = z + (s * w) / 2;
        for (const [offset, h, mesh] of [
          [-0.36, 0.46, stone],
          [0.05, 0.92, grey],
          [1.06, 0.075, trim],
        ]) {
          const a = y + offset,
            b = a + rise;
          quad(mesh, f, [x, a, d], [x + length, b, d], [x + length, b + h, d], [x, a + h, d]);
        }
        for (let i = 0; i < 6; i++)
          f.box(x + (length * i) / 5, y + (rise * i) / 5 + 1, d, 0.052, 0.3, 0.063, metal);
      }
    }
    const smart = edge('smart', 2);
    entry(smart, 0, 10.3, '智慧教学楼', stoneGrey, 3.82);
    for (const x of [-24, 15, 32]) {
      oriel(smart, x, 4.48, 6.04, 6.79, 1.27);
      for (const side of both) smart.box(x + side * 3, 7.89, 1.38, 0.21, 6.94, 0.42, pale);
    }
    const west = edge('smart', 3);
    solid(grey, west, 0, 0.06, 0.16, 24.93, 20.87, 0.41);
    curtain(west, -1, 20, 0, 20.22, 0.62);
    for (let i = 0; i < 4; i++) terrace(west, -1, 4.16 + i * 4.18, 20.1, 2.38, i === 1 ? pale : stoneGrey);
    for (const dir of both) solid(grey, west, dir * 10.45, 0, 1.42, 3.77, 21.22, 2.99);
    entry(west, 0, 9.08, '智慧教学楼', sand, 3.54);
    for (const [id, i, label] of [
      ['east_b', 0, '工程实验楼'],
      ['east_c', 3, '工程实验楼西区'],
    ]) {
      const f = edge(id, i);
      entry(f, 0, 10.07, label, stoneGrey, 3.65);
      for (const s of both) solid(grey, f, s * 6.08, 0, 0.95, 0.97, 4.76, 2.11);
      if (id === 'east_b') {
        oriel(f, -27, 12.05, 7.25, 7.07, 1.19);
        oriel(f, 23, 8.21, 7, 6.92, 1.19);
      } else {
        curtain(f, -1.86, 25.4, 4.27, 16.4, 0.6);
        terrace(f, -1.86, 4.13, 26, 3.8, pale);
        for (let k = 0; k < 3; k++) {
          terrace(f, 7.41, 8.21 + k * 4.04, 7.48, 3.52, stoneGrey);
          terrace(f, -11.1, 8.21 + k * 4.04, 7.47, 3.52, stoneGrey);
        }
        flight(f, -7.44, 8.22, 11.06, -4.09, 2.24, 2.28);
        flight(f, -7.44, 12.25, 11.06, -4.03, 2.24, 2.28);
        flight(f, -7.44, 16.29, 11.06, -4.04, 2.24, 2.28);
        solid(grey, f, 14.51, 0, 0.94, 6.73, 17.24, 2.11);
        oriel(f, 13.09, 0.43, 1.67, 15.51, 2.16);
      }
    }
    const lane = edge('east_d', 3);
    for (let i = -6; i <= 6; i++) lane.box(i * 1.71, 9, 0.29, 0.092, 7.92, 0.58, metal);
    for (const y of [5.2, 9, 12.82]) lane.box(0, y, 0.48, 21.98, 0.29, 1.06, pale);
    for (const [id, i, xs] of [
      ['east_a', 1, [-20, 11]],
      ['east_a', 3, [-14, 8]],
      ['east_b', 2, [-5, 13]],
      ['marx', 0, [-29, 28]],
      ['human', 1, [-10, 11]],
    ]) {
      const wall = edge(id, i);
      for (const x of xs) oriel(wall, x, 8.63, 6.29, 6.59, 1.04);
    }
    const h = edge('human', 3);
    entry(h, 0, 9.5, '人文学院', sand);
    oriel(h, 12.3, 5.13, 9.65, 11.93, 0.98);
    const m = edge('marx', 2);
    entry(m, 18, 9.16, '马克思主义学院', stoneGrey);
    const wall = edge('marx', 3);
    solid(grey, wall, 0, 0.02, 0.46, 17.96, 5.62, 1.03);
    curtain(wall, 0, 17.79, 5.62, 7.51, 0.58);
    for (const y of [8.19, 12.38, 16.58]) {
      terrace(wall, 0, y, 17.96, 1.91, stoneGrey);
      for (const dir of both) wall.box(dir * 8.8, y + 1.92, 0.92, 0.51, 3.88, 1.94, stoneGrey);
    }
  });

  // Science: the glass corner rises above the continuous masonry screen.
  mark('理学楼 · 街角玻璃体与北院', () => {
    const n = campusFrame(448.5, -178, pi);
    curtain(n, 0, 20.65, 0, 17.95, 0.89, 1.39, 4.02);
    entry(n, 0, 12.87, '理学楼', sand, 4.55, 5);
    for (const x of [-12, 12]) {
      solid(stone, n, x, 0, 10.88, 9, 0.31, 5.81);
      solid(stone, n, x, 0.31, 10.88, 7.9, 0.32, 4.9);
      n.box(x, 0.8, 10.88, 7.3, 0.4, 4.34, '#667748');
    }
    for (const [id, w] of [
      [1, 23.71],
      [5, 18.66],
    ]) {
      const end = edge('1101746101', id);
      oriel(end, 0, 4.89, w * 0.46, 13.58, 0.66);
      surround(end, 0, w * 0.46 + 1.43, 19, 1.51, 0.82, '#797978', 4.38);
    }
    const south = edge('1101746101', 3);
    curtain(south, 5.83, 68.6, 0.03, 7.29, 0.58);
    for (let i = -19; i <= 19; i++) south.box(5.83 + i * 1.8, 2.49, 1.32, 0.13, 4.87, 1.18, metal);
    solid(grey, south, 5.83, 4.25, 1.16, 68.93, 1.18, 2.46);
    solid(grey, south, 5.83, 6.89, 0.71, 68.95, 0.94, 1.54);
    for (const x of [-28.4, 40.07]) solid(grey, south, x, 0, 1.25, 1.25, 5.34, 2.55);
    const east = edge('1101746101', 4);
    oriel(south, 36.34, 5.6, 11.65, 15.06, 2.68);
    oriel(east, -16.51, 5.6, 10.03, 15.06, 1.62);
    solid(grey, east, -9.23, 0, 0.72, 3.76, 19.83, 1.68);
    solid(stone, south, 36.35, 20.55, 1.14, 12.16, 0.35, 3.38);
  });
  // The assembly above the Media lobby is skewed: the red box follows
  // the local wing, the ivory exoskeleton follows Hongyan Road.
  mark('学院楼组团 · 白色外框和砖箱', () => {
    const ivory = '#ede9e1';
    const face = batch('数媒砖箱 · 外墙', skin('arts'), 0xffebe3);
    if (glassShader) face.m.onBeforeCompile = glassShader;
    function boxFace(f, x, w, n, depth) {
      const lo = 5.32,
        hi = 21.39;
      solid(brick, f, x, lo, depth / 2, w, hi - lo, depth);
      const d = depth + 0.018;
      for (const v of [
        [-1, lo],
        [1, lo],
        [1, hi],
        [-1, lo],
        [1, hi],
        [-1, hi],
      ]) {
        face.p.push(...f.xyz(x + (v[0] * w) / 2, v[1], d));
        face.uv.push(v[0] < 0 ? 0 : n / 6, v[1] === lo ? 0 : 4 / 3);
      }
      for (let j = 0; j < 4; j++)
        for (let k = 0; k < n; k++) {
          const u = x + w * ((k + 0.5) / n - 0.5),
            h = lo + ((hi - lo) * (j + 0.241)) / 4;
          const half = (w * 0.27) / n;
          f.box(u, h, d + 0.095, 2 * half + 0.17, 0.11, 0.31, metal);
          for (const side of both) f.box(u + side * half, h + 1.09, d + 0.082, 0.09, 2.23, 0.21, '#724535');
          f.box(u, h + 2.25, d + 0.09, 2 * half + 0.11, 0.11, 0.26, '#663e34');
        }
    }
    const main = edge('1099680764', 3),
      west = edge('1099680764', 0);
    for (const [f, w] of [
      [main, 24.21],
      [west, 36.31],
    ]) {
      solid(stone, f, 0, 0, 0.35, w, 5.31, 0.79);
      curtain(f, 0, w * 0.8, 0.05, 5.25, 0.85, 1.46);
    }
    boxFace(main, -1, 22.17, 6, 3.27);
    boxFace(west, -1.44, 27.88, 7, 2.45);
    const front = campusFrame(394, 128.61, 0.001);
    surround(front, 0, 32.18, 23.15, 1.83, 2.34, ivory);
    const side = campusFrame(376.73, 152.8, -Math.PI / 2 + 0.22);
    surround(side, 0, 37.08, 23.15, 1.45, 2.17, ivory);
    for (const [f, w, d] of [
      [front, 32.18, 1.83],
      [side, 37.08, 1.45],
    ]) {
      for (const s of both) {
        for (let j = 1; j < 13; j++)
          f.box(s * (w / 2 - 1.14), j * 1.8, d + 0.019, 2.19, 0.025, 0.04, '#aaa7a1');
        f.box(s * (w / 2 - 1.14), 11.52, d + 0.011, 0.024, 22.91, 0.035, '#aaa7a1');
      }
      for (let i = -7; i <= 7; i++) f.box(i * 1.86, 22.04, d + 0.022, 0.031, 2.19, 0.05, '#b3b0ac');
    }
    solid(stone, main, 8.73, 0, 1.63, 7.07, 5.32, 3.31);
    entry(main, -1.35, 9.54, '数字媒体与设计艺术学院', ivory, 2.52, 4);
    const cyber = edge('1099680763', 17);
    curtain(cyber, 0, 48.32, 0.11, 4.32, 0.62, 1.37);
    oriel(cyber, 17, 3.85, 12.7, 18.74, 0.83);
    for (let i = 1; i < 7; i++) cyber.box(17, i * 3.84, 1.02, 12.87, 0.94, 0.65, ivory);
    for (const x of [10.37, 23.48]) solid(grey, cyber, x, 0.04, 0.78, 0.69, 23.5, 1.64);
    surround(cyber, -12, 21.2, 5.13, 2.67, 1, ivory);
    solid(stone, cyber, -19.74, 0, 1.48, 6.72, 5.08, 3.07);
    entry(cyber, -9, 10.45, '网络空间安全学院', ivory, 2.88);
    const westCorner = edge('1099680763', 16);
    oriel(westCorner, 19.54, 4.24, 13.26, 17.2, 0.92);
    surround(westCorner, 19.54, 15.89, 23.54, 2.56, 1.43, '#88888b', 3.17);
    const back = edge('1099680763', 21);
    oriel(back, 30.5, 3.36, 12.08, 19.68, 1.69);
    surround(back, 30.5, 15.86, 24.32, 2.43, 1.51, '#88888b', 2.73);
    for (const [i, span] of [
      [18, 102.11],
      [21, 77.11],
    ]) {
      const f = edge('1099680763', i);
      for (let k = 0; k < 3; k++) {
        const x = (k - 1) * span * 0.23;
        oriel(f, x, 4.37, 5.96, 15.82, 1.18);
        for (const y of [8, 12, 16]) f.box(x, y, 1.28, 6.11, 0.71, 0.39, ivory);
      }
    }
  });
  mark('综合办公楼 · 北立面', () => {
    const court = edge('685054786', 2);
    curtain(court, 0, 27.2, 0, 7.12, 0.52);
    for (let i = -4; i <= 4; i++) solid(brick, court, i * 3.31, 7.1, 0.65, 0.49, 11.89, 1.44);
    solid(stone, court, 0, 7.1, 1.05, 28.33, 0.41, 2.57);
    const office = edge('685054786', 4);
    curtain(office, 0, 16.11, 0, 18.24, 0.76, 1.35, 3.75);
    for (const x of both) solid(brick, office, x * 8.84, 0, 1.02, 1.39, 19.34, 2.18);
    for (let i = 1; i < 5; i++) office.box(0, 3.72 * i, 0.93, 16.5, 0.2, 0.73, cream);
    entry(office, 0, 8.87, '综合办公楼', cream, 2.02, 2);
  });
  for (const b of groups) {
    if (!b.p.length) continue;
    const geometry = new T.BufferGeometry();
    geometry.setAttribute('position', new T.Float32BufferAttribute(b.p, 3));
    geometry.setAttribute('uv', new T.Float32BufferAttribute(b.uv, 2));
    geometry.computeVertexNormals();
    const o = new T.Mesh(geometry, b.m);
    o.name = b.name;
    scene.add(o);
    towers.push(o);
  }
}
