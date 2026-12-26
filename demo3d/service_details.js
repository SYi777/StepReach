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
    } else if (tile === 12) {
      fill(0, 0, 256, 256, '#696766');
      for (let j = 0; j < 32; j++)
        for (let i = -1; i <= 10; i++) {
          const k = Math.round(133 + rand() * 22);
          fill(25.6 * i + (j % 2) * 12.8, j * 8, 25, 7.35, 'rgb(' + k + ',' + (k - 2) + ',' + (k - 1) + ')');
        }
    } else if (tile === 13) {
      const grad = ctx.createLinearGradient(0, 0, 59, 256);
      grad.addColorStop(0, '#253b49');
      grad.addColorStop(0.36, '#6293a9');
      grad.addColorStop(0.69, '#3b6273');
      grad.addColorStop(1, '#203946');
      fill(0, 0, 256, 256, grad);
      for (let i = 0; i < 5; i++) fill(i * 51, 157 - i * 4, 13, 98, '#20383f42');
      for (let i = 0; i < 3; i++) fill(i * 80 + 6, 53 - i * 5, 45, 2, '#f7ffff80');
      fill(0, 0, 256, 4, steel);
      fill(0, 0, 4, 256, steel);
      fill(0, 67, 256, 5, steel);
      fill(0, 251, 256, 5, steel);
    } else if (tile === 14) {
      fill(0, 0, 256, 256, '#93aeb2');
      for (let k = 0; k < 9; k++) fill(k * 32, 0, 2, 256, '#e3f0ef6a');
      fill(0, 0, 256, 12, '#d0d6d3');
    } else if (tile === 15) {
      fill(0, 0, 256, 256, '#533d37');
      for (let i = 0; i < 256; i += 8) {
        fill(i, 0, 2, 256, '#926854');
        fill(i + 2, 0, 1, 256, '#332c2a');
      }
      for (let j = 0; j < 256; j += 32) fill(0, j, 256, 1, '#230f0c');
    } else {
      fill(0, 0, 256, 256, '#c4944a');
      for (let i = 0; i < 256; i += 16) fill(i, 0, 5, 256, '#453932');
      fill(0, 92, 256, 10, '#e3b263');
      fill(0, 194, 256, 9, '#bf732f');
    }
    ctx.restore();
  }
  // Leaf colours occupy a tiny corner of the green construction screen tile.
  ['#485c33', '#708044', '#92a357'].forEach((color, i) => fill(512 + i * 12, 756, 12, 12, color));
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
  // VI Shahe canteen photograph: three monumental storeys, a grey brick
  // recessed dining loggia, narrow windows and a white canopied entrance.
  function light(f, x, y, z, w, h, n = 1) {
    f.box(x, y, z * 0.49, w + 0.14, h + 0.14, z, '#313b42');
    panel(f, x, y, z + 0.032, w, h, 13, n);
    for (let i = 0; i <= n; i++) f.box(x + w * (i / n - 0.5), y, z + 0.062, 0.085, h + 0.11, 0.12, steel);
    f.box(x, y - h / 2, z + 0.06, w + 0.3, 0.11, 0.35, silver);
  }
  function terrace(f, x, y, z, w) {
    f.box(x, y, z / 2, w, 0.46, z, cream);
    f.box(x, y - 0.24, z - 0.12, w, 0.09, 0.22, metal);
    panel(f, x, y + 0.75, z - 0.08, w, 1.07, 14, Math.ceil(w / 5));
    const n = Math.ceil(w / 1.63);
    for (let k = 0; k <= n; k++) f.box(x + w * (k / n - 0.5), y + 0.77, z - 0.07, 0.057, 1.1, 0.071, silver);
    f.box(x, y + 1.3, z - 0.06, w, 0.06, 0.1, cream);
    for (const k of [-1, 1]) f.box(x + (k * w) / 2, y + 0.79, z / 2, 0.066, 1.04, z, metal);
  }
  function student(b) {
    const grey = '#93908b';
    for (let i = 0; i < b.pts.length; i++) {
      const [x, y] = b.pts[i],
        [a, c] = b.pts[(i + 1) % b.pts.length],
        w = Math.hypot(a - x, c - y);
      const f = frame((a + x) / 2, (c + y) / 2, Math.atan2(c - y, a - x));
      const U = ((a + x) / 2) * Math.cos(0.33) + ((c + y) / 2) * Math.sin(0.33);
      const V = ((c + y) / 2) * Math.cos(0.33) - ((a + x) / 2) * Math.sin(0.33);
      const back = V < -165 && V > -172;
      face(f, 0, 8.98, w, 13.04, 0.51, 12, Math.ceil(w / 3.2), 5, grey);
      f.box(0, 15.29, 0.61, w + 0.67, 0.63, 1.72, '#cfcbc4');
      f.box(0, 15.72, 0.67, w + 0.78, 0.18, 1.88, cream);
      if (U > 110) continue;
      if (U > 84 && U < 87 && V < -170) {
        light(f, -1.87, 7.75, 0.68, w - 6.88, 13.67, 8);
        for (const s of [-1, 1]) f.box(-1.87 + s * (w / 2 - 2.96), 7.75, 0.89, 1.14, 15.22, 1.84, grey);
        continue;
      }
      const n = Math.floor(w / 3.34);
      for (let j = 0; j < n; j++) {
        const dx = ((j + 0.5 - n / 2) * w) / n;
        if (!back && (U > 51 || dx < 4)) light(f, dx, 2.53, 0.6, 1.32, 3.26);
        light(f, dx, 7.55, 0.59, 1.39, 3.98);
      }
      f.box(0, 10.01, 0.82, w + 0.48, 0.38, 2.05, cream);
      light(f, 0, 12.51, 0.57, w - 1.43, 3.9, Math.ceil(w / 1.5));
      for (let j = 0; j <= n; j += 2) f.box(((j - n / 2) * (w - 0.93)) / n, 12.58, 1.02, 0.84, 4.68, 2, grey);
      if (back) terrace(f, 1.7, 10.11, 2.68, w - 4.2);
    }
    const east = F(113.85, -154.72, pi / 2 - 0.0148);
    for (let k = -4; k <= 2; k++) light(east, k * 2.65, 7.5, 0.72, 1.22, 3.86);
    for (let j = 0; j < 3; j++) light(east, 2.87 * j - 0.54, 2.53, 0.71, 1.21, 3.23);
    light(east, -3.56, 12.43, 0.68, 16.52, 4.07, 9);
    for (const x of [-12.19, -4.54, 4.88, 7.51, 12.22]) east.box(x, 12.62, 1.24, 0.79, 5.39, 2.82, grey);
    face(east, 6.37, 7.69, 2.35, 14.71, 1.75, 12, 1, 5, grey);
    face(east, 10.27, 4.15, 4.71, 8.24, 1.7, 12, 2, 3, grey);
    light(east, 9.85, 11.47, 1.77, 3.9, 6.33, 3);
    face(east, 6.38, 11.56, 1.08, 5.58, 1.84, 9, 1, 2, steel);
    terrace(east, -3.65, 10.2, 3.5, 17.6);
    east.box(-3.71, 15.01, 1.46, 18.71, 0.86, 3.56, cream);
    terrace(east, 10.14, 7.89, 4.08, 6.48);
    face(east, -10.77, 2.32, 1.34, 4.64, 4.45, 12, 1, 2, grey);
    light(east, -6.51, 2.34, 1.48, 9.24, 3.76, 6);
    terrace(east, -5.26, 4.52, 4.69, 14.87);
    for (const [x, h, z, w] of [
      [-5.26, 4.52, 4.69, 14.87],
      [-3.65, 10.2, 3.5, 17.6],
    ]) {
      east.box(x, h - 0.03, z - 0.08, w, 0.67, 0.21, '#c3bdae');
      east.box(x, h + 0.3, z, w, 0.07, 0.11, '#edeae1');
      const count = Math.ceil(w / 1.5);
      for (let i = 1; i < count; i++)
        east.box(x + (i / count - 0.5) * w, h - 0.03, z + 0.03, 0.018, 0.62, 0.019, '#837f77');
    }
    // Two short bamboo trellises flank the stairs, leaving the approach open.
    // A separate deterministic sequence keeps the rest of the campus unchanged.
    let seed = 1987;
    const next = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (const [cx, width, depth] of [
      [7.97, 8.96, 4.56],
      [-9.76, 2.5, 7.52],
    ]) {
      const bays = Math.ceil(width / 1.9);
      for (let i = 0; i <= bays; i++)
        east.box(cx + (i / bays - 0.5) * width, 1.01, depth + 0.52, 0.073, 2.02, 0.073, '#866741');
      for (const y of [0.63, 1.74]) east.box(cx, y, depth + 0.58, width, 0.062, 0.06, '#ab885e');
      for (let i = 0; i < width * 6; i++) {
        const x = cx + (next() - 0.5) * width,
          d = depth + next() - 0.5,
          top = 2.45 + next() * 2.11;
        east.box(x, top / 2, d, 0.042, top, 0.042, '#767744');
        for (let j = 0; j < 15; j++) {
          const h = top * (1 - j * 0.041),
            angle = j * 2.4 + i;
          const dx = Math.sin(angle),
            dz = Math.cos(angle),
            len = 0.27 + next() * 0.36;
          const shade = (518 + 12 * Math.floor(next() * 3)) / 1024;
          for (const [r, t, y] of [
            [0, 0, h],
            [0.45, -0.069, h + 0.14],
            [1, 0, h + 0.05],
            [0, 0, h],
            [1, 0, h + 0.05],
            [0.45, 0.069, h + 0.1],
          ]) {
            points.push(...east.xyz(x + dx * r * len + dz * t, y, d + dz * r * len - dx * t));
            uv.push(shade, 262 / 1024);
          }
        }
      }
    }
    for (let i = 0; i < 4; i++)
      east.box(-4.15, 0.066 * (4 - i), 4.67 + i * 0.38, 13.98, 0.132 * (4 - i), 0.391, '#a5a299');
    east.box(-4.15, 0.264, 2.99, 13.98, 0.528, 3.07, '#b4b2af');
    east.sign(-0.47, 4.52, 4.719, 3.55, 0.54, '学生餐厅', '#472f27', '#dedbd3');
    // Open parapet screen seen above the west stairwell.
    const rear = F(65, -176);
    for (const x of [-8, 0, 8]) rear.box(x, 16.67, 3, 0.57, 2.35, 0.57, grey);
    rear.box(0, 17.99, 3, 16.68, 0.44, 0.73, grey);
  }

  // https://www.bilibili.com/video/BV1G5411Q7oN/?t=433 and ?t=1234.
  // Steel edge beams and flanges follow the existing gallery decks in
  // academic.js. A return at each end lands against the main structure.
  function gallery(u, v, angle, span, width, upper = false) {
    const wall = F(u, v, angle);
    const bearings = Math.ceil(span / 2.45);
    for (const h of upper ? [4.38, 8.61] : [4.38]) {
      for (const side of [-1, 1]) {
        const z = (width / 2 + 0.066) * side;
        wall.box(0, h - 0.18, z, span, 0.72, 0.092, '#56616a');
        for (const dh of [-0.54, 0.18]) wall.box(0, h + dh, z, span, 0.061, 0.24, '#353e42');
        for (let j = 0; j < bearings; j++) {
          const x = (j / bearings - 0.5) * span;
          wall.box(x, h - 0.18, z, 0.07, 0.69, 0.18, '#42484c');
        }
        wall.box(0, h + 1.29, (width / 2 - 0.1) * side, span, 0.051, 0.076, '#b89954');
      }
      for (let i = 1; i < bearings; i++)
        wall.box((i / bearings - 0.5) * span, h - 0.433, 0, 0.23, 0.2, width, '#454d54');
    }
  }

  // A pitched glass cover above the three existing stair flights. The
  // landing and each support align with the 5.4 + 1.2 m concrete runs.
  function coveredStair() {
    const f = F(100.12, 144.31, pi / 2);
    const panes = [],
      trim = [],
      bronze = '#b9934e';
    function strip(arr, a, b, c, d) {
      for (const pt of [a, b, c, a, c, d]) arr.push(...f.xyz(...pt));
    }
    for (let j = 0; j < 3; j++) {
      const x = j * 6.6,
        y = j * 3,
        h = y + 3.17;
      for (const s of [-1, 1]) {
        const edge = s * 2.33;
        for (const t of [0, 0.5, 1]) f.box(x + 5.4 * t, y + 1.65 + t * 3, edge, 0.091, 3.13, 0.091, steel);
        for (const t of [0.35, 0.72]) f.box(x + 5.4 * t, y + 0.59 + 3 * t, edge, 0.049, 1.08, 0.049, bronze);
        strip(
          trim,
          [x, y + 1.16, edge],
          [x + 5.4, y + 4.16, edge],
          [x + 5.4, y + 4.23, edge],
          [x, y + 1.23, edge],
        );
        strip(trim, [x, h, edge], [x + 5.4, h + 3, edge], [x + 5.4, h + 3.12, edge], [x, h + 0.12, edge]);
        f.box(x + 6, y + 4.184, edge, 1.2, 0.065, 0.089, bronze);
        f.box(x + 6, h + 3.05, edge, 1.2, 0.12, 0.128, steel);
      }
      for (let k = 0; k < 6; k++) {
        const a = x + k * 0.9,
          b = h + 0.125 + k * 0.5;
        strip(panes, [a, b, -2.59], [a + 0.9, b + 0.5, -2.59], [a + 0.9, b + 0.5, 2.59], [a, b, 2.59]);
        f.box(a, b - 0.073, 0, 0.071, 0.15, 5.22, steel);
      }
      strip(
        panes,
        [x + 5.4, h + 3.125, -2.59],
        [x + 6.6, h + 3.125, -2.59],
        [x + 6.6, h + 3.125, 2.59],
        [x + 5.4, h + 3.125, 2.59],
      );
      f.box(x + 5.4, h + 3.052, 0, 0.087, 0.15, 5.22, steel);
    }
    f.box(19.8, 12.222, 0, 0.091, 0.15, 5.22, steel);
    for (const [data, color, opacity, label] of [
      [panes, '#7f9d9e', 0.48, '玻璃顶'],
      [trim, bronze, 1, '扶手'],
    ]) {
      const geometry = new T.BufferGeometry();
      geometry.setAttribute('position', new T.Float32BufferAttribute(data, 3));
      geometry.computeVertexNormals();
      // The offline importer reads alpha from the image, not material.opacity.
      let map = null;
      if (opacity < 1) {
        const glass = canvas(32, 128), g = glass.getContext('2d'), st = [];
        g.fillStyle = 'rgba(255,255,255,' + opacity + ')';
        g.fillRect(0, 0, 32, 128);
        g.fillStyle = '#e2eeef80';
        g.fillRect(0, 0, 1, 128);
        g.fillRect(0, 63, 32, 2);
        for (let i = 0; i < data.length; i += 18) st.push(0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1);
        geometry.setAttribute('uv', new T.Float32BufferAttribute(st, 2));
        map = surface(glass);
      }
      const mesh = new T.Mesh(
        geometry,
        new T.MeshLambertMaterial({
          side: T.DoubleSide,
          color,
          map,
          transparent: opacity < 1,
          depthWrite: opacity === 1,
        }),
      );
      mesh.name = '学生活动中心 · 外梯' + label;
      scene.add(mesh);
      towers.push(mesh);
    }
  }

  const built = {
    919010297() {
      // The campus walk at 07:44 shows tall lower windows and a much
      // shallower upper band, both fitted with a white grille.
      const f = F(123.1, 276.7, -0.069);
      function screened(wall, x, w, upper) {
        const y = upper ? 7.44 : 2.38,
          h = upper ? 1.24 : 3.94;
        glazed(wall, x, y, w, h, Math.round(w / 2.7), 1, 0.58);
        const n = Math.ceil(w / 0.245);
        for (let i = 0; i <= n; i++) wall.box(x + w * (i / n - 0.5), y, 0.79, 0.022, h, 0.03, '#eeeee6');
        for (const t of [-0.49, 0, 0.49]) wall.box(x, y + t * h, 0.8, w, 0.036, 0.046, '#eeeee6');
        wall.box(x, y - h / 2 - 0.11, 0.6, w + 0.35, 0.14, 0.76, cream);
      }
      for (const [x, w] of [
        [-12.34, 11.73],
        [11.46, 13.95],
      ]) {
        face(f, x, 4.74, w, 9.13, 0.44, 4, 4, 3);
        for (const upper of [false, true]) screened(f, x, w - 1.26, upper);
      }
      face(f, -1.06, 6.8, 10.85, 5.07, 0.44, 4, 4, 2);
      screened(f, -1.06, 8.41, true);
      entry(f, -1.06, 7.62, 2.42, '#4c7786', 4.38);
      f.box(-1.06, 4.79, 2.29, 9.03, 0.93, 0.28, '#e1e4d9');
      f.sign(-1.06, 4.82, 2.46, 7.76, 0.89, '◈  沙 河 校 区 医 务 室', '#197775', '#e1e4d9');
      const north = F(123.72, 291.02, pi - 0.076);
      face(north, 0, 4.74, 38.33, 9.13, 0.44, 4, 13, 3);
      for (const wall of [north, f]) {
        wall.box(0, 9.44, 0.3, 38.68, 0.43, 1.39, '#416784');
        wall.box(0, 9.69, 0.3, 38.79, 0.09, 1.49, '#7896ac');
      }
      for (let j = -2; j <= 2; j++) {
        for (const upper of [false, true]) screened(north, j * 7.35, 5.82, upper);
      }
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
      for (const x of [-10.4, 11.8]) {
        rear.box(x, 8.04, -2.9, 3.19, 2.67, 1.96, metal);
        face(F(-424.68 - x, 133.33, pi - 0.023), 0, 8.95, 3.04, 1.05, 1, 9, 3, 1, steel);
        rear.box(x, 9.48, -2.9, 3.62, 0.32, 2.3, silver);
      }
      rear.box(0, 6.78, 0.33, 33.5, 0.31, 1.29, steel);
      for (let i = -2; i <= 2; i++) {
        glazed(rear, i * 6.7, 4.88, 5.41, 1.55, 2);
        rear.box(i * 6.7, 5.9, 0.51, 5.88, 0.21, 0.88, '#9e9581');
      }
    },
    1099681651: student,
    685054785() {
      gallery(68.5, 202.34, pi / 2, 15.53, 6.41, true);
      // The upper west bays face Yanbei. Pale ledges return around dark
      // masonry end piers; keep the recessed main entrance on the ground.
      const street = F(48.54, 226.94, -pi / 2 - 0.0194);
      for (const h of [4.49, 8.54, 12.59, 16.64]) {
        street.box(0, h, 1.29, 33.14, 0.43, 2.91, '#e0dacf');
        street.box(0, h - 0.26, 2.45, 32.9, 0.084, 0.32, '#736b64');
        for (const s of [-1, 1]) {
          face(street, s * 13.58, h + 2.08, 5.48, 3.78, 1.78, 5, 2, 1, '#753b2b');
          light(street, s * 13.58, h + 2.17, 1.88, 1.32, 2.56);
        }
        light(street, 0, h + 2.04, 1.64, 20.52, 2.74, 13);
        for (let j = -3; j <= 3; j++) street.box(j * 3.32, h + 2.04, 1.83, 0.36, 3.76, 0.43, brick);
      }
      street.box(0, 20.81, 1.15, 33.43, 0.46, 2.68, cream);
      // Shop name and colour treatment are inferred from the street view.
      glazed(street, 10.83, 1.9, 8.84, 3.47, 4, 1, 0.92);
      street.box(10.83, 3.68, 1.27, 9.03, 0.59, 0.75, '#5a3628');
      street.sign(10.83, 3.68, 1.653, 8.61, 0.59, '餐厅西点   ·   新鲜烘焙', '#f5dda0', '#5a3628');
      for (const x of [7.09, 14.55]) street.box(x, 1.97, 1.09, 0.173, 3.61, 0.24, '#b1905c');
      const north = F(79, 246.8, pi - 0.0194);
      glazed(north, 0, 4.13, 31.87, 7.59, 10, 2);
      for (const h of [8.09, 12.25, 16.41]) {
        light(north, 0, h + 2.13, 0.83, 32.56, 3.12, 20);
        north.box(0, h, 1.13, 33.3, 0.48, 2.7, cream);
      }
      for (let i = -4; i <= 4; i++) north.box(i * 4.01, 14.32, 1.36, 0.33, 12.44, 1.14, cream, -0.37);
      for (const x of [-15.61, -7.81, 7.81, 15.61]) north.box(x, 4.02, 1.84, 0.66, 8.04, 0.66, '#8a7668');
      north.box(0, 20.76, 1.12, 33.44, 0.42, 2.73, cream);
      face(north, 0, 6.07, 8.02, 3.58, 1.42, 9, 3, 1, steel);
      entry(north, 0, 7, 2.47, steel, 3.84);
      const f = F(71.83, 209.85, -0.0194);
      for (const x of [-14.62, 10.09]) {
        glazed(f, x, 2.14, 12.32, 3.86, 4);
        for (let i = 0; i < 3; i++) glazed(f, x, 7.05 + i * 4.2, 12.1, 2.93, 4, 1, 0.76);
      }
      entry(f, 10.1, 8.55, 2.92, steel, 3.85);
      const corner = F(95.81, 229.1, pi / 2 - 0.0194);
      glazed(corner, -2.65, 6.59, 5.24, 4.04, 3, 1, 1.31);
      corner.box(-2.65, 8.69, 1.02, 5.93, 0.21, 2.33, steel);
      for (const x of [-11.02, 10.17]) {
        face(corner, x, 13.1, 9.44, 14.05, 0.94, 5, 4, 5);
        for (const d of [-2.7, 0, 2.7]) glazed(corner, x + d, 13.08, 1.27, 10.86, 1, 3, 1.06);
      }
    },
    685054786() {
      gallery(103.15, 226.33, 0, 15.52, 4.45);
      const west = F(110.65, 224.12, -pi / 2 - 0.003);
      // Leave the north entrance to school_details.js, emphasise the
      // bridge landing and its adjoining brick circulation core.
      face(west, -2.21, 10.72, 7.16, 16.48, 1.02, 5, 3, 5);
      glazed(west, -2.21, 6.53, 4.56, 3.88, 2, 1, 1.17);
      for (let j = -1; j <= 1; j++) light(west, -2.21 + j * 1.35, 13.97, 1.12, 0.61, 8.03);
      west.box(-2.21, 8.64, 1.12, 5.21, 0.29, 2.66, cream);
      for (const x of [-12.51, 9.59]) {
        west.box(x, 18.82, 0.48, 9.41, 0.29, 1.56, steel);
        for (const y of [5.73, 9.48, 13.23, 16.98]) {
          light(west, x, y, 0.54, 7.64, 2.43, 5);
          west.box(x, y - 1.31, 0.53, 8.01, 0.18, 1.41, '#93786a');
        }
      }
    },
    685054787() {
      gallery(91.33, 177.58, 0, 24.52, 5.72, true);
      for (const [wall, w] of [
        [F(62.3, 138.46, -0.0032), 33.35],
        [F(45.46, 166.9, -pi / 2 - 0.0032), 55.24],
      ]) {
        for (const h of [4.52, 8.66, 12.73, 16.83]) {
          if (h === 4.52) terrace(wall, 0, h, 2.73, w);
          else wall.box(0, h, 1.12, w, 0.27, 2.68, cream);
          for (const s of [-1, 1]) {
            face(wall, s * w * 0.438, h + 2.03, w * 0.121, 3.74, 1.643, 5, Math.ceil(w * 0.042), 1, '#724132');
            light(wall, s * w * 0.25, h + 1.88, 1.66, w * 0.29, 2.69, Math.ceil(w * 0.17));
          }
        }
      }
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
      gallery(131.2, 199.29, pi / 2, 15.48, 4.9);
      coveredStair();
      // Project the upper halls as separate cantilevers, visually above
      // the clear storeys and the circulation deck to the south.
      const front = F(125.72, 135.2, -0.0061),
        side = F(167.19, 160.87, pi / 2 - 0.0061);
      for (const [f, x, w, d, tile] of [
        [front, -10, 23.8, 3.12, 7],
        [front, 11.5, 19.4, 2.91, 15],
        [side, 0, 41.66, 2.34, 15],
      ]) {
        face(f, x, 13.33, w, 9.76, d, tile, Math.ceil(w / 5), 3, '#68453c');
        f.box(x, 8.4, d * 0.5, w, 0.26, d + 0.24, cream);
        f.box(x, 18.14, d * 0.5, w, 0.26, d + 0.18, '#665857');
        if (tile === 15) {
          light(f, x, 10.8, d + 0.08, w - 2.5, 1.13, Math.ceil(w / 1.48));
          f.box(x, 11.5, d + 0.12, w - 1.9, 0.19, 0.55, steel);
          for (let j = 0; j <= 10; j++)
            f.box(x + w * (j / 10 - 0.5), 14.98, d + 0.04, 0.084, 5.55, 0.16, '#634234');
        } else for (let j = -2; j <= 2; j++) light(f, x + j * 2.6, 13.62, d + 0.05, 0.52, 6.5);
        if (f === front && x > 0) glazed(f, x, 6.2, w - 0.13, 3.85, 6, 1, 1.67);
        else glazed(f, x, 4.22, w - 0.13, 7.88, Math.ceil(w / 3.12), 2, 1.67);
        f.box(x, 4.07, 1.28, w, 0.28, 2.69, steel);
      }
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
    // The procession begins in the recessed space between the two halls.
    const passage = F(-318, 217);
    entry(passage, 0, 7.74, 3.66, cream, 4.35, 4);
    glazed(passage, 0, 11.84, 9.87, 14.34, 4, 4, 1.28);
    for (const [u, v, yaw, w] of [
      [-327, 208, Math.atan2(18, 8), 19.68],
      [-308.5, 211, Math.atan2(-12, 9), 15],
    ]) {
      const f = F(u, v, yaw);
      glazed(f, 0, 2.12, w, 4.17, 6, 1, 1.07);
      f.box(0, 4.44, 1.08, w + 0.56, 0.49, 2.55, cream);
    }
    const east = F(-286.61, 205);
    glazed(east, 0, 6.74, 20.71, 4.47, 8, 1, 1.05);
    east.box(0, 2.19, 2.47, 20.8, 4.38, 5.1, '#9d9688');
    for (let j = 0; j < 26; j++) {
      const h = (4.38 * (26 - j)) / 26;
      east.box(0, h / 2, 5.18 + j * 0.35, 20.74, h, 0.36, '#bbb5aa');
      for (const x of [-10, 0, 10])
        if (j % 4 === 0) east.box(x, h + 0.47, 5.18 + j * 0.35, 0.09, 1.16, 0.09, steel);
    }
    for (const x of [-10, 0, 10]) rod(east, [x, 5.4, 5.18], [x, 1.02, 14.28], 0.061);
    for (const x of [-13.88, 13.88]) face(east, x, 6.68, 6.36, 4.71, 1.02, 15, 2, 2);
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
      for (const h of [17.49, 21.36, 25.21]) {
        const west = b.id === 'research_arc_w';
        face(f, 0, h, w - 0.08, 3.55, 0.76, west ? 1 : 10, 3, 1, steel);
        f.box(0, h + 1.78, 0.48, w + 0.22, 0.24, 1.56, silver);
        f.box(-w * 0.47, h, 1, 0.28, 3.61, 0.64, steel);
        if (!west) rod(f, [-w * 0.44, h - 1.71, 1.02], [w * 0.44, h + 1.71, 1.02], 0.095);
      }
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
    // Partially fitted bays retain different exposed structural stages.
    if (dining) {
      for (const s of [-1, 1]) {
        face(f, s * 21, 7.32, 14.17, 10.71, 0.91, 12, 4, 3, metal);
        for (const h of [6.82, 10.95]) light(f, s * 21, h, 1.1, 11.4, 2.96, 7);
        f.box(s * 21, 4.39, 1.14, 15.31, 0.42, 2.69, cream);
        face(f, s * 11.83, 8.29, 2.38, 8.98, 1.53, 9, 1, 3, steel);
      }
    } else if (dorm) {
      const north = b.id === 'north_dorm_a';
      for (let j = 0; j < 9; j++) {
        const x = north ? -38 + j * 3.98 : 1 + j * 5.4;
        for (let k = 0; k < (north ? 4 : 5) + (j % 3); k++) {
          const h = (k + 0.5) * dy;
          face(f, x, h, north ? 3.89 : 5.33, dy - 0.13, 0.84, north ? 12 : 4, 1, 1, cream);
          light(f, x, h + 0.12, 0.95, north ? 2.52 : 3.46, 2.45, north ? 2 : 3);
          if (k > 2 && j % 3 === 0) f.box(x, h - 0.98, 1.3, 3.72, 0.19, 1.12, cream);
        }
      }
    } else if (research) {
      const west = b.id === 'research_west';
      for (let j = 0; j < 8; j++) {
        const x = west ? -50 + j * 5.38 : 17 + j * 5.47;
        for (let k = 1; k <= (west ? 6 : 4); k++) {
          face(f, x, (k + 0.5) * dy, 5.36, dy - 0.1, 0.92, west ? 1 : 15, 2, 1, steel);
          if (!west) light(f, x, (k + 0.5) * dy, 1.02, 4.36, 2.66, 3);
          f.box(x + 2.67, (k + 0.5) * dy, 0.96, 0.24, dy, 0.61, '#a89d88');
        }
      }
    } else {
      const diag = b.id === 'automation_new',
        left = b.id === 'cs_north';
      for (let i = 0; i < 4; i++) {
        const x = diag ? 7 + i * 5.9 : left ? -30 + i * 6 : 7 + i * 6.4;
        for (let k = 1; k < (diag ? 7 : left ? 6 : 5); k++) {
          const h = (k + 0.5) * dy;
          face(f, x, h, 5.8, dy - 0.31, 0.83, diag ? 9 : left ? 1 : 12, 2, 1, steel);
          if (!diag && !left) light(f, x, h, 0.94, 4.35, 2.58, 3);
          if (diag || k > 3) rod(f, [x - 2.85, h - dy * 0.47, 1.12], [x + 2.85, h + dy * 0.47, 1.12], 0.12);
          f.box(x, h + dy * 0.47, 0.73, 6.2, 0.22, 1.5, metal);
        }
      }
    }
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
    else if (built[b.id]) built[b.id](b);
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
