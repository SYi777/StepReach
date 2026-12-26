/* Site references (visual interpretation only, no source images embedded):
 * dining / activity complex: https://tuijb.lsnu.edu.cn/info/1069/1476.htm §4.3
 * https://commons.wikimedia.org/wiki/File:BUPT_shahe_canteen.jpg
 * https://zsb.bupt.edu.cn/info/1044/1699.htm
 * north dining + housing: https://ggzyfw.beijing.gov.cn/jyxxgcjszbjh/20260303/5440713.html
 * https://ggzyfw.beijing.gov.cn/cmsbj/u/cms/cn.gov.bjggzyfw.www/202506/2260975150125.pdf
 * clinic location: https://math.bupt.edu.cn/__local/3/6A/06/78F7C3DCE18049FC73B15221F63_030DC0C3_774B1.pdf
 * research steelwork: https://news.10jqka.com.cn/20261117/c681909986.shtml
 * gym: https://ggzyfw.beijing.gov.cn/jyxxgcjszbjh/20241010/4690640.html
 * north-east group: https://ggzyfw.beijing.gov.cn/jyxxgcjszbjh/20260303/5440715.html
 * Entries here are architectural details, never delivery destinations. Clinic,
 * workshops, south canteen, and work-site openings use estimated bay layouts.
 * Construction screens illustrate different stages, not a dated survey. */
function shaheServiceDetails(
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
    cream = '#e0dacd',
    steel = '#455159',
    metal = '#787975',
    brick = '#99533e',
    silver = '#a7acad',
    rust = '#97542d';
  const F = campusFrame;
  const atlas = canvas(1024, 1024),
    ctx = atlas.getContext('2d');
  function fill(x, y, w, h, color) {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w, h);
  }
  // A single atlas with physically separate jambs, mullions and sill plates.
  for (let tile = 0; tile < 16; tile++) {
    ctx.save();
    ctx.translate((tile % 4) * 256, Math.floor(tile / 4) * 256);
    if (tile < 4) {
      const g = ctx.createLinearGradient(0, 0, 42, 256);
      g.addColorStop(0, '#304551');
      g.addColorStop(0.35, ['#79949e', '#637885', '#a0a49e', '#55747c'][tile]);
      g.addColorStop(0.54, '#425762');
      g.addColorStop(1, '#20323b');
      fill(0, 0, 256, 256, g);
      for (let i = 0; i < 3; i++) {
        fill(i * 85, 0, 6, 256, '#24333a');
        fill(i * 85 + 6, 0, 2, 256, '#a5b8b9');
        const h = 18 + Math.floor(rand() * 67);
        if ((tile + i) % 3 === 0) for (let j = 5; j < h; j += 4) fill(i * 85 + 8, j, 77, 3, '#e4d3ad8c');
        fill(i * 85 + 10, 117, 73, 129, '#344a5036');
        fill(i * 85 + 32, 175, 12, 81, '#1e302942');
      }
      fill(0, 0, 256, 5, '#2b3335');
      fill(0, 55, 256, 6, '#28363c');
      fill(0, 249, 256, 7, '#343f42');
      fill(0, 181, 256, 3, '#cddcd969');
    } else if (tile === 4 || tile === 5) {
      ctx.drawImage(photos.red_brick, 0, 0, 256, 256);
      fill(0, 0, 256, 256, tile === 4 ? '#9e462834' : '#4d261f55');
    } else if (tile === 6) {
      fill(0, 0, 256, 256, '#a4a39e');
      for (let j = 1; j < 256; j += 7) {
        fill(0, j, 256, 2, '#6b6d68');
        fill(0, j + 3, 256, 1, '#e4e2d9');
      }
      for (let j = 0; j < 4; j++) fill(8 + j * 63, 98, 48, 21, '#2e3a41');
    } else if (tile === 7 || tile === 8) {
      const dark = tile === 8;
      fill(0, 0, 256, 256, dark ? '#312927' : '#965a41');
      for (let j = 0; j < 6; j++)
        for (let k = 0; k < 4; k++) {
          fill(k * 64 + 1, j * 42.67 + 1, 63, 41.67, dark ? '#584442' : '#c18462');
          fill(k * 64 + 1, j * 42.67 + 1, 63, 41.67, 'rgba(54,33,23,' + rand() * 0.14 + ')');
        }
    } else if (tile === 9) {
      fill(0, 0, 256, 256, '#314d4f');
      for (let i = 0; i < 256; i += 9) {
        fill(0, i, 256, 5, '#758885');
        fill(0, i, 256, 2, '#9baba4');
      }
    } else if (tile === 10) {
      fill(0, 0, 256, 256, '#3a766a');
      for (let i = 0; i < 256; i += 4) {
        fill(0, i, 256, 1, '#ffffff25');
        fill(i, 0, 1, 256, '#05231854');
      }
      for (let i = 0; i < 256; i += 64) fill(i, 0, 2, 256, '#75857b');
    } else {
      fill(0, 0, 256, 256, '#c4944a');
      for (let i = 0; i < 256; i += 16) fill(i, 0, 5, 256, '#453932');
      fill(0, 92, 256, 10, '#e3b263');
      fill(0, 194, 256, 9, '#bf732f');
    }
    ctx.restore();
  }
  const shared = new T.MeshLambertMaterial({ map: surface(atlas), side: T.DoubleSide });
  let points = [],
    uv = [];
  // Facades exported in metre coordinates. Direction d>0 is outwards.
  function panel(f, x, y, d, w, h, id, cols = 1, rows = 1) {
    for (let j = 0; j < rows; j++)
      for (let k = 0; k < cols; k++) {
        const n = id < 4 ? (id + 3 * k + j) % 4 : id;
        for (const [s, t] of [
          [0, 0],
          [1, 0],
          [1, 1],
          [0, 0],
          [1, 1],
          [0, 1],
        ]) {
          points.push(...f.xyz(x + w * ((k + s) / cols - 0.5), y + h * ((j + t) / rows - 0.5), d));
          uv.push(((n % 4) * 256 + 2 + s * 252) / 1024, 1 - (Math.floor(n / 4) * 256 + 254 - t * 252) / 1024);
        }
      }
  }
  function face(f, x, y, w, h, d, tile, cols = 1, rows = 1, color = brick) {
    f.box(x, y, d * 0.49, w, h, d, color);
    panel(f, x, y, d + 0.016, w, h, tile, cols, rows);
  }
  function glazed(f, x, y, w, h, n, levels = 1, d = 0.61) {
    face(f, x, y, w, h, d, 0, n, levels, steel);
    for (let j = 0; j <= n; j++) f.box(x + w * (j / n - 0.5), y, d + 0.056, 0.105, h, 0.16, steel);
    for (let j = 0; j <= levels; j++)
      f.box(x, y + h * (j / levels - 0.5), d + 0.064, w + 0.14, 0.17, 0.19, silver);
  }
  function entry(f, x, w, d = 2.98, color = cream, y = 3.74, steps = 0) {
    glazed(f, x, y * 0.49, w, y * 0.98, Math.max(2, Math.round(w / 2.46)), 1, 0.82);
    f.box(x, y, d * 0.5, w + 1.4, 0.33, d, color);
    f.box(x, y - 0.23, d - 0.28, w + 1.24, 0.14, 0.34, steel);
    for (const s of [-1, 1]) {
      f.box(x + s * (w / 2 + 0.25), y / 2, d - 0.43, 0.27, y, 0.32, steel);
      f.box(x + s * 0.27, 1.23, 0.984, 0.043, 0.83, 0.06, cream);
      f.box(x + s * 1.2, 1.28, 0.94, 0.1, 2.56, 0.15, steel);
    }
    f.box(x, 2.61, 0.95, w, 0.1, 0.14, steel);
    for (let i = 0; i < steps; i++) {
      const h = (steps - i) * 0.12;
      f.box(x, h / 2, d + 0.2 + i * 0.42, w + 1.5, h, 0.435, '#a59f93');
    }
    if (steps) f.box(x, 0.06 * steps, (d + 0.8) * 0.5, w + 1.5, 0.12 * steps, d - 0.8, '#a59f93');
  }
  // Braces and tension rods use actual triangular faces, with no line primitive
  // or instance rotation that would be dropped by the Blender exporter.
  function rod(f, a, b, t = 0.085) {
    const A = new T.Vector3(...f.xyz(...a)),
      B = new T.Vector3(...f.xyz(...b));
    const axis = B.clone().sub(A).normalize();
    const side = axis
      .clone()
      .cross(new T.Vector3(0, 0, 1))
      .normalize();
    const across = axis.clone().cross(side).normalize();
    function vertex(p, i) {
      const angle = i * pi * 0.5;
      return p
        .clone()
        .addScaledVector(side, t * Math.cos(angle))
        .addScaledVector(across, t * Math.sin(angle));
    }
    for (let i = 0; i < 4; i++) {
      for (const [p, j] of [
        [A, i],
        [A, i + 1],
        [B, i + 1],
        [A, i],
        [B, i + 1],
        [B, i],
      ]) {
        points.push(...vertex(p, j).toArray());
        uv.push(0.08, 0.98);
      }
    }
  }
  const built = {
    919010297() {
      // Low brick clinic. Deep horizontal head courses, light-coloured window
      // surrounds and a recessed entrance opening onto the southern path.
      const f = F(123.1, 276.7, -0.069);
      for (const [x, w] of [
        [-12.34, 11.73],
        [11.46, 13.95],
      ]) {
        face(f, x, 4.74, w, 9.13, 0.44, 4, 4, 3);
        for (const y of [2.29, 6.83]) {
          glazed(f, x, y, w - 1.26, 2.26, 4, 1, 0.53);
          f.box(x, y + 1.25, 0.54, w - 0.72, 0.21, 0.83, cream);
          f.box(x, y - 1.21, 0.62, w - 0.74, 0.15, 0.7, cream);
        }
      }
      entry(f, -1.06, 7.62, 2.42, '#67877f', 3.71);
      glazed(f, -1.06, 6.51, 9.98, 4.47, 4, 1, 0.78);
      for (const s of [-1, 1]) f.box(-1.06 + s * 5.2, 4.46, 0.45, 0.41, 8.92, 1.37, cream);
      f.box(-1.06, 8.98, 0.52, 11.06, 0.46, 1.52, cream);
      const north = F(123.72, 291.02, pi - 0.076);
      for (let j = -2; j <= 2; j++) glazed(north, j * 7.35, 6.67, 5.82, 2.31, 2);
    },
    685054971() {
      const yard = F(-415.58, 123.05, -0.022);
      for (const x of [-4, 3.7]) {
        face(yard, x, 1.92, 6.06, 3.84, 0.44, 6, 1, 1, steel);
        for (const s of [-1, 1]) yard.box(x + s * 3.13, 2, 0.4, 0.28, 4, 0.67, brick);
        yard.box(x, 4.08, 0.77, 6.76, 0.24, 1.73, metal);
        face(yard, x, 5.26, 5.86, 0.94, 0.4, 9, 3, 1, steel);
      }
      entry(F(-427.19, 115.02, -0.021), 0, 4.35, 1.73, '#8e8271', 3.11);
      const rear = F(-424.68, 136.2, pi - 0.023);
      for (let i = -2; i <= 2; i++) {
        glazed(rear, i * 6.7, 4.88, 5.41, 1.55, 2);
        rear.box(i * 6.7, 5.9, 0.51, 5.88, 0.21, 0.88, '#9e9581');
      }
    },
    1099681651() {
      const f = F(82.2, -141.48, pi - 0.0145);
      glazed(f, 0, 4.01, 60.9, 7.26, 19, 2);
      for (let i = -4; i <= 4; i++) {
        const x = i * 7.13;
        f.box(x, 3.92, 1.82, 0.48, 7.84, 0.52, cream);
        face(f, x, 11.55, 4.9, 7.49, 0.79, 4, 2, 3);
        for (const q of [-1, 1]) f.box(x + q * 2.45, 11.55, 0.88, 0.24, 7.49, 0.69, brick);
      }
      f.box(0, 7.76, 1.25, 62.5, 0.54, 2.72, cream);
      entry(f, 3.56, 5.95, 4.1, steel, 4.05, 2);
      const east = F(113.85, -154.68, pi / 2 - 0.014);
      for (let k = 0; k < 3; k++) glazed(east, 0, 2.43 + k * 4.1, 20, 2.53, 6);
      for (let i = -5; i <= 5; i++) east.box(i * 2.04, 7.75, 0.98, 0.23, 15.1, 1.23, '#944b31');
    },
    685054785() {
      const f = F(71.83, 209.85, -0.0194);
      for (const x of [-14.62, 10.09]) {
        glazed(f, x, 2.14, 12.32, 3.86, 4);
        for (let i = 0; i < 3; i++) glazed(f, x, 7.05 + i * 4.2, 12.1, 2.93, 4, 1, 0.76);
      }
      entry(f, 10.1, 8.55, 2.92, steel, 3.85);
      const corner = F(95.81, 229.1, pi / 2 - 0.0194);
      for (const x of [-11.02, 10.17]) {
        face(corner, x, 13.1, 9.44, 14.05, 0.94, 5, 4, 5);
        for (const d of [-2.7, 0, 2.7]) glazed(corner, x + d, 13.08, 1.27, 10.86, 1, 3, 1.06);
      }
    },
    685054787() {
      const f = F(79.42, 166.6, pi / 2 - 0.0032);
      glazed(f, 0, 2.14, 54.82, 3.94, 18);
      for (const x of [-17.93, 0, 17.93]) {
        for (let i = 0; i < 4; i++) glazed(f, x, 6.3 + i * 4.13, 16.96, 3.03, 5);
        for (let j = -2; j <= 2; j++) f.box(x + 3.42 * j, 12.59, 0.8, 0.24, 16.5, 1.13, cream);
      }
      entry(f, -10.52, 9.59, 3.38, cream, 4.04);
      for (let j = 1; j <= 4; j++) f.box(0, 4.12 * j, 1.14, 55.74, 0.26, 1.92, '#a59381');
    },
    685054788() {
      // Terracotta auditorium corner above two transparent gallery levels,
      // narrow slit windows on its return and a dark acoustic side wall.
      const west = F(103.15, 180.1, -pi / 2 - 0.006);
      const north = F(123.92, 191.89, pi - 0.006);
      glazed(west, 0, 4.31, 22.97, 8.37, 8, 2);
      glazed(north, 0, 4.33, 40.47, 8.37, 14, 2);
      face(west, -0.33, 13.54, 23.41, 9.12, 1.14, 7, 5, 2);
      face(north, 9.24, 13.54, 22.96, 9.12, 1.14, 7, 5, 2);
      face(north, -11.68, 13.54, 17.92, 9.12, 0.86, 8, 4, 2);
      for (let i = -2; i <= 2; i++) west.box(i * 2.25, 13.88, 1.18, 0.3, 5.88, 0.09, '#452e24');
      for (const [f, w] of [
        [west, 23.4],
        [north, 41.32],
      ]) {
        f.box(0, 8.95, 0.86, w, 0.19, 1.57, cream);
        f.box(0, 4.27, 0.61, w, 0.31, 1.09, steel);
      }
    },
  };

  function sports(b) {
    if (b.id !== 'arena') {
      const west = b.id === 'arena_west',
        f = F(west ? -366.5 : -295.5, 344);
      entry(f, west ? 7 : -9, 8.5, 2.8, west ? cream : steel, 4);
      for (let i = 0; i < 4; i++) {
        const x = (west ? -19.4 : 5.25) + 5 * i;
        face(f, x, 6.8, 4.72, 8.74, 0.89, west ? 4 : 8, 2, 3);
        glazed(f, x, 7.2, 1.84, 6.68, 1, 2, 1.02);
      }
      return;
    }
    const main = F(-363.5, 199);
    // Twin halls with a sheltered competition entrance facing the forecourt.
    glazed(main, 0, 5.12, 31.86, 9.88, 11, 2, 1.26);
    main.box(0, 5.88, 3.01, 34.4, 0.71, 6.31, cream);
    main.box(0, 5.49, 5.87, 34.15, 0.22, 0.63, steel);
    for (let j = -3; j <= 3; j++) {
      const x = j * 4.74;
      rod(main, [x, 9.97, 1.29], [x, 6.16, 5.88], 0.078);
      main.box(x, 5.12, 1.43, 0.23, 10.23, 0.41, silver);
      if (j % 2 === 0) main.box(x, 2.73, 5.38, 0.46, 5.47, 0.49, steel);
    }
    for (let j = -2; j <= 2; j++) main.box(4.75 * j, 1.47, 1.52, 0.11, 2.94, 0.21, cream);
    for (let k = 0; k < 5; k++)
      main.box(0, 0.07 * (5 - k), 6.31 + k * 0.49, 32.1, 0.14 * (5 - k), 0.499, '#b5afa6');
    main.box(0, 0.35, 3.68, 32.1, 0.7, 4.84, '#b5afa6');
    for (const s of [-1, 1]) {
      face(main, s * 24.32, 6.19, 13.96, 8.2, 0.86, 4, 4, 3);
      face(main, s * 24.32, 6.04, 10.95, 4.87, 0.98, 9, 3, 2, metal);
    }
    const east = F(-286.61, 205);
    entry(east, 0, 13.54, 4.51, steel, 4.88, 3);
    for (const x of [-12, 12]) face(east, x, 6.18, 7.44, 8.31, 0.82, 5, 3, 3);
  }
  function arc(b) {
    for (let i = 0; i < b.pts.length; i++) {
      const [x, y] = b.pts[i],
        [u, v] = b.pts[(i + 1) % b.pts.length];
      const p = (x + u) / 2,
        q = (y + v) / 2;
      const axial = p * Math.cos(0.33) + q * Math.sin(0.33),
        a = (u - x) * Math.cos(0.33) + (v - y) * Math.sin(0.33);
      if (a < 4 || a > 14 || Math.abs(188 - axial) < 12 || Math.abs(188 - axial) > 72) continue;
      const f = frame(p, q, Math.atan2(v - y, u - x)),
        w = Math.hypot(x - u, y - v);
      for (const h of [11.52, 15.4]) {
        f.box(0, h, 2.1, w + 0.34, 0.36, 4.54, '#8c8c85');
        f.box(0, h - 0.1, 4.27, w + 0.3, 0.7, 0.21, steel);
      }
      if (b.id === 'research_arc_w') glazed(f, 0, 13.48, w, 3.64, 3, 1, 4.03);
      for (const x of [-0.32, 0.32]) {
        f.box(x * w, 13.4, 4.15, 0.23, 4.03, 0.32, steel);
        rod(f, [x * w, 11.3, 4.12], [x * w, 7.76, 4.83]);
      }
      f.box(0, 7.44, 2.64, w + 0.32, 0.36, 5.64, '#acb4b4');
      f.box(0, 7.37, 5.37, w + 0.37, 0.49, 0.22, steel);
      if (b.id === 'research_arc_e') rod(f, [-w * 0.48, 11.7, 4.1], [w * 0.47, 15.24, 4.1], 0.13);
    }
  }
  function site(b) {
    if (b.style === 'arena') {
      sports(b);
      return;
    }
    if (b.id.startsWith('research_arc')) {
      arc(b);
      return;
    }
    const settings = {
      north_dorm_a: [-17, 538, 0, 17.5, 23],
      north_dorm_b: [-52, 472, 0, -15.4, 14],
      north_dining: [
        -38,
        Math.min(...b.pts.map(([x, y]) => y * Math.cos(0.33) - x * Math.sin(0.33))),
        0,
        0,
        20.1,
      ],
      research_west: [101, 535, 0, 33, 28],
      research_east: [248, 535, 0, -21, 24],
      automation_new: [388, 503, -pi / 4, -16, 10],
      cs_north: [386.5, 437, pi, 20.5, 16],
      cs_south: [407, 306, 0, -21, 15],
    };
    const data = settings[b.id];
    if (!data) return;
    const [u, v, yaw, offset, w] = data,
      f = F(u, v, yaw),
      dy = b.h / Math.round(b.h / 4.05);
    // Localised structural/infill work, avoiding the crane pads and roads.
    const research = b.id.startsWith('research_'),
      dorm = b.id.startsWith('north_dorm');
    const dining = b.id === 'north_dining';
    const rows = Math.min(3, Math.round(b.h / 4.05) - 1);
    for (let j = 0; j < rows; j++) {
      if (dorm) panel(f, 0, b.h - dy * (j + 0.5), 0.65, w, dy, 10, Math.ceil(w / 4));
      else if (research || dining) glazed(f, 0, dy * (j + 1.5), w, dy - 0.36, Math.ceil(w / 4), 1, 0.67);
      else face(f, 0, dy * (j + 1.5), w, dy - 0.41, 0.65, j === 0 ? 4 : 10, Math.ceil(w / 3));
    }
    for (const s of [-1, 1]) f.box((s * w) / 2, b.h / 2, 0.51, 0.53, b.h, 0.64, research ? steel : cream);
    if (dining) {
      entry(f, 0, 13, 3.53, steel, 3.76);
      return;
    }
    // Temporary lift mast, cage and narrow access bridge to a floor slab.
    const y = dy * (b.id === 'research_west' ? 3 : 2);
    for (const s of [-1, 1]) {
      f.box(offset + s * 0.53, b.h / 2, 1.41, 0.14, b.h, 0.14, rust);
      f.box(offset + s * 1.45, 1.9, 1.29, 0.24, 3.8, 2.57, steel);
    }
    for (let k = 0; k < b.h - 1; k += 1.45) {
      f.box(offset, k + 0.13, 1.41, 1.11, 0.1, 0.12, rust);
      rod(f, [offset - 0.53, k, 1.41], [offset + 0.53, k + 1.45, 1.41], 0.063);
    }
    f.box(offset, y + 1.2, 2.27, 3.11, 2.4, 1.42, '#bb7629');
    panel(f, offset, y + 1.17, 3, 2.84, 2.05, 11);
    f.box(offset, y - 0.11, 1.54, 3.31, 0.22, 3.08, steel);
    f.box(offset, 3.83, 1.44, 3.43, 0.26, 2.91, '#bb7629');
  }
  for (const b of model.buildings) {
    const start = boxes.length;
    if (b.status === '在建') site(b);
    else if (built[b.id]) built[b.id]();
    else continue;
    for (let i = start; i < boxes.length; i++) boxes[i][8] = b.name + ' · 建筑细部';
    if (!points.length) continue;
    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.Float32BufferAttribute(points, 3));
    geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
    geo.computeVertexNormals();
    const mesh = new T.Mesh(geo, shared);
    mesh.name = b.name + ' · 立面分区';
    towers.push(mesh);
    scene.add(mesh);
    points = [];
    uv = [];
  }
}
