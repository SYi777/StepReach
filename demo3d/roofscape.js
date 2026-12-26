/* Shahe roof details. Aerial references: Faranten's BUPT_shahe_all and
 * BUPT_shahe_canteen (Wikimedia Commons). Mechanical layouts and the rise of
 * the two long-span roofs are illustrative, not as-built measurements. */
function shaheRoofs(T, model, scene, boxes, towers, photos, frame, campusFrame, rand, surface, canvas) {
  const pi = Math.PI,
    sin = Math.sin,
    cos = Math.cos;
  const trim = '#d1d0c7',
    metal = '#818889',
    lead = '#535f65',
    glass = '#577484';
  const kinds = new Map();
  // One 32 m repeat, in metres rather than bounding-box UV units. Store the
  // seams in the exported atlas so the geometry cost is independent of area.
  function membrane(kind) {
    if (kinds.has(kind)) return kinds.get(kind);
    const sheet = canvas(1024, 1024),
      c = sheet.getContext('2d');
    const standing = kind === 'zinc',
      rough = kind === 'slab';
    c.fillStyle = { zinc: '#abb1b4', slab: '#938d81', living: '#999891', school: '#a7a69f' }[kind];
    c.fillRect(0, 0, 1024, 1024);
    const w = standing ? 16 : rough ? 128 : 32,
      l = standing ? 512 : rough ? 128 : 256;
    for (let x = 0; x < 1024; x += w)
      for (let y = -l; y < 1024; y += l) {
        const offset = y + (!standing && !rough && x % (w * 2) ? l / 2 : 0);
        c.fillStyle = 'rgba(240,241,236,' + rand() * 0.12 + ')';
        c.fillRect(x, offset, w, l);
        c.fillStyle = standing ? '#38495980' : '#47494343';
        c.fillRect(x, offset, standing ? 2 : 1, l);
        c.fillRect(x, offset, w, 1);
        if (standing) {
          c.fillRect(x, offset + l / 2, w, 2);
          c.fillStyle = '#f5f9fb70';
          c.fillRect(x, offset + l / 2 + 2, w, 1);
        }
        c.fillStyle = '#ffffff47';
        c.fillRect(x + 2, offset, 1, l);
      }
    if (!standing) {
      for (let i = 0; i < 175; i++) {
        const x = rand() * 1024,
          y = rand() * 1024,
          r = rand() * 110 + 12;
        const stain = c.createRadialGradient(x, y, 1, x, y, r);
        stain.addColorStop(0, rand() < 0.62 ? '#32342f11' : '#fffbe914');
        stain.addColorStop(1, '#47484100');
        c.fillStyle = stain;
        c.fillRect(x - r, y - r, 2 * r, 2 * r);
      }
      for (let i = 0; i < 4000; i++) {
        c.fillStyle = rand() > 0.5 ? '#2429252b' : '#ffffff30';
        c.fillRect(rand() * 1024, rand() * 1024, rand() * 3 + 1, rand() * 3 + 1);
      }
      for (let x = 0; x < 1024; x += 256) {
        c.fillStyle = '#4b4d475e';
        c.fillRect(x, 0, 2, 1024);
        c.fillRect(0, x, 1024, 2);
      }
    }
    const tex = surface(sheet);
    tex.wrapS = tex.wrapT = T.RepeatWrapping;
    tex.repeat.set(1 / 32, 1 / 32);
    const mat = new T.MeshLambertMaterial({ map: tex, side: T.DoubleSide });
    kinds.set(kind, mat);
    return mat;
  }
  function fanPlant(box) {
    box(0, 0.1, 0, 6.6, 0.2, 3.22, '#777e7e');
    for (const x of [-2.07, 0, 2.07]) {
      box(x, 0.81, 0, 1.82, 1.22, 2.75, trim);
      box(x, 1.46, 0, 1.88, 0.12, 2.8, metal);
      for (const z of [-0.67, 0.67]) {
        // Octagonal grille rings assembled as part of the main box batch.
        box(x, 1.54, z, 1.05, 0.065, 1.05, lead);
        box(x, 1.55, z, 0.89, 0.065, 0.89, lead, pi / 4);
        box(x, 1.6, z, 0.23, 0.075, 0.23, metal);
      }
    }
    for (const z of [-1.68, 1.68]) box(0, 0.14, z, 6.25, 0.28, 0.22, trim);
  }
  function core(box, x, z, site, room) {
    const h = site ? 3.26 : room ? 2.94 : 2.68;
    box(x, h * 0.5, z, 6.82, h, 4.62, site ? '#9f9688' : room ? '#915744' : '#995d49');
    box(x, h + 0.11, z, 7.22, 0.22, 5.03, trim);
    box(x, h + 0.25, z, 6.86, 0.08, 4.69, '#838782');
    if (site) {
      for (let i = -2; i <= 2; i++) {
        box(x + i * 1.39, h + 0.78, z, 0.17, 1.07, 0.18, '#694d38');
        box(x + i * 1.39, h + 0.78, z - 1.77, 0.17, 1.07, 0.18, '#694d38');
      }
      box(x, 0.91, z + 2.33, 1.36, 1.82, 0.08, '#514f49');
    } else {
      box(x - 1.72, 1.04, z + 2.355, 1.19, 2.08, 0.09, lead);
      box(x - 1.72, 2.2, z + 2.61, 1.79, 0.09, 0.66, metal);
      box(x + 1.36, 1.54, z + 2.34, 2.21, 1.26, 0.12, lead);
      for (let i = 0; i < 4; i++) box(x + 1.36, 1.07 + i * 0.31, z + 2.44, 2.28, 0.05, 0.19, metal);
    }
  }
  function roofLight(box, x, z, w, d) {
    box(x, 0.32, z, w, 0.64, d, metal);
    box(x, 0.68, z, w - 0.36, 0.12, d - 0.36, glass);
    const n = Math.ceil(w / 1.55);
    for (let i = 0; i <= n; i++) box(x + (w - 0.24) * (i / n - 0.5), 0.76, z, 0.111, 0.12, d, trim);
    for (const a of [-1, 0, 1]) box(x, 0.76, z + (a * (d - 0.13)) / 2, w, 0.13, 0.13, trim);
  }
  function panels(box, x, z, n) {
    const width = n * 2.15;
    for (const sign of [-1, 1]) {
      box(x, 0.18, z + sign * 0.57, width, 0.36, 0.21, metal);
      for (let i = 0; i < n; i++) {
        const u = x + 2.15 * (i - (n - 1) / 2);
        box(u, 0.426, z + sign * 0.57, 2.08, 0.13, 1.085, '#344e60');
        box(u, 0.5, z + sign * 0.57, 0.037, 0.025, 1.085, '#819097');
      }
    }
  }
  // 2024 BUPT planning notice, perspective and plan (sheets 12–14):
  // a single deep white fascia around two hipped spans. The north slot is
  // open above a low connector; PV arrays belong on the two rear buildings.
  function arena(h) {
    const frame = campusFrame(0, 0);
    const outline = [
      [-399, 317],
      [-399, 196],
      [-331, 196],
      [-321, 212],
      [-315, 212],
      [-305, 202],
      [-266.8, 202],
      [-266.8, 317],
      [-319, 317],
      [-319, 242],
      [-324, 242],
      [-324, 317],
    ];
    const shape = new T.Shape(outline.map((p) => new T.Vector2(...p)));
    const eave = new T.Mesh(
      new T.ExtrudeGeometry(shape, { depth: 0.79, bevelEnabled: false }),
      new T.MeshLambertMaterial({ color: '#eceae0', side: T.DoubleSide }),
    );
    eave.rotation.order = 'YXZ';
    eave.rotation.y = 0.33;
    eave.rotation.x = -Math.PI / 2;
    eave.position.y = h - 0.27;
    eave.name = '综合体育馆 · 白色连檐';
    scene.add(eave);
    towers.push(eave);
    const pos = [],
      uv = [];
    for (const [u, v, w, d] of [
      [-361.8, 257.4, 58.9, 100.8],
      [-292.3, 260.7, 36.1, 94.5],
    ]) {
      const f = campusFrame(u, v);
      const base = h + 0.68;
      // The plan separates the white cornice from the silver roof with
      // a narrow recessed gutter and a folded metal edge.
      f.box(0, h + 0.59, 0, w + 1.25, 0.18, d + 1.25, '#465259');
      for (const side of [-1, 1]) {
        f.box(side * (w / 2 + 0.72), h + 0.66, 0, 0.2, 0.28, d + 1.64, '#d4d5d1');
        f.box(0, h + 0.66, side * (d / 2 + 0.72), w + 1.24, 0.28, 0.2, '#d4d5d1');
      }
      const a = [-w / 2, base, -d / 2],
        b = [w / 2, base, -d / 2],
        c = [w / 2, base, d / 2],
        e = [-w / 2, base, d / 2];
      const t = [0, h + 4.5, -(d - w) / 2],
        s = [0, h + 4.5, (d - w) / 2];
      // Rotate the panel joints with each slope so they drain to its eave.
      for (const face of [
        [a, t, b],
        [b, t, s, b, s, c],
        [c, s, e],
        [e, s, t, e, t, a],
      ]) {
        for (const p of face) {
          pos.push(...f.xyz(...p));
          if (face.length === 3) uv.push(p[0], -p[2]);
          else uv.push(p[2], p[0]);
        }
      }
    }
    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
    geo.computeVertexNormals();
    const m = new T.Mesh(geo, membrane('zinc'));
    m.name = '综合体育馆 · 四坡屋面';
    scene.add(m);
    towers.push(m);
    // Raised landing across the notch and a broad exterior stair,
    // as shown in the published southwest perspective of the two halls.
    frame.box(-318.1, 2.22, -207.72, 9.45, 4.44, 16.98, '#aca79b');
    frame.box(-318.1, 4.49, -207.72, 9.95, 0.18, 17.55, trim);
    for (let j = 0; j < 29; j++) {
      const y = (4.58 * (29 - j)) / 29;
      frame.box(-318.1, y / 2, -198.79 + 0.38 * j, 10.82, y, 0.385, trim);
      for (const s of [-1, 1])
        frame.box(-318.1 + s * 5.39, y / 2 + 0.37, -198.79 + 0.38 * j, 0.37, y + 0.77, 0.389, '#b8b6af');
    }
    for (const sign of [-1, 1]) frame.box(-318.1 + sign * 5.2, 5.54, -205.61, 0.085, 0.09, 11.38, metal);
    for (let j = 0; j < 8; j++) {
      frame.box(-318.1, 4.59, -199.75 - j * 1.54, 10.7, 0.035, 0.08, metal);
      for (const x of [-323.3, -312.9]) frame.box(x, 5.01, -200 - j * 1.6, 0.09, 1.06, 0.1, metal);
    }
    frame.box(-321.5, 2.31, -271.5, 9.04, 4.62, 63.01, '#88756a');
    frame.box(-321.5, 4.74, -271.5, 9.19, 0.24, 63.53, '#adaba5');
  }
  function annex(b) {
    const west = b.id === 'arena_west';
    const f = campusFrame(west ? -366.5 : -295.5, west ? 355 : 353.5);
    const box = (x, h, z, ...args) => f.box(x, b.h + h, z, ...args);
    for (const sign of [-1, 1])
      for (const z of [-4.63, -1.55, 1.55, 4.63]) panels(box, sign * (west ? 13 : 14), z, 7);
    core(box, 0, -2, false, false);
    // Low white horizontal bands wrap the pair of rear volumes.
    const width = west ? 49 : 55,
      depth = west ? 22 : 19;
    for (const sign of [-1, 1]) {
      for (const y of [4.1, 8.15, 12.26]) {
        f.box(0, y, sign * (depth / 2 + 0.82), width + 2.64, 0.45, 1.36, '#eeeadd');
        f.box(sign * (width / 2 + 0.82), y, 0, 1.36, 0.45, depth + 2.67, '#eeeadd');
      }
    }
  }
  // Treat every candidate as a rectangle inside the actual oriented roof.
  // Reject bays that span a light well, an L-shaped return or a reserved bay.
  function details(b, edges) {
    // Roof fields and service heads registered to the dorm wings in residences.js.
    if (['dorm', 'north', 'south'].includes(b.style)) return;
    const site = b.status === '在建';
    const slots = [];
    const inside = (x, y) => {
      let yes = false;
      for (const [a, c] of edges)
        if (a[1] > y !== c[1] > y && x < ((c[0] - a[0]) * (y - a[1])) / (c[1] - a[1]) + a[0]) yes = !yes;
      return yes;
    };
    function bay([a, c, len, angle], dx, depth, w, d) {
      const ca = cos(angle),
        sa = sin(angle);
      if (Math.abs(dx) + w / 2 > len / 2 - 0.52) return;
      const x = (a[0] + c[0]) / 2 + dx * ca - depth * sa,
        y = (a[1] + c[1]) / 2 + dx * sa + depth * ca;
      const corners = [
        [-1, -1],
        [1, -1],
        [1, 1],
        [-1, 1],
      ].map(([u, v]) => [x + u * w * 0.5 * ca - v * d * 0.5 * sa, y + u * w * 0.5 * sa + v * d * 0.5 * ca]);
      if (corners.some((p) => !inside(...p))) return;
      // Separating-axis test against polygons occupied by other fixtures.
      function separate(p, q) {
        return p.some(([u, v], i) => {
          const [X, Y] = p[(i + 1) % 4];
          return q.every(([s, t]) => (X - u) * (t - v) - (Y - v) * (s - u) < 0);
        });
      }
      if (slots.some((p) => !separate(p, corners) && !separate(corners, p))) return;
      // A reflex corner can intersect an edge even if every corner fits.
      for (const [p, q] of edges) {
        let lo = 0,
          hi = 1;
        for (const [i, j, half] of [
          [ca, sa, w * 0.5],
          [-sa, ca, d * 0.5],
        ]) {
          const u = (p[0] - x) * i + (p[1] - y) * j,
            v = (q[0] - p[0]) * i + (q[1] - p[1]) * j;
          if (Math.abs(v) < 1e-6) {
            if (Math.abs(u) > half) lo = 2;
          } else {
            const t = (-half - u) / v,
              s = (half - u) / v;
            lo = Math.max(lo, Math.min(t, s));
            hi = Math.min(hi, Math.max(t, s));
          }
        }
        if (lo <= hi) return;
      }
      slots.push(corners);
      const f = frame(x, y, angle);
      return (u, h, d, ...args) => f.box(u, b.h + h, d, ...args);
    }
    const area = Math.abs(edges.reduce((sum, [a, c]) => sum + a[0] * c[1] - a[1] * c[0], 0) / 2);
    const max = Math.min(4, Math.max(1, Math.round(area / 1370)));
    let count = 0;
    for (const e of edges) {
      if (count >= max || e[2] < 21) continue;
      const len = e[2],
        width = 20.8;
      for (const dx of [len / 2 - width / 2 - 2.7, -len / 2 + width / 2 + 2.7, 0]) {
        if (count >= max) break;
        const box = bay(e, dx, 7.94, width, 10.75);
        if (!box) continue;
        if (site) {
          core(box, -4, -0.85, true, false);
          // Unfinished cores, bundles of shoring and stacks of formwork.
          for (let i = 0; i < 4; i++) {
            box(4.62, 0.15 + i * 0.28, 0.95, 6.18, 0.28, 2.37, i % 2 ? '#a17b51' : '#bd9865');
            box(4.62, 0.12, -1.13 - i * 0.21, 6.82, 0.24, 0.16, '#784a3d');
          }
          for (let j = -3; j <= 3; j++) box(j * 2.74, 1.01, 3.93, 0.51, 2.02, 0.51, '#a3998a');
        } else {
          core(box, -5.44, -0.19, false, false);
          fanPlant((x, h, z, ...args) => box(x + 4.74, h, z, ...args));
          // Accessible pipeway on sleepers between the mechanical room and fans.
          for (const u of [-5, -2, 1, 4, 7]) box(u, 0.13, 3.24, 0.34, 0.26, 0.94, metal);
          for (const d of [3.05, 3.42]) {
            box(1, 0.405, d, 12.47, 0.29, 0.24, trim);
            for (const u of [-5.09, 7.09]) box(u, 0.405, (d + 1.61) / 2, 0.25, 0.29, d - 1.5, trim);
          }
        }
        count++;
      }
    }
    if (site || area < 900) return;
    const budget = Math.min(3, Math.ceil(area / 2800));
    let lights = 0;
    for (const e of edges) {
      if (e[2] < 24 || lights === budget) continue;
      const box = bay(e, 0, 8.65, 16, 6.54);
      if (!box) continue;
      roofLight(box, 0, 0, 13.8, 4.34);
      lights++;
    }
  }

  // Replace only the generic construction facade. One texture covers eight
  // bays over four levels. Slab edges, columns and fins remain actual geometry.
  const elevations = new Map();
  function siteSkin(style) {
    if (elevations.has(style)) return elevations.get(style);
    const sheet = canvas(1024, 768),
      c = sheet.getContext('2d');
    function fill(x, y, w, h, color) {
      c.fillStyle = color;
      c.fillRect(x, y, w, h);
    }

    fill(0, 0, 1024, 768, '#676f72');
    for (let j = 0; j < 4; j++)
      for (let i = 0; i < 8; i++) {
        const x = i * 128,
          y = j * 192;
        const light = c.createLinearGradient(x, y, x + 34, y + 183);
        light.addColorStop(0, '#425961');
        light.addColorStop(0.52, '#829698');
        light.addColorStop(1, '#334548');
        fill(x + 2, y + 5, 124, 171, light);
        for (let k = 0; k < 4; k++) {
          fill(x + k * 32, y, 3, 176, '#38464a');
          fill(x + k * 32 + 3, y, 1, 176, '#b6c5c4');
        }
        fill(x, y + 41, 128, 5, '#43525a');
        fill(x, y + 146, 128, 4, '#43525a');
        fill(x, y + 176, 128, 16, '#757879');
        if (i === 2 || i === 7) {
          for (let q = 0; q < 128; q += 6) {
            fill(x + q, y, 4, 190, '#b3b5ac');
            fill(x + q + 4, y, 2, 190, '#7d817d');
          }
        }
      }
    const texture = surface(sheet);
    texture.wrapS = texture.wrapT = T.RepeatWrapping;
    texture.repeat.set(0.5, 0.25);
    const mat = new T.MeshLambertMaterial({ map: texture, side: T.DoubleSide });
    elevations.set(style, mat);
    return mat;
  }
  function facade(b, edges) {
    const large = b.id === 'arena';
    const skin = siteSkin('court');
    for (const m of towers) if (m.name === b.name + ' · 外墙') m.material = skin;
    const floors = large ? 5 : Math.round(b.h / 4.05),
      floor = b.h / floors;
    for (const [a, c, len, angle] of edges) {
      if (len < 6) continue;
      const f = frame((a[0] + c[0]) / 2, (a[1] + c[1]) / 2, angle);
      const n = Math.max(1, Math.round(len / 4.5)),
        step = len / n;
      if (large) {
        f.box(0, 4.22, 0.38, len, 1.11, 1.15, '#bfb8a8');
        f.box(0, 5.03, 0.37, len, 0.56, 1.13, '#664535');
        f.box(0, b.h - 0.47, 0.55, len, 0.44, 1.19, '#744433');
        for (let j = 0; j < n; j++) {
          const u = (j + 0.5) * step - len / 2;
          if (j === 0 || j === n - 1) {
            f.box(u, (b.h + 4) / 2, 0.41, step + 0.04, b.h - 4, 1.1, '#864932');
          } else {
            for (const dx of [-0.36, 0, 0.36])
              f.box(u + dx * step, (b.h + 4.8) / 2, 0.53, 0.18, b.h - 4.96, 0.52, '#784533');
            if (j % 4 === 1) f.box(u, 2.07, 0.26, 0.51, 4.14, 0.57, '#acaaa0');
          }
        }
        for (const y of [8.68, 13.08, 17.49]) f.box(0, y, 0.43, len, 0.31, 0.49, '#944e34');
      } else {
        for (let j = 1; j <= 3; j++) f.box(0, j * floor - 0.11, 0.41, len + 0.33, 0.63, 1.26, trim);
        for (let i = 0; i < n; i++)
          f.box((i + 0.5) * step - len / 2, 6.76, 0.37, 0.83, 10.47, 0.44, '#894a36');
      }
    }
  }
  // North expansion. These are construction studies; do not substitute a
  // finished, occupied facade for the missing as-built survey. The length of
  // the frame and the position of the hanging canopy follow the contractor's
  // description. Only the A group is documented at this level of detail.
  function northFrame(b, edges, roof) {
    const arc = b.id.startsWith('research_arc'),
      wing = b.id.startsWith('research_'),
      dorm = b.id.startsWith('north_dorm'),
      dining = b.id === 'north_dining',
      cs = b.id.startsWith('cs_'),
      west = b.id === 'research_arc_w',
      floors = Math.round(b.h / 4.05),
      dy = b.h / floors,
      beam = wing ? '#645e5b' : '#b6ada0',
      pillar = wing ? '#625755' : '#c0b7a9';
    const shapeMat = new T.MeshLambertMaterial({ color: 0x908883, side: T.DoubleSide });
    // Real slab undersides. Slab geometry, column lines and the open court
    // all follow the SAME concave footprint, never an opaque bounding box.
    const base = arc ? 2 : 0;
    for (let k = Math.max(1, base); k <= floors; k++) {
      const slab = new T.Mesh(roof.geometry, shapeMat);
      slab.rotation.x = -pi / 2;
      slab.position.y = k * dy - 0.29;
      slab.name = b.name + ' · 楼板 ' + k;
      towers.push(slab);
      scene.add(slab);
    }
    for (const [a, c, len, angle] of edges) {
      const f = frame((a[0] + c[0]) / 2, (a[1] + c[1]) / 2, angle);
      const n = Math.max(1, Math.round(len / (dorm ? 3.7 : wing ? 7.6 : 6.5))),
        step = len / n;
      const south = cos(angle - 0.33) > 0.92;
      for (let k = Math.max(1, base); k <= floors; k++) {
        f.box(0, k * dy - 0.225, -0.14, len + 0.13, 0.46, 0.61, beam);
        if (wing) f.box(0, k * dy - 0.48, -0.04, len + 0.16, 0.09, 0.56, '#48403d');
      }
      for (let j = 0; j < n; j++) {
        const x = (j / n - 0.5) * len,
          mid = x + step / 2;
        f.box(x, (b.h + base * dy) / 2, -0.29, 0.47, b.h - base * dy, 0.55, pillar);
        if (wing) f.box(x, (b.h + base * dy) / 2, -0.035, 0.63, b.h - base * dy, 0.13, '#706766');
        if (dorm) {
          // Short ends are blind structural bays. Separate the two parallel
          // residence blocks by showing different stages of infill.
          const fill = b.id === 'north_dorm_a' ? 6 : 4;
          if (len < 30 || j % 8 === 2) {
            f.box(mid, b.h / 2, -0.88, step - 0.18, b.h, 0.8, '#a19787');
          } else
            for (let k = 0; k < fill; k++) {
              f.box(mid, dy * k + 0.57, -0.44, step - 0.44, 1.14, 0.33, '#a87458');
              f.box(x + step * 0.23, dy * k + 1.97, -0.44, 0.89, 1.68, 0.33, '#a87458');
            }
        } else if (cs && len > 30) {
          // Off-white projecting window grids and dark horizontal spandrels
          // from the development perspective, retained as partial sample bays.
          const sample = b.id === 'cs_south' ? j < n * 0.61 : j > n * 0.65;
          if (sample) {
            for (let k = 2; k < 6; k++) {
              f.box(mid, (k + 0.43) * dy, -0.66, step - 0.09, dy * 0.9, 0.11, '#51636f');
              f.box(mid, (k + 0.12) * dy, -0.54, step, 0.97, 0.22, '#3c4349');
            }
            for (const dx of [0, step / 2]) f.box(x + dx, 4 * dy, 0.24, 0.58, 4 * dy, 0.85, '#d8d5cb');
            for (const k of [2, 6]) f.box(mid, k * dy, 0.25, step, 0.66, 0.87, '#cbc8bf');
            if (j % 3 !== 2) f.box(mid, 0.46 * dy, -0.6, step - 0.63, dy * 0.93, 0.58, '#a65a37');
          }
        } else if (dining && !south && j % 3 !== 1) {
          f.box(mid, dy, -0.63, step - 0.4, 2 * dy, 0.75, '#a28e80');
        }
        if (!arc && !dorm && j % 4 === 1) f.box(mid, b.h / 2, -4.35, step * 0.67, b.h, 1.03, '#958e83');
      }
      if (len > 13) {
        for (let j = 0; j <= n; j++) f.box((j / n - 0.5) * len, b.h + 0.5, -0.18, 0.091, 1.12, 0.091, lead);
        for (const h of [0.61, 1.08]) f.box(0, b.h + h, -0.18, len, 0.078, 0.078, '#b27428');
      }
      if (arc && len < 13 && cos(angle - 0.33) > 0.7) {
        const X = ((a[0] + c[0]) / 2) * cos(0.33) + ((a[1] + c[1]) / 2) * sin(0.33);
        // Bridge supports either side of the open span.
        if ((west && (X < 111 || X > 166)) || (!west && (X > 257 || X < 209))) {
          for (const d of [-1.1, -19.6]) f.box(0, dy, d, 0.93, 2 * dy, 1.12, pillar);
        }
      }
    }
    const f = campusFrame(0, 0);
    if (arc) {
      const x = west ? 51.5 : 304;
      for (const v of [471, 501]) f.box(x, dy, -v, west ? 21.5 : 18, 2 * dy, 20, '#8d8378');
      for (const v of [468, 485, 501, 516])
        for (const dir of [-1, 1]) f.box(x + dir * (west ? 10.7 : 9), dy, -v, 0.77, 2 * dy, 0.93, pillar);
    } else if (wing) {
      const x = b.id === 'research_west' ? 105 : 259;
      f.box(x, b.h / 2, -547, 13, b.h, 8, '#968879');
    } else if (dining) {
      for (const x of [-56, -17]) f.box(x, b.h / 2, -412, 8, b.h, 10, '#968879');
    } else if (b.id === 'automation_new') {
      const skew = campusFrame(388, 503, -pi / 4);
      skew.box(0, b.h / 2, -8, 28, b.h, 8, '#8d8378');
      for (const x of [-26, -13, 0, 13, 26]) skew.box(x, 13.6, 0, 0.63, 27.2, 1.11, '#928c81');
    }
  }

  const existing = towers.filter((o) => o.name.endsWith(' · 屋面'));
  for (const b of model.buildings) {
    if (b.style === 'library' || b.style === 'laboratory' || b.style === 'teaching') continue;
    const edges = b.pts
      .map((a, i) => {
        const c = b.pts[(i + 1) % b.pts.length],
          dx = c[0] - a[0],
          dy = c[1] - a[1];
        return [a, c, Math.hypot(dx, dy), Math.atan2(dy, dx)];
      })
      .sort((a, b) => b[2] - a[2]);
    const index = existing.findIndex((m) => m.name === b.name + ' · 屋面');
    const roofMesh = existing[index];
    if (index >= 0) {
      const roof = existing.splice(index, 1)[0],
        geometry = roof.geometry;
      const a = edges[0][3],
        ca = cos(a),
        sa = sin(a);
      const uv = geometry.attributes.uv,
        pos = geometry.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i),
          y = pos.getY(i);
        uv.setXY(i, x * ca + y * sa, y * ca - x * sa);
      }
      uv.needsUpdate = true;
      roof.material = membrane(
        b.status === '在建' ? 'slab' : ['north', 'south', 'dorm'].includes(b.style) ? 'living' : 'school',
      );
    }
    // These roofs have dedicated architecture meshes and their own plant.
    if (
      b.lift ||
      b.h < 9 ||
      [
        '685054785',
        '685054786',
        '685054787',
        '685054788',
        '1099681651',
        '919010297',
        'ynInfo',
        'ynInfo2',
      ].includes(b.id)
    )
      continue;
    const start = boxes.length;
    if (b.id === 'arena') arena(b.h);
    else if (b.style === 'arena') annex(b);
    else details(b, edges);
    const end = boxes.length;
    if (b.style === 'arena') facade(b, edges);
    else if (b.status === '在建') northFrame(b, edges, roofMesh);
    for (let k = end; k < boxes.length; k++) boxes[k][8] = b.name + ' · 立面构件';
    for (let k = start; k < end; k++) boxes[k][8] = b.name + ' · 屋顶构件';
  }
}
