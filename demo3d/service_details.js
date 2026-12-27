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
  // Only drawings in local survey coordinates need the per-building
  // offset. Edges derived from b.pts are already in the registered frame.
  let du = 0, dv = 0;
  const F = (u, v, yaw = 0) => campusFrame(u + du, v + dv, yaw);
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
        // Tall glazing over the lawn has staggered transoms, not a
        // single enlarged window with one upper vent (works photograph).
        const left = 1.57 - w / 2,
          clear = w - 6.88;
        const bays = [0.17, 0.15, 0.12, 0.12, 0.12, 0.15, 0.17];
        let edge = left;
        for (const [index, ratio] of bays.entries()) {
          const span = clear * ratio,
            cx = edge + span / 2;
          panel(f, cx, 7.75, 0.69, span, 13.67, 13, 1, 3);
          f.box(edge, 7.75, 0.74, 0.089, 13.87, 0.14, steel);
          for (let j = 0; j < 5; j++)
            f.box(cx, 1.77 + j * 2.55 + (index % 2) * 1.04, 0.78, span, 0.077, 0.13, steel);
          edge += span;
        }
        f.box(edge, 7.75, 0.74, 0.089, 13.87, 0.14, steel);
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
      if (back) {
        // Paired narrow windows are punched into the lawn-side veneer.
        // The parapet returns around the corner to the entrance loggia.
        terrace(f, 0.89, 10.11, 2.68, w - 1.31);
        for (let j = 0; j < n; j++) {
          const x = ((j + 0.5 - n / 2) * w) / n;
          if (x < w / 2 - 1.66) light(f, x, 2.53, 0.6, 1.32, 3.26);
          for (const side of [-1, 1]) f.box(x + 0.75 * side, 5.11, 0.86, 0.15, 9.52, 0.72, grey);
          f.box(x, 7.55, 0.78, 1.39, 0.062, 0.16, steel);
        }
        for (let j = -3; j < 4; j++) f.box(j * 3.64, 14.89, 1.22, 0.082, 0.13, 2.72, silver);
      }
    }
    const east = F(113.85, -154.72, pi / 2 - 0.0148);
    for (let k = -4; k <= 2; k++) light(east, k * 2.65, 7.5, 0.72, 1.22, 3.86);
    for (let j = 0; j < 3; j++) light(east, 2.87 * j - 0.54, 2.53, 0.71, 1.21, 3.23);
    light(east, -3.56, 12.43, 0.68, 16.52, 4.07, 9);
    for (const x of [-12.19, -4.54, 4.88, 7.51, 12.22])
      face(east, x, 12.62, 0.84, 5.39, 2.75, 12, 1, 2, grey);
    face(east, 6.37, 7.69, 2.35, 14.71, 1.75, 12, 1, 5, grey);
    face(east, 10.27, 4.15, 4.71, 8.24, 1.7, 12, 2, 3, grey);
    light(east, 9.85, 11.47, 1.77, 3.9, 6.33, 3);
    face(east, 6.38, 11.56, 1.08, 5.58, 1.84, 9, 1, 2, steel);
    terrace(east, -3.65, 10.2, 3.5, 17.6);
    east.box(0, 15.07, 1.53, 25.98, 0.86, 3.96, '#c7c6c1');
    east.box(0, 15.57, 1.71, 26.24, 0.17, 4.27, '#e1e1df');
    east.box(-3.57, 14.61, 1.83, 17.94, 0.11, 3.41, '#adaeab');
    for (let j = -2; j <= 2; j++) east.box(-3.57 + j * 3.36, 14.54, 2.85, 0.105, 0.042, 0.105, steel);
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
    // The two glazed doors share a transom within the shaded recess.
    for (const x of [-8.76, -4.27]) {
      for (const dx of [-1.19, 0, 1.19]) east.box(x + dx, 1.89, 1.61, 0.073, 2.71, 0.086, steel);
      east.box(x, 3.26, 1.61, 2.46, 0.099, 0.11, silver);
      for (const side of [-1, 1]) east.box(x + side * 0.19, 1.75, 1.69, 0.041, 0.86, 0.11, cream);
    }
    east.sign(-0.47, 4.52, 4.719, 3.55, 0.54, '学生餐厅', '#472f27', '#dedbd3');
    // The works office completion photo (jjc.bupt.edu.cn, 42858.jpg)
    // shows a solid return wall right up the outside of the terrace, with
    // one tall opening and a second, lower parapet off the opposite end.
    const greyFace = '#85837f';
    const flank = F(116.71, -166.78, -0.0148);
    for (const [x, w] of [
      [-1.93, 2.67],
      [1.99, 2.65],
    ])
      face(flank, x, 2.83, w, 5.57, 0.56, 12, 1, 2, greyFace);
    face(flank, 0, 5.14, 1.32, 0.96, 0.56, 12, 1, 1, greyFace);
    flank.box(0, 5.72, 0.29, 6.78, 0.16, 0.86, silver);
    // Narrow windows have deep lintels, and the sill aligns across the
    // grey brick corner. Do not draw extra panes in front of the stairs.
    for (let i = -4; i < 3; i++) {
      const x = i * 2.65;
      for (const s of [-1, 1]) east.box(x + 0.69 * s, 7.49, 0.8, 0.086, 4.05, 0.45, greyFace);
      east.box(x, 7.52, 0.83, 1.23, 0.079, 0.14, steel);
      east.box(x, 9.53, 0.84, 1.46, 0.097, 0.52, greyFace);
    }
    for (const x of [4.89, 7.64]) {
      light(east, x, 2.54, 1.85, 1.24, 3.37);
      light(east, x, 7.46, 1.84, 1.22, 3.88);
      light(east, x, 12.69, 1.86, 1.23, 3.91);
    }
    face(east, 10.7, 1.08, 5.5, 2.03, 3.3, 12, 2, 1, greyFace);
    face(east, 10.7, 3.55, 5.5, 0.69, 3.3, 12, 2, 1, greyFace);
    for (const x of [8.32, 10.91, 13.05]) face(east, x, 2.64, 0.71, 1.27, 3.34, 12, 1, 1, greyFace);
    face(east, 13.07, 5.83, 0.72, 3.89, 3.88, 12, 1, 2, greyFace);
    light(east, 10.47, 5.94, 1.87, 4.16, 3.7, 3);
    // One continuous low wall, pierced below the high eastern terrace.
    // Keep the front edge visibly deeper than the storey behind it.
    face(east, 13.19, 1.97, 0.47, 3.91, 4.51, 12, 1, 2, greyFace);
    east.box(10.14, 7.62, 3.91, 6.47, 0.16, 0.43, '#777878');
    // The 1081 lawn view shows a free space beneath the projecting
    // right-hand balcony. The old five steps stopped at a solid parapet.
    // Keep this zone at grade and expose the corner behind the shade.
    east.box(10.34, 7.54, 2.95, 5.79, 0.15, 2.41, '#7b7569');
    for (const x of [8.46, 11.2, 12.8]) east.box(x, 5.85, 2.06, 0.12, 3.53, 0.27, steel);
    // The open gallery wraps the east/south corner and terminates at
    // the back-wing's tall glazing. Carry the two cornices around it.
    const turn = F(114.05, -167.5, -0.0148);
    for (const [h, length] of [[10.11, 3.91], [15.23, 3.18]]) {
      turn.box(1.27, h, 1.34, length, 0.47, 2.93, '#c1bcb3');
      turn.box(1.27, h - 0.22, 2.75, length, 0.08, 0.26, '#757571');
    }
    panel(turn, 1.21, 10.88, 2.72, 3.58, 1.07, 14, 2);
    turn.box(1.21, 11.45, 2.72, 3.62, 0.073, 0.08, silver);
    for (const x of [-0.51, 1.2, 2.95]) turn.box(x, 10.89, 2.79, 0.06, 1.15, 0.07, steel);
    turn.box(1.08, 12.69, 1.84, 0.73, 4.8, 1.16, grey);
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

  // Different levels of the dining walkways open directly onto the
  // bridge decks in academic.js. Leave the bridge throat free of rails.
  function walk(f, x, y, w, d, opening, gap = 0) {
    const left = x - w / 2,
      right = x + w / 2;
    f.box(x, y, d / 2, w, 0.41, d, '#d3cbbc');
    f.box(x, y - 0.09, d, w, 0.64, 0.22, '#aca699');
    f.box(x, y - 0.42, d - 0.15, w, 0.047, 0.31, '#564c46');
    const rails = gap
      ? [
          [left, opening - gap / 2],
          [opening + gap / 2, right],
        ]
      : [[left, right]];
    for (const [a, b] of rails) {
      if (a >= b) continue;
      const n = Math.ceil((b - a) / 1.95);
      for (let j = 0; j <= n; j++)
        f.box(a + ((b - a) * j) / n, y + 0.76, d - 0.1, 0.063, 1.12, 0.078, '#383b3b');
      for (let j = 0; j < 5; j++)
        f.box(
          (a + b) / 2,
          y + 0.42 + j * 0.22,
          d - 0.1,
          b - a,
          j < 4 ? 0.03 : 0.07,
          j < 4 ? 0.035 : 0.09,
          j < 4 ? '#30383b' : '#937250',
        );
    }
  }
  // Two different stairs visible from the inner court (§4.3 day and
  // night views). The rise is taken from the ACTUAL deck tops. The
  // intermediate rest and riser count are camera estimates.
  function streetStair(f, x, sign, d, width, base, top, landing) {
    const run = 3.6, rise = (top - base) / 2;
    for (let j = 0; j < 2; j++) {
      const start = x + sign * j * (run + landing);
      const y = base + j * rise;
      for (let i = 1; i <= 12; i++) {
        const offset = start + sign * (i - 0.5) * run / 12;
        const level = y + i * rise / 12;
        f.box(offset, level - 0.18, d, run / 12 + 0.012, 0.36, width, '#b6afa3');
      }
      const centre = start + sign * (run + landing / 2);
      f.box(centre, y + rise - 0.15, d, landing, 0.3, width, '#b6afa3');
      for (const side of [-1, 1]) {
        const z = d + side * (width / 2 - 0.075);
        for (let i = 0; i <= 4; i++) {
          f.box(start + sign * run * i / 4, y + i * rise / 4 + 0.56, z, 0.055, 1.14, 0.057, steel);
        }
        for (const h of [0.41, 0.72, 1.09]) {
          rod(f, [start, y + h, z], [start + sign * run, y + rise + h, z], h > 1 ? 0.051 : 0.027);
          f.box(centre, y + rise + h, z, landing, 0.052, 0.05, steel);
        }
        rod(f, [start, y - 0.17, z], [start + sign * run, y + rise - 0.17, z], 0.195);
      }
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
        const glass = canvas(32, 128),
          g = glass.getContext('2d'),
          st = [];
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

  // Roof groupings were traced visually from World Imagery at the scale
  // of the existing footprints. Individual equipment types are illustrative.
  function ridge(u, v, angle, h, w, d, rows, glass = false) {
    const f = F(u, v, angle);
    const dz = d / rows,
      pitch = glass ? 0.14 : 0.48;
    const cols = Math.ceil(w / (glass ? 1.73 : 2.25));

    if (glass) f.box(0, h + 0.21, 0, w + 0.5, 0.42, d + 0.52, steel);
    for (let j = 0; j < rows; j++) {
      const z = (j + 0.5) * dz - d / 2;
      f.box(0, h + 0.33, z, w - 0.08, 0.11, dz * 0.79, steel);
      // Tilted glass and panel frames use real triangle surfaces so they
      // survive the offline export, whose instance boxes only support yaw.
      const a = z - dz * 0.48,
        b = z + dz * (glass ? 0.5 : 0.34);
      const high = h + 0.44 + pitch,
        low = h + 0.44;
      f.box(0, high, a, w + 0.18, 0.124, 0.118, silver);
      f.box(0, low, b, w + 0.18, 0.103, 0.106, steel);
      const tile = glass ? 14 : 13;
      for (let k = 0; k < cols; k++) {
        for (const [s, t] of [
          [0, 0],
          [0, 1],
          [1, 0],
          [0, 1],
          [1, 1],
          [1, 0],
        ]) {
          points.push(...f.xyz(w * ((k + s) / cols - 0.5), t ? low : high, t ? b : a));
          uv.push(((tile % 4) * 256 + 2 + s * 252) / 1024, 1 - (3 * 256 + 2 + t * 252) / 1024);
        }
      }
      for (let k = 0; k <= cols; k++) {
        const x = (k / cols - 0.5) * w;
        rod(f, [x, high + 0.07, a], [x, low + 0.07, b], 0.048);
      }
      for (const s of [-1, 1]) f.box(s * (w / 2 - 0.26), h + 0.42, a, 0.16, 0.84, 0.16, metal);
    }
  }
  function curb(u, v, yaw, h, w, d, dy, tint = '#ada79c') {
    const f = F(u, v, yaw);
    f.box(0, h + dy / 2, 0, w, dy, d, tint);
    f.box(0, h + dy, 0, w + 0.14, 0.1, d + 0.14, '#b8b4ab');
    for (const s of [-1, 1]) {
      f.box((s * w) / 2, h + dy + 0.19, 0, 0.18, 0.38, d + 0.18, cream);
      f.box(0, h + dy + 0.19, (s * d) / 2, w + 0.18, 0.38, 0.18, cream);
    }
  }
  function plant(u, v, yaw, h, n) {
    const f = F(u, v, yaw);
    f.box(0, h + 0.2, 0, n * 1.9 + 0.44, 0.4, 2.35, metal);
    for (let i = 0; i < n; i++) {
      const x = (i + 0.5 - n / 2) * 1.9;
      f.box(x, h + 0.94, 0, 1.68, 1.15, 1.85, '#92928b');
      panel(f, x, h + 0.93, 0.936, 1.52, 0.99, 9);
      f.box(x, h + 1.54, 0, 1.33, 0.09, 1.41, steel);
      for (let j = -3; j <= 3; j++) f.box(x + j * 0.2, h + 1.61, 0, 0.055, 0.053, 1.43, silver);
    }
  }
  function campusRoof(b) {
    switch (b.id) {
      case '685054785':
        curb(55.58, 227, -0.0194, b.h, 12.05, 25.69, 1.63, '#8e6f64');
        for (const x of [52.43, 57.45]) plant(x, 230, pi / 2 - 0.0194, 22.63, 7);
        plant(72.6, 240.24, -0.0194, b.h, 3);
        ridge(55.4, 217.77, -0.0194, 22.63, 10.84, 4.31, 2);
        break;
      case '685054786':
        curb(119.47, 217.8, 0.006, b.h, 16.2, 20.4, 2.13, '#8a503e');
        curb(156.66, 223.87, 0.006, b.h, 8.52, 32.5, 1.04, '#83513d');
        curb(119.92, 237.11, 0.006, b.h, 17.76, 7.15, 1.25);
        ridge(141.7, 237.64, 0.006, b.h, 16.83, 5.5, 2);
        plant(156.55, 233.58, 0.006, 20.04, 3);
        break;
      case '685054787':
        ridge(56.12, 187.56, -0.0032, b.h, 13.07, 8.85, 3);
        ridge(70.69, 185.31, -0.0032, b.h, 13.56, 12.71, 4);
        ridge(69.96, 165.68, -0.0032, b.h, 13.52, 6.32, 2);
        ridge(71.06, 172.98, -0.0032, b.h, 6.98, 8.3, 4, true);
        ridge(70.62, 154.64, -0.0032, b.h, 8.58, 11.57, 5, true);
        ridge(55.77, 143.32, -0.0032, b.h, 17.23, 7.23, 4, true);
        curb(56.46, 167.37, -0.0032, b.h, 12.59, 10.4, 1.57, '#805242');
        plant(56.45, 166.84, -0.0032, 22.57, 5);
        plant(53.58, 178.93, pi / 2, 21, 3);
        break;
      case '685054788':
        curb(119.63, 180.84, -0.006, b.h, 32.41, 21.27, 2.38, '#ad6b50');
        curb(132.01, 144.12, -0.006, b.h, 27.13, 17.43, 2.22, '#c2c2bd');
        curb(158.53, 160.78, -0.006, b.h, 15.84, 40.3, 1.16, '#424145');
        curb(109.87, 149.68, -0.006, b.h, 12.59, 25.9, 0.62, '#463c39');
        ridge(133.3, 161.03, -0.006, b.h, 31.38, 13.43, 8, true);
        for (const v of [146.86, 171.47]) ridge(158.62, v, -0.006, 19.16, 10.26, 5.4, 2);
        plant(109.56, 146.29, -0.006, 18.62, 2);
        break;
      case '1099681651':
        curb(65.83, -161.77, -0.0148, b.h, 26.27, 32.03, 1.76, '#75736e');
        ridge(87.88, -152.68, -0.0148, b.h, 14.43, 20.58, 8);
        ridge(98.19, -164.99, -0.0148, b.h, 23.39, 3.14, 2, true);
        for (const x of [62.4, 71.91]) plant(x, -161.78, pi / 2 - 0.0148, 17.26, 7);
        plant(101.83, -150.42, pi / 2 - 0.0148, b.h, 4);
        break;
      case 'ynInfo':
        // Smooth top and a single dark return by the adjoining dormitory.
        // The overhead shows a narrow darker step at the junction
        // with the Yan'nan wing, leaving the north-west roof clear.
        curb(-52.67, 53.27, 0, b.h, 7.56, 4.28, 0.68, '#817d71');
        F(-50.91, 60.61).box(0, b.h + 0.17, 0, 3.81, 0.34, 10.31, '#a7a295');
        break;
      case 'ynInfo2':
        // The dark patch is confined to the short southern roof bay.
        // The curb delineates its perimeter. No equipment count is known.
        curb(-65.61, 19.47, 0, b.h, 14.75, 13.77, 0.21, '#918e83');
        for (const v of [15.32, 19.42, 23.52])
          plant(-66.34, v, 0, b.h + 0.24, 5);
        break;
      case '919010297': {
        // Nadir view: a narrow split strip at the southern roof edge.
        // Its use is unresolved. Keep it low, clear of the blue fascia.
        for (const x of [116.28, 128.42])
          ridge(x, 280.54 - (x - 123.22) * 0.069, -0.069, b.h, 11.62, 3.15, 1);
        const coping = F(123.52, 283.89, -0.07);
        for (const d of [-6.74, 6.74]) coping.box(0, 9.71, d, 37.85, 0.12, 0.27, '#527890');
        break;
      }
    }
  }

  const built = {
    ynInfo() {
      // The north block and the adjoining west wing share a pale roof
      // edge in the overhead view. Interior bays follow the Yan'nan court;
      // no reliable isolated street elevation is available for either.
      const north = F(-61, 70, pi),
        west = F(-74, 60, -pi / 2);
      for (const [f, w, n] of [
        [north, 26, 6],
        [west, 20, 5],
      ]) {
        face(f, 0, 9.62, w, 18.7, 0.59, 12, n, 6, '#aba396');
        f.box(0, 19.34, 0.34, w + 0.69, 0.33, 1.26, '#c2beaf');
        for (let j = 0; j < n; j++) {
          const x = w * ((j + 0.5) / n - 0.5);
          for (let i = 0; i < 4; i++) {
            light(f, x - 0.4, 5.94 + i * 3.7, 0.68, 2.12, 2.37, 2);
            f.box(x + 1.17, 5.94 + i * 3.7, 0.72, 0.64, 2.73, 0.39, '#92533d');
          }
        }
        glazed(f, 0, 1.96, w - 0.98, 3.51, n * 2, 1, 0.75);
        f.box(0, 3.85, 0.53, w + 0.3, 0.39, 1.55, '#bbb4a5');
      }
    },
    ynInfo2() {
      // Service counter and paired shaded openings fit in the western
      // wall, clear of the dormitory hand-off points on the east.
      const west = F(-74, 30.5, -pi / 2);
      face(west, 0, 7.51, 39, 14.92, 0.59, 12, 12, 5, '#a79f93');
      for (let i = -4; i <= 4; i++) {
        const x = i * 4.24;
        for (let j = 0; j < 3; j++) {
          light(west, x - 0.29, 5.83 + 3.58 * j, 0.7, 2.76, 2.21, 2);
          west.box(x + 1.56, 5.83 + 3.58 * j, 0.71, 0.46, 2.59, 0.32, '#884b38');
        }
        if (i !== -3) light(west, x, 2.09, 0.74, 2.83, 2.15, 2);
      }
      entry(west, -12.72, 3.75, 1.94, steel, 3.41);
      west.box(0, 3.88, 0.43, 39.72, 0.35, 1.51, '#c2b6a5');
      west.box(0, 15.35, 0.36, 39.59, 0.29, 1.25, '#c5bfad');
      const end = F(-65.5, 11, 0);
      face(end, 0, 7.56, 17.39, 14.93, 0.62, 12, 5, 5, '#a79f93');
      for (const x of [-5.36, 0, 5.36]) light(end, x, 7.81, 0.75, 1.42, 11.31);
    },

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
      // Both gable ends and fascia are visible from the north access road.
      // Keep the long window band and dark coping continuous around corners.
      for (const end of [F(103.92, 285.26, -pi / 2 - 0.021), F(142.81, 282.47, pi / 2 - 0.063)]) {
        face(end, 0, 4.73, 14.54, 9.14, 0.54, 4, 5, 3);
        for (const x of [-3.36, 3.36]) {
          screened(end, x, 4.11, false);
          screened(end, x, 5.16, true);
        }
        end.box(0, 9.69, 0.33, 15.25, 0.12, 1.57, '#7896ac');
        end.box(0, 9.42, 0.33, 15.19, 0.42, 1.43, '#416784');
        for (const x of [-6.34, 6.34]) end.box(x, 4.64, 0.74, 0.13, 9.28, 0.15, '#98a4ae');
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
      // The narrow street-side return only has room for a shallow
      // entrance. Keep the kerb clear of free-standing canopy posts.
      const vestibule = F(-427.19, 115.02, -0.021);
      glazed(vestibule, 0, 1.49, 4.35, 2.98, 4, 1, 0.12);
      vestibule.box(0, 3.11, 0.51, 5.12, 0.23, 1.04, '#8e8271');
      vestibule.box(0, 2.97, 0.91, 5.09, 0.08, 0.16, steel);
      const rear = F(-424.68, 136.2, pi - 0.023);
      // Three small marks on an otherwise plain roof. Their exact use is
      // unknown. Avoid the previous pair of tall mechanical penthouses.
      for (const [x, d] of [
        [-10.9, 5.4],
        [-9.08, 5.4],
        [11.38, 3.66],
      ]) {
        rear.box(x, 7.02, -d, 1.24, 0.46, 1.09, metal);
        rear.box(x, 7.28, -d, 1.39, 0.12, 1.21, steel);
      }
      const wing = F(-436.59, 124.26, -0.023);
      face(wing, 0, 3.36, 12.12, 6.66, 0.56, 4, 4, 2);
      for (const x of [-3.8, 0, 3.8]) light(wing, x, 4.57, 0.68, 2.56, 2.23, 2);
      const work = F(-424.65, 129.82, -0.023);
      work.box(0, 6.92, 0, 35.17, 0.22, 11.79, '#817f76');
      for (let i = -12; i <= 12; i++) work.box(i * 1.38, 7.04, 0, 0.066, 0.057, 11.76, '#958e84');
      // World Imagery shows a narrow projection at the south edge.
      // Carry the shallow roof across the neck and cap the white lintel.
      const stem = F(-427.23, 120.54, -0.023);
      stem.box(0, 6.89, 0, 6.73, 0.23, 7.54, '#817f76');
      stem.box(0, 6.89, 4.22, 12.18, 0.23, 2.89, '#b1afa2');
      stem.box(0, 6.82, 5.69, 12.32, 0.43, 0.23, '#e1ded4');
      for (const side of [-1, 1]) stem.box(side * 3.28, 7.06, 0, 0.13, 0.16, 7.48, silver);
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
      street.sign(10.83, 3.68, 1.653, 8.61, 0.59, '西 点', '#f5dda0', '#5a3628');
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
      // The 2021 photograph taken from the second-floor platform looks
      // west between both dining buildings. Its north wall is mostly
      // solid brick, with fine horizontal openings and a recessed base.
      const inside = F(71.83, 209.85, -0.0194);
      face(inside, 0, 14.86, 47.36, 12.44, 1.28, 4, 14, 4);
      for (const y of [12.81, 16.89]) {
        light(inside, -8.9, y, 1.37, 25.72, 0.87, 13);
        light(inside, 14.18, y, 1.37, 14.51, 0.87, 8);
      }
      // The western end seen opposite the raised glass bay has an
      // open lower walk, exposed columns and a deep upper overhang.
      walk(inside, -16.25, 4.38, 14.2, 2.65, -10.78, 1.48);
      walk(inside, 7.1, 4.38, 32.5, 2.65, -3.33, 6.72);
      walk(inside, 0, 8.61, 46.7, 2.65, -3.33, 6.72);
      for (const x of [-22.91, -15.03, -7.15, 0.69, 8.23, 15.64, 22.84])
        inside.box(x, 4.09, 2.21, 0.54, 8.19, 0.53, '#958e86');
      face(inside, -14.98, 18.84, 16.92, 4.17, 3.18, 4, 5, 2);
      light(inside, -14.98, 18.86, 3.29, 12.34, 2.57, 6);
      inside.box(-14.98, 16.66, 1.54, 17.29, 0.29, 3.57, '#b6aea1');
      inside.box(-14.98, 21.09, 1.58, 17.29, 0.32, 3.63, cream);
      inside.box(0, 21.23, 0.73, 47.61, 0.18, 1.78, '#704737');
      for (const [x, w] of [
        [-14.87, 13.95],
        [9.82, 17.27],
      ]) {
        glazed(inside, x, 2.1, w, 4.02, 5);
        glazed(inside, x, 6.44, w, 3.9, 5);
      }
      for (const y of [6.59, 10.77]) {
        glazed(inside, -3.33, y, 6.17, 3.75, 3, 1, 1.48);
        inside.box(-3.33, y - 1.94, 0.84, 6.59, 0.22, 1.82, steel);
      }
      entry(inside, 10.1, 8.55, 2.92, steel, 3.85);
      // The north-west block ends at a glazed projecting corner
      // in both built views (7_31 and 7_33). In projection this sits
      // ABOVE the open colonnade, beside the office bridge.
      const bay = F(89.7, 209.45, -0.0194);
      for (const h of [12.7, 16.8]) {
        bay.box(0.91, h, 1.94, 13.73, 0.43, 4.54, '#c1b8a9');
        bay.box(0.91, h, 4.19, 13.84, 0.56, 0.18, cream);
      }
      glazed(bay, 0.91, 14.74, 13.36, 3.84, 6, 1, 4.08);
      for (const [x, direction] of [[-5.8, -1], [7.62, 1]]) {
        const jamb = F(89.7 + x, 207.36 - x * 0.0194, direction * pi / 2 - 0.0194);
        panel(jamb, 0, 14.75, 0.045, 3.98, 3.84, 1, 2);
        jamb.box(0, 14.75, 0.086, 0.105, 3.84, 0.15, steel);
      }
      for (const x of [-5.46, 6.42]) bay.box(x, 6.31, 3.52, 0.63, 12.62, 0.71, '#a49d91');
      for (let i = 0; i <= 8; i++) bay.box(-5.85 + i * 1.68, 17.52, 4, 0.061, 1.15, 0.071, steel);
      for (const h of [17.34, 17.7, 18.07]) bay.box(0.86, h, 4, 13.54, 0.054, 0.07, steel);
      // At the other end of this walk the stair in the night view
      // runs parallel to the shopfront. Keep the window band unobstructed.
      streetStair(inside, -19.63, 1, 3.87, 2.43, 0, 4.585, 1.12);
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
      // The east elevation in the official views is articulated by two
      // projecting brick ends with a recessed centre, not a full-height
      // grille. Keep the doors in academic.js at the setback.
      const east = F(162.01, 224.36, pi / 2 + 0.021);
      glazed(east, 0, 1.98, 34.74, 3.89, 12, 1, 0.61);
      face(east, 0, 11.73, 34.72, 15.82, 0.56, 4, 10, 5);
      for (const s of [-1, 1]) {
        const x = s * 12.73;
        face(east, x, 11.82, 9.17, 15.91, 1.87, 4, 3, 5);
        for (let j = 0; j < 4; j++) {
          const h = 6.03 + j * 3.71;
          light(east, x - 1.95, h, 1.99, 2.28, 2.42, 2);
          light(east, x + 1.95, h, 1.99, 2.28, 2.42, 2);
          if (j !== 3) light(east, 0, h, 0.73, 15.13, 2.41, 10);
        }
        east.box(x, 19.77, 0.89, 9.43, 0.17, 2.16, '#694635');
        east.box(x, 3.91, 0.85, 9.45, 0.25, 2.11, cream);
      }
      light(east, 0, 17.04, 0.76, 15.1, 2.54, 10);
      for (const y of [7.81, 11.52, 15.23]) east.box(0, y, 0.89, 16.28, 0.17, 2.1, cream);
      // The two-storey south return in the office plan steps out
      // beside (not across) the bridge. The upper floors remain back.
      const court = F(136.54, 206.72, 0.007);
      face(court, 12.63, 4.92, 10.29, 9.84, 3.28, 4, 4, 3);
      for (const y of [2.27, 6.8]) glazed(court, 12.55, y, 7.91, 3.61, 5, 1, 3.4);
      for (const y of [4.38, 9.88]) court.box(12.63, y, 1.87, 10.71, 0.34, 3.97, cream);
      for (const side of [-1, 1]) {
        court.box(12.63 + side * 4.61, 10.28, 1.62, 0.26, 0.6, 3.5, brick);
      }
      court.box(12.63, 10.28, 3.32, 9.48, 0.6, 0.24, brick);
      // Balcony thresholds open onto the existing bridge rather than a
      // blank spandrel. The bridge abuts the wall below these doors.
      glazed(court, -5.34, 6.31, 4.81, 3.47, 2, 1, 1.4);
      court.box(-5.34, 4.48, 0.94, 5.02, 0.25, 1.93, steel);
      // Recessed glazed centre framed by the projecting brick ends,
      // with one continuous landing along the south side of the office.
      walk(court, -3.09, 4.38, 21.14, 2.27, -5.34, 5.12);
      glazed(court, 2.26, 6.4, 7.13, 3.48, 4, 1, 1.17);
      for (const x of [-10.54, 5.96]) {
        const w = x < 0 ? 6.35 : 15.88;
        for (const y of [10.03, 13.79, 17.29]) {
          light(court, x, y, 0.89, w, 2.67, x < 0 ? 4 : 9);
          court.box(x, y - 1.46, 0.71, w + 0.27, 0.2, 1.95, '#ae9e91');
        }
      }
      face(court, -2.74, 13.62, 2.47, 10.86, 1.46, 4, 1, 4);
      for (const x of [-19.81, 19.81]) {
        face(court, x, 11.56, 11.77, 14.86, 0.67, 4, 4, 5);
        for (let i = 0; i < 4; i++) light(court, x, 6.11 + i * 3.73, 0.78, 9.38, 2.39, 6);
        court.box(x, 4.31, 0.76, 11.98, 0.34, 1.96, '#c4b8a9');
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
            face(
              wall,
              s * w * 0.438,
              h + 2.03,
              w * 0.121,
              3.74,
              1.643,
              5,
              Math.ceil(w * 0.042),
              1,
              '#724132',
            );
            light(wall, s * w * 0.25, h + 1.88, 1.66, w * 0.29, 2.69, Math.ceil(w * 0.17));
          }
        }
      }
      const f = F(79.42, 166.6, pi / 2 - 0.0032);
      glazed(f, 0, 2.14, 54.82, 3.94, 18);
      // The view across the inner street shows a broad landing, a
      // recessed level on piers and a much more solid upper brick band.
      for (const x of [-18.81, -4.89, 9.54, 22.57]) {
        const width = x > 19 ? 8.79 : 12.82;
        glazed(f, x, 6.53, width, 3.81, Math.ceil(width / 3), 1, 0.89);
        face(f, x, 10.74, width, 3.87, 1.06, 4, Math.ceil(width / 3.2), 2);
        for (const s of [-1, 1]) light(f, x + s * width * 0.24, 10.73, 1.18, 2.45, 2.73, 2);
      }
      face(f, 0, 14.86, 55.62, 3.94, 3.22, 4, 19, 2);
      face(f, 0, 19.05, 55.62, 3.87, 1.1, 5, 19, 2);
      for (const [x, w] of [
        [-24.25, 3.13],
        [-14.57, 5.58],
        [-4.08, 4.08],
        [6.34, 5.09],
        [13.76, 2.31],
        [24.75, 1.96],
      ]) {
        light(f, x, 14.87, 3.35, w, 3.56, Math.ceil(w / 1.46));
        light(f, x, 19.02, 1.21, w * 0.76, 2.78, Math.ceil(w / 1.96));
      }
      for (const x of [-26.79, -18.29, -7.45, 0.63, 7.21, 15.01, 21.13, 27.04])
        f.box(x, 8.54, 2.61, 0.54, 8.27, 0.66, '#b8aea1');
      // Image 7_31 looks north along this face. The foot of the
      // stair is ON the broad first deck, not at street grade. It
      // rises towards the south with daylight under both runs.
      walk(f, 0, 4.38, 55.62, 6.95, 10.91, 6.06);
      glazed(f, -9.83, 2.02, 35.42, 3.94, 15, 1, 6.74);
      const returnWall = F(82.88, 138.84, -0.0032);
      glazed(returnWall, 0, 2, 6.82, 3.93, 3, 1, 0.32);
      // The balcony has separate breaks at the landing and the bridge.
      walk(f, -21.37, 8.61, 12.88, 2.87, -19.23, 1.39);
      walk(f, 6.44, 8.61, 42.74, 2.87, 10.91, 6.06);
      streetStair(f, -10.38, -1, 4.01, 2.28, 4.585, 8.815, 1.1);
      for (const x of [-15.7, -18.1, -7.9, -4.8]) {
        f.box(x, 4.82, 6.54, 1.96, 0.47, 0.49, '#674736');
        f.box(x, 5.12, 6.54, 1.91, 0.24, 0.43, '#606e39');
      }
      walk(f, 0, 16.71, 55.62, 3.26);
      f.box(0, 12.75, 1.63, 55.92, 0.47, 3.41, cream);
      f.box(0, 21.07, 0.63, 55.92, 0.31, 1.61, cream);
      // The east door is flush with the glazed base of this terrace.
      for (const x of [-11.45, -9.55]) {
        f.box(x, 1.43, 6.86, 0.105, 2.86, 0.13, steel);
        f.box(x + Math.sign(-10.5 - x) * 0.72, 1.28, 6.94, 0.045, 0.77, 0.08, silver);
      }
      f.box(-10.5, 2.85, 6.86, 2.03, 0.09, 0.15, silver);
      const court = F(62.56, 195.07, pi - 0.0032);
      // West-facing view from the inner street (Faranten, 2021):
      // a projecting glazed corner with metal fascia and rail below it.
      glazed(court, 0, 4.38, 33.98, 8.63, 12, 2, 0.71);
      face(court, 0, 14.87, 34.03, 12.21, 1.23, 4, 11, 4);
      for (const y of [10.68, 14.95, 19.09])
        for (const [x, w] of [
          [-12.61, 4.97],
          [1.11, 3.44],
          [11.94, 5.38],
        ])
          light(court, x, y, 1.34, w, 2.92, Math.ceil(w / 1.56));
      for (const x of [-16.11, -9.85, -2.16, 5.21, 14.69])
        court.box(x, 4.31, 1.86, 0.44, 8.62, 0.48, '#a39c92');
      for (const y of [4.38, 8.61]) {
        walk(court, 0, y, 33.98, 2.51, -5.92, 6.68);
        glazed(court, -5.92, y + 2.05, 5.93, 3.63, 3, 1, 1.57);
      }
      glazed(court, 10.83, 14.88, 11.67, 3.47, 4, 1, 3.85);
      for (const [x, sense] of [
        [45.89, -1],
        [57.56, 1],
      ]) {
        const sideBay = F(x, 197.66, (sense * pi) / 2 - 0.0032);
        panel(sideBay, 0, 14.88, 0.032, 2.51, 3.39, 0);
        sideBay.box(0, 14.88, 0.082, 0.091, 3.46, 0.13, steel);
      }
      for (const y of [12.91, 16.79]) court.box(10.83, y, 1.98, 11.97, 0.49, 4, '#b8b0a3');
      face(court, 10.83, 17.52, 11.82, 1.17, 3.84, 4, 4, 1);
      court.box(10.83, 18.15, 1.89, 11.91, 0.13, 3.99, '#765748');
      for (const y of [6.52, 10.7]) glazed(f, 10.91, y, 5.51, 3.76, 3, 1, 1.45);
      const side = F(45.46, 166.9, -pi / 2 - 0.0032);
      glazed(side, 0, 2.07, 54.1, 3.95, 17);
      for (const x of [-24.71, -16.41, -8.12, 0, 8.12, 16.41, 24.71])
        side.box(x, 2.13, 1.12, 0.46, 4.26, 0.49, metal);
    },
    685054788() {
      gallery(131.2, 199.29, pi / 2, 15.48, 4.9);
      coveredStair();
      // Viewed from the Hongyan / Maizi intersection, the long silver
      // volume sits on the south and a charcoal hall faces east. The red
      // hall in the admissions photograph faces the *interior* crossing.
      const south = F(125.68, 135.22, -0.0061),
        east = F(167.19, 160.87, pi / 2 - 0.0061);
      const west = F(103.03, 163.68, -pi / 2 - 0.0061),
        north = F(124, 191.88, pi - 0.0061);
      const returnEast = F(157.82, 139.78, -0.0061),
        returnNorth = F(156.02, 181.96, pi - 0.0061);
      const alloy = '#b5b7b9',
        charcoal = '#39363a',
        clay = '#b77559';
      // Separate plate joints make the panel spacing independent of texture
      // sampling. The return and soffit are actual faces at oblique angles.
      function hall(f, x, w, lo, hi, d, tint, slots = 0) {
        const h = hi - lo,
          y = (lo + hi) / 2,
          cols = Math.ceil(w / 2.18),
          rows = Math.ceil(h / 1.57);
        const seam = tint === alloy ? '#999ca0' : tint === clay ? '#8e533e' : '#28262b';
        f.box(x, y, (d - 0.02) / 2, w, h, d + 0.02, tint);
        for (let j = 1; j < rows; j++) f.box(x, lo + (j * h) / rows, d + 0.004, w, 0.029, 0.022, seam);
        for (let j = 1; j < cols; j++) f.box(x + w * (j / cols - 0.5), y, d + 0.004, 0.03, h, 0.021, seam);
        f.box(x, hi + 0.036, d / 2, w + 0.12, 0.085, d + 0.17, seam);
        f.box(x, lo - 0.075, d / 2, w + 0.05, 0.15, d + 0.07, '#d1cfc7');
        for (let i = 0; i < slots; i++) {
          // BUPT VI drawing 1040 and the two built photographs in §4.3
          // share a level head. The first slots have higher sills.
          const pitch = tint === alloy ? 2.18 : 2.54;
          const pos = x + (i - (slots - 1) / 2) * pitch + (tint === alloy ? 0 : 1.21);
          const top = hi - (tint === alloy ? 2.19 : 2.81);
          const height = Math.min(6.72, 2.92 + i * 0.97),
            cy = top - height / 2;
          f.box(pos, cy, d + 0.04, 0.73, height, 0.12, '#2d343a');
          panel(f, pos, cy, d + 0.109, 0.56, height - 0.15, 13);
          for (const side of [-1, 1]) f.box(pos + side * 0.36, cy, d + 0.15, 0.074, height + 0.1, 0.33, tint);
          f.box(pos, top - height, d + 0.14, 0.77, 0.105, 0.34, tint);
        }
      }
      // The entrance portal is at local -9.58. Retain its full clear
      // opening. The hanging halls sit on a two-storey glazed base.
      glazed(south, 3.05, 4.24, 39.43, 8.39, 13, 2, 0.82);
      for (const h of [4.38, 8.52]) south.box(0, h, 0.68, 45.76, 0.28, 1.75, steel);
      hall(south, -15.27, 15.03, 8.74, 18.68, 2.39, charcoal);
      // The lettering sits on the left brick pier, below a pair of
      // horizontally separated lights. Keep clear of the portal at -9.58.
      face(south, -19.73, 4.27, 6.09, 8.54, 1.53, 4, 2, 3);
      face(west, 22.54, 4.27, 11.32, 8.54, 1.51, 4, 4, 3);
      south.box(-22.91, 4.26, 0.77, 1.27, 8.52, 1.55, brick);
      south.sign(-19.72, 7.41, 1.595, 5.87, 1.02, '学生活动中心', '#ede6da', 'rgba(0,0,0,0)');
      for (const x of [-19.87, -18.15]) light(south, x, 4.57, 1.64, 0.88, 2.44);
      for (const x of [18.83, 21.25, 23.67, 26.09]) light(west, x, 4.57, 1.64, 0.88, 2.44);
      light(south, -20.21, 12.12, 2.49, 3.09, 0.73, 2);
      light(south, -12.92, 12.12, 2.49, 8.11, 0.73, 5);
      south.box(-23.86, 13.71, 1.21, 2.18, 9.94, 2.38, charcoal);
      south.box(-23.86, 8.66, 1.21, 2.18, 0.16, 2.38, cream);
      for (let i = 0; i < 9; i++) south.box(-23.38 + i * 1.76, 8.57, 1.97, 0.13, 0.047, 0.13, steel);
      hall(south, 6.98, 29.15, 8.8, 20.29, 3.32, alloy, 9);
      hall(south, 22.17, 1.28, 8.8, 18.15, 2.1, charcoal);
      // Stagger the south-east return above a lower brick plinth.
      hall(returnEast, 0, 18.64, 8.41, 19.16, 2.36, charcoal);
      hall(east, -2.82, 36.82, 8.41, 19.16, 2.57, charcoal);
      hall(east, 18.28, 5.16, 8.35, 18.18, 1.69, alloy);
      for (const [f, x, w] of [
        [returnEast, 0, 18.53],
        [east, -12.51, 17.18],
      ]) {
        face(f, x, 4.23, w, 8.37, 1.67, 4, Math.ceil(w / 3.4), 3);
        f.box(x, 8.36, 0.91, w + 0.12, 0.18, 1.96, '#714b3f');
      }
      // The opposite end is a red return with staggered horizontal
      // lights above a recessed ground floor (VI 1076, 1040).
      for (const [x, h, width] of [
        [-6.8, 5.15, 3.61],
        [-3.0, 6.36, 1.98],
        [-0.97, 5.15, 4.93],
        [3.35, 5.15, 2.26],
        [6.17, 6.36, 2.82],
        [7.11, 5.15, 2.05],
      ])
        light(returnEast, x, h, 1.78, width, 0.51, Math.ceil(width / 1.83));
      glazed(returnEast, -0.34, 1.35, 16.98, 2.58, 7, 1, 1.76);
      returnEast.box(-0.34, 2.82, 1.76, 17.42, 0.19, 0.56, '#653a2d');
      for (const [x, h] of [
        [-18.53, 5.62],
        [-13.19, 4.31],
        [-8.71, 5.62],
      ])
        light(east, x, h, 1.82, 3.53, 0.54, 2);
      glazed(east, 8.71, 4.22, 24.91, 8.17, 9, 2, 1.21);
      for (const x of [15.16, 17.79, 19.53]) light(east, x, 11.84, 1.76, 1.18, 1.27);
      hall(returnNorth, 0, 22.48, 8.4, 19.15, 1.8, charcoal);
      glazed(returnNorth, 0, 4.05, 22.48, 7.96, 8, 2, 0.7);
      hall(west, -17.11, 22.82, 8.85, 20.38, 2.53, clay);
      hall(west, 15.29, 25.78, 8.73, 18.61, 2.24, charcoal);
      for (const [x, w] of [
        [5.43, 4.3],
        [11.62, 4.7],
        [22.38, 8.78],
      ])
        light(west, x, 12.17, 2.33, w, 0.67, Math.ceil(w / 2));
      glazed(west, -5.71, 4.39, 45.27, 8.6, 15, 2, 0.73);
      glazed(west, -1.65, 13.4, 8.07, 9.14, 3, 2, 0.97);
      // Wrap the north-west hall around its glazed corner and visually
      // connect the two raised bridge doors with the lower shopfronts.
      hall(north, 5.04, 35.77, 8.85, 20.38, 1.96, clay, 6);
      // Projecting two-storey glass bay facing the office across the
      // bridge. Return the glazing along both exposed flanks.
      glazed(north, -8.24, 14.37, 4.12, 8.95, 2, 2, 3.51);
      for (const [u, dir] of [
        [130.18, -1],
        [134.3, 1],
      ]) {
        const jamb = F(u, 194.58, (dir * pi) / 2 - 0.0061);
        panel(jamb, 0, 14.37, 0.034, 1.53, 8.95, 1, 1, 2);
      }
      for (const y of [9.87, 14.34, 18.87]) north.box(-8.24, y, 2.83, 4.34, 0.16, 1.83, steel);
      hall(north, -16.95, 7.92, 8.83, 18.18, 1.42, charcoal);
      glazed(north, 0, 4.38, 41.7, 8.61, 14, 2, 0.74);
      for (const [f, w, x] of [
        [west, 56.66, -13.88],
        [north, 41.61, -7.2],
      ]) {
        f.box(0, 8.69, 0.65, w, 0.26, 1.42, cream);
        f.box(0, 4.46, 0.61, w, 0.27, 1.37, '#53626b');
        glazed(f, x, 6.4, 4.79, 3.61, 2, 1, 0.94);
        for (const s of [-1, 1]) f.box(x + s * 1.08, 5.93, 1.09, 0.063, 0.89, 0.057, cream);
      }
      // The brick circulation shaft in photo 7_32 rises beside the
      // north bridge. A recessed, dark hinge separates it from the copper
      // cladding. The shaft face must not intrude on the deck.
      const stairCore = F(141.32, 192.06, pi - 0.0061);
      face(stairCore, 0, 10.31, 5.18, 20.62, 2.34, 4, 2, 6);
      stairCore.box(0, 20.76, -2.38, 5.42, 0.29, 9.61, '#9d8674');
      stairCore.box(0, 19.36, -3.65, 5.13, 2.65, 7.4, brick);
      glazed(stairCore, 3.52, 10.28, 1.83, 19.99, 1, 5, 2.03);
      for (const y of [4.58, 8.78]) {
        stairCore.box(0, y, 3.06, 5.71, 0.24, 1.51, '#b3a998');
        stairCore.box(0, y - 0.15, 3.77, 5.84, 0.11, 0.18, steel);
      }
      // The narrow north return between the two roof plates is stepped.
      const elbow = F(144.76, 186.85, pi / 2 - 0.0061);
      hall(elbow, 0, 9.71, 8.85, 18.15, 1.27, charcoal);
      glazed(elbow, 0, 4.37, 9.68, 8.47, 4, 2, 0.66);
    },
  };

  // The published perspective rounds the outside lip at the forecourt
  // and returns it through the gap between the two roofs. Re-use the
  // same outline and depth as roofscape.js to keep the roof watertight.
  function roundEave() {
    const lip = towers.find((m) => m.name === '综合体育馆 · 白色连檐');
    const original = lip?.geometry,
      params = original?.parameters;
    if (!params?.shapes?.getPoints) return;
    const loop = params.shapes.getPoints();
    if (loop[loop.length - 1].equals(loop[0])) loop.pop();
    const start = loop[0].clone().lerp(loop[1], 0.5);
    const curve = new T.Shape();
    curve.moveTo(start.x, start.y);
    for (let j = 1; j <= loop.length; j++) {
      const p = loop[j % loop.length];
      const toward = (q) => {
        const distance = p.distanceTo(q);
        return p.clone().lerp(q, Math.min(0.46, (p.y < 220 ? 4.7 : 2.1) / distance));
      };
      const a = toward(loop[j - 1]),
        b = toward(loop[(j + 1) % loop.length]);
      curve.lineTo(a.x, a.y);
      curve.quadraticCurveTo(p.x, p.y, b.x, b.y);
    }
    curve.closePath();
    lip.geometry = new T.ExtrudeGeometry(curve, { ...params.options, curveSegments: 5 });
    original.dispose();
  }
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
      // Return the pair of glazing strips below the white slab edges.
      const run = west ? 49 : 55;
      for (const y of [5.97, 10.11]) {
        const x = west ? 10.36 : -13.14;
        light(f, x, y, 1.09, run * 0.46, 2.75, Math.round(run / 4));
        f.box(x, y + 1.41, 1.41, run * 0.47, 0.16, 0.94, '#94958e');
      }
      // Southwest planning view: the two parallel bands turn onto the
      // short ends and the north elevations. Leave their lower bays dark.
      const u = west ? -366.5 : -295.5, v = west ? 355 : 353.5;
      const half = west ? 11 : 9.5;
      for (const [skin, width] of [
        [F(u, v + half, pi), run],
        [F(u - run / 2, v, -pi / 2), half * 2],
        [F(u + run / 2, v, pi / 2), half * 2],
      ]) {
        for (const h of [5.97, 9.97]) {
          light(skin, 0, h, 0.91, width - 1.12, 2.85, Math.round(width / 2.22));
          skin.box(0, h + 1.9, 0.39, width + 1.97, 0.59, 1.85, '#dad8cf');
          skin.box(0, h + 1.54, 1.26, width + 1.86, 0.11, 0.19, steel);
        }
      }
      return;
    }
    roundEave();
    const main = F(-363.5, 199);
    // The competition hall has a deep continuous podium, with glass
    // set back behind bronze fins. The brick end is wider on the west.
    glazed(main, 0, 2.06, 62.43, 3.87, 21, 1, 1.14);
    main.box(0, 4.33, 1.36, 64.97, 0.52, 3.52, '#c5c2ba');
    main.box(0, 4.59, 2.97, 64.95, 0.17, 0.48, '#e4e2dc');
    face(main, -21.26, 11.83, 22.53, 14.53, 1.21, 5, 7, 5);
    face(main, 30.08, 11.83, 4.91, 14.53, 1.21, 5, 2, 5);
    glazed(main, 8.74, 11.87, 37.58, 14.29, 15, 3, 1.08);
    for (let j = 0; j < 39; j++) {
      const x = -10.04 + j * 0.99;
      main.box(x, 11.89, 1.66, 0.21, 14.24, 1.11, '#87513e', 0.12);
      main.box(x - 0.03, 11.89, 2.24, 0.25, 14.24, 0.063, '#a06c50', 0.12);
    }
    for (const x of [-28, -21, -14, -7, 0, 7, 14, 21, 28])
      main.box(x, 2.02, 2.31, 0.51, 4.04, 0.57, '#aca697');
    for (const h of [5.32, 17.84]) main.box(8.74, h, 1.61, 37.99, 0.17, 1.18, '#6d4840');
    // The procession begins in the recessed space between the two halls.
    const passage = F(-318, 217);
    // The procession arrives at the 4.58 m podium, not under the stair.
    for (const x of [-3.57, -1.79, 0, 1.79, 3.57]) passage.box(x, 6.12, 1.46, 0.117, 3.08, 0.22, steel);
    passage.box(0, 7.64, 1.61, 7.51, 0.19, 0.42, cream);
    passage.box(0, 8.17, 2.14, 8.4, 0.35, 2.26, cream);
    glazed(passage, 0, 11.84, 9.87, 14.34, 4, 4, 1.28);
    for (const [u, v, yaw, w] of [
      [-327, 208, Math.atan2(18, 8), 19.68],
      [-308.5, 211, Math.atan2(-12, 9), 15],
    ]) {
      const f = F(u, v, yaw);
      glazed(f, 0, 2.12, w, 4.17, 6, 1, 1.07);
      f.box(0, 4.44, 1.08, w + 0.56, 0.49, 2.55, cream);
    }
    // The podium turns inward at the central notch. Close the gap
    // between the raised entrance and the glazed return of each hall.
    const apron = F(-318.1, 199.03);
    for (const side of [-1, 1]) {
      const x = side * 4.81;
      apron.box(x, 4.38, -13.87, 0.84, 0.4, 7.51, '#b8b2a4');
      for (let j = 0; j <= 5; j++)
        apron.box(x, 5.09, -10.34 - j * 1.37, 0.07, 1.06, 0.08, steel);
      for (const h of [4.83, 5.21, 5.61]) apron.box(x, h, -13.75, 0.071, 0.07, 6.96, steel);
      rod(apron, [side * 5.36, 5.54, 0.23], [side * 5.36, 1.09, 10.91], 0.069);
    }
    const east = F(-286.61, 205);
    // A projecting terrace and side stairs share the central podium.
    // The earlier 21 m-wide frontal staircase obscured this terrace.
    glazed(east, 0, 11.79, 33.18, 14.41, 12, 3, 1.06);
    for (const y of [5.12, 8.94, 13.29, 17.68]) east.box(0, y, 1.17, 35.11, 0.68, 1.73, '#704638');
    for (let j = -14; j <= 14; j++) east.box(j * 1.19, 11.84, 1.47, 0.19, 14.46, 0.89, '#995c41');
    east.box(-2.28, 2.13, 6.36, 30.64, 4.26, 12.74, '#9d9890');
    east.box(-2.28, 4.42, 6.36, 31.11, 0.32, 13.24, '#d0cdc3');
    glazed(east, -2.27, 2.09, 29.37, 3.84, 12, 1, 12.77);
    for (const x of [-12.71, 6.39]) {
      east.box(x, 4.83, 8.15, 4.47, 0.5, 4.65, '#bdb9af');
      east.box(x, 5.13, 8.15, 4.22, 0.21, 4.44, '#717842');
    }
    for (let j = 0; j <= 16; j++) east.box(-17.64 + 1.93 * j, 5.12, 12.61, 0.071, 1.09, 0.071, steel);
    for (const y of [4.84, 5.19, 5.64]) east.box(-2.19, y, 12.61, 30.95, 0.063, 0.083, steel);
    for (let k = 0; k < 26; k++) {
      const h = (4.58 * (26 - k)) / 26;
      east.box(15.44, h / 2, 3.68 + k * 0.35, 4.49, h, 0.36, '#bdb9b1');
      for (const x of [13.28, 17.6])
        if (k % 5 === 0) east.box(x, h + 0.51, 3.68 + k * 0.35, 0.073, 1.08, 0.077, steel);
    }
    east.box(15.44, 2.29, 1.78, 4.49, 4.58, 3.6, '#bdb9b1');
    for (const x of [13.28, 17.6]) rod(east, [x, 5.6, 3.68], [x, 1.03, 12.78], 0.072);
  }
  // Named perspectives and phase-three aerial published by BUPT /
  // Future Science City on 2025-12-23 (see shahe_service_survey.md).
  // Preserve the unfinished steelwork where the future facade is unknown.
  function dormBands(b, f, north) {
    const side = F(18, north ? 550 : 484.5, pi / 2);
    const clay = '#ac5640',
      white = '#d8d6d1';
    const height = b.h;
    // On the east ends a red stair core separates the corner windows
    // from a vertical glazed strip. The south wing is less complete.
    face(side, 0, height / 2, 12.36, height, 1.34, 7, 4, height / 4, clay);
    panel(side, north ? -3.26 : 3.26, height / 2, 1.41, 3.12, height - 0.31, 1, 1, height / 4);
    const court = north ? f : F(-34.5, 497, pi);
    const left = north ? -43.5 : -43.68,
      right = north ? 31.15 : 44.13;
    const span = right - left,
      middle = (left + right) / 2;
    const split = north ? -6.8 : -10.8;
    for (let j = 1; j < height / 4; j++) {
      const y = j * 4 + 0.67;
      if (north) {
        panel(side, 2.42, y + 1.14, 1.43, 5.44, 2.13, 1);
        side.box(2.44, y, 1.59, 5.74, 0.11, 0.83, '#864330');
      }
      // The white fascia changes level across its span, continuing
      // round the short return visible from the common courtyard.
      const shift = j % 3 === 0 ? 0.47 : 0;
      const front = north ? 2.13 : 1.41;
      if (!north) panel(court, middle, y + 1.49, 1.32, span, 3.66, 1, 16);
      else panel(court, 12.79, y + 1.49, 1.09, 36.72, 3.66, 1, 7);
      for (const [a, c, delta] of [
        [left, split, 0],
        [split, right, shift],
      ])
        court.box((a + c) / 2, y + delta, front - 0.26, c - a + 0.03, 1.19, 0.91, white);
      side.box(north ? -9.17 : 9.47, y + shift, 1.01, north ? 6.09 : 6.63, 1.19, 1.62, white);
    }
    // The outer stair core rises through the roof edge. Glazing
    // returns along the end behind the white balcony lips.
    for (let j = 1; j < height / 4; j++) {
      const level = 4 * j + 2.07;
      panel(side, north ? -9.16 : 9.47, level, 1.13, 5.89, 2.63, 1, 3);
      for (const dx of [-1.05, 1.05])
        side.box((north ? -9.16 : 9.47) + dx, level, 1.23, 0.085, 2.66, 0.17, steel);
    }
    side.box(0, height + 0.67, -2.79, 12.4, 1.38, 8.23, clay);
    side.box(0, height + 1.39, -2.77, 12.61, 0.15, 8.51, '#b8b1a8');
    court.box(middle, height - 0.32, 1.31, span, 0.85, 1.47, white);
    court.box(middle, 3.86, 1.74, span + 0.48, 0.52, 2.07, clay);
    for (let j = 0; j <= 11; j++) {
      const x = left + (j * span) / 11;
      if (north && (Math.abs(x) < 4 || Math.abs(x - 17.5) < 2.2)) continue;
      court.box(x, 1.83, 2.17, 0.69, 3.66, 1.17, clay);
    }
  }
  // Phase-three southern aerial + Research A street perspective. The
  // upper frame spans the centreline. The road at u=188 continues
  // underneath, without using the bridge as a delivery edge. Keep the
  // structure legible as a proposal, not an enclosed, occupied floor.
  function researchSpan(b) {
    const a = 177, c = 188 + (188 - a) * 0.85;
    const span = c - a;
    const v = 491 - 0.00276 * (188 - a) ** 2;
    const f = F((a + c) / 2, v);
    const slab = b.h / 7, soffit = 4 * slab;
    for (const k of [4, 5, 6, 7]) {
      f.box(0, k * slab - 0.24, -11, span + 0.15, 0.48, 21.9, '#88837d');
      f.box(0, k * slab - 0.23, 0.85, span + 0.16, 0.67, 2.17, k === 4 || k === 7 ? '#ac563d' : steel);
      f.box(0, k * slab - 0.21, -21.87, span + 0.13, 0.49, 0.61, '#97513f');
    }
    // Keep a perforated soffit. Gaps between the fins and uncovered
    // girders remain visible looking up the axis from either approach.
    for (let i = 0; i < 25; i++) {
      const x = ((i + 0.5) / 25 - 0.5) * span;
      f.box(x, soffit - 0.57, -9.98, 0.19, 0.21, 23.15, '#a1806c');
    }
    for (let i = 0; i <= 7; i++) {
      const x = (i / 7 - 0.5) * span;
      for (const d of [-21.7, -0.15]) {
        f.box(x, (b.h + soffit) / 2, d, 0.38, b.h - soffit, 0.49, '#786057');
      }
      f.box(x, (b.h + soffit) / 2, 1.32, 0.53, b.h - soffit, 1.57, '#a9543d');
    }
    for (const side of [-1, 1]) {
      f.box(side * (span / 2 + 0.11), (soffit + b.h) / 2, -10.4, 0.5, b.h - soffit, 22.67, '#a25b46');
    }
    // Narrow strips visible on both roofs, split at the centre and
    // aligned to the chord of each arc, not a single flat rectangle.
    for (const [left, right] of [[110, 172], [202, 255]]) {
      for (let j = 0; j < 3; j++) {
        const u = left + (j + 0.5) * (right - left) / 3;
        const r = u < 188 ? 1 : 0.85;
        const offset = (188 - u) / r;
        const yaw = Math.atan(0.00552 * offset / r);
        ridge(u, 502 - 0.00276 * offset ** 2, yaw, b.h, (right - left) / 3 - 1.14, 11.8, 4);
      }
    }
  }
  function arc(b) {
    if (b.id === 'research_arc_w') researchSpan(b);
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
      // Red vertical brick blades and a pale inset spandrel are
      // characteristic of research A, not the computing-school module.
      if (b.id === 'research_arc_w' || axial < 235) {
        const shade = '#a75239';
        for (const x of [-1, 0, 1]) f.box((x * w) / 3, 21.21, 1.88, 0.66, 11.64, 1.03, shade);
        for (const y of [15.72, 26.82]) f.box(0, y, 1.72, w + 0.19, 0.65, 1.27, shade);
        f.box(0, 21.21, 1.01, w + 0.12, 0.7, 0.51, '#d5caba');
        for (const x of [-0.33, 0, 0.33]) f.box(w * x, 11.48, 4.53, 0.65, 7.87, 0.71, shade);
        for (const y of [7.74, 15.36]) f.box(0, y, 4.48, w + 0.23, 0.39, 0.93, shade);
        if (b.id === 'research_arc_w') {
          panel(f, 0, 9.44, 3.91, w, 3.58, 1, 3);
          for (let j = 0; j < 5; j++) f.box((j / 5 - 0.4) * w, 7.09, 2.54, 0.13, 0.17, 5.3, '#876853');
        }
      }
    }
  }
  // The two computer-school courts have DIFFERENT open sides. Start
  // at the courtyard-facing edge, avoiding the temporary outer hoists.
  // The grey banded frames sit above a glazed, lower link in the
  // published view. Do not cover either court with a bounding box.
  function computing(b) {
    const north = b.id === 'cs_north';
    const f = north ? F(386, 417) : F(406.5, 325, pi);
    const pitch = b.h / 7, w = north ? 37.95 : 36.94;
    for (let i = 0; i < 4; i++) {
      const y = (i + 2.44) * pitch;
      panel(f, 0, y, 0.94, w, pitch, 1, 12);
      f.box(0, y - 1.51, 0.97, w, 1.22, 0.22, '#424448');
    }
    for (let i = 0; i <= 12; i++) {
      const x = (i / 12 - 0.5) * w;
      f.box(x, 4 * pitch, 1.29, i % 4 === 0 ? 0.56 : 0.39, 4 * pitch, 1.17, '#d4d0c4');
      if (i % 4 === 0) f.box(x, 6.47 * pitch, 1.29, 0.58, pitch, 1.17, '#d4d0c4');
    }
    for (let j = 0; j < 40; j++)
      f.box((j / 40 - 0.49) * w, b.h - 0.41, -3.71, 0.119, 0.32, 10.89, silver);
    for (const h of [pitch, 2 * pitch, 6 * pitch, b.h])
      f.box(0, h - 0.19, 1.13, w + 0.48, 0.46, 1.96, '#d7d5c9');
    glazed(f, 0, 1.49 * pitch, w - 0.32, pitch - 0.51, 16, 1, 1.04);
    for (let j = -4; j <= 4; j++)
      f.box(j * w / 9, pitch / 2, 1.23, 0.82, pitch, 1.67, '#9f5435');
    const x = north ? 357.5 : 435;
    ridge(x, north ? 396.5 : 345.5, pi / 2, b.h, north ? 63.8 : 58.3, 12.7, 5);
    ridge(north ? 395 : 401, north ? 427.18 : 315.31, 0, b.h, 49.7, 11.9, 5);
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
    if (b.id.startsWith('cs_')) computing(b);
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
      dormBands(b, f, north);
      for (let j = 0; j < 9; j++) {
        const x = north ? -38 + j * 3.98 : 1 + j * 5.4;
        for (let k = 0; k < Math.min(Math.round(b.h / dy), (north ? 4 : 5) + (j % 3)); k++) {
          const h = (k + 0.5) * dy;
          face(f, x, h, north ? 3.89 : 5.33, dy - 0.13, 0.84, north ? 12 : 4, 1, 1, cream);
          // Dorm IV design brief pp. 100–101: enclosed balconies
          // and ground-level entrance halls. Only a sample of the bays
          // is fitted out, leaving the construction frame exposed.
          if (k > 0 && j % 3 === 0) {
            const width = north ? 3.56 : 4.72;
            f.box(x, h - 1.37, 1.42, width, 1.19, 1.32, north ? '#a5a19b' : '#985f49');
            f.box(x, h + 1.78, 1.42, width + 0.08, 0.32, 1.37, cream);
            panel(f, x, h + 0.42, 2.064, width - 0.12, 2.42, 13, 3);
            for (const s of [-1, 1]) {
              f.box(x + s * (width / 2 - 0.057), h + 0.42, 1.42, 0.138, 2.42, 1.36, cream);
              f.box(x + (s * width) / 6, h + 0.42, 2.1, 0.078, 2.42, 0.11, steel);
            }
            for (const dh of [-0.77, 0.94, 1.62]) f.box(x, h + dh, 2.1, width, 0.084, 0.14, steel);
          } else light(f, x, h + 0.12, 0.95, north ? 2.52 : 3.46, 2.45, north ? 2 : 3);
        }
      }
    } else if (research) {
      const west = b.id === 'research_west';
      // Higher, set-back north bars and lower outer shoulders are
      // legible separately in the aerial. Use open roof framing.
      const rear = F(west ? 128 : 241, 547);
      const run = west ? 79 : 66;
      for (const d of [-9.26, 9.26]) {
        for (const y of [b.h + 0.42, b.h + 3.21]) rear.box(0, y, d, run, 0.36, 0.57, '#bcb9b1');
        for (let j = 0; j <= 15; j++)
          rear.box(run * (j / 15 - 0.5), b.h + 1.61, d, 0.27, 3.24, 0.4, '#bdbab4');
      }
      for (let j = 0; j <= 15; j++)
        rear.box(run * (j / 15 - 0.5), b.h + 3.23, 0, 0.24, 0.35, 18.91, silver);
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
      if (diag) {
        // Continue the upper ribbon over the two angled roofs. Leave
        // the returns as open frame, as construction progress is unknown.
        ridge(390, 517.5, -pi / 4, b.h, 43.1, 9.84, 4);
        for (const [end, width] of [[F(356.1, 524), 19.83], [F(409, 471.5, -pi / 2), 17.86]]) {
          for (const h of [dy * 2, dy * 6]) end.box(0, h, 1.06, width, 0.47, 1.38, '#dad8cc');
          for (let j = -3; j <= 3; j++) end.box(j * width / 6, 4 * dy, 1.12, 0.39, dy * 4, 0.81, '#cecac0');
        }
        // The north-east diagonal bar has closely spaced pale mullions
        // above a dark setback, visible in the overall phase-three view.
        panel(f, 14.24, 16.78, 1.27, 27.47, 18.37, 1, 9, 5);
        for (let j = 0; j <= 10; j++) f.box(0.49 + j * 2.75, 16.78, 1.52, 0.45, 18.82, 0.94, '#d2cfc7');
        for (const y of [7.44, 26.14]) f.box(14.24, y, 1.44, 28.19, 0.43, 1.14, '#d2cfc7');
      }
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
    // The development study shows frames with deep fins, horizontal
    // spandrels and a grate at the crown. Only clad the existing sample
    // bays; the illustration does not identify every finished elevation.
    if (research || b.id.startsWith('cs_')) {
      const west = b.id === 'research_west',
        cs = !research;
      const lo = cs ? 2 : 1,
        hi = cs ? 6 : west ? 7 : 5;
      // Stop the cladding on either side of the temporary hoist.
      const ranges = cs
        ? b.id === 'cs_south'
          ? [
              [-36.12, offset - 2.35],
              [offset + 2.35, -7.82],
            ]
          : [[-4.25, offset - 2.35]]
        : west
          ? [[-52.69, -9.65]]
          : [[14.31, 57.83]];
      for (const [start, end] of ranges) {
        const span = end - start,
          centre = start + span / 2;
        const bays = Math.round(span / 2.92);
        if (cs) {
          for (let k = lo; k < hi; k++) {
            panel(f, centre, (k + 0.48) * dy, 1.13, span, dy - 0.27, 1, bays);
            f.box(centre, (k + 0.16) * dy, 1.2, span, 0.81, 0.19, '#575458');
          }
        }
        for (let j = 0; j <= bays; j++) {
          const x = start + (span * j) / bays;
          const pier = j === 0 || j === bays;
          f.box(x, (dy * (lo + hi)) / 2, 1.45, pier ? 0.79 : 0.31, dy * (hi - lo), 0.91, '#c6c6c0');
          f.box(x, hi * dy - 0.31, 0.56, 0.24, 0.28, 2.92, '#a8acac');
          if (j < bays && !cs) f.box(x + span / bays / 2, hi * dy - 0.39, 0.56, 0.097, 0.21, 2.78, steel);
        }
        for (const h of [lo * dy, hi * dy]) f.box(centre, h, 1.36, span + 0.82, 0.54, 1.36, '#d6d3cb');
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
      // Dark parallel roof strips and the horizontal edge around the
      // upper glazing follow the south aerial. Equipment use is unknown.
      // In the southern aerial five north-south ridges are east
      // of the broader west field, not a central east-west array.
      ridge(-32, 411.5, pi / 2, b.h, 19.14, 22.2, 5);
      ridge(-55.2, 411.5, pi / 2, b.h, 18.91, 12.2, 2);
      for (let j = 0; j < 45; j++) {
        const x = -27.63 + j * 1.26;
        f.box(x, 8.59, 1.78, 0.3, 7.67, 0.81, '#a25139');
      }
      f.box(0, 12.58, 1.61, 56.2, 0.45, 1.51, brick);
      for (const y of [4.32, 8.68, 12.85]) f.box(0, y, 1.19, 58.14, 0.44, 1.47, '#d7d4cb');
      for (const s of [-1, 1]) face(f, s * 29, 6.55, 2.76, 12.97, 1.25, 7, 1, 4, brick);
      entry(f, 0, 13, 3.53, steel, 3.76);
      // The public-area finish schedule allows granite, glass and
      // timber slats. Keep the latter recessed under the entrance only.
      for (const s of [-1, 1]) {
        glazed(f, s * 10.34, 1.96, 6.53, 3.72, 3, 1, 0.96);
        f.box(s * 10.34, 0.36, 1.11, 6.67, 0.72, 0.52, '#9d9d9a');
        f.box(s * 10.34, 0.72, 1.16, 6.77, 0.08, 0.59, '#c5c1b8');
        f.box(s * 6.71, 1.75, 1.68, 0.26, 3.5, 1.47, '#9a9893');
        for (let j = 0; j < 9; j++) f.box(s * 6.54, 1.83, 1.03 + j * 0.16, 0.094, 3.26, 0.084, '#9b7453');
      }
      return;
    }
    if (dorm) {
      // Each block has an illustrative unit entrance on the ground
      // floor, clear of temporary hoists and existing infill panels.
      const north = b.id === 'north_dorm_a';
      const cx = north ? 0.47 : -5.36,
        width = north ? 6.71 : 6.38;
      entry(f, cx, width, 2.73, steel, 3.59);
      for (const s of [-1, 1]) {
        const x = cx + s * (width / 2 + 0.24);
        f.box(x, 1.8, 1.4, 0.47, 3.6, 2.41, north ? '#aaa9a4' : '#995e46');
        f.box(x, 0.32, 2.59, 0.51, 0.64, 0.14, '#918c84');
      }
      f.box(cx, 3.37, 1.65, width, 0.082, 1.66, '#d5cfc5');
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
    [du, dv] = b.detailOffset || [0, 0];
    if (b.status === '在建') site(b);
    else if (built[b.id]) {
      built[b.id](b);
      campusRoof(b);
    } else continue;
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
