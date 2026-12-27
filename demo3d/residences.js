/* Dormitories. The sill, louvre and sash positions are registered to the
 * 256-pixel bays of architecture.js. Use real reveals for silhouette edges,
 * texture detail for the smallest perforations. All dimensions in metres.
 * https://zsb.bupt.edu.cn/info/1044/1698.htm
 * https://hq.bupt.edu.cn/info/1010/1613.htm
 * https://commons.wikimedia.org/wiki/File:BUPT_shahe_dormitory.jpg
 * The colour and scale of details are estimates, not a facade survey. */
// One atlas shared by all residential blocks. Coordinates refer to panes,
// not entire bays, so the true window jambs remain registered to the grid.
function shahePanes(canvas, surface, mat, glazing) {
  const image = canvas(1024, 1024),
    c = image.getContext('2d');
  // Keep opaque masks in the same atlas so the full-height screens can
  // vary by block and storey without issuing another draw per colour.
  const screens = ['#b69353', '#cdac70', '#a58258', '#3a8382', '#844939', '#b5693b', '#ce8f41', '#995b47'];
  let state = 873097;
  const rng = () => (state = (Math.imul(1664525, state) + 1013904223) >>> 0) / 4294967296;
  const rect = (x, y, w, h, color) => {
    c.fillStyle = color;
    c.fillRect(x, y, w, h);
  };
  for (let i = 0; i < 64; i++) {
    c.save();
    c.translate(128 * (i % 8), 128 * Math.floor(i / 8));
    c.beginPath();
    c.rect(0, 0, 128, 128);
    c.clip();
    if (i >= 32 && i < 40) {
      rect(0, 0, 128, 128, screens[i - 32]);
      // Return shadows of the recessed jambs. The louvres are close
      // pitched in the courtyard photo, not eight widely spaced bars.
      for (let y = 0; y < 128; y += 3) {
        rect(0, y, 128, 1.15, '#1c151694');
        rect(0, y + 1.15, 128, 0.69, '#fff0cc66');
      }
      for (let j = 0; j < 6; j++) {
        rect(0, 0, 128, 3 + j * 1.82, '#21191028');
        rect(0, 0, 5 + j * 3, 128, '#21191026');
        rect(120 - 2 * j, 0, 9 + 2 * j, 128, '#2e222013');
      }
      rect(8, 0, 2, 128, '#efddbd77');
      rect(119, 0, 2, 128, '#201d19aa');
      rect(0, 123, 128, 2, '#f9e9c8aa');
      c.restore();
      continue;
    }
    const top = ['#123c52', '#244459', '#264e66', '#183e53', '#476279', '#293e4c'][i % 6];
    const sky = c.createLinearGradient(0, 0, rng() * 24, 120);
    sky.addColorStop(0, top);
    sky.addColorStop(
      0.58,
      ['#376277', '#3c8196', '#6191a7', '#244555', '#314958', '#7399a8'][Math.floor(6 * rng())],
    );
    sky.addColorStop(1, ['#1f3846', '#283c49', '#384750', '#2e434d'][i % 4]);
    rect(0, 0, 128, 128, sky);
    // Slots 40–45 use the actual blue metal bunks of Yanxi 1. The
    // light wood fit-out and return shelf come from Yanxi 3 and 4.
    const steel = i >= 40 && i < 46,
      enclosed = steel || i >= 48,
      twin = i >= 56;
    const warm = (i * 7) % 11 < 3;
    const offset = 11 + Math.round(21 * rng()),
      right = 109 + Math.round(10 * rng());
    c.save();
    c.globalAlpha = enclosed ? 0.72 : 0.54;
    rect(offset, 21, right - offset, 85, warm ? '#ba9568' : '#314551');
    const polygon = (pts, color) => {
      c.beginPath();
      pts.forEach(([x, y], j) => (j ? c.lineTo(x, y) : c.moveTo(x, y)));
      c.closePath();
      c.fillStyle = color;
      c.fill();
    };
    polygon(
      [
        [0, 0],
        [128, 0],
        [right, 21],
        [offset, 21],
      ],
      warm ? '#a59270' : '#50626b',
    );
    polygon(
      [
        [0, 0],
        [offset, 21],
        [offset, 106],
        [0, 128],
      ],
      enclosed ? '#c9c8b7' : '#233342',
    );
    polygon(
      [
        [128, 0],
        [right, 21],
        [right, 106],
        [128, 128],
      ],
      enclosed ? '#879599' : '#1b2c39',
    );
    polygon(
      [
        [0, 128],
        [offset, 106],
        [right, 106],
        [128, 128],
      ],
      enclosed ? '#adb4b2' : '#283740',
    );
    if (enclosed) {
      const inner = twin ? 62 : offset + 4;
      rect(inner, 25, right - inner - 4, 74, '#1d2c34');
      rect(inner + 3, 28, right - inner - 10, 67, twin ? '#4d6b74' : '#374647');
      if (!twin) {
        // Two opposing sets of desks, bunks and lockers, separated by
        // a light floor. Jambs of the sliding door remain in front.
        rect(inner + 4, 29, right - inner - 12, 66, warm ? '#968578' : '#727578');
        rect(inner + 5, 35, right - inner - 14, 7, '#e2ddcc');
        rect((inner + right) / 2 - 7, 31, 12, 2, '#fffbe3');
        for (const side of [-1, 1]) {
          const x = side < 0 ? inner + 3 : right - 28;
          rect(x, 40, 21, 54, steel ? '#8f928e' : '#a78256');
          rect(x, 53, 21, 42, steel ? '#245073' : '#7a5434');
          rect(x, 51, 21, 3, '#cfc4ab');
          rect(x + 10, 55, 1, 38, '#26190b7a');
          rect(x + 12, 67, 1, 6, '#cebfa4');
          for (let k = 0; k < 4; k++) rect(x + k * 6, 38, 1.4, 12, '#deded2');
        }
        if (!steel) {
          const x = i % 2 ? 3 : 108;
          rect(x, 24, 17, 89, '#807a70');
          for (const y of [25, 53, 83, 110]) rect(x, y, 17, 2.5, '#d6d6ce');
          rect(x, 24, 2, 89, '#ccc9c0');
        }
      }
      rect(twin ? inner + 20 : 65, 24, 3, 77, twin ? '#43494b' : '#d5d4cc');
      if (twin) {
        rect(offset + 3, 26, 29, 69, '#d3d1bc');
        rect(offset + 5, 27, 22, 61, '#586c72');
      }
      rect(11, 13, 110, 2, '#323535');
      rect(11, 15, 110, 1, '#d5d7cf');
      // Ceiling-mounted drying rail and hanging laundry inside the glass.
      for (let m = 0; m < i % 4; m++) {
        const x = 18 + 26 * m,
          h = 42 + Math.round(rng() * 31);
        rect(x + 7, 15, 1.4, 8, '#373737');
        polygon(
          [
            [x + 8, 20],
            [x + 21, 29],
            [x + 19, h],
            [x, h],
            [x - 2, 29],
          ],
          ['#848e9c', '#bba894', '#445663'][m],
        );
        rect(x + 3, 29, 2, h - 31, '#ffffff24');
      }
    } else {
      // Older rooms have a ceiling fixture on the axis and a high
      // indoor air conditioner above the inner partition. The exterior
      // photos show coloured screens, not exposed condenser fans.
      const mid = (offset + right) / 2;
      rect(mid - 7, 14, 14, 2.5, warm ? '#fff6d1' : '#abbcc0');
      rect(mid - 19, 25, 38, 11, '#b5b3aa');
      rect(mid - 17, 34, 34, 3, '#3d433e');
      rect(mid - 17, 35, 34, 1, '#888d86');
      for (const side of [-1, 1]) {
        const x = side < 0 ? offset : right - 21;
        rect(x, 45, 21, 62, i < 16 ? '#344f64' : '#847c66');
        rect(x, 58, 21, 3, '#ddd4ba');
        rect(x + 2, 65, 16, 23, '#1b282d');
        rect(x, 87, 21, 3, '#ae9675');
        rect(x + 1, 44, 1.6, 62, '#cbccbf');
        rect(x + 18, 44, 1.6, 62, '#cbccbf');
      }
      rect(mid - 2, 42, 3, 62, '#989a92');
      rect(offset, 41, right - offset, 2, '#ababa4');
      if (i % 3 === 1) rect(offset + 5, 42, right - offset - 10, 20 + 17 * rng(), '#a6b3bf');
    }
    c.restore();
    // Interior shadow, folded curtains, awning light and reflected horizon.
    rect(0, 0, 128, 8 + rng() * 25, '#0c1c3240');
    rect(0, 120 - rng() * 8, 128, 27, '#1c273442');
    if (rng() > 0.51) rect(23 + rng() * 31, 17 + rng() * 13, 25, 1.5, '#f6ffe8a1');
    const reflect = 45 + rng() * 54;
    for (let j = 0; j < 8; j++) rect(j * 16, reflect - rng() * 9, 16, 87, '#22384821');
    const glare = c.createLinearGradient(0, 0, 48, 123);
    glare.addColorStop(0, '#6589a548');
    glare.addColorStop(0.47, '#afdef82a');
    glare.addColorStop(0.71, '#48667e17');
    glare.addColorStop(1, '#1b30454c');
    rect(0, 0, 128, 128, glare);
    // Old residence panes are mostly reflective in the lawn and S1
    // photographs. Mute the repeated furniture pattern behind the glass.
    if (i < 32 && i % 16 < 14) {
      c.save();
      c.globalAlpha = .34 + .065 * (i % 4);
      rect(0, 0, 128, 128, sky);
      c.restore();
      rect(0, 82 + (i % 6)*3, 128, 28, '#1c333c22');
    }
    for (const side of [-1, 1]) {
      const w = Math.floor(rng() ** 2 * 61);
      const color = ['#c6c3ac', '#81a0a9', '#7897a4', '#d6ccaf', '#8cb8c7', '#c1c4bc'][Math.floor(rng() * 6)];
      for (let x = 0; x < w; x += 2) {
        c.globalAlpha = 0.45 + 0.19 * Math.sin(0.5 * x) + 0.14 * rng();
        rect(side < 0 ? x : 126 - x, 4, 2.25, 124 - rng() * 4, color);
      }
      c.globalAlpha = 1;
    }
    rect(0, 0, 128, 6, '#11192166');
    rect(0, 0, 4, 128, '#11192155');
    rect(0, 121, 128, 2, '#c3dcef4a');
    // Light through the opposite wall of the corridor. Keep furnishings
    // out of the through-glazed lobby, bridges and landing windows.
    if (i === 14 || i === 15 || i === 30 || i === 31) {
      rect(0, 0, 128, 128, i < 16 ? '#22495c' : '#354b55');
      rect(0, 0, 128, 128, sky);
      rect(0, 0, 128, 128, i % 2 ? '#2545516e' : '#739eb84d');
      for (const a of [7, 49, 91]) {
        rect(a, 32, 37, 56, i % 2 ? '#a7bcc121' : '#b8c7c641');
        rect(a + 3, 68, 31, 19, '#233c4d39');
      }
      rect(0, 0, 128, 15, '#152c3670');
      rect(29 + (i % 2) * 38, 9, 34, 2, '#e6efea8c');
      rect(0, 98, 128, 30, '#14293256');
      rect(0, 18, 128, 22, '#d7f4ff17');
      rect(0, 95, 128, 1.6, '#10283486');
      rect(0, 0, 128, 128, glare);
    }
    if (i === 46 || i === 47) {
      rect(0, 0, 128, 128, i === 46 ? '#928e85' : '#ad9e91');
      for (let j = 0; j < 7; j++) {
        const y = j * 18;
        rect(0, y, 128, 2, '#392a2559');
        rect(0, y + 2, 128, 1, '#f3e7cd75');
        rect(j % 2 ? 35 : 85, y + 3, 1, 15, '#65534351');
      }
    }
    c.restore();
  }
  const material = mat({ map: surface(image) });
  const infill = mat({ map: material.map });
  glazing(material);
  return function pane(faces, frame, x, low, high, width, key, profile = 0, depth = 0.008) {
    const face = profile < 0 ? infill : material;
    if (!faces.has(face)) faces.set(face, { vs: [], uv: [] });
    const { vs, uv } = faces.get(face);
    const a = frame.xyz(x - width / 2, low, depth),
      b = frame.xyz(x + width / 2, low, depth);
    const c = frame.xyz(x + width / 2, high, depth),
      d = frame.xyz(x - width / 2, high, depth);
    vs.push(...a, ...b, ...c, ...a, ...c, ...d);
    const pick = 0.5 + 0.49999 * Math.sin(key * 19.833);
    let slot = Math.floor(pick * 14);
    if (profile === 4) slot += 16; // Southern residences.
    if (profile === 5) slot = [14, 15, 30, 31][Math.floor(4 * pick)];
    if (profile === 3) slot = 40 + Math.floor(pick * 6);
    if (profile === 1 || profile === 2) slot = 40 + 8 * profile + Math.floor(pick * 8);
    if (profile < 0) slot = profile === -3 ? 32 + key : 45 - profile;
    const l = ((slot % 8) + 0.026) / 8,
      r = l + 0.1185,
      t = 1 - (Math.floor(slot / 8) + 0.026) / 8,
      v = t - 0.1185;
    uv.push(l, v, r, v, r, t, l, v, r, t, l, t);
  };
}

// The short ends of the new graduate residences are mostly solid. A slim
// vertical band of stair lights runs through the wall from plinth to attic.
function shaheStairEnd({ box, xyz }, length, h, dy, floors, flip, id) {
  // The oblique shows brown full-height panels punctuating the lighter
  // returns. Keep the stair slit recessed behind bands of stone coping.
  const short = id === 'yanxi_5' || id === 'yanxi_6';
  const p = xyz(0, 0, 0), q = xyz(1, 0, 0);
  const yaw = Math.atan2(p[2] - q[2], q[0] - p[0]) - 0.33 - Math.atan(0.044);
  // In the published southwest oblique the long brown strips belong to
  // the returns; the free gables are warm, mostly solid stone with a
  // slim continuous slot. A recessed full-height slot has no white
  // horizontal belts running across it.
  const endWall = Math.abs(Math.sin(yaw)) > 0.95 ||
    (id === 'yanxi_6' && Math.abs(Math.sin(yaw)) > 0.55);
  const tone = endWall ? (short ? '#c0ad9f' : '#c8b8a9') : '#a47f68';
  const mid = flip * length * (endWall ? 0.07 : 0.129),
    slot = Math.min(endWall ? 1.36 : 1.79, length * 0.128);
  box(0, h / 2, 0.146, length, h, 0.37, '#454343');
  for (const s of [-1, 1]) {
    const edge = mid + (s * slot) / 2,
      span = length / 2 - s * edge,
      x = edge + (s * span) / 2;
    box(x, h * 0.5, 0.228, span, h, 0.376, s === flip ? tone : '#bba899');
    box(x, 0.36, 0.36, span, 0.72, 0.2, '#59534d');
    box(x, h - 0.21, 0.3, span, 0.43, 0.36, '#d2c7b8');
    box(edge + s * 0.083, h * 0.5, 0.427, 0.103, h, 0.113, '#caafa0');
    // Expansion joints beside the stair slot. Reach both wall ends while
    // leaving the glazing itself uninterrupted.
    for (let k = 1; k < floors; k += 2) box(x, k * dy, 0.418, span, 0.023, 0.014, '#96897e');
    const cols = Math.max(1, Math.round(span / 1.22));
    for (let j = 1; j < cols; j++)
      box(
        edge + (s * span * j) / cols,
        h * 0.5,
        0.419,
        0.021,
        h - 0.54,
        0.013,
        s === flip ? '#7a665a' : '#93877b',
      );
    for (const k of endWall ? [] : [1, 4, 7, floors - 1]) {
      if (k >= floors || (k === 7 && short)) continue;
      box(x, k * dy, 0.46, span, 0.247, 0.21, '#dccbb7');
      box(x, k * dy - 0.146, 0.426, span, 0.057, 0.108, '#78695e');
    }
  }
  for (let k = 0; k < floors; k++) {
    const paneHeight = endWall ? 0.823 : 0.739;
    box(mid, dy * (k + 0.54), 0.346, slot, paneHeight * dy, 0.06, k % 3 === 1 ? '#436170' : '#344a57');
    box(mid, dy * (k + 0.54), 0.397, 0.057, paneHeight * dy, 0.076, '#887f71');
    box(mid, dy * (k + (endWall ? 0.1285 : 0.17)), 0.43, slot + 0.07, 0.065, 0.297, '#ada395');
    box(mid, dy * (k + 0.72), 0.397, slot, 0.075, 0.076, '#aba28f');
  }
}

// The ground floor is set back from the colonnade. Side returns close the
// ends, allowing a real shadow line and a continuous, walkable gallery.
function shaheLoggia({ box }, l, r, h) {
  const d = r - l,
    n = Math.max(1, Math.round(d / 4.9)),
    w = d / n;
  if (d < 0.25) return;
  box((l + r) / 2, h * 0.5, -2.35, d, h, 0.24, '#b7aa90');
  box((l + r) / 2, h - 0.114, -1.02, d, 0.23, 2.79, '#aca697');
  box((l + r) / 2, 0.023, -0.32, d, 0.05, 4.52, '#b8b5a7');
  for (const side of [l, r]) box(side, h / 2, -1.07, 0.28, h, 2.6, '#aea28b');
  for (let i = 0; i <= n; i++) {
    const u = l + i * w;
    box(u, h / 2, 0.025, 0.51, h, 0.61, '#b5a889');
    box(u, 0.161, 0.025, 0.55, 0.32, 0.655, '#736e61');
    if (i === n) break;
    const mid = u + w / 2;
    box(mid, 0.39 * h, -2.184, 0.685 * w, 0.78 * h, 0.12, '#304554');
    box(mid, h - 0.36, 0.033, w, 0.31, 0.48, '#c1b29b');
    box(mid, 0.17, -2.081, 0.69 * w, 0.299, 0.125, '#58564e');
    for (const level of [0.34, 0.665]) box(mid, h * level, -2.092, w * 0.686, 0.054, 0.114, '#898a7e');
    for (const side of [-1, 1]) {
      box(mid + side * 0.348 * w, h * 0.397, -2.084, 0.1, h * 0.79, 0.205, '#625b51');
      box(mid + side * 0.179 * w, h * 0.43, -2.115, 0.314 * w, h * 0.447, 0.028, i % 3 ? '#385361' : '#546770');
    }
    for (let j = 1; j <= 3; j++)
      box(u + w * (0.5 + (j - 2) * 0.17), 0.391 * h, -2.104, 0.054, 0.78 * h, 0.057, '#a09782');
    box(u + w / 2, h - 0.249, -1.025, 1.22, 0.053, 0.22, '#ece2c9');
    for (let j = 1; j <= 3; j++) box(u + (j * w) / 4, h - 0.125, -1.02, 0.018, 0.24, 2.37, '#776e61');
  }
}
// Dark plate fields, transverse housings and punctuated roof strips traced
// wing by wing on the Jan 2026 Vantor imagery. Offsets are local estimates,
// not surveyed points. The aerial does not resolve the collector technology.
function shaheOldRoofs(model, boxes, campusFrame) {
  const buildings = new Map(model.buildings.map((b) => [b.id, b]));
  const quarter = Math.PI / 2;
  // u,v at centre of the field. Rows ordered south to north in local axes.
  // Each interval is independent, so the heads are cut out of the bands.
  const fields = [
    [
      'yb1',
      -32.5, 134.4,
      0,
      [
        [-26, 26],
        [-26, 26],
        [-18, 16],
        [-18, 8],
      ],
    ],
    [
      'yb3',
      -21.4, 189.1,
      -0.075,
      [
        [-27, 27],
        [-27, 27],
        [2, 27],
        [2, 27],
      ],
    ],
    [
      'yb6',
      -31.5, 250,
      0,
      [
        [-30, 39],
        [-30, 39],
        [-17, -5, 11, 39],
        [-17, -5, 11, 39],
      ],
    ],
    [
      'yn1',
      -21, 60,
      0,
      [
        [-25, 25],
        [-25, 25],
        [-25, 25],
        [-25, 25],
      ],
    ],
    ['yn1', 16.1, 66.8, 0, [[-11, 8]]],
    [
      'yn2',
      -13, 6,
      0,
      [
        [-24, 20],
        [-24, 20],
        [-24, 20],
        [-24, 5],
      ],
    ],
    [
      'yn3',
      -13, -49.1,
      0,
      [
        [-20, 20],
        [-24, 20],
        [-24, 20],
        [-24, 20],
      ],
    ],
    [
      'yn4',
      -22, -103,
      0,
      [
        [-39, 30],
        [-39, 30],
        [-39, 30],
        [-39, -23, -7, 30],
      ],
    ],
    [
      'yn5',
      -18, -225,
      0,
      [
        [-19, 24],
        [-19, 24],
        [-19, 10],
        [-19, 10],
      ],
    ],
    [
      'yn5',
      19, -216,
      quarter,
      [
        [-16, 16],
        [-16, 16],
      ],
    ],
    [
      'yn5',
      -59, -197,
      quarter,
      [
        [-16, 15],
        [-16, 15],
        [-16, 15],
      ],
    ],
    [
      'yn5',
      -56, -163,
      quarter,
      [
        [-6, 6],
        [-6, 6],
        [-6, 6],
        [-6, 6],
      ],
    ],
  ];
  function grouped(id, u, v, yaw) {
    const b = buildings.get(id);
    const f = campusFrame(u, v, yaw);
    return (x, y, z, ...args) => {
      f.box(x, b.h + y, z, ...args);
      boxes[boxes.length - 1][8] = b.name + ' · 屋面实景分区';
    };
  }
  for (const [id, u, v, yaw, rows] of fields) {
    const box = grouped(id, u, v, yaw);
    rows.forEach((row, r) => {
      const z = ((rows.length - 1) / 2 - r) * 3.81;
      for (let j = 0; j < row.length; j += 2) {
        const l = row[j],
          span = row[j + 1] - l;
        const banks = Math.max(1, Math.round(span / 13.7)),
          pitch = span / banks;
        for (let k = 0; k < banks; k++) {
          const x = l + (k + 0.5) * pitch,
            w = pitch - 0.61;
          for (const s of [-1, 1]) {
            box(x, 0.21, z + 1.03 * s, w - 0.4, 0.42, 0.16, '#727977');
            box(x, 0.54, z + 1.36 * s, w + 0.04, 0.12, 0.09, '#afbbc0');
          }
          box(x, 0.47, z, w, 0.16, 2.7, r % 2 ? '#445c67' : '#405661');
          box(x, 0.562, z - 0.78, w, 0.033, 0.095, '#77939e');
          const n = Math.round(w / 1.68);
          for (let i = 0; i <= n; i++)
            box(x + (i / n - 0.5) * w, 0.555, z, 0.038, 0.048, 2.7, i && i < n ? '#849297' : '#b5b8b5');
        }
      }
    });
  }
  // The high service volumes occur in gaps in the plate fields, not in the
  // middle of the rows. Use a recessed door and a louvred return at each head.
  for (const [id, u, v, w, d, yaw = 0] of [
    ['yb1', -55.4, 139.1, 6.3, 5.8],
    ['yb1', -18, 140.4, 9.1, 3.2],
    ['yb3', -40.2, 194.9, 10.3, 4.6, -0.075],
    ['yb3', -27.4, 194.1, 6.1, 4.3, -0.075],
    ['yb6', -54.8, 254.9, 8.9, 5.5],
    ['yb6', -31, 254.8, 7.6, 5.1],
    ['yn1', 12.2, 56.1, 5.6, 7.8],
    ['yn2', -3, 12.4, 7.8, 3.3],
    ['yn3', 12.6, -51.3, 5.1, 9.2],
    ['yn4', -34.6, -97.5, 8.4, 4.6],
    ['yn4', 13.3, -105.1, 6.7, 8.8],
    ['yn5', -45.9, -220.2, 5.2, 6.8],
    ['yn5', -3, -220.9, 7.6, 5.8],
    ['yn5', -47, -180, 6.6, 5.2],
  ]) {
    const box = grouped(id, u, v, yaw);
    box(0, 1.35, 0, w, 2.7, d, '#a69a85');
    box(0, 2.71, 0, w + 0.37, 0.19, d + 0.37, '#d6cdbb');
    box(0, 2.82, 0, w - 0.31, 0.06, d - 0.31, '#817d70');
    box(-0.23 * w, 1.11, d / 2, 1.33, 2.22, 0.16, '#635e53');
    box(-0.23 * w, 1.063, d / 2 + 0.08, 1.16, 2.12, 0.075, '#8d9390');
    box(0.18 * w, 1.53, d / 2, 1.54, 1.28, 0.12, '#414642');
    for (let k = 0; k < 7; k++) box(0.18 * w, 1.01 + k * 0.171, d / 2 + 0.08, 1.48, 0.053, 0.141, '#9e9d96');
  }
  for (const [id, u, v, length, lines] of [
    ['yb2', -60.5, 179.5, 32, 2],
    ['yb4', 17.5, 143, 32, 2],
    ['yb4n', 18.5, 187, 13, 1],
    ['yb5', 18.5, 233.5, 41, 2],
    ['yn1e', 17, 43.6, 10, 2],
    ['yn1b', 17, 26.5, 18, 2],
    ['yn2', 17, 6, 16, 1],
    ['yn2e', 17, -26, 15, 1],
    ['yn3', 17, -49.2, 14, 1],
    ['yn3e', 17, -69, 16, 2],
    ['yn3b', 17, -86.3, 12, 2],
    ['yn4', 16.7, -136, 32, 2],
    ['yn4', -56, -85.2, 13, 1],
  ]) {
    const box = grouped(id, u, v, quarter),
      n = Math.round(length / 4.36);
    for (let i = 0; i < lines; i++) {
      const z = i ? -3.12 : 2.66;
      box(0, 0.055, z, length, 0.109, 0.67, '#898881');
      for (let j = 0; j < n; j++) {
        const x = length * ((j + 0.5) / n - 0.5);
        box(x, 0.34, z, 0.74, 0.67, 0.76, '#636461');
        box(x, 0.74, z, 0.97, 0.14, 0.99, '#c5bfb3');
      }
    }
  }
}

// Match the long rooftop bands and transverse service towers to the Oct 2024
// oblique. Positions use exactly the same west-grid skew as shahe_expansion.
function shaheResidenceCourts(model, boxes, campusFrame, T, scene, towers) {
  const grid = (u, v, a = 0) => campusFrame(u - 0.044 * (v + 162), v - 20 + 0.044 * (u + 217), Math.atan(0.044) + a);
  const group = (from, name) => {
    for (let k = from; k < boxes.length; k++) boxes[k][8] = name;
  };
  for (const [num, x, y, span, hand] of [
    [1, -152, -119, 74, 1],
    [2, -152, -201, 74, 1],
    [3, -251, -118, 74, -1],
    [4, -251, -200, 74, -1],
    [5, -351, -99.5, 59, -1],
    [6, -357.5, -161.5, 42, 1],
  ]) {
    const b = model.buildings.find((v) => v.id === 'yanxi_' + num);
    const start = boxes.length,
      h = b.h,
      { box } = grid(x, y, num === 6 ? -Math.PI / 4 : 0);
    const shaft = hand * (span * 0.5 - 13.2);
    // In the southwest oblique the bands run up to the stair housing.
    // Fit their ends to each shaft and parapet rather than applying
    // the same lateral offset to all three lengths of wing.
    const innerLimit = Math.abs(shaft) - 3.39 - 0.56;
    const outerLimit = span * 0.5 - 2.13;
    const n = Math.floor((outerLimit + innerLimit) / 2);
    for (let i = -2; i <= 2; i++) {
      const offset = (hand * (innerLimit - outerLimit)) / 2,
        d = i * 3.32;
      for (const s of [-1, 1]) box(offset, h + 0.2, d + s * 0.78, n * 2, 0.4, 0.131, '#6d7376');
      box(offset, h + 0.471, d, n * 2, 0.129, 2.085, '#354b60');
      for (let k = 0; k <= n; k++) box(offset + (k - n / 2) * 2, h + 0.54, d, 0.033, 0.045, 2.086, '#b4b8b6');
      for (let z of [-1, 0, 1]) box(offset, h + 0.54, d + z * 1.023, n * 2, 0.038, 0.038, '#939fa2');
    }
    box(shaft, h + 1.59, 0, 6.37, 3.18, 15.85, '#b3a697');
    box(shaft, h + 3.21, 0, 6.78, 0.22, 16.18, '#ddd6c9');
    box(shaft, h + 3.342, 0, 6.16, 0.05, 15.48, '#9a9b96');
    // Roof access and a set-back screened service yard on the return.
    for (const s of [-1, 1]) {
      box(shaft + s * 3.18, h + 1.11, -3.2, 0.125, 2.22, 1.42, '#5d605d');
      box(shaft + s * 3.26, h + 1.06, -3.2, 0.055, 2.12, 1.22, '#868783');
      box(shaft + s * 3.45, h + 2.31, -3.2, 0.68, 0.095, 1.78, '#bcbab3');
      box(shaft + s * 3.26, h + 0.91, 2.84, 0.15, 1.82, 5.18, '#48484a');
      for (let k = 0; k < 8; k++) box(shaft + s * 3.33, h + 0.18 + k * 0.217, 2.84, 0.126, 0.077, 5.18, '#858584');
    }
    for (const s of [-1, 1]) {
      box(shaft, h + 1.61, s * 7.932, 3.58, 1.93, 0.122, '#4d504e');
      for (let j = -4; j <= 4; j++) box(shaft, h + 1.61 + j * 0.21, s * 8, 3.58, 0.071, 0.178, '#898885');
      box(shaft + s * 3.19, h + 0.3, 0, 0.16, 0.581, 15.88, '#81786b');
    }
    if (num < 5) {
      const f = grid(x + hand * (span * 0.5 - 9.7), y + (num % 2 ? -1 : 1) * (num <= 2 ? 16 : 21), Math.PI / 2);
      for (let z of [-6, -3, 0, 3, 6]) {
        const w = num <= 2 ? 9 : 17;
        f.box(0, h + 0.39, z, w, 0.245, 2.05, '#435365');
        for (let k = -w / 2; k <= w / 2; k += 1.5) f.box(k, h + 0.546, z, 0.052, 0.067, 2.04, '#a7adab');
        for (let k of [-0.7, 0.7]) f.box(0, h + 0.15, z + k, w, 0.3, 0.142, '#646a6a');
      }
    }
    group(start, b.name + ' · 屋面板带与楼梯间');
  }
  // Low stone edging and pedestrian paving in the residential courtyards.
  const gardenStart = boxes.length;
  for (const [x, y, w, d, angle] of [
    // The Yanbei court has a long axial strip between two lawns.
    // Its paving is laid out separately below to meet the gallery.
    [-20, 33, 50, 28, 0.012],
    [-18, -76, 49, 26, 0],
    [-24.5, 222, 53, 25, 0],
  ]) {
    const { box } = campusFrame(x, y, angle);
    const n = Math.ceil(w / 1.12);
    for (let j = 0; j < n; j++) {
      const u = ((j + 0.5) * w) / n - w / 2;
      for (const side of [-1, 1]) {
        box(u, 0.037, side * 0.564, w / n - 0.012, 0.052, 1.12, j % 3 ? '#aaa698' : '#b0afa1');
        box(u, 0.089, side * (d / 2), w / n - 0.01, 0.169, 0.18, '#a79e8b');
        if (j % 2 === 1) box(u, 0.091, side * 1.22, 1.09, 0.171, 0.123, '#a79d86');
      }
    }
    for (let j = 0; j < Math.floor(d / 1.01); j++) {
      const z = -d / 2 + 0.52 + j * 1.01;
      for (const u of [-w * 0.285, w * 0.215]) box(u, 0.044, z, 1.28, 0.043, 0.87, '#b0ada1');
      for (const u of [-w / 2, w / 2]) box(u, 0.089, z, 0.18, 0.169, 1.009, '#ac9f88');
    }
    for (const u of [-w * 0.38, w * 0.4])
      for (const s of [-1, 1]) {
        for (const a of [-1, 1]) box(u + a * 0.714, 0.241, s * 1.97, 0.12, 0.375, 0.59, '#61615d');
        for (let i = -2; i <= 2; i++) box(u, 0.472, s * 1.97 + i * 0.121, 2.23, 0.092, 0.112, '#885a3b');
      }
  }
  // In the university photograph the court return is an open ramp with
  // horizontal metal guards. It reaches the south gallery from a raised
  // terrace. A conventional glass-roofed bike shelter here hid that view.
  // The nearest edge is north of v=144, clear of the D1 west door at 134.5.
  const lawn = campusFrame(-31.8, 161.21, -0.018);
  // The west entrance and the terrace have paved forecourts at either end.
  // Keep the two lawns intact: the four generic cross paths and seats
  // previously stood directly in front of the open arcade.
  for (const side of [-1, 1]) {
    lawn.box(side * 19.17, 0.04, 0, 3.46, 0.075, 33.2, '#bfb8a9');
    lawn.box(0, 0.04, side * 15.76, 34.91, 0.075, 1.68, '#c5beae');
    lawn.box(0, 0.096, side * 1.14, 34.92, 0.104, 0.13, '#b9b5a9');
    lawn.box(0, 0.084, side * 14.87, 34.91, 0.13, 0.12, '#ada798');
    for (const end of [-1, 1]) lawn.box(end * 17.38, 0.078, side * 8.04, 0.116, 0.14, 13.57, '#aaa392');
  }
  for (let i = 0; i < 32; i++) {
    lawn.box((i - 15.5) * 1.09, 0.047, 0, 1.079, 0.078, 2.15, i % 3 ? '#c5bdad' : '#beb6a8');
  }
  const court = campusFrame(-2.45, 163.3);
  court.box(0, 0.707, 0, 18.3, 1.414, 7.3, '#aa9d84');
  court.box(0, 1.446, 0, 18.48, 0.12, 7.49, '#c9bda5');
  for (let i = 0; i < 12; i++) {
    court.box((i - 5.5) * 1.518, 0.713, 3.661, 1.501, 1.383, 0.044, '#c1b196');
  }
  function guard(f, x, z, span, level) {
    const count = Math.ceil(span / 1.62);
    for (let i = 0; i <= count; i++)
      f.box(x, level + 0.536, z + span * (i / count - 0.5), 0.043, 1.079, 0.058, '#717775');
    for (const y of [0.24, 0.449, 0.665, 0.869, 1.084])
      f.box(x, level + y, z, y > 1 ? 0.069 : 0.037, y > 1 ? 0.067 : 0.032, span, y > 1 ? '#a28a63' : '#919899');
  }
  for (const side of [-1, 1]) guard(court, side * 9.13, 0, 7.37, 1.5);
  const southRail = campusFrame(-2.45, 159.65, Math.PI / 2);
  guard(southRail, 0, -8.18, 1.83, 1.5);
  guard(southRail, 0, 2.603, 13.01, 1.5);
  // From the west, the open connector slopes from the terrace towards
  // the recessed gallery. Match those two levels instead of ending a
  // horizontal slab 1.5 m above the pavement. The pitch is an estimate.
  const link = campusFrame(-8.06, 151.36);
  const rise = 1.42, run = 16.67, slope = Math.atan2(rise, run);
  const incline = new T.Group();
  incline.name = '雁北园 · 庭院斜桥';
  incline.position.set(...link.xyz(0, 0.79, 0));
  incline.rotation.order = 'YXZ';
  incline.rotation.set(slope, 0.33, 0);
  const span = Math.hypot(rise, run);
  const materials = new Map();
  function member(x, y, w, h, tint) {
    if (!materials.has(tint)) materials.set(tint, new T.MeshLambertMaterial({ color: tint }));
    const mesh = new T.Mesh(new T.BoxGeometry(w, h, span), materials.get(tint));
    mesh.name = incline.name;
    mesh.position.set(x, y, 0);
    incline.add(mesh);
  }
  member(0, -0.154, 3.29, 0.308, '#b7ae9b');
  for (const side of [-1, 1]) {
    member(1.6 * side, -0.106, 0.114, 0.436, '#cac9be');
    for (const h of [0.23, 0.455, 0.68, 0.89, 1.08]) {
      const r = h > 1 ? 0.063 : 0.034;
      member(side * 1.571, h, r, r, h > 1 ? '#a28a63' : '#919899');
    }
    for (let j = 0; j <= 11; j++) {
      link.box(1.571 * side, 0.62 + rise * j / 11, run * (0.5 - j / 11), 0.05, 1.09, 0.05, '#717775');
    }
  }
  // Bake rotations into the meshes. The exporter and the interactive scene
  // then see the same world-space geometry, including both handrails.
  incline.updateMatrixWorld(true);
  for (const part of [...incline.children]) {
    part.geometry.applyMatrix4(part.matrixWorld);
    part.position.set(0, 0, 0);
    part.receiveShadow = true;
    part.castShadow = true;
    scene.add(part);
    towers.push(part);
  }
  // Cap the exposed rear edge of the podium. The earlier freestanding
  // ten-step flight here could not be identified in the court photograph.
  guard(campusFrame(-2.45, 166.95, Math.PI / 2), 0, 0, 18.27, 1.5);
  for (let i = 0; i < 12; i++) {
    court.box((i - 5.5) * 1.518, 0.71, -3.664, 1.505, 1.38, 0.041, '#c1b196');
  }
  // Yellow soffit and the narrow dark openings in the masonry core to
  // the left of the balconies are conspicuous from the crossing.
  const east = campusFrame(7.5, 146.22, -Math.PI / 2);
  for (const s of [-1, 1]) east.box(s * 1.981, 1.72, -0.149, 0.199, 3.44, 1.139, '#c18c3a');
  east.box(0, 3.19, -0.15, 4.16, 0.389, 1.147, '#d1a459');
  const low = campusFrame(7.5, 170, -Math.PI / 2);
  for (const s of [-1, 1]) {
    low.box(s * 6.91, 1.75, -1.21, 0.78, 3.5, 1.83, '#b7ac95');
    low.box(s * 6.91, 0.16, -1.21, 0.89, 0.32, 1.98, '#716a5c');
  }
  // Deep yellow cheeks at both ends of the low gallery. Two additional
  // supports and a windowed recess are visible under its right half.
  low.box(0, 3.34, -1.48, 15.83, 0.26, 3.04, '#d8b980');
  for (const x of [-7.55, 7.55]) low.box(x, 1.618, -1.52, 0.18, 3.236, 3.04, '#ce9339');
  for (const x of [0.31, 5.85]) {
    low.box(x, 1.62, -1.27, 0.81, 3.24, 1.76, '#bbaa91');
    low.box(x, 0.17, -1.27, 0.89, 0.335, 1.87, '#7f715a');
  }
  low.box(3.04, 1.576, -2.076, 4.91, 3.15, 0.17, '#9d9283');
  low.box(3.04, 1.46, -1.966, 4.84, 1.423, 0.074, '#394647');
  for (let j = -3; j <= 3; j++) low.box(3.04 + 0.78 * j, 1.46, -1.912, 0.053, 1.429, 0.05, '#83857d');
  low.box(3.04, 1.489, -1.901, 4.84, 0.053, 0.073, '#83857d');
  for (let i = 0; i <= 10; i++) low.box((i - 5) * 1.55, 7.65, -0.33, 0.056, 1.29, 0.069, '#77766b');
  for (const h of [7.67, 7.995, 8.274]) low.box(0, h, -0.33, 15.59, 0.045, 0.055, '#898a81');
  group(gardenStart, '公寓内庭 · 花园与露台连桥');
}

// Only exposed walls need a full exterior. In particular the open bottom
// of a passage must not acquire a wall. A touching face of the taller block
// is retained whenever visible above or below its neighbour.
function shahePartyWall(b, buildings, x, y, a, z) {
  if (b.style === 'dorm') return false;
  const dx = a - x,
    dy = z - y,
    d = Math.hypot(dx, dy);
  for (const q of buildings) {
    if (q === b || q.style !== b.style || q.h < b.h || (q.lift || 0) > (b.lift || 0)) continue;
    for (let i = 0; i < q.pts.length; i++) {
      const [u, v] = q.pts[i],
        [s, t] = q.pts[(i + 1) % q.pts.length];
      if (Math.abs(dx * (v - y) - dy * (u - x)) > 0.005 * d || Math.abs(dx * (t - y) - dy * (s - x)) > 0.005 * d)
        continue;
      if ((u - a) * dx + (v - z) * dy >= -0.005 * d && (s - x) * dx + (t - y) * dy <= 0.005 * d) return true;
    }
  }
  return false;
}

// BUPT's courtyard photo shows open corner galleries on the east return.
// The S1 view shows a double-width cut one storey below the parapet.
// Positions relative to the window grid are estimates from those views.
function shaheBalcony(b, angle, n, floors) {
  if (b.id === 'yb4' && Math.sin(angle - 0.33) < -0.96)
    return { start: Math.max(0, n - 6), end: n - 5, low: 1, high: floors };
  if (b.id === 'yn1' && Math.cos(angle - 0.33) < -0.96)
    return { start: n - 4, end: n - 2, low: floors - 2, high: floors - 1 };
  return null;
}

function shaheCutBalcony({ box }, p, bay, length, dy, north) {
  const w = (p.end - p.start) * bay,
    mid = ((p.start + p.end) * bay) / 2 - length / 2;
  const face = north ? '#b8ae9b' : '#b19a8d';
  const depth = north ? 2.73 : 2.12;
  const h = (p.high - p.low) * dy,
    y = p.low * dy + h / 2;
  box(mid, y, -depth, w, h, 0.2, '#685f56');
  for (const s of [-1, 1]) box(mid + s * (w / 2 - 0.087), y, -depth / 2, 0.18, h, depth, face);
  box(mid, p.high * dy - 0.11, -depth / 2, w, 0.24, depth, face);
  for (let k = p.low; k < p.high; k++) {
    const y0 = k * dy;
    box(mid, y0 + 0.083, -depth / 2, w, 0.31, depth, face);
    box(mid, y0 + 1.34, -depth + 0.124, w - 0.83, 2.23, 0.09, '#243c45');
    for (let j = 0; j <= 4; j++) {
      const u = mid + (j / 4 - 0.5) * (w - 0.81);
      box(u, y0 + 1.34, -depth + 0.193, 0.071, 2.27, 0.089, '#8b8f87');
    }
    // The Yanbei end loggias have pale horizontal rails, unlike the
    // fine pickets at the inset balcony on the Yannan north elevation.
    const count = Math.ceil(w / (north ? 1.28 : 0.146));
    for (let j = 1; j < count; j++)
      box(mid + (j / count - 0.5) * w, y0 + 0.74, -0.19, north ? 0.044 : 0.021, 1.07, 0.039, '#4f5251');
    for (const y of north ? [0.38, 0.58, 0.79, 0.99, 1.19, 1.31] : [0.36, 1.19, 1.31])
      box(mid, y0 + y, -0.17, w, 0.046, 0.071, north ? '#9b9b8c' : '#636666');
  }
}

// The west face of the low gallery has discrete square lights and a
// double screen. Its taller neighbour is a largely blind masonry core.
// The lateral position of the core is inferred from the BUPT photo.
function shaheYanbeiCourtWall(f, b, length, faces, panes) {
  const { box } = f;
  const low = b.id === 'yb4low';
  const bottom = b.lift || 0;
  const tone = low ? '#bcad97' : '#bcb39f';
  // Backing in front of the generic short-end texture. The soffit
  // below the gallery remains entirely open.
  box(0, (bottom + b.h) / 2, 0.084, length, b.h - bottom, 0.193, tone);
  if (low) {
    for (const u of [-0.345, -0.154, 0.12, 0.316]) {
      const x = length * u;
      box(x, bottom + 1.98, 0.202, 1.63, 1.65, 0.088, '#383e40');
      panes(faces, f, x, bottom + 1.216, bottom + 2.741, 1.523, 86 * u, 5, 0.249);
      box(x, bottom + 2.357, 0.275, 1.56, 0.047, 0.079, '#52514a');
      box(x + Math.sign(u) * 0.211, bottom + 1.966, 0.274, 0.05, 1.527, 0.074, '#484944');
    }
    for (const u of [-0.436, -0.246, -0.044, 0.031, 0.219, 0.418])
      panes(faces, f, u * length, bottom + 0.393, bottom + 2.832, 0.505, 1, -3, 0.203);
    box(0, b.h - 0.131, 0.236, length, 0.34, 0.28, '#c9bda6');
    box(0, bottom + 0.153, 0.236, length, 0.345, 0.238, '#b7ad93');
    return;
  }
  // Vertical masonry joints and narrow landing lights. The exact
  // spacing cannot be measured from the oblique.
  for (let j = -3; j <= 3; j++)
    box((j * length) / 8, b.h / 2, 0.189, 0.021, b.h, 0.02, '#968f80');
  for (let k = 2; k < 6; k++) {
    const y = (k + 0.54) * (b.h / 6);
    for (const u of [-0.124, 0.365]) {
      const x = length * u;
      box(x, y, 0.224, 0.57, 1.063, 0.123, '#4b4a42');
      panes(faces, f, x, y - 0.46, y + 0.459, 0.463, 82 * u + k, 5, 0.289);
      box(x, y + 0.071, 0.312, 0.52, 0.044, 0.091, '#5a5a4e');
      box(x, y - 0.507, 0.27, 0.664, 0.082, 0.263, '#d3cbb2');
    }
  }
}

// The BUPT courtyard photograph and the view from the S1 information
// building show banks of narrow lights and wider communal windows interrupting
// the room module. Positions in adjacent wings are estimates, indexed from
// the corner so that the profiles do not move with the material seed.
function shaheDormWindowRun(f, b, n, end) {
  if (b.style === 'dorm' || n < 3) return () => null;
  const a = f.xyz(0, 0, 0), v = f.xyz(1, 0, 0);
  const r = Math.atan2(a[2] - v[2], v[0] - a[0]) - 0.33;
  const face = ['S', 'E', 'N', 'W'][(Math.round(r / (Math.PI / 2)) + 4) % 4];
  const id = b.id + face;
  // A three-slit opening occupies one room bay. The four-bay passage
  // is much more solid than the older curtain-wall approximation.
  const runs = {
    yb1N: [3, 4], yb2E: [2, 3], yb3S: [8, 9], yb4E: [-4, -3],
    yb5W: [5, 6], yb5E: [-6, -7], yb6S: [-4, -5], yb6N: [6, 7],
    yn1N: [-8, -7], yn2S: [6, 7], yn2N: [-7, -8], yn3N: [-6, -7],
    yn3S: [4, 5], yn4E: [6, 7], yn4N: [-5, -6], yn5S: [8, 9], yn5W: [-8, -9],
  };
  const run = !end && runs[id];
  return (j, k) => {
    if (id === 'yb4W' && j < 4 && k > 0) return j === 0 ? 'core' : 'court';
    if (id === 'yb6N' && n > 14 && j === 7) return 'pair';
    if (id === 'yn1N') {
      if (!k && j >= n - 9 && j < n - 5) return 'lobby';
      if (j === n - 4 || j === n - 3) return 'inset';
      if (k > 0) return null;
    }
    // Transom bays on the street returns repeat the paired public-space
    // windows. The window over the north passage sits behind a deep frame.
    if (['yn1bE', 'yn2bE', 'yn3bE', 'yn3nE'].includes(id)) {
      return (j % 3 === 1) ? 'hall' : 'pair';
    }
    if (id === 'yb4passN') return j === 1 ? 'slits' : 'hall';
    if (end && ['yn1E', 'yn1eE', 'yn2E', 'yn2eE', 'yn3E', 'yn3eE'].includes(id))
      return j === (id === 'yn2E' ? 1 : n - 2) ? 'slits' : 'pair';
    if (!run || n < 9) return null;
    if (j === (run[0] + n) % n) return b.style === 'north' ? 'slits' : 'pair';
    if (j === (run[1] + n) % n) return 'hall';
    return null;
  };
}

// Fit the returns over the textured backing. Opaque spandrels and piers
// come out further than the glass, leaving the lower gallery unobstructed.
function shaheDormWindowGroup(f, kind, x, y, w, h, north, faces, panes, seed) {
  const { box } = f;
  const stone = north ? '#b8ae9b' : '#b09b8f';
  if (kind === 'core') {
    // The low gallery abuts a solid stair core on the left of the four
    // regular upper windows; it has small staggered landing lights.
    box(x, y + 0.5 * h, 0.243, w, h, 0.295, '#bbb19d');
    for (const side of [-1, 1]) {
      const u = x + 0.28 * side * w;
      const v = y + h * (side > 0 ? 0.27 : 0.7);
      const sw = side > 0 ? 0.36 : 0.26;
      const sh = side > 0 ? 0.86 : 0.43;
      box(u, v, 0.398, sw + 0.074, sh + 0.068, 0.076, '#9c9480');
      panes(faces, f, u, v - sh / 2, v + sh / 2, sw, seed + side, 5, 0.444);
      box(u, v - sh / 2, 0.437, sw + 0.14, 0.045, 0.14, '#cec5ab');
    }
    for (let k = 0; k < 4; k++) box(x, y + k * h / 4, 0.394, w, 0.016, 0.014, '#968a78');
    return;
  }
  const lobby = kind === 'lobby', hall = kind === 'hall', inset = kind === 'inset';
  const count = kind === 'slits' ? 3 : hall || inset ? 1 : 2;
  const step = w / count, sill = lobby ? 0.065 : hall ? 0.157 : kind === 'slits' ? 0.165 : 0.363;
  const base = y + h * sill, head = y + h * (lobby ? 0.974 : 0.894);
  const depth = lobby ? 0.357 : north ? 0.293 : 0.239;
  const width = step * (lobby ? 0.97 : kind === 'slits' ? 0.51 : hall ? 0.804 : 0.676);
  const reveal = lobby ? 0.108 : 0.189;
  const trim = lobby ? '#363a3c' : inset ? '#977f72' : stone;
  box(x, (base + y) / 2, depth, w, base - y, reveal * 1.9, lobby ? '#484948' : inset ? trim : stone);
  box(x, (head + y + h) / 2, depth, w, y + h - head, reveal * 1.9, lobby ? trim : stone);
  for (let i = 0; i < count; i++) {
    const mid = x + (i + 0.5 - count / 2) * step;
    panes(faces, f, mid, base, head, width + 0.009, seed + i * 0.63, inset ? 4 : 5, depth);
    for (const s of [-1, 1])
      box(mid + s * (step + width) / 4, (base + head) / 2, depth, (step - width) / 2, head - base, reveal * 1.9, trim);
    box(mid, head - 0.38, depth + 0.034, width, 0.057, 0.088, '#323a3b');
    box(mid, base + 0.012, depth + reveal / 2, width + 0.05, 0.071, reveal + 0.066, lobby ? '#484a46' : '#92887b');
    for (const s of [-1, 1])
      box(mid + s * (width / 2 - 0.026), (base + head) / 2, depth + 0.033, 0.052, head - base, 0.08, '#454748');
    if (lobby) {
      box(mid, head+.009, depth+.157, step, .104, .285, '#242e30');
      box(mid, base+.086, depth+.093, width, .162, .165, '#465255');
      for(const y of [base+.65,base+1.74])
        box(mid,y,depth+.064,width,.039,.061,'#586268');
      box(mid, base + 0.93, depth + 0.047, width, 0.055, 0.105, '#39454a');
      box(mid, head - 0.82, depth + 0.054, width, 0.041, 0.101, '#3f4b50');
      box(mid + 0.14 * width, (head + base) / 2, depth + 0.047, 0.041, head - base, 0.086, '#3f4749');
    }
    if (hall || kind === 'pair' || inset)
      box(mid + width * (hall ? 0.174 : -0.11), (base + head) / 2, depth + 0.035, 0.06, head - base, 0.089, '#363e3d');
    if (inset) {
      // Keep both sides of the deep double-bay cutout in shadow. The
      // lower part is a painted sill, with a dark horizontal return.
      panes(faces, f, mid, y + 0.124 * h, base - 0.066, width, seed, -2, depth + reveal + 0.003);
      box(mid, base - 0.046, depth + 0.17, width + 0.055, 0.077, 0.163, '#645652');
    }
    if (hall) {
      box(mid, base + 0.84, depth + 0.042, width, 0.052, 0.097, '#3b4647');
      box(mid + width * 0.29, (base + head) / 2, depth + 0.037, 0.058, head - base, 0.087, '#353e41');
    }
  }
  if (kind === 'pair') {
    const d = depth + reveal * 0.95 + 0.011;
    panes(faces, f, x, y + 0.146 * h, head, 0.097 * w, north ? 3 : 4, -3, d);
    box(x, head, d + 0.036, 0.103 * w, 0.053, 0.131, '#665247');
    box(x, y + 0.146 * h, d + 0.032, 0.103 * w, 0.051, 0.124, '#938579');
  }
}

// A pale rendered reveal and a louvred solid sill, registered to a
// single bay. In the S1 and Yanbei photographs most of the openings
// are half-height casements. Tall glazing belongs to specific common
// rooms, not to the fourth tile of the repeating facade texture.
function shaheResidenceBay(f, faces, panes, north, x, y, w, h, key, vent, reverse) {
  const { box } = f;
  const cap = north ? '#b8ae9b' : '#b59e90';
  const d = north ? 0.298 : 0.246;
  const side = reverse ? -1 : 1;
  const head = y + 0.877 * h, base = y + 0.382 * h, bottom = y + 0.119 * h;
  const pane = x - w * side * 0.108;
  const grille = x + w * side * 0.316;
  const light = w * 0.547, slot = w * 0.121;
  const centre = (head + bottom) * 0.5;
  // Opaque returns cover the corresponding old texture and the reveal
  // continues round the window without any grille across the pane.
  box(x, y + 0.5 * h, d, w, h, 0.064, cap);
  const recess = d + 0.037;
  panes(faces, f, pane, base, head, light, key, north ? 0 : 4, recess);
  panes(faces, f, pane, bottom, base, light, 0, north ? -1 : -2, recess);
  panes(faces, f, grille, bottom, head, slot, vent, -3, recess);
  for (const u of [-0.441, 0.211, 0.439]) {
    const width = u === 0.211 ? 0.089 : 0.118;
    box(x + w * u * side, centre, d + 0.087, w * width, head - bottom, 0.166, cap);
  }
  box(x, y + 0.0595 * h, d + 0.087, w, 0.119 * h, 0.166, cap);
  box(x, y + 0.9385 * h, d + 0.087, w, 0.123 * h, 0.166, cap);
  box(pane, base, d + 0.108, light + 0.033, 0.065, 0.213, north ? '#847f71' : '#95877e');
  box(pane + 0.104 * light * side, (base + head) / 2, recess + 0.037, 0.051, head - base, 0.074, '#343f45');
  box(pane, head - 0.33, recess + 0.037, light, 0.055, 0.079, '#343f45');
  for (const s of [-1, 1])
    box(pane + s * (light / 2 - 0.021), (base + head) / 2, recess + 0.032, 0.042, head - base, 0.072, '#424a49');
}


// The outer lawn photograph has a different pattern to the inner court.
// Each pair of sleeping rooms shares a wide pier. The service screens are
// mirrored and recessed, with a continuous solid ribbed panel under the glass.
function shaheGardenBay(f, faces, panes, x, y, w, h, side, north, key, open) {
  const { box } = f;
  const cap = north ? '#b8a28b' : '#b39a90';
  const dark = north ? '#2e4343' : '#36393b';
  const center = x - side * 0.104 * w,
    grate = x + side * 0.312 * w;
  const span = w * 0.568,
    slot = w * 0.117;
  const foot = y + 0.106 * h,
    sill = y + 0.368 * h,
    top = y + 0.899 * h;
  const axis = (foot + top) / 2,
    transom = top - 0.34;
  // The wall behind the recess masks the previous atlas, including the
  // repeated full-height glass. Open windows and jambs stop below the fanlight.
  box(x, y + 0.5 * h, 0.306, w, h, 0.065, cap);
  for (const [a, b] of [
    [-0.5, -0.388],
    [0.18, 0.2535],
    [0.3705, 0.5],
  ]) {
    box(x + (side * w * (a + b)) / 2, axis, 0.421, (b - a) * w, top - foot, 0.18, cap);
  }
  for (const [a, b] of [
    [y, foot],
    [top, y + h],
  ])
    box(x, (a + b) / 2, 0.421, w, b - a, 0.18, cap);
  panes(faces, f, center, sill, top, span, key, north ? 0 : 4, 0.355);
  panes(faces, f, center, foot, sill, span, 0, north ? -1 : -2, 0.355);
  panes(faces, f, grate, foot, top, slot, north ? 3 : 4, -3, 0.355);
  // Daylight catches the edges of the window sill, not the full apron.
  box(center, sill, 0.44, span + 0.033, 0.049, 0.211, north ? '#786c5f' : '#8e7a71');
  for (const a of [-1, 1]) {
    box(center + a * (span / 2 - 0.018), (sill + top) / 2, 0.389, 0.036, top - sill, 0.064, dark);
    box(grate + a * (slot / 2 - 0.014), axis, 0.375, 0.028, top - foot, 0.061, '#4c423b');
  }
  box(center, top - 0.02, 0.39, span, 0.04, 0.068, dark);
  box(center, transom, 0.395, span, 0.049, 0.071, dark);
  box(center + side * span * 0.138, (sill + top) / 2, 0.396, 0.046, top - sill, 0.072, dark);
  if (y < 7.2) {
    // True shadow lines for the apron at pedestrian distance.
    for (let i = 1; i < 7; i++) box(center, foot + ((sill - foot) * i) / 7, 0.365, span, 0.018, 0.022, '#77675c');
    for (let i = 0; i < 16; i++)
      box(grate, foot + ((top - foot) * (i + 0.5)) / 16, 0.385, slot, 0.025, 0.056, north ? '#357b78' : '#7e4838');
  }
  if (!open) return;
  const yaw = 0.396 * side,
    width = span * 0.353,
    height = transom - sill - 0.075;
  const cy = (sill + transom) / 2;
  const cx = center + side * (0.493 * span - (width * Math.cos(yaw)) / 2);
  const z = 0.407 + 0.5 * width * Math.abs(Math.sin(yaw));
  box(cx, cy, z, width, height, 0.042, dark, yaw);
  box(
    cx + 0.026 * Math.sin(yaw),
    cy,
    z + 0.026 * Math.cos(yaw),
    width - 0.082,
    height - 0.087,
    0.013,
    '#587987',
    yaw,
  );
}

// Low rails, small openings and a thin weather hood on the lawn-facing
// side of the older block. The source shows a side court, not a delivery
// vestibule. Keep these features off the dispatch route and vehicle doors.
function shaheLawnEdge(f, bay, n, dy, faces, panes) {
  const { box } = f;
  const x = (n / 2 - 4) * bay;
  const steel = '#454e4c';
  box(x, dy / 2, 0.394, 2 * bay, dy, 0.292, '#a78f7c');
  const hatch = x + 0.38 * bay;
  box(hatch, 1.08, 0.548, 1.85, 2.16, 0.08, steel);
  for (const side of [-1, 1]) {
    box(hatch + side * 0.447, 1.09, 0.598, 0.858, 2.031, 0.054, '#243435');
    box(hatch + side * 0.084, 1.14, 0.66, 0.025, 0.369, 0.049, '#b6b7b0');
  }
  for (const a of [-0.51, 0.31]) {
    const u = x + a * bay,
      width = a < 0 ? 1.63 : 0.71;
    const sill = a < 0 ? 1.07 : 2.49;
    panes(faces, f, u, sill, 3.12, width, 4, 5, 0.56);
    for (const b of [-0.5, 0, 0.5]) box(u + width * b, (sill + 3.12) / 2, 0.589, 0.045, 3.12 - sill, 0.072, steel);
    for (const y of [sill, 3.12]) box(u, y, 0.602, width + 0.07, 0.058, 0.113, steel);
    if (a < 0) {
      for (let j = 0; j < 11; j++) box(u + (j - 5) * 0.143, 2.11, 0.736, 0.021, 2.08, 0.025, '#626867');
      for (const y of [1.13, 2.67, 3.08]) box(u, y, 0.746, 1.63, 0.033, 0.043, steel);
    }
  }
  const canopy = x + 0.39 * bay;
  box(canopy, dy - 0.15, 1.23, 3.81, 0.078, 1.84, '#607373');
  for (let j = -2; j <= 2; j++) box(canopy + j * 0.927, dy - 0.208, 1.25, 0.066, 0.104, 1.99, steel);
  box(canopy, dy - 0.145, 2.16, 3.887, 0.116, 0.086, steel);
  const span = bay * 4.19,
    middle = x - 0.1 * bay - span / 2;
  box(middle, 0.161, 1.603, span, 0.25, 2.076, '#a09588');
  for (let i = 0; i <= 10; i++) box(middle + (i / 10 - 0.5) * span, 0.786, 2.563, 0.061, 1.07, 0.061, steel);
  for (const y of [0.47, 0.697, 0.98, 1.29]) box(middle, y, 2.563, span + 0.06, 0.043, 0.049, steel);
}

function shaheWindowDetails(
  f,
  b,
  end,
  n,
  bay,
  dy,
  floors,
  nearDoor,
  start,
  seed,
  panes,
  faces,
  gallery,
  recessed,
) {
  const { box } = f,
    { lift = 0, h, style } = b;
  const west = style === 'dorm',
    north = style === 'north';
  const apron = north ? '#91816b' : west ? '#a8a198' : '#94837c';
  const length = n * bay;
  if (length < 6) return;
  const twin = b.id === 'yanxi_5' || b.id === 'yanxi_6',
    profile = west ? (twin ? 2 : b.id === 'yanxi_1' ? 3 : 1) : north ? 0 : 4;
  if (b.id === 'yb4low' || b.id === 'yb4n') {
    const a = f.xyz(0, 0, 0),
      z = f.xyz(1, 0, 0);
    // The north wing shares its west end with block 3. Its exposed
    // return above the low roof faces south, around the inside corner.
    const yaw = b.id === 'yb4low' ? 0.33 - Math.PI / 2 : 0.33;
    const alignment = (z[0] - a[0]) * Math.cos(yaw) - (z[2] - a[2]) * Math.sin(yaw);
    if (alignment > 0.98) return shaheYanbeiCourtWall(f, b, length, faces, panes);
  }
  // Raised guards on the original buildings (BV1G5411Q7oN, 04:11 and
  // BV1bh411o7Rz, 04:34). Brackets stop short of recessed entrances.
  function windowGuard(x, lo, hi, w) {
    const y = (lo + hi) / 2,
      tone = north ? '#858a80' : '#979b97';
    for (const side of [-1, 1]) box(x + side * w * 0.5, y, 0.229, 0.035, hi - lo, 0.407, tone);
    const bars = Math.max(7, Math.round(w / 0.19));
    for (let i = 0; i <= bars; i++) box(x + (i / bars - 0.5) * w, y, 0.433, 0.018, hi - lo, 0.024, '#acafa9');
    for (const t of [lo, hi - 0.286, hi]) box(x, t, 0.438, w + 0.045, 0.043, 0.052, tone);
  }
  const windowGroup = shaheDormWindowRun(f, b, n, end);
  const fitted = new Set();
  const startPt = f.xyz(0,0,0), endPt = f.xyz(1,0,0);
  const direction = Math.atan2(startPt[2]-endPt[2],endPt[0]-startPt[0])-.33;
  const facade = ['S','E','N','W'][(Math.round(direction/(Math.PI/2))+4)%4];
  const garden = !end && (
    (b.id === 'yb6' && facade === 'N' && length > 55) ||
    (b.id === 'yb5' && facade === 'E') ||
    (b.id === 'yn1' && facade === 'N')
  );
  const lawn = garden && b.id === 'yb6';
  if (lawn) shaheLawnEdge(f, bay, n, dy, faces, panes);
  function placeGroup(j, k, x, y) {
    const kind = windowGroup(j, k);
    if (!kind) return false;
    if (kind === 'court') {
      // Four narrow bays between the masonry core and the open loggia.
      // They share the span occupied by three wider sleeping rooms on
      // the other sides. Draw them once per level and mask all three.
      if (j === 1) {
        const w = 0.75 * bay;
        for (let a = 0; a < 4; a++) {
          shaheResidenceBay(f, faces, panes, true, x - 0.5 * bay + w * (a + 0.5),
            y, w, dy, seed + a * 2.54 + 9 * k, a % 3, a >= 2);
        }
      }
      fitted.add(k * n + j);
      return true;
    }
    shaheDormWindowGroup(f, kind, x, y, bay, dy, north, faces, panes, seed + 23 * j + k * 7);
    fitted.add(k * n + j);
    return true;
  }
  // A bridge is finished only on its exposed sides. The recessed joints
  // cover the solid spandrel, never the open path beneath the soffit.
  if (lift) {
    const a = f.xyz(0, 0, 0),
      z = f.xyz(1, 0, 0);
    const vertical = Math.abs((z[0] - a[0]) * 0.946042 - (z[2] - a[2]) * 0.324043) < 0.5;
    const alongStreet = ['yb4pass', 'yb56'].includes(b.id);
    if (vertical === alongStreet) return;
    if (windowGroup(0, 0)) {
      for (let k = 0; k < floors; k++)
        for (let j = 0; j < n; j++) placeGroup(j, k, (j + 0.5) * bay - length / 2, lift + k * dy);
      return (j, k) => fitted.has(k * n + j);
    }
    const tone = north ? '#b7ad96' : '#ab7760';
    for (let k = 0; k < floors; k++) {
      const base = lift + k * dy;
      box(0, base + dy * 0.126, 0.181, length, 0.25 * dy, 0.374, tone);
      box(0, base + dy * 0.29, 0.158, length, 0.084 * dy, 0.342, '#746458');
      box(0, base + dy * 0.911, 0.152, length, 0.167 * dy, 0.326, '#d2c7b5');
      const count = Math.max(2, Math.round(length / 1.47)),
        w = length / count;
      for (let j = 0; j < count; j++) {
        const u = (j + 0.5 - count * 0.5) * w;
        panes(faces, f, u, base + dy * 0.297, base + dy * 0.881, w, seed + 2 * j + k * 4, 5, 0.176);
        box(u - w * 0.5, base + dy * 0.59, 0.214, 0.073, dy * 0.58, 0.159, '#555650');
      }
      box(0, base + 0.739 * dy, 0.212, length, 0.054, 0.12, '#5a5c56');
      box(0, base + 0.331 * dy, 0.218, length, 0.056, 0.295, '#ccc3b8');
    }
    return;
  }
  // Flashing, collars and drain shoes. Don't leave downpipes hanging over a passage.
  if (!lift)
    for (let j = 0; j < n; j += 6) {
      const u = (j + 0.013) * bay - length / 2 + 0.31;
      if (nearDoor(u, 0.3) || gallery(u) || recessed(j, floors - 2) || windowGroup(j, 0) || windowGroup(j, 1)) continue;
      box(u, h / 2 + 0.08, 0.353, 0.102, h - 0.23, 0.112, apron);
      box(u, 0.42, 0.402, 0.148, 0.77, 0.18, '#555a5b');
      for (let k = 1; k < floors; k++) box(u, k * dy + 0.08, 0.39, 0.16, 0.047, 0.095, '#625e59');
      box(u, h - 0.19, 0.34, 0.31, 0.265, 0.22, '#76736b');
    }
  for (let j = 0; j < n; j++) {
    const x = (j + 0.5) * bay - length / 2;
    const sash = (j + 4 * start) % 4;
    for (let k = 0; k < floors; k++) {
      const y = lift + k * dy;
      if ((k === 0 && gallery(x)) || recessed(j, k)) continue;
      const pane = x - (bay * 27) / 256;
      if (y < 4.87 && nearDoor(end ? x : pane, 0.13 * bay)) continue;
      if (lawn && !k && (j === n-5 || j === n-4)) {
        fitted.add(j);
        continue;
      }
      if (placeGroup(j, k, x, y)) continue;
      if (garden && k > 0) {
        // On the S1 side, the paired red screens meet at the central
        // pier; the lawn elevation has the opposite hand.
        const side = (j % 2 ? 1 : -1) * (north ? 1 : -1);
        const open = (13*j + 7*k + (north ? 0 : 3)) % 11 < 2;
        shaheGardenBay(f, faces, panes, x, y, bay, dy, side, north, seed+3*j+5*k, open);
        fitted.add(k*n+j);
        continue;
      }
      // Replace random floor-to-ceiling bays with the opaque sill seen
      // on the university courtyard and the S1 north elevations. Keep
      // barred ground-floor windows and all named openings independent.
      if (k > 0 && !end && !west && sash === 2) {
        const tone = north ? (['yb5', 'yb6'].includes(b.id) ? 3 : j % 3)
          : b.id === 'yn5' ? 4 + ((j + k) % 3) : 4;
        shaheResidenceBay(f, faces, panes, north, x, y, bay, dy, seed + 3 * j + 5 * k, tone, !north);
        fitted.add(k * n + j);
        continue;
      }
      if (end) {
        if (sash !== 2) {
          panes(faces, f, x, y + dy * 0.375, y + dy * 0.897, bay * 0.339, seed + 2 * j + k * 11, profile);
          box(x, y + dy * 0.36, 0.119, bay * 0.4, 0.068, 0.302, apron);
          box(x, y + dy * 0.64, 0.045, 0.048, dy * 0.55, 0.093, '#3b4242');
          if (!k && !west) windowGuard(x, 0.358 * dy, 0.91 * dy, 0.387 * bay);
        }
        continue;
      }
      const aspect = !west && sash === 2;
      panes(
        faces,
        f,
        pane,
        y + dy * (aspect ? 0.16 : 0.411),
        y + 0.904 * dy,
        0.569 * bay,
        seed + j * 3.245 + k * 17.189,
        profile,
      );
      if (west) {
        // The side lights pivot into the glazed loggia. The exterior
        // sill is solid, with a tall fixed centre light above it.
        const split = twin ? 0.173 : 0.133;
        for (const side of [-1, 1]) {
          box(pane + side * split * bay, y + 0.654 * dy, 0.032, 0.063, dy * 0.495, 0.076, '#43413f');
          box(pane + side * 0.286 * bay, y + 0.654 * dy, 0.079, 0.048, dy * 0.495, 0.157, '#7a726c');
        }
        box(
          pane,
          y + 0.267 * dy,
          0.086,
          0.59 * bay,
          0.215 * dy,
          0.143,
          twin ? '#ab978b' : b.id === 'yanxi_1' ? '#a1887c' : '#a48b7d',
        );
        box(pane, y + 0.16 * dy, 0.225, 0.81 * bay, 0.091, 0.53, '#d3c8b3');
      }
      const u = pane + (bay * (sash % 2 ? 31 : -33)) / 256;
      if (!west) box(u, y + dy * 0.664, 0.036, 0.052, dy * 0.49, 0.076, '#343738');
      if (!west) box(pane, y + dy * 0.808, 0.041, bay * 0.59, 0.047, 0.084, '#3c4447');
      if (!west && sash === 2) {
        for (let m = -4; m <= 4; m++)
          box(pane + m * bay * 0.054, y + 0.246 * dy, 0.171, 0.021, 0.27 * dy, 0.025, '#4b4f4e');
      }
      // Blue fins in the older courtyard (2019, 02:07) and alternating
      // orange and russet in the southern court (2022 cycling film, 04:57).
      let vent = west ? 7 : 4;
      if (north) vent = (j + (b.id === 'yb4' ? 1 : 0)) % 3;
      if (b.id === 'yb5' || b.id === 'yb6') vent = 3;
      if (b.id === 'yn5') vent = 4 + ((j + k) % 3);
      // The coloured louvre sits well behind the front plane of the
      // piers. Draw its blades at every level using the opaque atlas,
      // with real top and bottom returns casting shadows at eye level.
      const ventX = x + (213 / 256 - 0.5) * bay;
      panes(faces, f, ventX, y + 0.125 * dy, y + 0.922 * dy, (38 / 256) * bay, vent, -3, 0.035);
      if (k < 2) {
        const r = west ? 0.28 : north ? 0.22 : 0.17;
        box(ventX, y + 0.128 * dy, r / 2, 0.156 * bay, 0.054, r, apron);
        box(ventX, y + 0.914 * dy, r / 2, 0.156 * bay, 0.051, r, '#665d51');
      }
      if (!west) {
        if (k === 0) windowGuard(pane, (aspect ? 0.16 : 0.39) * dy, 0.916 * dy, 0.622 * bay);
        if (!aspect) panes(faces, f, pane, y + 0.146 * dy, y + 0.384 * dy, 0.585 * bay, 0, north ? -1 : -2, 0.013);
      }
      if (k > 0 && Math.sin(j * 5.71 + k * 1.76 + seed) > 0.52) {
        // Trim on the transom and unevenly drawn blinds.
        const w = bay * (0.075 + 0.057 * Math.cos(j + k + seed));
        box(
          pane + (sash % 2 ? -1 : 1) * (0.276 * bay - w / 2),
          y + dy * 0.61,
          0.021,
          w,
          0.367 * dy,
          0.019,
          k % 2 ? '#9a9c9b' : '#b3aea0',
        );
      }
    }
  }
  return (j, k) => fitted.has(k * n + j);
}

// Grouped notice frames in the older galleries (BV1G5411Q7oN, 21:26).
// Small papers are colour blocks, not purported rules or contact details.
function shaheNoticeCases({ box }, x, y, d, count, accent, w = 0.84) {
  const span = count * w;
  for (const s of [-1, 1]) box(x + s * span * 0.39, y, d * 0.5, 0.067, 1.084, d, '#62605b');
  box(x, y, d, span + 0.065, 1.164, 0.082, '#5f605e');
  for (let i = 0; i < count; i++) {
    const u = x + w * (i - (count - 1) / 2);
    box(u, y, d + 0.04, w - 0.043, 1.107, 0.031, '#ccd0c8');
    box(u, y + 0.463, d + 0.065, w - 0.086, 0.118, 0.025, accent);
    for (let j = 0; j < 4; j++) {
      const a = u + ((j % 2) - 0.5) * w * 0.43,
        b = y + 0.174 - 0.449 * Math.floor(j / 2);
      box(a, b, d + 0.066, w * 0.367, 0.387, 0.014, ['#f2eddd', '#c6dbe3', '#f0e3cb'][(i + j) % 3]);
      box(a, b + 0.114, d + 0.078, w * 0.246, 0.039, 0.013, accent);
      for (let k = 0; k < 3; k++)
        box(a, b + 0.028 - k * 0.064, d + 0.078, w * (k === 2 ? 0.19 : 0.277), 0.016, 0.01, '#8e948e');
    }
  }
}
// The hand-drawn ground floor plan only locates the openings. The older
// porticoes and the west metal ceilings are modelled separately.
function shaheThreshold(T, scene, f, p, planter) {
  const { box, xyz, sign } = f,
    west = p.id.includes('yanxi'),
    north = p.id.includes('yanbei'),
    covered = p.number <= 3;
  const name = p.title.slice(0, 3),
    num = p.title[3];
  const frame = west
      ? ['#555955', '#646661', '#575d61', '#656965', '#555554'][+num - 1]
      : north
        ? '#8c5b38'
        : p.number === 3
          ? '#773e32'
          : '#715850',
    steel = '#a5a6a3';
  const pier = west ? '#99968f' : north ? '#b4a68e' : '#ab9081';
  const signBase = west ? '#204f98' : north ? '#174c73' : '#5f2b23';
  // Door 04 is approached from the right, not head-on. Keep its complete
  // 3 m traffic strip clear. The planter fits against the return wall.
  function bed(side, u, d, accent) {
    const shifted = (x, y, z) => xyz(x + u - side * 3.32, y, z + d - 3.62);
    box(u, 0.32, d, 1.52, 0.58, 0.94, '#624639');
    box(u, 0.63, d, 1.59, 0.095, 1, '#a5947c');
    for (let n = 0; n < 13; n++) box(u - 0.706 + 0.118 * n, 0.336, d + 0.476, 0.103, 0.473, 0.062, '#93664b');
    for (const e of [-1, 1]) box(u + e * 0.7, 0.33, d + 0.498, 0.06, 0.53, 0.064, '#494644');
    planter(shifted, side, accent);
  }
  if (north) {
    bed(-1, -5.38, 1.38, '#c6323a');
    for (const s of [-1, 1]) {
      box(s * 4.344, 1.795, 0.23, 0.51, 3.58, 0.615, '#a15b31');
      box(s * 4.171, 1.81, 0.548, 0.17, 3.6, 0.051, '#cd7d42');
    }
    box(0, 3.764, 0.37, 9.19, 0.41, 0.611, '#b56a36');
    shaheNoticeCases(f, 5.92, 1.824, 0.527, 3, '#254e79', 0.745);
  }
  if (p.number === 1 || p.number === 3) {
    const a = p.number === 1 ? '#924635' : '#794437';
    for (const s of [-1, 1]) {
      box(s * 3.105, 1.79, 0.36, 0.14, 3.51, 0.835, a);
      box(s * 4.064, 1.823, 0.498, 0.134, 3.64, 0.86, a);
    }
    shaheNoticeCases(f, -5.57, 1.92, 0.53, p.number === 1 ? 2 : 1, '#783a2d');
    // Keep the south gateways visibly open beneath the existing crosswalk.
    // Model the ribbed red jamb as a return, not a second glass door.
    for (const s of [-1, 1]) {
      box(s * 4.168, 1.79, 0.288, 0.235, 3.579, 0.642, a);
      for (let k = 0; k < 3; k++) box(s * (4.09 + k * 0.078), 1.862, 0.642, 0.042, 3.402, 0.071, '#b57758');
    }
    box(0, 3.46, 0.69, 8.49, 0.22, 0.305, a);
  }
  if (west) {
    // Grey panels meeting a narrow return window on the west portico.
    // The metal returns stop at the door frame, outside the handover lane.
    for (const side of [-1, 1]) {
      const col = side * 4.085;
      box(col, 1.799, 1.857, 0.18, 3.596, 2.67, '#494a4b');
      for (let k = 0; k < 4; k++) {
        const y = k * 0.893 + 0.46;
        for (const s of [-1, 1])
          box(col + s * 0.099, y, 1.872, 0.037, 0.878, 2.644, k === 0 ? '#787774' : '#9c9b97');
      }
      box(col, 1.821, 3.189, 0.258, 3.645, 0.059, '#a7a5a0');
      box(col, 0.112, 1.913, 0.258, 0.224, 2.602, '#6a6866');
      for (let i = 0; i < 3; i++) box(col - side * 0.127, 1.832, 1.201 + 0.662 * i, 0.03, 3.42, 0.019, '#73706b');
    }
    // The university's laundry notice shows the metal ceiling, recessed
    // corner, side window, project sign and handrail at the second block.
    const wing = [1, -1, -1, 1, -1][+num - 1];
    const x = wing * 2.51;
    box(x, 2.106, 0.812, 1.236, 2.143, 0.085, '#334754');
    for (const side of [-1, 1]) box(x + side * 0.604, 2.102, 0.886, 0.066, 2.18, 0.123, '#535453');
    for (const y of [1.077, 2.58, 3.155]) box(x, y, 0.894, 1.259, 0.063, 0.117, '#656560');
    box(x + wing * 0.143, 2.119, 0.896, 0.045, 2.047, 0.089, '#5b5a57');
    box(x, 0.51, 0.808, 1.234, 1.018, 0.136, '#797b78');
    for (const k of [-1, 0, 1]) box(x + k * 0.4, 0.513, 0.884, 0.014, 0.96, 0.024, '#414546');
    box(x, 1.035, 0.865, 1.269, 0.076, 0.25, '#a5a79e');
    if (+num === 2) {
      // West 2 has different sides: a low opaque apron on the left,
      // full-height glass with one transom and a broad grey panel on
      // the right. Keep the university notice out of the central lane.
      box(2.865, 1.794, 0.842, 0.672, 3.565, 0.176, '#5e706d');
      box(2.865, 0.478, 0.937, 0.625, 0.864, 0.017, '#485b59');
      for (const j of [-1, 1])
        box(2.865 + 0.327 * j, 1.796, 0.952, 0.055, 3.578, 0.105, '#60625d');
      for (const h of [0.076, 0.965, 3.514])
        box(2.865, h, 0.96, 0.691, 0.067, 0.121, '#85837b');
      // Side access at the washer entry has a second window behind its
      // return, and a four-course rail. It is not evidence for a stair
      // directly behind the gates of the north delivery vestibule.
      for (const a of [-1, 1]) {
        const col = a * 3.928;
        const level = a < 0 ? 1.011 : 0.178;
        box(col, (level + 3.374) / 2, 2.046, 0.043, 3.374 - level, 1.982, '#344950');
        for (const y of [level, 2.735, 3.374])
          box(col - a * 0.038, y, 2.046, 0.077, 0.066, 2.041, '#8c8a82');
        for (const z of [1.047, 2.046, 3.046])
          box(col - a * 0.038, (level + 3.374) / 2, z, 0.076, 3.374 - level, 0.069, '#8c8a82');
      }
      // Split the floor stand into its aluminium foot and printed
      // panels. No real contact information or working codes.
      const stand = 2.149;
      box(stand, 1.122, 1.046, 0.774, 2.12, 0.099, '#e3e1d5');
      box(stand, 2.014, 1.107, 0.714, 0.196, 0.045, '#2f5a94');
      sign(stand, 2.012, 1.138, 0.655, 0.134, '自助洗衣房', '#f7f6ee', '#2f5a94');
      for (let k = 0; k < 13; k++)
        box(stand, 1.785 - k * 0.115, 1.102, k % 3 ? 0.52 : 0.624, 0.052, 0.023, k % 3 ? '#adb3b5' : '#bd7143');
      box(stand, 0.169, 1.103, 0.76, 0.124, 0.037, '#4684ad');
      box(stand, 0.051, 1.046, 0.823, 0.095, 0.227, '#787a77');
    }
    if (+num === 3 || +num === 4) {
      const fin = wing * 3.03;
      for (let k = 0; k < 5; k++) box(fin - wing * k * 0.102, 2.087, 0.832, 0.048, 1.983, 0.103, '#837767');
      box(fin - wing * 0.204, 3.083, 0.83, 0.534, 0.058, 0.127, steel);
    }
    if (+num === 5) {
      for (const s of [-1, 1]) box(s * 2.92, 1.836, 0.863, 0.069, 3.44, 0.082, '#a6a7a1');
    }
  }
  // Thin metal rainscreen with expressed joints. A flush corridor keeps the
  // first three sideways approaches clear of columns, furniture and flowers.
  for (let side of [-1, 1]) {
    const col = side * 3.638;
    box(col, 1.83, 0.624, 0.872, 3.66, 0.492, '#393c3c');
    for (let k = 0; k < 5; k++) box(col, k * 0.737 + 0.368, 0.878, 0.853, 0.725, 0.032, pier);
    box(col, 0.17, 0.907, 0.874, 0.318, 0.06, '#585854');
    for (let j of [-1, 1]) box(col + j * 0.416, 1.97, 0.916, 0.026, 3.29, 0.029, steel);
    box(side * 2.135, 1.55, 0.76, 0.056, 2.78, 0.062, '#a5a197');
    for (let z of [1.07, 1.68]) box(side * 0.237, z, 0.812, 0.059, 0.054, 0.129, '#b3ae97');
    if (!covered) {
      const turn = p.number === 4 && side > 0;
      if (!west) bed(side, turn ? 5.43 : side * 3.33, turn ? 0.952 : 3.6, num % 2 ? '#ef7666' : '#f9bf61');
      // Short railing to each side of the level approach.
      if (!turn)
        for (let d of [1.24, 2.946, 4.51]) {
          box(side * 2.33, 0.492, d, 0.057, 0.988, 0.057, steel);
          box(side * 2.33, 0.072, d, 0.132, 0.14, 0.132, '#686e70');
        }
      if (!turn) {
        const rails = west ? [0.211, 0.466, 0.721, 0.996] : [0.375, 0.689, 0.996];
        for (const z of rails) {
          const size = z === 0.996 ? 0.061 : 0.033;
          box(side * 2.33, z, 2.87, size, size, 3.32, steel);
        }
      }
    }
    box(side * 4.1, 4.05, 1.633, 0.14, 0.857, 3.13, frame);
    // Two tube lights in the older galleries.
    if (!west) {
      box(side * 2.04, 3.57, 1.95, 1.76, 0.105, 0.22, '#424b4c');
      box(side * 2.04, 3.516, 1.95, 1.634, 0.033, 0.144, '#fff5da');
    }
  }
  // Brushed metal fascia and soffit, using a darker backing to pick up seams.
  box(0, 4.047, 1.624, 8.29, 0.84, 3.161, '#3d3e3d');
  for (let j = 0; j < 9; j++)
    for (let i = 0; i < 3; i++)
      box((j - 4) * 0.912, 3.619, 0.639 + i * 1.019, 0.904, 0.035, 1.008, west ? '#787a78' : '#ada393');
  box(0, 4.526, 1.659, 8.44, 0.124, 3.368, steel);
  box(0, 3.702, 3.238, 8.336, 0.053, 0.079, steel);
  box(0, 4.091, 3.223, 8.326, 0.712, 0.08, frame);
  for (let j = -3; j <= 3; j++) box(j * 1.06, 4.091, 3.27, 0.009, 0.714, 0.009, '#383733');
  if (west) {
    const disk = new T.CylinderGeometry(0.157, 0.157, 0.087, 32);
    const diffuser = new T.MeshStandardMaterial({
      color: 0xffefd5,
      emissive: 0xfff8da,
      emissiveIntensity: 0.52,
    });
    for (const x of [-2.72, 0, 2.72])
      for (const z of [1.374, 2.654]) {
        const o = new T.Mesh(disk, diffuser);
        o.name = '雁西园 · 筒灯';
        o.position.set(...xyz(x, 3.56, z));
        scene.add(o);
      }
  }
  // Repeated metal letters replace the former dispatch title and the sequence
  // number printed on the building. A plaque always carries the building number.
  sign(0, 4.09, 3.278, 4.36, 0.48, name + '  ' + num + ' 号楼', '#f6f2df', '#00000000');
  sign(3.637, 2.143, 0.94, 0.622, 0.435, num + '号', '#ffffff', signBase);
  sign(3.637, 1.855, 0.94, 0.622, 0.173, name, '#ffffff', signBase);
  sign(-3.638, 2.06, 0.941, 0.605, 0.229, '访客登记', '#153a5d', '#e0e4d9');
  box(-3.638, 1.47, 0.969, 0.253, 0.412, 0.104, '#353837');
  box(-3.638, 1.48, 1.028, 0.189, 0.321, 0.028, '#14202a');
  box(-3.638, 1.39, 1.046, 0.144, 0.043, 0.012, '#4dd2b5');
  box(-3.638, 1.589, 1.046, 0.056, 0.055, 0.012, '#658da5');
  // Granite threshold, recessed mat and drainage grate, flush to the apron.
  box(0, 0.017, 1.264, 6.35, 0.028, 0.994, '#948d84');
  box(0, 0.035, 1.28, 2.68, 0.011, 0.843, '#4a4140');
  for (let k = 0; k < 22; k++) box(0, 0.042, 0.91 + k * 0.034, 2.641, 0.004, 0.012, '#766962');
  box(0, 0.012, 1.899, 6.58, 0.018, 0.121, '#393c3a');
  for (let k = 0; k < 80; k++) box(-3.226 + k * 0.082, 0.025, 1.899, 0.041, 0.008, 0.119, steel);
}

// The photograph looking along the dormitory lawn shows a straight path,
// a crosswalk to the side landing and black lamps with a bowed brace.
// Finish the path at the existing northern footway without adding graph edges.
function shaheDormLawn(T, scene, campusFrame, boxes) {
  const from = boxes.length;
  const f = campusFrame(-38, 267);
  const width = 2.72;
  for (let i = 0; i < 68; i++) {
    const x = -38.92 + i * 1.16;
    for (let j = 0; j < 4; j++)
      f.box(
        x,
        0.069,
        ((j - 1.5) * width) / 4,
        1.151,
        0.064,
        width / 4 - 0.008,
        ['#ada99f', '#b2aea5', '#b6b0a6', '#b2ada4'][(i * 3 + j * 7) % 4],
      );
  }
  for (const z of [-1.4, 1.4]) f.box(-0.06, 0.085, z, 78.91, 0.064, 0.113, '#a29e95');
  for (let i = 0; i < 9; i++) {
    f.box(-25.5, 0.067, 1.78 + i * 0.76, 4.97, 0.073, 0.75, i % 2 ? '#aba79f' : '#b3afa4');
  }
  const steel = new T.MeshStandardMaterial({ color: 0x263438, roughness: 0.57, metalness: 0.42 });
  const diffuser = new T.MeshStandardMaterial({ color: 0xefeee2, roughness: 0.43 });
  const p = (x, y, z) => new T.Vector3(...f.xyz(x, y, z));
  function lamp(geometry, material) {
    const m = new T.Mesh(geometry, material);
    m.name = '雁北园 · 弧臂庭院灯';
    m.castShadow = m.receiveShadow = true;
    scene.add(m);
    return m;
  }
  const shade = new T.CylinderGeometry(0.092, 0.316, 0.116, 18);
  const bulb = new T.SphereGeometry(0.222, 16, 8);
  for (const x of [-32.5, -16.4, 0.2, 16.3, 32.5]) {
    f.box(x, 2, -1.98, 0.081, 4, 0.081, '#283336');
    f.box(x, 0.38, -1.98, 0.136, 0.76, 0.136, '#283336');
    f.box(x, 3.423, -1.55, 0.036, 0.043, 0.84, '#283336');
    const elbow = p(x, 3.399, -1.124);
    for (const z of [3.883, 2.95]) {
      const arc = new T.QuadraticBezierCurve3(p(x, z, -1.98), p(x, z > 3 ? z : 3.48, z > 3 ? -1.12 : -1.88), elbow);
      lamp(new T.TubeGeometry(arc, 10, 0.024, 6, false), steel);
    }
    lamp(shade, steel).position.copy(p(x, 3.36, -1.124));
    const globe = lamp(bulb, diffuser);
    globe.position.copy(p(x, 3.31, -1.124));
    globe.scale.y = 0.53;
  }
  for (let i = from; i < boxes.length; i++) boxes[i][8] = '雁北园 · 北侧步道';
}

function shaheResidences(T, model, scene, boxes, towers, frame, campusFrame) {
  shaheDormLawn(T, scene, campusFrame, boxes);
  shaheOldRoofs(model, boxes, campusFrame);
  shaheResidenceCourts(model, boxes, campusFrame, T, scene, towers);
  // The old model was open to the sky underneath the residential bridges.
  // Fit soffits, transverse beams, services and lights above the clear height.
  for (const b of model.buildings.filter((b) => b.lift && ['north', 'south'].includes(b.style))) {
    const from = boxes.length,
      [a, c, d] = b.pts;
    const len = Math.hypot(c[0] - a[0], c[1] - a[1]),
      depth = Math.hypot(d[0] - c[0], d[1] - c[1]);
    const f = frame((a[0] + d[0]) / 2, (a[1] + d[1]) / 2, Math.atan2(c[1] - a[1], c[0] - a[0]));
    const h = b.lift;
    f.box(0, h, 0, len, 0.21, depth, '#ada596');
    const spans = Math.ceil(len / 5.28);
    for (let i = 0; i <= spans; i++) {
      const u = (i / spans - 0.5) * (len - 0.44);
      f.box(u, h - 0.318, 0, 0.426, 0.521, depth, '#b4a995');
      if (i === spans) continue;
      for (let s of [-1, 1]) {
        f.box(u + (len / spans) * 0.5, h - 0.225, s * depth * 0.233, 1.52, 0.192, 0.344, '#797871');
        f.box(u + (len / spans) * 0.5, h - 0.338, s * depth * 0.233, 1.418, 0.062, 0.268, '#ffefd1');
      }
    }
    for (let k = 0; k < 3; k++)
      f.box(0, h - 0.681, depth * 0.344 - k * 0.21, len, 0.111, 0.111, k ? '#77746d' : '#7f4334');
    for (let i = from; i < boxes.length; i++) boxes[i][8] = b.name + ' · 架空层';
  }
  for (const p of model.walkins) {
    const from = boxes.length,
      f = frame(...p.wall, p.angle);
    if (p.id === 'yb5' || p.id === 'yn3' || p.id === 'yn5') {
      f.box(0, 1.733, 0.117, 2.67, 3.47, 0.363, p.id === 'yb5' ? '#ad9374' : '#8e5645');
      f.box(0, 1.196, 0.341, 1.982, 2.392, 0.127, '#324248');
      f.box(0, 2.96, 0.31, 1.348, 0.632, 0.092, '#364d5c');
      for (const y of [0.126, 2.331]) f.box(0, y, 0.414, 2.043, 0.087, 0.105, '#82857c');
      for (const u of [-0.975, 0, 0.975]) f.box(u, 1.17, 0.413, 0.067, 2.385, 0.105, '#72746c');
      for (const u of [-0.155, 0.155]) f.box(u, 1.17, 0.492, 0.032, 0.42, 0.076, '#c2c1b0');
      f.box(0, 3.654, 0.891, 3.126, 0.104, 1.799, '#94a4a4');
      for (const u of [-1.383, 0, 1.383]) {
        f.box(u, 3.599, 0.891, 0.07, 0.109, 1.854, '#818586');
        f.box(u, 3.412, 0.155, 0.114, 0.428, 0.349, '#696961');
      }
      for (const s of [-1, 1]) {
        f.box(0.478 * s, 1.074, 0.411, 0.907, 0.069, 0.043, '#b6ab8e');
        f.box(0.47 * s, 2.257, 0.424, 0.361, 0.085, 0.095, '#909990');
        f.box(1.146 * s, 1.53, 0.356, 0.22, 3.075, 0.103, '#766b5f');
      }
      f.box(0, 0.054, 0.596, 2.76, 0.102, 0.967, '#a59e91');
      f.sign(0, 2.509, 0.402, 1.502, 0.22, p.title);
      for (let i = from; i < boxes.length; i++) boxes[i][8] = p.title + ' · 人行入口';
      continue;
    }
    const north = p.id.startsWith('yb');
    const trim = north ? '#a16137' : p.id === 'yn4' ? '#814f43' : '#757371';
    const dark = p.id === 'yb6' || p.id === 'yb1';
    f.box(0, 1.82, 0.32, 6.29, 3.64, 0.72, trim);
    f.box(0, 1.678, 0.71, 4.74, 3.33, 0.083, dark ? '#20343e' : '#395362');
    for (const s of [-1, 1]) {
      // Projecting glazed returns and a recessed outer frame on the
      // pedestrian vestibules. No added obstacle on the approaches.
      f.box(s * 2.409, 1.776, 1.417, 0.127, 3.552, 1.518, '#294651');
      f.box(s * 2.417, 1.77, 2.161, 0.136, 3.532, 0.135, '#777e77');
      for (const h of [0.137, 1.206, 2.9]) f.box(s * 2.411, h, 1.408, 0.182, 0.095, 1.537, '#858987');
      f.box(s * 2.795, 1.726, 0.712, 0.518, 3.43, 0.128, trim);
      for (let j = 1; j < 5; j++) f.box(s * 2.795, j * 0.678, 0.778, 0.509, 0.02, 0.016, '#574e43');
      f.box(s * 1.701, 2.131, 0.769, 0.927, 0.998, 0.025, dark ? '#2c454d' : '#4b6771');
      f.box(s * 1.721, 3.558, 1.652, 0.811, 0.058, 0.148, '#fceccb');
    }
    f.box(0, 0.036, 1.24, 4.872, 0.069, 2.564, '#a9a397');
    f.box(0, 0.078, 1.163, 2.334, 0.016, 0.677, '#4d4b44');
    if (p.id === 'yb2') {
      shaheNoticeCases(f, -4.864, 1.67, 0.531, 3, '#466782', 0.818);
      for (const x of [-5.81, -3.915]) {
        f.box(x, 0.765, 0.495, 0.061, 1.53, 0.072, '#676b68');
        f.box(x, 0.073, 0.495, 0.194, 0.146, 0.24, '#898880');
      }
    }
    f.box(0, 3.74, 1.18, 6.28, 0.296, 2.56, '#515354');
    f.box(0, 3.83, 1.18, 6.33, 0.093, 2.62, '#b2ada1');
    for (let j = -2; j <= 2; j++) f.box(1.147 * j, 1.622, 0.792, 0.063, 3.28, 0.096, '#a6a9a2');
    for (let y of [0.184, 1.243, 2.71, 3.32]) f.box(0, y, 0.794, 4.733, 0.072, 0.084, '#a8a799');
    for (let s of [-1, 1]) f.box(0.247 * s, 1.417, 0.896, 0.05, 0.693, 0.108, '#c6bd9e');
    f.sign(0, 3.437, 0.827, 2.31, 0.323, p.title);
    for (let i = from; i < boxes.length; i++) boxes[i][8] = p.title + ' · 人行入口';
  }
}

// Give the glass a genuine second depth layer, including the side returns,
// reception counter and interior circulation. Layout is an illustrative fit-out.
function shaheLobby({ box, sign }, p) {
  const left = p.number % 2 ? -1 : 1;
  const finish = p.number > 4 ? '#c1b4a0' : p.number === 2 ? '#b9b9a5' : '#c8b7a5';
  box(0, 4.01, 0.185, 7.94, 0.98, 0.748, '#504d47');
  box(0, 3.55, -2.51, 6.71, 0.152, 6.42, finish);
  box(0, 0.019, -2.5, 6.684, 0.043, 6.41, '#8a877e');
  box(0, 1.79, -5.78, 6.672, 3.63, 0.221, finish);
  for (let side of [-1, 1]) {
    box(side * 3.274, 1.79, -2.49, 0.319, 3.61, 6.42, finish);
    box(side * 3.59, 1.72, 0.09, 0.778, 3.43, 0.591, '#73645a');
    box(side * 3.167, 1.83, 0.726, 0.107, 3.52, 0.113, '#4d5051');
    box(side * 3.084, 0.21, -2.58, 0.098, 0.39, 6.12, '#65635e');
    for (let k = 0; k < 4; k++) box(side * 1.475, 3.452, -0.138 - k * 1.566, 1.172, 0.068, 0.322, '#fffbe1');
    for (let k = 0; k < 6; k++) box(side * 3.081, 1.84, -0.464 - k * 0.877, 0.074, 2.83, 0.03, '#867d71');
  }
  // No source establishes a shared stair axis behind the turnstiles.
  // Keep the rear opening level and leave its continuation in shadow.
  box(-left * 0.212, 1.32, -5.61, 2.76, 2.69, 0.194, '#383e41');
  box(-left * 0.212, 0.046, -5.352, 2.533, 0.017, 0.484, '#72706b');
  box(-left * 0.212, 2.583, -5.41, 2.742, 0.109, 0.252, '#827f74');
  for (let s of [-1, 1]) box(-left * 0.212 + s * 1.32, 1.32, -5.415, 0.11, 2.69, 0.126, '#96928a');
  box(-left * 0.212, 2.81, -5.375, 1.667, 0.293, 0.15, '#215a43');
  sign(-left * 0.212, 2.81, -5.287, 1.205, 0.266, '安全出口   EXIT', '#e5f8eb', '#255146');
  box(left * 2.217, 0.57, -1.519, 1.716, 1.094, 2.591, '#7a523b');
  box(left * 2.217, 1.121, -1.519, 1.833, 0.096, 2.662, '#daceb9');
  box(left * 2.192, 1.337, -0.742, 0.098, 0.32, 0.15, '#3f4246');
  box(left * 2.192, 1.527, -0.742, 0.65, 0.389, 0.072, '#25292b');
  // The housing guide reports a lift at each Yannan entrance and
  // Yanbei 4. The western residences have a pair near their main door.
  // Their setback and handedness remain estimates. Model them on a side
  // wall, leaving the rear circulation behind the turnstiles clear.
  const west = p.number >= 5;
  const wall = -left * 3.013;
  const positions = west ? [-1.751, -4.111] : [-2.671];
  for (const z of positions) {
    box(wall, 1.224, z, 0.14, 2.449, 1.91, '#4a4a49');
    for (const s of [-1, 1]) {
      box(wall + left * 0.073, 1.183, z + s * 0.43, 0.052, 2.353, 0.844, '#969891');
      box(wall + left * 0.105, 1.194, z + s * 0.895, 0.137, 2.38, 0.064, '#838583');
    }
    box(wall + left * 0.06, 2.613, z, 0.083, 0.184, 0.456, '#273134');
    box(wall + left * 0.108, 2.617, z - 0.043, 0.016, 0.094, 0.034, '#d9e0ca');
    box(wall + left * 0.093, 1.23, z + 1.087, 0.084, 0.281, 0.134, '#515556');
    box(wall + left * 0.138, 1.248, z + 1.087, 0.019, 0.062, 0.071, '#d3c9b7');
  }
  for (let j = 0; j < 6; j++) {
    const x = left * (1.492 + 0.286 * j);
    box(x, 0.599, -0.204, 0.023, 0.837, 0.053, '#584534');
    box(x, 0.599, -2.814, 0.023, 0.837, 0.053, '#584534');
  }
  box(left * 2.709, 1.466, -1.83, 0.581, 0.572, 0.463, '#4a575d');
  for (let j = 0; j < 4; j++) box(left * 2.71, 1.259 + j * 0.132, -1.587, 0.52, 0.087, 0.029, '#d3cdbe');
  for (let i = 0; i < 4; i++) {
    const u = (i - 1.5) * 0.916;
    box(u, 0.54, -2.867, 0.161, 1.043, 1.342, '#808a8e');
    box(u, 1.108, -2.867, 0.169, 0.122, 1.379, '#262d31');
    box(u, 1.117, -2.161, 0.122, 0.068, 0.024, '#57d7b1');
  }
  // Concrete forecourt with distinct aggregate, run-off joints and narrow edging.
  for (let i = 0; i < 14; i++)
    for (let j = 0; j < 11; j++) {
      const d = 0.373 + j * 0.742,
        u = (i - 6.5) * 0.743;
      const shade = ['#aba79e', '#acaba6', '#b6afa5', '#b0aca4', '#b4ada5'][
        (i * 5 + j * 11 + i * j + p.number) % 5
      ];
      box(u, 0.001, d, 0.736, 0.008, 0.736, shade);
    }
}
