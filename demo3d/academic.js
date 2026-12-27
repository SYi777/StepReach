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
  // West-facing U on the §4.1 roof plan. Read break lines from the same
  // polygons used by the route and collision checks, in the OSM local frame.
  const tilt = -0.0162,
    angle = 0.33 + tilt;
  const origin = campusFrame(221.9, -5.2, tilt).xyz(0, 0, 0);
  const facing = (x, v, a = 0) =>
    frame(
      origin[0] + x * Math.cos(angle) - v * Math.sin(angle),
      -origin[2] + x * Math.sin(angle) + v * Math.cos(angle),
      angle + a,
    );
  const lab = facing(0, 0);
  const cluster = model.buildings
    .filter((b) => b.style === 'laboratory')
    .map((b) => {
      const pts = b.pts.map(([x, y]) => [
        (x - origin[0]) * Math.cos(angle) + (y + origin[2]) * Math.sin(angle),
        (y + origin[2]) * Math.cos(angle) - (x - origin[0]) * Math.sin(angle),
      ]);
      const ranges = (i) => pts.map((p) => p[i]);
      return {
        ...b,
        l: Math.min(...ranges(0)),
        r: Math.max(...ranges(0)),
        lo: Math.min(...ranges(1)),
        hi: Math.max(...ranges(1)),
      };
    });
  const ring = cluster.find((b) => b.id === '12463933');
  const clay = '#935546',
    darkClay = '#764438',
    cap = '#a88877',
    frameGrey = '#353c3e';
  function labSection(name, draw) {
    const n = boxes.length;
    draw();
    for (let i = n; i < boxes.length; i++) boxes[i][8] = name;
  }
  function screenWall(f, w, h, floors, court = false, entrance = false) {
    // Set the window glass behind the jambs. On the street, a band of
    // smaller lights runs above paired classroom windows and large recesses.
    const rows = [0, 5.43, 10.36, 14.61, 18.85, h].slice(0, floors);
    rows.push(h);
    f.box(0, h / 2, -0.79, w, h, 0.46, darkClay);
    for (let k = 0; k < floors; k++) {
      const y = rows[k],
        top = rows[k + 1],
        opening = top - y - (k === 0 ? 1.66 : 1.48);
      const upper = k === 4,
        n = Math.max(3, Math.round(w / (court ? 4.32 : upper ? 2.1 : 2.55))),
        step = w / n;
      const base = y + (k === 0 ? 0.81 : 0.67);
      f.box(0, base - 0.46, -0.11, w, 0.92, 0.52, clay);
      f.box(0, top - 0.46, -0.11, w, 0.94, 0.52, clay);
      glass(f, 0, -0.35, w - 0.12, opening, base);
      for (let j = 0; j <= n; j++) {
        const x = (j - n / 2) * step,
          lobby = entrance && Math.abs(x) < 4.1 && k < 4;
        const width = lobby ? 0.09 : court ? 0.41 : upper ? step * 0.49 : step * (j % 6 === 0 ? 0.74 : 0.52);
        f.box(
          x,
          base + opening * 0.5,
          -0.094,
          j === 0 || j === n ? width * 0.5 : width,
          opening,
          0.5,
          lobby ? frameGrey : clay,
        );
        if (j === n) continue;
        const mx = x + step * 0.5;
        if (court) f.box(mx, base + opening * 0.5, -0.26, 0.084, opening, 0.12, frameGrey);
        if (!court && !upper && j % 6 === 0 && n >= 8 && !lobby) {
          f.box(mx, base + opening * 0.5, -0.1, step * 0.93, opening, 0.51, clay);
        }
      }
      f.box(0, base + opening * 0.73, -0.264, w, 0.092, 0.103, frameGrey);
      f.box(0, base + 0.025, -0.18, w, 0.082, 0.55, '#555256');
    }
    f.box(0, h + 0.03, -0.06, w + 0.04, 0.08, 0.49, cap);
    if (entrance) {
      const high = Math.min(h - 1.1, 18.37);
      glass(f, 0, 0.19, 8.31, high);
      for (let j = -3; j <= 3; j++) f.box(j * 1.37, high * 0.5, 0.24, 0.102, high, 0.18, frameGrey);
      for (let y = 2.61; y < high; y += 1.89) f.box(0, y, 0.24, 8.27, 0.1, 0.16, frameGrey);
      for (const s of ends) f.box(s * 4.37, high / 2, 0.18, 0.56, high, 0.64, clay);
      f.box(0, high, 0.16, 9.22, 0.6, 0.64, clay);
      f.box(0, 3.28, 1.14, 8.52, 0.2, 2.4, frameGrey);
    }
  }

  // Lake elevation, BUPT photograph 1073. The stair glazing starts after
  // three punched windows and one service recess. The other elevation is
  // independently fitted from the northwest corner photograph in §4.1.
  const masonry = [],
    joints = [];
  function brickFace(f, l, r, bottom, top, depth = 0.185) {
    if (r - l < 0.001 || top <= bottom) return;
    f.box((l + r) / 2, (bottom + top) / 2, depth - 0.32, r - l, top - bottom, 0.64, clay);
    for (const [x, y] of [
      [l, bottom],
      [r, bottom],
      [r, top],
      [l, bottom],
      [r, top],
      [l, top],
    ]) {
      masonry.push(...f.xyz(x, y, depth + 0.007));
      joints.push(x / 1.63, y / 1.63);
    }
  }
  function mainElevation(f, w, north) {
    const stride = w / 35,
      start = -w / 2;
    const bank = north
      ? [3, -3, -3, 3, -3, 6, -3, -5, -3, 3]
      : [3, -3, -5, -3, 6, -3, 3, -3, -3, 3];
    const levels = [0, 5.43, 10.36, 14.61, 18.85, 24];
    for (let k = 0; k < 5; k++) {
      const y = levels[k],
        ceil = levels[k + 1],
        head = ceil - (k === 4 ? 1.63 : 0.74),
        base = y + 0.61;
      const mid = (base + head) / 2;
      let j = 0;
      for (const count of k === 4 ? [35] : bank) {
        const l = start + stride * j,
          r = l + stride * Math.abs(count),
          cx = (l + r) / 2;
        j += Math.abs(count);
        if (count === -5) {
          // One glazed vertical light behind the four-storey brick reveal.
          for (const side of ends) {
            f.box(cx + side * (2.5 * stride - 0.51), (ceil + y) / 2, -1.68, 1.02, ceil - y, 3.71, clay);
          }
          if (!k) {
            glass(f, cx, -3.38, 5 * stride - 1.97, 18.12);
            for (let a = -4; a <= 4; a++)
              f.box(cx + (a * (5 * stride - 2)) / 8, 9.08, -3.28, 0.108, 18.16, 0.15, frameGrey);
            for (let a = 1; a <= 10; a++) f.box(cx, a * 1.79, -3.17, 5 * stride - 2, 0.11, 0.17, frameGrey);
            brickFace(f, l, r, 18.1, 18.85);
            f.box(cx, 18.27, -1.91, 5 * stride, 0.33, 3.33, clay);
          }
          continue;
        }
        brickFace(f, l, r, y, base);
        brickFace(f, l, r, head, ceil);
        if (count === -3) {
          for (const side of ends) {
            brickFace(
              f,
              cx + side * stride * 1.5 - (side > 0 ? 0.91 : 0),
              cx + side * stride * 1.5 + (side < 0 ? 0.91 : 0),
              base,
              head,
            );
            f.box(cx + side * (1.5 * stride - 0.46), mid, -1.46, 0.9, head - base, 2.44, darkClay);
          }
          f.box(cx, mid, -2.63, 3 * stride, head - base, 0.21, '#5b3932');
          f.box(cx, head - 0.07, -1.39, 3 * stride, 0.14, 2.61, darkClay);
          f.box(cx, base - 0.04, -1.28, 3 * stride - 1.62, 0.1, 2.93, '#605757');
          if (!north && (k + j) % 3 !== 1) {
            const u = cx + (j % 2 ? 1 : -1) * 1.56;
            f.box(u, base + 0.57, -1.67, 1.17, 1.14, 0.72, '#c8c7b9');
            for (let z = 0; z < 6; z++)
              f.box(u, base + 0.2 + z * 0.142, -1.296, 0.89, 0.067, 0.044, '#666764');
          }
        } else {
          for (let a = 0; a < count; a++) {
            const x = l + (a + 0.5) * stride;
            brickFace(f, x - stride / 2, x - 0.535, base, head);
            brickFace(f, x + 0.535, x + stride / 2, base, head);
            glass(f, x, -0.18, 1.078, head - base - 0.04, base);
            f.box(x, base + 0.44, -0.121, 1.062, 0.83, 0.065, '#abb1b1');
            for (const dy of [0.88, head - base - 0.94])
              f.box(x, base + dy, -0.056, 1.08, 0.074, 0.12, frameGrey);
            f.box(x, base, -0.023, 1.14, 0.073, 0.51, '#686463');
          }
        }
      }
    }
    f.box(0, 24.053, -0.11, w, 0.11, 0.72, '#635751');
  }
  function labPlant(span, v, north, h) {
    // In plan the dark linear banks run parallel to the outer edges;
    // the equipment and technology within them are not identifiable.
    const sign = north ? 1 : -1;
    const z = -v - sign * 9.3;
    for (const [x, w] of north
      ? [
          [61, 11],
          [97, 27],
          [124, 14],
        ]
      : [
          [61, 9],
          [96, 26],
          [122, 12],
        ]) {
      for (let k = -1; k <= 1; k++) {
        const pos = x + k * (w - 1.5) / 2;
        lab.box(pos, h - 0.23, z + sign * 3.02, 0.37, 0.36, 0.68, '#898076');
      }
      lab.box(x, h - 0.27, z, w + 0.66, 0.46, 5.37, '#796e66');
      for (let i = 0; i < 2; i++) {
        const d = z + sign * (i - 0.5) * 2.52;
        lab.box(x, h + 0.12, d, w, 0.45, 2.32, '#344349');
        for (let j = 0; j <= Math.floor(w / 1.63); j++)
          lab.box(x - w / 2 + (j * w) / Math.floor(w / 1.63), h + 0.39, d, 0.058, 0.11, 2.37, '#a6aa9f');
      }
    }
    // Thin strips parallel to the banks in the overhead reference.
    for (const offset of [2.91, 3.24, 3.57, 3.9])
      lab.box(93.6, h + 0.11, z + sign * offset, 73.51, 0.18, 0.18, '#c3b9a3');
    for (let x = 57; x < 131; x += 3.34) {
      lab.box(x, h - 0.2, z + sign * 3.41, 0.15, 0.49, 1.66, '#7c7471');
      lab.box(x, h - 0.2, z - sign * 3.28, 0.14, 0.54, 1.48, '#8d7a69');
    }
    for (const dz of [-3.4, -2.86]) lab.box(91, h - 0.08, z + sign * dz, 71, 0.27, 0.29, '#a99d8d');
    lab.box(94, h + 0.07, -v + sign * 0.68, span - 6, 1.1, 0.5, clay);
    lab.box(94, h + 0.68, -v + sign * 0.68, span - 5.8, 0.12, 0.56, cap);
  }

  // BUPT VI plate 1043 shows the broken line across the WEST fronts.
  // Its changes in elevation run across the width, never along the two
  // street edges. Keep all four exposed roof fields level and independent.
  function westFront(f, w, h, sill, sign, index) {
    const x = (fraction) => sign * w * (fraction - 0.5);
    const panel = (a, b, bottom, top, d) =>
      brickFace(f, Math.min(x(a), x(b)), Math.max(x(a), x(b)), bottom, top, d);
    const first = index === 0;
    const top = index === 4;
    const base = first ? 0 : sill - 1.18;
    // The west facade has a pair of shaded bays at each outer corner,
    // then a broad solid wall. Upper levels have a single inner reveal.
    const l = first ? 0 : 0.747,
      r = first ? 0.334 : 0.947,
      head = first ? 3.98 : h - 1.38,
      foot = first ? 0.12 : head - 1.62;
    const center = (x(r) + x(l)) / 2, width = (r - l) * w;
    panel(0, l, base, h, 0.14);
    panel(r, 1, base, h, 0.14);
    panel(l, r, head, h, 0.14);
    panel(l, r, base, foot, 0.14);
    f.box(center, head - 0.09, -1.28, width, 0.18, 2.82, darkClay);
    f.box(center, foot - 0.052, -1.36, width, 0.112, 3.12, '#938778');
    f.box(center, (head + foot) / 2, -2.95, width, head - foot, 0.28, '#332a28');
    glass(f, center, -2.73, width - 0.1, head - foot, foot);
    for (const a of first ? [0.048, 0.162, r - 0.016] : [l, r])
      f.box(x(a), (foot + head) / 2, -1.35, first ? 0.87 : 0.34, head - foot, 2.98, clay);
    for (let j = 1; j < (first ? 8 : 4); j++)
      f.box(center + (j / (first ? 8 : 4) - 0.5) * width, (head + foot) / 2, -2.66, 0.085, head - foot, 0.14, frameGrey);
    f.box(0, h + 0.048, -0.09, w + 0.08, 0.095, 0.71, '#706056');
    if (top) return;
    // Offset masonry cheek with a thin folded coping. The recessed wall
    // behind it closes the gap even when the camera looks down from above.
    const profile = [[0, 0], [0.408, 0], [0.47, 0.16], [0.568, 0.16],
      [0.665, 0.43], [0.759, 0.43], [0.846, 0.68]];
    const low = first ? 0 : base, rise = h - low;
    for (let j = 1; j < profile.length; j++) {
      const [af, ay] = profile[j - 1], [bf, by] = profile[j];
      const a = x(af), b = x(bf), ya = h - rise * ay, yb = h - rise * by;
      const left = first && !af ? head : low;
      const dy = 0.052;
      const d = 0.58;
      for (const p of [[a,left], [b,left], [b,yb], [a,left], [b,yb], [a,ya]]) {
        masonry.push(...f.xyz(p[0], p[1], d));
        joints.push(p[0] / 1.63, p[1] / 1.63);
      }
      patch(f, [a,ya,0.126], [a,ya,d], [b,yb,d], [b,yb,0.126], cap);
      patch(f, [a,ya,d], [b,yb,d], [b,yb+dy,d], [a,ya+dy,d], '#695853');
      patch(f, [a,ya+dy,0.126], [a,ya+dy,d], [b,yb+dy,d], [b,yb+dy,0.126], '#a48a75');
      if (j === profile.length - 1)
        patch(f, [b,low,d], [b,low,0.15], [b,yb,0.15], [b,yb,d], darkClay);
      if (first && !af) {
        patch(f, [a,head,d], [a,head,0.13], [b,head,0.13], [b,head,d], darkClay);
        panel(r, bf, 0, head, d - 0.004);
      }
    }
  }

  // Upper street openings are set well behind the continuous brick beam.
  // Left/right here are the west/east ends in the local elevation frame.
  function terraceSide(f, span, h, i, sign) {
    const step = [0, 5.43, 10.36, 14.61];
    const l = -span / 2, r = span / 2;
    const n = [4, 5, 4, 4][i];
    for (let k = 0; k <= i; k++) {
      const highest = k === i;
      const bottom = step[k], ceil = highest ? h : step[k + 1];
      const foot = bottom + (highest ? 0 : 0.65);
      const head = ceil - (highest ? 2.18 : 0.67);
      const height = head - foot, y = (head + foot) / 2;
      const depth = highest ? 2.92 : 0.52;
      brickFace(f, l, r, head, ceil);
      if (!highest) brickFace(f, l, r, bottom, foot);
      f.box(0, head - 0.065, -depth / 2, span, 0.13, depth, darkClay);
      f.box(0, foot - 0.044, -depth / 2, span, 0.088, depth, '#756f68');
      f.box(0, y, -depth - 0.33, span, height, 0.33, '#392d29');
      glass(f, 0, -depth, span - 0.12, height, foot);
      for (let j = 0; j <= n; ++j) {
        const x = sign * (l + span * j / n);
        const side = j === 0 || j === n;
        if (highest && !side && i > 0 && j === 1) continue;
        const size = highest ? (side ? 0.78 : 0.96) : (span / n - 1.14) * (side ? 0.5 : 1);
        const u = x + (side ? (j === 0 ? sign : -sign) * size / 2 : 0);
        brickFace(f, u - size / 2, u + size / 2, foot, head);
        f.box(u, y, -depth / 2, size, height, depth, darkClay);
        if (highest && j < n) f.box(x + sign * span / (2 * n), y, -depth + 0.083, 0.091, height, 0.14, frameGrey);
      }
      f.box(0, head - 0.72, -depth + 0.066, span, 0.083, 0.13, frameGrey);
      if (highest && i > 0) {
        f.box(0, foot + 0.49, -0.4, span, 0.055, 0.09, iron);
        f.box(0, foot + 0.98, -0.4, span, 0.057, 0.09, iron);
        for (let j = 1; j < n * 2; j++)
          f.box(l + span * j / (n * 2), foot + 0.51, -0.4, 0.049, 1.02, 0.059, iron);
      }
    }
    f.box(0, h + 0.05, -0.12, span, 0.1, 0.67, '#74645a');
  }

  // The two inner walls have narrow punched windows interrupted by
  // larger, chamfered recesses, visible above the stone retaining walls.
  function courtWall(f, span, i, h, sign) {
    const n = [7, 5, 4, 4][i], pitch = span / n;
    const rows = [0, 5.43, 10.36, 14.61, 18.85];
    for (let k = 0; k <= i; ++k) {
      const bottom = rows[k], top = k === i ? h : rows[k + 1];
      const foot = bottom + 0.68, head = top - (k === i ? 1.51 : 0.72);
      const y = (foot + head) / 2, r = head - foot;
      brickFace(f, -span / 2, span / 2, bottom, foot);
      brickFace(f, -span / 2, span / 2, head, top);
      for (let a = 0; a < n; ++a) {
        const bay = i > 0 && a === 0;
        const u = sign * (a + 0.5 - n / 2) * pitch;
        const aperture = bay ? pitch - 0.37 : 1.15, depth = bay ? 1.84 : 0.32;
        brickFace(f, u - pitch / 2, u - aperture / 2, foot, head);
        brickFace(f, u + aperture / 2, u + pitch / 2, foot, head);
        f.box(u, y, -depth - 0.25, aperture, r, 0.26, darkClay);
        glass(f, u, -depth, aperture, r, foot);
        if (!bay) {
          const blind = 0.18 + ((a * 7 + k * 5 + sign + i) % 5) * 0.114;
          f.box(u, head - blind / 2, -depth + 0.023, aperture - 0.18, blind, 0.036, '#acae9f');
          f.box(u, foot + 0.36, -depth + 0.029, aperture - 0.16, 0.62, 0.044, '#46515a');
        }
        for (const s of ends)
          f.box(u + s * (aperture / 2 - 0.052), y, -depth / 2, 0.105, r, depth + 0.16, darkClay);
        f.box(u, foot + 0.05, -depth / 2, aperture, 0.105, depth + 0.41, '#76695f');
        f.box(u, head - 0.72, -depth + 0.052, aperture, 0.086, 0.106, frameGrey);
        if (bay) f.box(u, head - 0.056, -depth / 2, aperture, 0.12, depth, darkClay);
      }
    }
  }

  function roofCourt(x, v, sign, span, w, y, index) {
    // The nadir view shows broad, pale, flat margins, smaller beds and
    // square recesses on the deeper western decks. Avoid identical lawns.
    const z = -v + sign * (index === 3 ? 1.83 : 0.8);
    for (let j = 1; j < Math.ceil(w / 2.4); ++j)
      lab.box(x, y + 0.006, -v + w * (j / Math.ceil(w / 2.4) - 0.5), span - 0.62, 0.012, 0.034, '#827c73');
    for (let j = 1; j < Math.ceil(span / 2.27); ++j)
      lab.box(x + span * (j / Math.ceil(span / 2.27) - 0.5), y + 0.006, -v, 0.034, 0.012, w - 0.76, '#827c73');
    for (const s of ends) {
      const edge = -v + s * (w / 2 - 0.25);
      lab.box(x, y + 0.59, edge, span, 1.18, 0.42, clay);
      lab.box(x, y + 1.22, edge, span, 0.088, 0.5, '#877365');
      lab.box(x, y + 0.036, edge - s * 0.46, span - 0.81, 0.062, 0.19, '#686358');
    }
    const center = x + (index === 0 ? 1.72 : 0.26),
      width = span * [0.5, 0.53, 0.42, 0.38][index],
      length = [15.45, 15.11, 13.61, 12.45][index];
    // Keep planting sparse and below the parapet. Planted surfaces sit
    // just inside the coping, so the edges cast real contact shadows.
    for (let j = 0; j < 3; j++) {
      const s = z + (j - 1) * length / 3, b = length / 3 - (j === 1 ? 0.85 : 0.52);
      lab.box(center, y + 0.153, s, width, 0.306, b, '#ac9885');
      lab.box(center, y + 0.315, s, width - 0.29, 0.043, b - 0.29, j === 1 ? '#85825c' : '#646e41');
      for (const end of ends) {
        lab.box(center, y + 0.346, s + end * (b - 0.13) / 2, width, 0.082, 0.16, '#d0bda5');
        lab.box(center + end * (width - 0.13) / 2, y + 0.346, s, 0.164, 0.082, b, '#c2ae96');
      }
      if (j === 1 && !index) continue;
      // Small, uneven clusters instead of cubic hedge blocks. Use a local
      // seed so editing these beds cannot reshuffle windows across campus.
      let seed = 7381 + index * 54 + sign * 111 + j * 372;
      function next() {
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
        return seed / 4294967296;
      }
      for (let k = 0; k < Math.floor(width * b * (j === 1 ? 0.38 : 1.84)); k++) {
        const u = center + (next() - 0.5) * (width - 1.28);
        const d = s + (next() - 0.5) * (b - 1.07);
        const radius = 0.22 + next() * 0.43;
        const top = y + 0.37 + radius * (0.56 + next() * 0.52);
        const hue = next();
        const shade = new T.Color().setHSL(0.198 + next() * 0.056, 0.34 + hue * 0.11, 0.049 + hue * 0.112);
        const edge = (a, scale, elevation) =>
          [u + Math.sin(a) * scale * radius, elevation, d + Math.cos(a) * scale * radius];
        for (let m = 0; m < 6; m++) {
          const a = m * pi / 3, e = a + pi / 3;
          patch(lab, edge(a, 1, y + 0.33), edge(e, 1, y + 0.33),
            edge(e, 0.54, top), edge(a, 0.54, top), shade);
        }
        patch(lab, edge(0, 0.54, top), edge(pi/3, 0.54, top), edge(2*pi/3, 0.54, top), edge(pi, 0.54, top), shade);
        patch(lab, edge(pi, 0.54, top), edge(4*pi/3, 0.54, top), edge(5*pi/3, 0.54, top), edge(0, 0.54, top), shade);
      }
    }
    if (!index) {
      const u = center + width * 0.165;
      lab.box(u, y + 0.54, z, 4.1, 0.41, 4.12, clay);
      lab.box(u, y + 0.792, z, 4.24, 0.112, 4.27, cap);
      lab.box(u, y + 0.86, z, 3.63, 0.078, 3.65, '#716954');
    }
  }
  for (const [prefix, north] of [
    ['lab_n', true],
    ['lab_s', false],
  ]) {
    const levels = cluster.filter((b) => b.id.startsWith(prefix)).sort((a, b) => a.l - b.l);
    const { lo, hi } = levels[0],
      v = (hi + lo) / 2,
      w = hi - lo;
    const outside = north ? hi : lo,
      inside = north ? lo : hi;
    const street = (x) => facing(x, outside, north ? pi : 0),
      court = (x) => facing(x, inside, north ? 0 : pi);
    const outerSign = north ? 1 : -1;
    const all = [...levels, ring];
    all.forEach(({ l, r, h, name }, i) =>
      labSection(name, () => {
        const span = r - l,
          x = (r + l) * 0.5,
          base = i ? all[i - 1].h : 0;
        const stop = i === 4 ? 108.82 : r;
        if (i === 4) mainElevation(street(x), span, north);
        else terraceSide(street(x), span, h, i, outerSign);
        const insideFace = court((stop + l) / 2);
        if (i < 4) courtWall(insideFace, span, i, h, outerSign);
        else screenWall(insideFace, stop - l, h, 5, true);
        const face = facing(l, v, -pi / 2);
        westFront(face, w, h, base, outerSign, i);
        const roofH = h - (i < 4 ? 1.18 : 0.48);
        lab.box(x, roofH - 0.18, -v, span, 0.36, w - 0.37, i === 4 ? '#998f80' : '#b2a898');
        if (i < 4) {
          roofCourt(x, v, outerSign, span, w, roofH, i);
        } else {
          for (const sign of ends) lab.box(x, h - 0.29, -v + sign * (w / 2 - 0.22), span, 0.56, 0.37, clay);
          labPlant(span, v, north, h);
          lab.box(x + 6, h + 0.76, -v - outerSign * 6, 10.37, 2.46, 5.35, clay);
          lab.box(x + 6, h + 2.02, -v - outerSign * 6, 10.63, 0.13, 5.59, cap);
          for (let j = 1; j < 11; j++)
            lab.box(l + (j * span) / 11, roofH + 0.02, -v, 0.06, 0.049, w - 0.8, '#625b56');
          if (north)
            face.sign(-4.63, h - 1.92, 0.224, 18.1, 2.24, '教学实验综合楼', '#d6c7b6', 'rgba(0,0,0,0)');
        }
      }),
    );
  }

  labSection('教学实验综合楼 · 东庭', () => {
    screenWall(facing(132.5, 42.63, pi / 2), 85.26, 24, 5, false, true);
    screenWall(facing(108.82, 41.61, -pi / 2), 26.06, 24, 5, true, true);
    lab.box(120.66, 23.34, -41.61, 23.69, 0.36, 26.06, '#99938b');
    for (const v of [28.58, 54.64]) {
      // The roofplan shows paired paths between the wings and the hall.
      const sign = v > 40 ? 1 : -1;
      const z = -v + sign * 1.22;
      for (const y of [5.43, 10.36]) {
        lab.box(62.97, y - 0.17, z, 35.08, 0.32, 2.56, '#b9aaa1');
        railing(lab, 62.97, y, z + sign * 1.21, 35.08);
      }
      for (let j = 0; j < 7; j++) lab.box(46.6 + j * 5.4, 5.1, z + sign * 0.91, 0.34, 10.2, 0.34, iron);
    }
    for (let j = 0; j < 3; j++)
      for (const s of ends) planter(lab, 85.57 + j * 8.34, 0, -41.61 + s * 8.1, 6.42, 3.63);
  });
  // Looking east from the west court (BUPT campus photograph 04(9).jpg).
  // The pale projecting surround frames a curved inset, above the shaded
  // glazed entrance. Its lower entrance and court lie below the campus datum.
  const hall = cluster.find((b) => b.id === '919010294');
  const mid = (hall.lo + hall.hi) / 2, floor = -3.36;
  labSection('教学实验综合楼 · 报告厅', () => {
    const { lo, hi, l, r, h } = hall, w = hi - lo, d = r - l;
    const front = facing(l, mid, -pi / 2);
    const stone = '#b8b6b0', shadow = '#686564';
    // Only the west lobby is open below the cantilever. Close the base
    // behind the recessed doors, including the return towards the east court.
    lab.box((l + 2.9 + r) / 2, 1.08, -mid, d - 2.9, 2.29, w - 0.21, darkClay);
    lab.box((l + r) / 2, (h + 2.2) / 2, -mid, d, h - 2.2, w, clay);
    lab.box((l + r) / 2, h + 0.06, -mid, d - 0.79, 0.12, w - 0.79, '#968b7f');
    lab.box(l + 8.4, h + 0.29, -mid, 4.36, 0.56, w - 0.8, '#b7aca0');
    for (const s of ends) {
      lab.box(l + 8.4 + s * 2.18, h + 0.66, -mid, 0.21, 0.24, w - 0.74, cap);
      lab.box((l + r) / 2, h + 0.87, -mid + s * w / 2, d, 0.19, 0.44, '#b39e8b');
      lab.box((l + r) / 2, h + 0.39, -mid + s * w / 2, d, 0.78, 0.37, clay);
      front.box(s * 9.87, 0.02, -1.94, 1.13, 6.88, 3.9, darkClay);
    }
    for (let j = 0; j < 12; j++)
      lab.box(l + 11.62 + j * 1.89, h + 0.16, -mid, 0.066, 0.082, w - 0.7, '#685d55');
    front.box(0, -0.56, -2.72, w, 5.61, 0.39, '#2c2929');
    glass(front, 0, -2.42, w - 2, 5.51, floor);
    for (let j = -6; j <= 6; ++j) {
      const x = j * 1.45;
      front.box(x, -0.6, -2.36, 0.093, 5.54, 0.17, frameGrey);
      if (Math.abs(j) < 4 && j % 2 === 0)
        for (const s of ends) front.box(x + s * 0.14, -2.1, -2.17, 0.043, 0.85, 0.06, stone);
    }
    for (const y of [-0.52, 0.74, 1.96]) front.box(0, y, -2.32, w - 2, 0.098, 0.16, frameGrey);
    front.box(0, 2.25, 0.33, w, 0.42, 5.76, shadow);
    for (let j = -2; j <= 2; j++)
      front.box(j * 2.9, 1.35, -2.36, 2.76, 0.97, 0.048, '#a0a79d');
    front.box(0, 6.61, 0.16, w, 9.14, 0.51, '#433c36');
    front.box(0, 3.08, 1.81, w, 1.76, 3.62, stone);
    front.box(0, 9.69, 1.81, w, 2.89, 3.62, stone);
    for (const s of ends) front.box(s * (w / 2 - 0.83), 6.104, 1.81, 1.66, 4.31, 3.62, stone);
    // Sweep the recessed pale centre on a circular arc. The joint lines
    // follow the curve instead of painting an arch on a rectangular wall.
    const arc = (a, y, r = 9.3) => [r * Math.sin(a), y, r * Math.cos(a) - 6.28];
    const count = 36;
    for (let i = 0; i < count; i++) {
      const a = 1.54 * (i / count - 0.5), b = a + 1.54 / count;
      patch(front, arc(a, 3.94), arc(b, 3.94), arc(b, 8.27), arc(a, 8.27), i % 9 === 0 ? '#cccac2' : '#d6d5ce');
      if (i % 3 === 0)
        patch(front, arc(a, 3.94, 9.312), arc(a + 0.003, 3.94, 9.312),
          arc(a + 0.003, 8.27, 9.312), arc(a, 8.27, 9.312), '#88867d');
    }
    front.box(0, 6.12, 3.077, 0.137, 4.29, 0.09, '#797f7c');
    for (let i = -6; i <= 6; i++)
      for (const [y, height] of [[3.09,1.69], [9.7,2.86]])
        front.box(i * w / 14, y, 3.625, 0.024, height, 0.021, '#878785');
    for (const y of [3.14, 9.23, 10.19]) front.box(0, y, 3.625, w, 0.026, 0.02, '#94918b');
    front.box(0, 11.18, 1.84, w, 0.11, 3.76, '#807970');
    railing(front, 0, 3.96, 3.47, w - 3.32);
    railing(front, 0, 11.24, 3.22, w - 0.56);
    // Thin high screen above the frame as seen from the centreline.
    front.box(0, 12.85, 0.3, w, 0.26, 0.7, shadow);
    for (let j = -5; j <= 5; ++j) front.box(j * 1.95, 12.02, 0.3, 0.155, 1.89, 0.33, iron);
  });

  labSection('教学实验综合楼 · 西侧下沉庭院', () => {
    const stone = '#acaeab', edge = '#cac9c4', joint = '#777978';
    const { start, end, width } = model.labCourt;
    const center = (start + end) / 2, span = end - start;
    lab.box(center, floor - 0.22, -mid, span + 0.65, 0.44, width + 0.58, '#828888');
    for (let j = 1; j < 22; ++j)
      lab.box(start + j * span / 22, floor + 0.006, -mid, 0.026, 0.013, width, '#535958');
    for (let j = -5; j <= 5; ++j)
      lab.box(center, floor + 0.006, -mid + j * 1.82, span, 0.014, 0.022, '#656664');
    for (const s of ends) {
      const z = -mid + s * width / 2;
      lab.box(center, -1.19, z, span + 0.42, 4.43, 0.52, stone);
      lab.box(center, 1.08, z, span + 0.5, 0.137, 0.6, edge);
      for (let j = 0; j < 7; j++)
        lab.box(center, floor + (j + 1) * 0.55, z - s * 0.265, span, 0.026, 0.027, joint);
      for (let j = 1; j < 24; ++j)
        lab.box(start + j * span / 24, -1.2, z - s * 0.265, 0.02, 4.4, 0.027, joint);
    }
    // Level landing, two U-shaped low stone enclosures, then the drop
    // towards the doors. The central route never overlaps a planter.
    const p = start + 2.16, landing = -0.96;
    for (let j = 0; j < 6; j++)
      lab.box(start + 0.18 + j * 0.36, -0.16 * j - 0.16, -mid, 0.361, 0.32, width, stone);
    lab.box(p + 4.51, landing - 0.36, -mid, 9.03, 0.72, width, '#979c9c');
    for (let j = 1; j < 12; ++j)
      lab.box(p + 0.75 * j, landing + 0.006, -mid, 0.018, 0.013, width - 0.5, joint);
    for (let j = 0; j < 15; j++) {
      const x = p + 9.015 + (j + 0.5) * 0.36, y = landing - j * 0.16;
      lab.box(x, y - 0.22, -mid, 0.362, 0.44, width, '#9b9d9e');
      lab.box(x - 0.12, y + 0.005, -mid, 0.055, 0.014, width - 0.5, edge);
    }
    for (const s of ends) {
      const z = -mid + s * 5.26;
      for (const [u, offset, w, depth] of [[5.43,-3.09,7.55,0.4],[5.43,3.09,7.55,0.4],[9.01,0,0.4,5.81]]) {
        lab.box(p + u, -1.61, z + s * offset, w, 3.68, depth, stone);
        lab.box(p + u, 0.271, z + s * offset, w + 0.09, 0.12, depth + 0.08, edge);
        for (let j = 1; j <= 2; j++)
          lab.box(p + u, 0.19 - j * 0.37, z + s * offset, w + 0.011, 0.014, depth + 0.01, joint);
      }
      for (const t of ends) {
        const side = z + t * 3.09;
        for (let j = 1; j <= 6; j++)
          lab.box(p + 1.66 + j * 1.08, -0.375, side, 0.017, 1.161, 0.411, '#878988');
      }
      lab.box(p + 7.8, -0.68, z, 1.96, 0.56, 5.77, edge);
      lab.box(p + 4.63, -0.931, z, 2.65, 0.073, 2.65, '#7c725f');
      for (const t of ends) {
        lab.box(p + 4.63 + t * 1.35, -0.88, z, 0.1, 0.16, 2.74, edge);
        lab.box(p + 4.63, -0.88, z + t * 1.35, 2.74, 0.16, 0.1, edge);
      }
    }
    lab.box(end, -1.68, -mid, 0.46, 3.52, width + 0.1, joint);
  });
  const brickMap = surface(photos.red_brick);
  brickMap.wrapS = brickMap.wrapT = T.RepeatWrapping;
  const shell = new T.BufferGeometry();
  shell.setAttribute('position', new T.Float32BufferAttribute(masonry, 3));
  shell.setAttribute('uv', new T.Float32BufferAttribute(joints, 2));
  shell.computeVertexNormals();
  const outerWall = new T.Mesh(
    shell,
    new T.MeshLambertMaterial({ map: brickMap, color: 0xefced6, side: T.DoubleSide }),
  );
  outerWall.name = '教学实验综合楼 · 红砖窗间墙及折线封边';
  scene.add(outerWall);
  towers.push(outerWall);
  // Inlaid paving lies within the west and east courtyards, away from roads.
  g.save();
  g.translate(221.9 * Math.cos(0.33) + 5.2 * Math.sin(0.33), 221.9 * Math.sin(0.33) - 5.2 * Math.cos(0.33));
  g.rotate(0.33 + tilt);
  for (const [x, w] of [
    [-12, 57.8],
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

  // Two rectangular openings in the north pair are visible in the overhead
  // imagery. Cut the original deck before shaheRoofs assigns its UVs. The
  // light-well depths are estimates. Preserve the footprint and roof owner.
  function lightWell(id, u, v, yaw, w, d, floor) {
    const b = model.buildings.find((b) => b.id === id);
    if (!b) return;
    const roof = towers.find((t) => t.name === b.name + ' · 屋面');
    if (!roof) return;
    const field = campusFrame(u, v, yaw);
    const outline = new T.Shape(b.pts.map(([x, y]) => new T.Vector2(x, y)));
    const hole = new T.Path();
    for (const [i, j] of [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ]) {
      const [x, , z] = field.xyz((i * w) / 2, b.h, (j * d) / 2);
      if (i === -1 && j === -1) hole.moveTo(x, -z);
      else hole.lineTo(x, -z);
    }
    hole.closePath();
    outline.holes.push(hole);
    const old = roof.geometry;
    roof.geometry = new T.ShapeGeometry(outline);
    old.dispose();
    const begin = boxes.length;
    const top = b.h;
    const pitch = (top - floor) / Math.round((top - floor) / 4);
    field.box(0, floor - 0.13, 0, w + 0.25, 0.26, d + 0.25, '#736e63');
    for (const s of ends) {
      field.box((s * w) / 2, top + 0.22, 0, 0.41, 0.52, d + 0.5, concrete);
      field.box(0, top + 0.22, (s * d) / 2, w + 0.5, 0.52, 0.41, concrete);
      for (let h = floor; h < top - 0.1; h += pitch) {
        field.box((s * w) / 2, h + pitch / 2, 0, 0.2, pitch, d, '#566471');
        field.box(0, h + pitch / 2, (s * d) / 2, w, pitch, 0.2, '#475964');
        field.box((s * w) / 2, h + 0.37, 0, 0.53, 0.82, d, '#914731');
        field.box(0, h + 0.37, (s * d) / 2, w, 0.82, 0.53, '#8d5041');
      }
      for (let x = -w / 2; x <= w / 2; x += 2.25)
        field.box(x, (top + floor) / 2, (s * d) / 2, 0.12, top - floor, 0.39, iron);
      for (let z = -d / 2; z <= d / 2; z += 2.25)
        field.box((s * w) / 2, (top + floor) / 2, z, 0.39, top - floor, 0.12, iron);
    }
    for (let j = begin; j < boxes.length; j++) boxes[j][8] = b.name + ' · 中庭';
  }
  lightWell('685054785', 75.2, 228, -0.0194, 21.1, 12.7, 8.87);
  lightWell('685054786', 141.1, 223.1, 0.006, 16.9, 16.9, 0.14);

  // Keep entrances independent of the bespoke facades in service_details.js.
  // The old continuous terracotta screens covered the real glazed bays and
  // the former oval roof light conflicted with two rectangular roof lights.
  portal(campusFrame(62.34, 137.05, -0.0032), 11.18, '教工餐厅');
  portal(campusFrame(47.18, 226.93, -pi / 2 - 0.0194), 10.24, '风味餐厅');
  portal(campusFrame(162.58, 224.39, pi / 2 + 0.021), 12.75, '综合办公楼');
  portal(campusFrame(116.1, 134.24, -0.0061), 12.8, '学生活动中心');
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
