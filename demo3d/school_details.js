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
function shaheSchoolDetails(T, model, scene, boxes, towers, photos, frame, campusFrame, rand, surface, canvas) {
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
      masonry(type === 'lecture' ? '#68382760' : type === 'arts' ? '#974b3365' : '#8b493967');
      switch (type) {
        case 'lecture':
          if (k >= 12) {
            panes(32, 26, 128, 131, 3);
            fill(32, 121, 128, 36, '#293235b9');
          } else for (const x of [34, 113]) panes(x, 21, 46, 135, 1);
          break;
        case 'science':
          panes(18, 23, 68, 123, 2);
          panes(105, 23, 68, 123, 2);
          fill(0, 181, 192, 11, '#713d34');
          break;
        case 'sandstone':
          fill(0, 0, 192, 192, '#ddc09a');
          fill(9, 14, 175, 168, '#b28d64');
          panes(22, 21, 148, 142, 4);
          fill(18, 130, 158, 35, '#a86146');
          fill(0, 178, 192, 6, '#edd8ae');
          break;
        case 'human':
          fill(0, 0, 192, 192, '#b48b7375');
          panes(33, 28, 125, 108, 3);
          fill(0, 166, 192, 19, '#dac5a9');
          fill(0, 185, 192, 7, '#82665b');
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
        case 'cyber':
          panes(9, 6, 175, 169, 4, true);
          fill(8, 125, 177, 48, '#4d5357');
          fill(0, 177, 192, 15, '#d5cec2');
          fill(0, 0, 8, 192, '#d5cec2');
          break;
        case 'arts':
          if (k % 3 === 1) {
            panes(11, 7, 169, 173, 4, true);
            break;
          }
          panes(48, 12, 96, 160, 2);
          for (let y = 0; y < 192; y += 8)
            for (let x = 0; x < 192; x += 11) if (x < 34 || x > 148) fill(x + (y % 16) / 2, y, 4, 4, '#3f2421');
          break;
        case 'atrium':
          panes(1, 0, 190, 190, 3, true);
          fill(0, 146, 192, 39, '#322d2c79');
          fill(0, 179, 192, 7, '#778289');
          break;
        case 'engineering':
          panes(18, 12, 156, 156, 4);
          fill(15, 128, 161, 46, '#935441');
          for (let x = 15; x < 177; x += 8) fill(x, 129, 1, 44, '#c98167');
          fill(0, 174, 192, 18, '#b0a18d');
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
  // Match the generic pier set to the selected wall. Avoid running a solid
  // external pillar through a newly glazed lobby.
  for (const p of boxes) {
    const family = byOwner.get(p[8]);
    if (!family) continue;
    if (p[3] === 0.56 && p[5] === 0.62) {
      p[3] = family === 'lecture' ? 0.28 : family === 'cyber' ? 0.32 : 0.48;
      p[6] =
        family === 'cyber'
          ? '#a89b8a'
          : family === 'engineering'
            ? '#a79582'
            : family === 'human'
              ? '#b79782'
              : family === 'sandstone'
                ? '#d3b38e'
                : '#8c493a';
    }
    if (p[4] === 2.2 && p[5] === 2.6 && family === 'human') {
      p[4] = 0.78;
      p[5] = 1.62;
      p[6] = '#af8c74';
    }
  }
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
  const panels = batch('学院幕墙 · 外墙', skin('atrium'), 0xcbd6db);
  if (glassShader) panels.m.onBeforeCompile = glassShader;
  const stone = batch('外廊与大台阶', photos.concrete_tiles_02, 0xe4d9c8);
  function quad(b, f, a, z, p, q) {
    const span = (s, t) => Math.hypot(...s.map((v, i) => v - t[i]));
    const w = span(a, z) / (b === panels ? 24 : b === brick ? 2.8 : 6),
      h = span(a, q) / (b === panels ? 12 : b === brick ? 2.8 : 6);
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
    sand = '#cdaf89',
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
    for (let k = 1; k < steps; k++) solid(stone, f, x, 0, front + 0.8 + k * 0.36, w + 1.6, e - k * 0.13, 0.36);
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
    for (let k = -4; k <= 4; k++) east.box(-2 + k * 3.98, 10.08, 1.68, 0.66, 20.04, 2.71, cream);
    solid(brick, east, -2, 19.84, 1.44, 33.12, 2.27, 3.07);
    const north = campusFrame(132.5, 66, pi);
    curtain(north, 10, 32, 4.53, 20.64, 1.05);
    for (let i = -4; i <= 4; i++) solid(brick, north, 10 + i * 3.98, 4.51, 1.01, 0.51, 16.2, 2.06);
    entry(north, 10, 10.3, '公共教学楼', cream);
    const hall = campusFrame(93.5, 65, pi);
    solid(brick, hall, 0, 6.55, 1.14, 17.24, 9.48, 2.37);
    for (let k = -8; k <= 8; k++) hall.box(k * 0.85, 11.3, 2.44, 0.21, 7.6, 0.48, clay);
    for (const x of [-7.42, 7.42]) hall.box(x, 3.36, 1.07, 0.67, 6.72, 0.73, cream);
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
    const south = edge('12463933', 5);
    for (let k = -7; k <= 7; k++) {
      if (Math.abs(k) < 2) continue;
      for (let i = 0; i < 6; i++) south.box(k * 6.33, 4 * i + 3.22, 0.38, 5.45, 0.14, 0.84, cream);
    }
  });
  // S1: deep golden concrete bays and a split-height entrance frame. The
  // engineering buildings share the grid but keep their brick spandrels.
  mark('智慧教学楼与工程实验楼 · 入口', () => {
    const smart = campusFrame(434, 77, pi);
    for (const x of [-31.6, 31.6]) {
      curtain(smart, x, 26.98, 0.74, 18.72, 0.84, 1.82, 4.49);
      for (let i = -3; i <= 3; i++) smart.box(x + i * 4.48, 9.5, 1.14, 0.52, 18.92, 1.64, sand);
      for (let k = 1; k < 5; k++) smart.box(x, 4.45 * k + 0.42, 1.13, 27.66, 0.47, 1.66, sand);
    }
    curtain(smart, 0, 18.2, 0.04, 18.66, 1.17, 1.6, 4.47);
    for (const side of both) {
      smart.box(9.63 * side, 10.12, 2.35, 1.16, 20.24, 4.64, sand);
      solid(brick, smart, side * 14.22, 0, 1.16, 7.42, 19.06, 2.42);
    }
    smart.box(0, 19.93, 2.41, 20.42, 2.17, 4.81, sand);
    entry(smart, 0, 12.4, '智慧教学楼  S1', sand, 4.05);
    for (const [id, i, caption] of [
      ['east_b', 0, '工程实验楼'],
      ['east_c', 3, '工程实验楼西区'],
    ]) {
      const f = edge(id, i);
      curtain(f, 0, 12.58, 0.16, buildings.get(id).h - 0.77, 1.47);
      for (const x of both) solid(stone, f, x * 6.55, 0, 1.29, 0.84, buildings.get(id).h, 2.6);
      entry(f, 0, 9.38, caption, cream);
    }
    const h = campusFrame(457, 26, -pi / 2);
    for (const side of both) solid(brick, h, side * 13.5, 0.02, 0.91, 4.3, 21.16, 1.94);
    curtain(h, 0, 21.7, 4.7, 19.8, 1.03);
    for (let i = -3; i <= 3; i++) h.box(i * 3.26, 12.01, 1.75, 0.24, 15.96, 1.64, clay);
    entry(h, 0, 9.5, '人文学院', cream);
    const m = campusFrame(419, 2, pi);
    entry(m, 0, 8.56, '马克思主义学院', clay);
    for (let k = 1; k < 5; k++) m.box(0, k * 4.13, 0.46, 46, 0.23, 1.27, cream);
    const high = campusFrame(390, 64, 0);
    for (let k = 0; k < 6; k++) high.box(4.9 * k, 21.72, 0, 0.2, 1.75, 23.8, sand);
  });
  // Science: twin white supports carry a brick-clad gallery over the
  // north courtyard. A dark glazed lobby terminates the central approach.
  mark('理学楼 · 北广场', () => {
    const n = campusFrame(448.5, -178, pi);
    curtain(n, 0, 21.25, 0, 17.95, 0.96, 1.39, 4.02);
    entry(n, 0, 12.87, '理学楼', cream, 4.55, 5);
    solid(brick, n, 0, 11.56, 23.08, 42.62, 5.43, 5.36);
    curtain(campusFrame(448.5, -152.29, pi), 0, 35.44, 12.26, 16.22, 0.2, 1.81);
    for (let i = -3; i <= 3; i++) n.box(i * 5.18, 14.25, 25.92, 0.24, 4.32, 0.48, cream);
    for (const x of [-16, -10, 10, 16]) n.box(x, 5.82, 22.88, 0.64, 11.64, 0.75, cream);
    for (const x of [-12, 12]) {
      solid(stone, n, x, 0, 10.88, 9, 0.31, 5.81);
      solid(stone, n, x, 0.31, 10.88, 7.9, 0.32, 4.9);
      n.box(x, 0.8, 10.88, 7.3, 0.4, 4.34, '#667748');
    }
    const south = edge('1101746101', 3);
    for (const x of [-28, 0, 28]) {
      curtain(south, x, 12.16, 0.16, 18.15, 0.81, 1.5, 3.77);
      for (const d of both) solid(brick, south, x + 6.39 * d, 0.05, 0.89, 0.71, 18.4, 1.8);
    }
    for (let k = 1; k < 5; k++) south.box(0, 3.79 * k, 0.22, 85.6, 0.17, 0.58, cream);
  });
  mark('学院楼组团 · 玻璃中庭与连廊', () => {
    const cyber = edge('1099680763', 17);
    curtain(cyber, 0, 34.5, 0.14, 22.38, 1.17, 1.5, 3.74);
    for (let i = -4; i <= 4; i++) {
      const lo = Math.abs(i) < 2 ? 4.4 : 2.93;
      cyber.box(i * 4.36, (lo + 22.88) / 2, 1.69, 0.38, 22.88 - lo, 1.58, cream);
    }
    for (let j = 2; j <= 6; j++) cyber.box(0, j * 3.78, 1.66, 35.21, 0.31, 1.72, cream);
    for (const side of both) cyber.box(side * 12.25, 3.78, 1.66, 10.71, 0.31, 1.72, cream);
    for (const side of both) solid(brick, cyber, side * 20.98, 0.02, 1.67, 6.91, 23.7, 3.5);
    entry(cyber, 0, 11.66, '网络空间安全学院', cream, 4.2);
    const media = edge('1099680764', 3);
    curtain(media, 0, 17.6, 0, 21.08, 0.76, 1.22, 4.21);
    for (const x of both) solid(brick, media, 9.91 * x, 0, 1.45, 2.46, 22.23, 3.05);
    solid(brick, media, 0, 20.64, 1.62, 22.4, 1.55, 3.34);
    entry(media, 0, 12.86, '数字媒体与设计艺术学院', clay);
    const arts = edge('1099680764', 0);
    for (let i = -10; i <= 10; i++) solid(brick, arts, i * 1.54, 4.24, 1.06, 0.24, 17.16, 2.27);
    const back = edge('1099680763', 21);
    for (let k = 0; k < 3; k++) {
      const x = -25 + k * 25;
      curtain(back, x, 18.37, 3.91, 22.46, 1.14, 1.51, 3.72);
      for (const side of both) back.box(x + side * 9.36, 13.24, 1.25, 0.39, 19.26, 2.58, cream);
    }
  });
  mark('综合办公楼 · 北立面', () => {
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
