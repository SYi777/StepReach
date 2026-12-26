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
  // not mirrored: the north approach retains its own sheltered entrance.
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
  function lakeWall(f, w) {
    const stride = w / 35,
      start = -w / 2;
    const bank = [3, -3, -5, -3, 6, -3, 3, -3, -3, 3];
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
          if ((k + j) % 3 !== 1) {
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
      lab.box(x, h - 0.27, z, w + 0.66, 0.46, 5.37, '#796e66');
      for (let i = 0; i < 2; i++) {
        const d = z + sign * (i - 0.5) * 2.52;
        lab.box(x, h + 0.12, d, w, 0.45, 2.32, '#344349');
        for (let j = 0; j <= Math.floor(w / 1.63); j++)
          lab.box(x - w / 2 + (j * w) / Math.floor(w / 1.63), h + 0.39, d, 0.058, 0.11, 2.37, '#a6aa9f');
      }
    }
    for (const dz of [-3.4, -2.86]) lab.box(91, h - 0.08, z + sign * dz, 71, 0.27, 0.29, '#a99d8d');
    lab.box(94, h + 0.07, -v + sign * 0.68, span - 6, 1.1, 0.5, clay);
    lab.box(94, h + 0.68, -v + sign * 0.68, span - 5.8, 0.12, 0.56, cap);
  }

  function flight(x, v, rise, base, run, width) {
    const n = Math.ceil(rise / 0.166);
    for (let j = 0; j < n; j++)
      lab.box(
        x + (run * (j + 0.5)) / n,
        base + (rise * (j + 1)) / n - 0.115,
        -v,
        run / n + 0.004,
        0.23,
        width,
        '#b4a798',
      );
    for (const side of ends) {
      const z = -v + (side * width) / 2;
      for (const [y, t, c] of [
        [-0.25, 0.32, concrete],
        [0.93, 0.08, iron],
        [0.54, 0.04, iron],
      ])
        patch(
          lab,
          [x, base + y, z],
          [x + run, base + rise + y, z],
          [x + run, base + rise + y + t, z],
          [x, base + y + t, z],
          c,
        );
      for (let j = 0; j <= 5; j++)
        lab.box(x + (run * j) / 5, base + 0.48 + (rise * j) / 5, z, 0.058, 1.0, 0.058, iron);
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
        if (!north && i === 4) lakeWall(street(x), span);
        else screenWall(street(x), span, h, i + 1, false, i === 4);
        screenWall(court((stop + l) / 2), stop - l, h, i + 1, true);
        const face = facing(l, v, -pi / 2);
        // The western wall is almost entirely brick, with a slot to the side
        // of each landing. A continuous cornice conceals the terrace slab.
        const rise = h - base,
          landing = (inner) => outerSign * (w / 2 - inner);
        const gap = landing(4.02),
          len = 4.32;
        const stair = -landing(4.42);
        const bottom = i ? base - 0.91 : 0;
        // Leave a 4.2 m opening through each brick parapet for the rising stair.
        const cuts = [-w / 2, gap - len / 2, gap + len / 2, stair - 2.1, stair + 2.1, w / 2].sort(
          (a, b) => a - b,
        );
        for (let j = 1; j < cuts.length; j++) {
          const a = cuts[j - 1],
            b = cuts[j],
            u = (a + b) / 2;
          const overStair = i > 0 && Math.abs(u - stair) < 2.1;
          const overLight = Math.abs(u - gap) < len / 2;
          const top = overStair ? h - (i === 4 ? 0.48 : 0.89) : h;
          if (!overStair) face.box(u, h + 0.042, -0.1, b - a, 0.084, 0.61, cap);
          if (overLight) face.box(u, h - 0.78, -0.08, b - a, 1.56, 0.56, clay);
          else face.box(u, (top + bottom) * 0.5, -0.19, b - a, top - bottom, 0.72, clay);
        }
        face.box(gap, base - 0.27, -0.27, len, 1.29, 0.41, clay);
        face.box(gap, base + rise * 0.5, -0.61, len, rise, 0.17, darkClay);
        glass(face, gap, -0.47, len, rise - 1.5, base);
        face.box(gap, base + 0.54, -0.16, len, 1.08, 0.54, clay);
        for (const s of ends)
          face.box(gap + s * 1.1, base + (rise - 1.55) / 2, -0.35, 0.077, rise - 1.55, 0.11, frameGrey);
        if (!i) {
          // Heavy brick lintel with open piers below the first garden.
          glass(face, 0, 0.22, w - 0.64, 4.18);
          for (let j = 0; j <= 9; j++) face.box((j / 9 - 0.5) * (w - 0.82), 2.1, 0.51, 0.73, 4.2, 1.15, clay);
          face.box(0, 5.23, 0.43, w, 2.28, 1.28, clay);
          face.box(0, h + 0.025, 0.46, w + 0.04, 0.11, 1.37, cap);
        }
        const roofH = h - (i < 4 ? 0.89 : 0.48);
        lab.box(x, roofH - 0.18, -v, span, 0.36, w - 0.37, i === 4 ? '#99938b' : '#b8aba0');
        if (i < 4) {
          // Plan shows the flights against the OUTER edges and a planted
          // centre with a low raised square, not a central stair.
          const next = all[i + 1],
            rise = next.h - h + (i === 3 ? 0.41 : 0),
            run = rise * 1.67;
          const stairV = v + outerSign * (w / 2 - 4.42);
          // Flight is outside the setback wall. Landing projects across
          // the parapet to the paving on the next level.
          flight(r - run - 0.3, stairV, rise, roofH + 0.14, run, 3.95);
          lab.box(r + 0.56, roofH + rise + 0.05, -stairV, 1.76, 0.2, 4.04, concrete);
          planter(lab, x, roofH, -v + outerSign * 2.61, span - 3.21, Math.min(w - 13.72, 14));
          // Individual masonry beds, split by paths at the stair returns.
          const zBed = -v + outerSign * 2.61;
          for (const sign of ends) {
            const bedEdge = zBed + sign * 7.32;
            lab.box(x, roofH + 0.39, bedEdge, span - 2.76, 0.78, 0.51, clay);
            lab.box(x, roofH + 0.83, bedEdge, span - 2.68, 0.087, 0.56, cap);
            for (const t of [-1, 0, 1]) {
              const u = x + t * (span - 4) * 0.33;
              lab.box(u, roofH + 0.81, bedEdge - sign * 0.93, 1.26, 0.66, 1.21, '#58663e');
              lab.box(u - 0.12, roofH + 1.23, bedEdge - sign * 0.93, 0.84, 0.22, 0.83, '#718046');
            }
          }
          if (i === 0) {
            const q = -v + outerSign * 2.61;
            lab.box(x, roofH + 0.94, q, 6.71, 0.51, 6.71, clay);
            lab.box(x, roofH + 1.23, q, 6.86, 0.092, 6.86, cap);
            lab.box(x, roofH + 1.29, q, 5.87, 0.076, 5.87, '#768754');
          }
          for (const s of ends) lab.box(x, h - 0.46, -v + s * (w / 2 - 0.19), span, 0.92, 0.33, clay);
        } else {
          for (const sign of ends) lab.box(x, h - 0.29, -v + sign * (w / 2 - 0.22), span, 0.56, 0.37, clay);
          labPlant(span, v, north, h);
          lab.box(x + 6, h + 0.76, -v - outerSign * 6, 10.37, 2.46, 5.35, clay);
          lab.box(x + 6, h + 2.02, -v - outerSign * 6, 10.63, 0.13, 5.59, cap);
          for (let j = 1; j < 11; j++)
            lab.box(l + (j * span) / 11, roofH + 0.02, -v, 0.06, 0.049, w - 0.8, '#625b56');
          if (north)
            face.sign(-3.28, h - 1.71, 0.214, 17.89, 2.14, '教学实验综合楼', '#d6c7b6', 'rgba(0,0,0,0)');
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
  const hall = cluster.find((b) => b.id === '919010294');
  labSection('报告厅 · 西侧前厅与屋面', () => {
    const { lo, hi, l, r, h } = hall,
      mid = (lo + hi) / 2,
      w = hi - lo,
      d = r - l;
    const front = facing(l, mid, -pi / 2);
    lab.box((l + r) / 2, h / 2, -mid, d, h, w, clay);
    lab.box((l + r) / 2, h + 0.06, -mid, d - 0.79, 0.12, w - 0.79, '#968b7f');
    // Transverse break in the roof in the aerial view, with a lighter
    // edge. Exact roof build-up is inferred from the two visible fields.
    lab.box(l + 8.4, h + 0.29, -mid, 4.36, 0.56, w - 0.8, '#b7aca0');
    for (const sign of ends) {
      lab.box(l + 8.4 + sign * 2.18, h + 0.66, -mid, 0.21, 0.24, w - 0.74, cap);
      lab.box((l + r) / 2, h + 0.87, -mid + (sign * w) / 2, d, 0.19, 0.44, '#b39e8b');
    }
    for (let j = 0; j < 12; j++)
      lab.box(l + 11.62 + j * 1.89, h + 0.16, -mid, 0.066, 0.082, w - 0.7, '#685d55');
    for (const s of ends) lab.box((l + r) / 2, h + 0.39, -mid + (s * w) / 2, d, 0.78, 0.37, clay);
    glass(front, 0, 0.1, w - 1.78, 8.28);
    for (let j = -7; j <= 7; j++) front.box(j * 1.33, 4.12, 0.16, 0.102, 8.24, 0.21, frameGrey);
    for (const y of [2.64, 4.13, 6.63, 8.29]) front.box(0, y, 0.24, w - 1.4, 0.12, 0.16, frameGrey);
    for (const s of ends) front.box(s * 9.62, 4.25, 0.9, 1.73, 8.5, 2.17, clay);
    front.box(0, 9.92, 1.05, w, 3.27, 2.22, clay);
    for (let i = 0; i <= 14; i++) front.box((i - 7) * 1.34, 11.85, 1.04, 0.104, 1.4, 2.16, iron);
    front.box(0, 12.91, 1.07, w, 0.23, 2.15, cap);
    portal(front, 8.4);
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
  outerWall.name = '教学实验综合楼 · 临湖红砖窗间墙';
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
