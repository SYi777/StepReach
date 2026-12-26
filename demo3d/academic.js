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
        screenWall(street(x), span, h, i + 1, false, i === 4);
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
          if (i === 0) {
            const q = -v + outerSign * 2.61;
            lab.box(x, roofH + 0.94, q, 6.71, 0.51, 6.71, clay);
            lab.box(x, roofH + 1.23, q, 6.86, 0.092, 6.86, cap);
            lab.box(x, roofH + 1.29, q, 5.87, 0.076, 5.87, '#768754');
          }
          for (const s of ends) lab.box(x, h - 0.46, -v + s * (w / 2 - 0.19), span, 0.92, 0.33, clay);
        } else {
          for (const sign of ends) lab.box(x, h - 0.29, -v + sign * (w / 2 - 0.22), span, 0.56, 0.37, clay);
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
    lab.box(l + 6.88, h + 0.42, -mid, 3.33, 0.72, 4.17, '#79726a');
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
