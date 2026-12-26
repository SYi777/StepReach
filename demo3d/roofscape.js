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
      for (const face of [[a, t, b], [b, t, s, b, s, c], [c, s, e], [e, s, t, e, t, a]]) {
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
  }
  // Treat every candidate as a rectangle inside the actual oriented roof.
  // Reject bays that span a light well, an L-shaped return or a reserved bay.
  function details(b, edges) {
    if (b.style === 'dorm') return;
    const site = b.status === '在建',
      room = ['dorm', 'north', 'south'].includes(b.style);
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
    // Rows of dark collectors are prominent on the E-W Yanbei and Yannan
    // wings in the aerial imagery. Their precise energy technology is unknown.
    if (room && b.style !== 'dorm') {
      for (const edge of edges) {
        const len = edge[2];
        if (len < 45 || Math.abs(sin(edge[3] - 0.33)) > 0.24) continue;
        const n = Math.min(21, Math.floor((len - 21) / 2.15));
        const box = bay(edge, -4.75, 8.86, n * 2.15 + 1.2, 12.66);
        if (!box) continue;
        for (const d of [-4.6, -1.55, 1.55, 4.6]) {
          const w = n * 2.15;
          for (const k of [-1, 1]) box(0, 0.16, d + k * 0.78, w, 0.32, 0.18, metal);
          box(0, 0.385, d, w, 0.13, 2.13, '#436071');
          for (let j = 0; j <= n; j++) box((j - n / 2) * 2.15, 0.47, d, 0.07, 0.055, 2.14, '#b7c2c2');
          box(0, 0.47, d, w, 0.055, 0.061, trim);
        }
        break;
      }
    }
    const max = room ? (area > 2050 ? 2 : 1) : Math.min(4, Math.max(1, Math.round(area / 1370)));
    let count = 0;
    for (const e of edges) {
      if (count >= max || e[2] < 21) continue;
      const len = e[2],
        width = room ? 10.4 : 20.8;
      for (const dx of [len / 2 - width / 2 - 2.7, -len / 2 + width / 2 + 2.7, 0]) {
        if (count >= max) break;
        const box = bay(e, dx, 7.94, width, 10.75);
        if (!box) continue;
        if (room) {
          core(box, 0, -1.79, false, true);
          for (const u of [-3, 0, 3]) {
            box(u, 0.51, 2.52, 0.96, 1.02, 0.87, metal);
            box(u, 1.15, 2.52, 1.17, 0.27, 1.08, trim);
          }
        } else if (site) {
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
    if (site || room || area < 900) return;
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
    const gym = style === 'court';
    fill(0, 0, 1024, 768, gym ? '#676f72' : '#aa9f8e');
    for (let j = 0; j < 4; j++)
      for (let i = 0; i < 8; i++) {
        const x = i * 128,
          y = j * 192;
        const net = !gym && (style === 'mesh' ? i < 5 || (i === 5 && j > 1) : i === 6 || (i === 7 && j < 2));
        if (gym) {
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
        } else {
          // Unfinished masonry alternating with bays open to the concrete frame.
          const open = rand() < 0.29;
          fill(x + 6, y + 6, 116, 169, open ? '#414043' : '#ae7158');
          if (!open) {
            const wide = rand() < 0.38;
            for (let r = 7; r < 168; r += 11) fill(x + 6, y + r, 116, 1, '#4b372655');
            fill(x + (wide ? 13 : 34), y + 20, wide ? 99 : 65, 118, '#46403c');
            fill(x + (wide ? 18 : 38), y + 28, wide ? 94 : 61, 110, '#293236');
          } else {
            fill(x + 8, y + 135, 110, 38, '#807367');
            fill(x + 64, y + 10, 9, 146, '#696158');
          }
          fill(x, y, 8, 192, '#c1b6a6');
          fill(x + 8, y, 118, 10, '#6c60537d');
          fill(x, y + 171, 128, 21, '#b6afa4');
          if (net) {
            fill(x, y, 128, 185, style === 'mesh' ? '#247466a4' : '#5a8f7b98');
            for (let n = 0; n < 128; n += 4) fill(x + n, y, 1, 183, '#0934314d');
            for (let n = 0; n < 182; n += 4) fill(x, y + n, 128, 1, '#a2caba4b');
            c.strokeStyle = '#a99f86';
            c.lineWidth = 2;
            c.beginPath();
            c.moveTo(x, y);
            c.lineTo(x + 126, y + 179);
            c.moveTo(x + 126, y);
            c.lineTo(x, y + 179);
            c.stroke();
            fill(x, y + 145, 128, 4, '#ddad61');
          } else {
            fill(x + 1, y + 122, 126, 5, '#bd7a38');
            fill(x + 1, y + 146, 126, 3, '#a86431');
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
    const gym = b.style === 'arena',
      large = b.id === 'arena';
    const skin = siteSkin(gym ? 'court' : /arc|dorm|cs_north/.test(b.id) ? 'mesh' : 'frame');
    for (const m of towers) if (m.name === b.name + ' · 外墙') m.material = skin;
    const floors = large ? 5 : Math.round(b.h / 4.05),
      floor = b.h / floors;
    for (const [a, c, len, angle] of edges) {
      if (len < 6) continue;
      const f = frame((a[0] + c[0]) / 2, (a[1] + c[1]) / 2, angle);
      const n = Math.max(1, Math.round(len / 4.5)),
        step = len / n;
      if (gym) {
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
      } else {
        for (let i = 0; i < n; i += 2) {
          const x = (i + 0.05) * step - len / 2;
          f.box(x, (b.h + 1.99) / 2, 0.33, 0.39, b.h - 1.99, 0.49, '#b9b3a8');
        }
        // Guard rails along selected exposed slab edges and upright bars
        // for the next concrete pour. No support occupies the adjacent street.
        if (len > 21) {
          for (const y of [0.77, 1.18]) f.box(0, b.h + y, -0.11, len, 0.075, 0.075, '#b68043');
          for (let j = 0; j <= n; j++) f.box((j / n - 0.5) * len, b.h + 0.78, -0.11, 0.075, 0.88, 0.075, lead);
        }
      }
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
    // Omit the two planted laboratory terraces, canteen light well and
    // elevated galleries. Those roofs belong to dedicated architecture meshes.
    if (b.lift || b.h < 9 || b.id === '685054787') continue;
    const start = boxes.length;
    if (b.id === 'arena') arena(b.h);
    else if (b.style === 'arena') annex(b);
    else details(b, edges);
    const end = boxes.length;
    if (b.status === '在建') facade(b, edges);
    for (let k = end; k < boxes.length; k++) boxes[k][8] = b.name + ' · 立面构件';
    for (let k = start; k < end; k++) boxes[k][8] = b.name + ' · 屋顶构件';
  }
}
