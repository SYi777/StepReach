/* School buildings. Built photographs, design references and the public
 * campus plans are guides to proportion rather than measured elevations:
 * https://vi.bupt.edu.cn/info/1092/1045.htm (public teaching building)
 * https://vi.bupt.edu.cn/info/1102/1077.htm and 1078.htm (as built)
 * https://attach.guide.byrdocs.org/ShaheCampus.png (entrance sides)
 * https://news.sina.com.cn/c/2021-05-25/doc-ikmxzfmm4621265.shtml
 * (S1–S3 photos, science and faculty project views). The Humanities,
 * Marxism and office elevations interpolate the neighbouring buildings.
 * Entrance details are visual only. No delivery point or route is added.
 */
function shaheSchoolDetails(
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
    both = [-1, 1];
  const buildings = new Map(model.buildings.filter((b) => b.status !== '在建').map((b) => [b.id, b]));
  const types = {
    teach_w: 'lecture',
    teach_n: 'lecture',
    teach_e: 'lecture',
    teach_hall: 'brick',
    teach_mid: 'atrium',
    teach_pass: 'atrium',
    smart: 'smart',
    human: 'human',
    marx: 'human',
    east_a: 'engineering',
    east_b: 'wings',
    east_c: 'wings',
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
  // The eastern precinct uses grey masonry with set-back, nearly black
  // windows. Keep the wall atlas and the physical reveals on the same grid.
  const openings = {
    lecture: [
      [17, 32, 34, 125],
      [79, 32, 34, 125],
      [141, 32, 34, 125],
    ],
    science: [
      [29, 18, 34, 149],
      [123, 18, 34, 149],
    ],
    smart: [[36, 25, 120, 130]],
    human: [[39, 26, 113, 119]],
    engineering: [
      [30, 18, 36, 150],
      [126, 18, 36, 150],
    ],
    wings: [
      [24, 26, 57, 135],
      [111, 26, 57, 135],
    ],
    arts: [[44, 38, 104, 107]],
    cyber: [[41, 28, 110, 126]],
    office: [[20, 12, 153, 148]],
  };
  const darkWall = new Set(['science', 'smart', 'human', 'engineering', 'wings', 'cyber']);
  // Window arrangement follows the visible elevation. Top-floor lecture
  // rooms have broad twin sashes over groups of narrower vertical lights.
  // The long slot jamb and the soldier course are taken from the 14:23
  // frame of BV1G5411Q7oN. Its precise wing is not identifiable.
  function pattern(type, row) {
    if (type === 'lecture' && row === 0) return [[27, 32, 139, 119]];
    if (type === 'wings' && row === 2) return [[34, 21, 124, 138]];
    return openings[type];
  }
  const brickSlots = new Set(['engineering', 'science', 'wings']);
  const greyTile = canvas(192, 192),
    ctx = greyTile.getContext('2d');
  ctx.fillStyle = '#b6b3ad';
  ctx.fillRect(0, 0, 192, 192);
  for (let j = 0; j < 48; j++)
    for (let k = -1; k < 16; k++) {
      const tone = Math.round(127 + random() * 35);
      ctx.fillStyle = 'rgb(' + tone + ',' + tone + ',' + (tone + 1) + ')';
      ctx.fillRect(k * 12 + (j % 2) * 6, j * 4, 11.5, 3.59);
    }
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
      if (darkWall.has(type)) {
        c.drawImage(greyTile, 0, 0);
        fill(
          0,
          0,
          192,
          192,
          type === 'cyber' ? '#41455550' : type === 'engineering' ? '#555d6933' : '#c7c3ba24',
        );
      } else masonry(type === 'lecture' ? '#68382764' : type === 'arts' ? '#8e453d77' : '#8b493967');
      switch (type) {
        case 'lecture':
        case 'arts':
        case 'science':
        case 'smart':
        case 'human':
        case 'engineering':
        case 'wings':
        case 'cyber':
          if (brickSlots.has(type)) {
            // Upright stretchers above the window, narrow dark recessed joints.
            fill(0, 0, 192, 13, '#777677');
            for (let i = 0; i < 192; i += 4)
              fill(i + 0.4, 0, 3.1, 12.4, random() < 0.32 ? '#9b9997' : '#8d8d8e');
            fill(0, 12.6, 192, 2.2, '#4a484758');
          }
          for (const [x, y, w, h] of pattern(type, Math.floor(k / 6))) {
            const slot = w <= 48;
            panes(x, y, w, h, w > 120 ? 3 : w > 80 ? 2 : 1);
            fill(x, y, w, h, slot ? '#0f233353' : '#0f223225');
            fill(x, y, w, 6, '#121c23ad');
            if (slot) {
              for (const u of [x, x + w - 1.9]) fill(u, y, 1.9, h, '#191f23');
              fill(x, y + h * 0.72, w, 2, '#24313b');
              if (k % 3 !== 1) fill(x, y + h * 0.72 + 2, w, h * 0.28 - 2, '#16304177');
            }
            if (type === 'lecture' || type === 'engineering') fill(x, y + h - 19, w, 19, '#26292f75');
            if (type === 'smart' || type === 'cyber') {
              fill(x, y + h - 31, w, 31, '#52585df0');
              fill(x, y + h - 31, w, 2, '#afb5b8');
              if (k % 4 === 2) for (let i = 4; i < w; i += 8) fill(x + i, y + h - 30, 2, 30, '#2b3335');
            }
          }
          break;
        case 'office':
          panes(20, 12, 153, 148, 4);
          fill(13, 126, 163, 43, '#483c33b7');
          for (let x = 20; x < 172; x += 9) fill(x, 130, 2, 33, '#cc9473');
          break;
        case 'atrium':
          panes(1, 0, 190, 190, 3, true);
          fill(0, 146, 192, 39, '#322d2c79');
          fill(0, 179, 192, 7, '#778289');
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
  const wallMeshes = new Map();
  let glassShader;
  for (const m of towers) {
    if (!m.name.endsWith(' · 外墙')) continue;
    const type = byOwner.get(m.name.slice(0, -' · 外墙'.length));
    if (!type) continue;
    const mat = m.material.clone();
    glassShader = mat.onBeforeCompile = m.material.onBeforeCompile;
    mat.map = skin(type);
    const uv = m.geometry.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) * 4) / 6, uv.getY(i) / 3);
    uv.needsUpdate = true;
    m.material = mat;
    wallMeshes.set(m.name.slice(0, -' · 外墙'.length), m);
  }
  // Remove the generic applied piers on these facades. They bisected some
  // windows and hid the joints of the grey brickwork.
  let kept = 0;
  for (const p of boxes) {
    const type = byOwner.get(p[8]);
    if (type && openings[type]) {
      if (
        (p[3] === 0.56 && p[5] === 0.62) ||
        (p[3] === 0.15 && p[5] === 0.66) ||
        (p[3] === 0.57 && p[5] === 0.43) ||
        (p[4] === 2.2 && p[5] === 2.6) ||
        (p[4] === 0.43 && p[5] === 0.83)
      )
        continue;
      if (p[4] === 0.52 && p[5] === 0.46) p[6] = darkWall.has(type) ? '#807f7d' : '#a4897b';
    }
    boxes[kept++] = p;
  }
  boxes.length = kept;
  const groups = [];
  function batch(name, image, tint) {
    const map = image.isTexture ? image : surface(image);
    map.wrapS = map.wrapT = T.RepeatWrapping;
    const m = new T.MeshLambertMaterial({ map, color: tint, side: T.DoubleSide });
    const b = { name, m, p: [], uv: [], index: [] };
    groups.push(b);
    return b;
  }
  const brick = batch('陶砖墙与挑檐', photos.red_brick, 0xb99f96);
  const grey = batch('东区灰砖', greyTile, 0xe4e4e6);
  const panels = batch('学院幕墙 · 外墙', skin('atrium'), 0xcbd6db);
  if (glassShader) panels.m.onBeforeCompile = glassShader;
  const stone = batch('外廊与大台阶', photos.concrete_tiles_02, 0xe4d9c8);
  function quad(b, f, a, z, p, q) {
    const span = (s, t) => Math.hypot(...s.map((v, i) => v - t[i]));
    const w = span(a, z) / (b === panels ? 24 : b === grey ? 4.2 : b === brick ? 2.8 : 6),
      h = span(a, q) / (b === panels ? 12 : b === grey ? 4.2 : b === brick ? 2.8 : 6);
    const i = b.p.length / 3;
    for (const v of [a, z, p, q]) b.p.push(...f.xyz(...v));
    b.uv.push(0, 0, w, 0, w, h, 0, h);
    b.index.push(i, i + 1, i + 2, i, i + 2, i + 3);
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
    sand = '#acaaa6',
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
    for (let k = 1; k < steps; k++)
      solid(stone, f, x, 0, front + 0.8 + k * 0.36, w + 1.6, e - k * 0.13, 0.36);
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

  // The flat shell is replaced in place, keeping the same owner and
  // material for the camera cutaway and for exported scenes. Each jamb
  // returns to a recessed glass plane. Use one draw call per existing wall.
  const trim = batch('窗台石与内衬', photos.concrete_tiles_02, 0x807e7b);
  for (const [id, type] of Object.entries(types)) {
    const b = buildings.get(id),
      shell = b && wallMeshes.get(b.name);
    if (!shell || !openings[type]) continue;
    const pos = [],
      uv = [],
      indices = [];
    const base = b.lift || 0,
      rows = Math.max(1, Math.round((b.h - base) / 4.05));
    const raised = brickSlots.has(type) && rows > 2 ? 0.42 : 0;
    const pitch = (b.h - base - raised) / rows;
    const wall = darkWall.has(type) ? grey : brick;
    const depth = type === 'arts' ? 0.27 : brickSlots.has(type) ? 0.245 : 0.19;
    for (let i = 0; i < b.pts.length; i++) {
      const a = b.pts[i],
        z = b.pts[(i + 1) % b.pts.length];
      const length = Math.hypot(z[0] - a[0], z[1] - a[1]);
      if (length < 0.04) continue;
      const cols = Math.max(1, Math.round(length / 4.5)),
        bay = length / cols,
        f = edge(id, i);
      for (const side of both) {
        const x = (length / 2) * side;
        quad(wall, f, [x, base, 0], [x, base, depth], [x, b.h, depth], [x, b.h, 0]);
      }
      quad(
        wall,
        f,
        [-length / 2, b.h, 0],
        [length / 2, b.h, 0],
        [length / 2, b.h, depth],
        [-length / 2, b.h, depth],
      );
      for (let row = 0; row < rows; row++) {
        const bottom = base + row * pitch + (row ? raised : 0),
          height = pitch + (row ? 0 : raised);
        const atlasY = row === 0 ? 2 : row === rows - 1 ? 0 : 1,
          layout = pattern(type, atlasY);
        for (let col = 0; col < cols; col++) {
          const atlasX = (col + 2 * row + i) % 6;
          const X = (s) => (col + s / 192) * bay - length / 2,
            Y = (t) => bottom + (1 - t / 192) * height;
          function patch(u, v, w, h, d) {
            if (w <= 0 || h <= 0) return;
            const first = pos.length / 3;
            for (const [s, t] of [
              [u, v + h],
              [u + w, v + h],
              [u + w, v],
              [u, v],
            ]) {
              pos.push(...f.xyz(X(s), Y(t), d));
              uv.push((atlasX + s / 192) / 6, 1 - (atlasY + t / 192) / 3);
            }
            indices.push(first, first + 1, first + 2, first, first + 2, first + 3);
          }
          // Split the face at every window edge so no full brick plane
          // crosses a pane. The grid, mortar and roller blinds stay aligned.
          let last = 0;
          for (const [u, v, w, h] of layout) {
            patch(last, 0, u - last, 192, depth);
            patch(u, 0, w, v, depth);
            patch(u, v, w, h, 0);
            patch(u, v + h, w, 192 - v - h, depth);
            last = u + w;
            const l = X(u),
              r = X(u + w),
              t = Y(v),
              y = Y(v + h),
              d = depth;
            quad(wall, f, [l, t, 0], [r, t, 0], [r, t, d], [l, t, d]);
            quad(wall, f, [l, y, 0], [l, y, d], [l, t, d], [l, t, 0]);
            quad(wall, f, [r, y, d], [r, y, 0], [r, t, 0], [r, t, d]);
            quad(trim, f, [l, y, d + 0.07], [r, y, d + 0.07], [r, y, 0], [l, y, 0]);
            quad(
              trim,
              f,
              [l, y - 0.073, d + 0.07],
              [r, y - 0.073, d + 0.07],
              [r, y, d + 0.07],
              [l, y, d + 0.07],
            );
          }
          patch(last, 0, 192 - last, 192, depth);
        }
      }
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
    g.setIndex(indices);
    g.computeVertexNormals();
    shell.geometry.dispose();
    shell.geometry = g;
  }
  // Box window, with a projecting metal perimeter on the exterior glazing.
  function oriel(f, x, base, w, h, d = 1.26) {
    curtain(f, x, w, base, base + h, d, 1.41, 3.95);
    for (const sign of both) f.box(x + (sign * w) / 2, base + h / 2, d / 2, 0.15, h + 0.23, d + 0.31, metal);
    for (const y of [base, base + h]) f.box(x, y, d / 2, w + 0.25, 0.19, d + 0.35, metal);
  }
  // Solid frame with an open path beneath the lintel.
  function surround(f, x, w, h, d, t, color, base = 0) {
    for (const side of both) f.box(x + (side * (w - t)) / 2, (base + h) / 2, d / 2, t, h - base, d, color);
    f.box(x, h - t / 2, d / 2, w, t, d, color);
  }
  // Tall recessed corner facing the lake. The giant light piers, dark ribs,
  // deep red hood and broad stair contrast with the west classroom elevation.
  mark('公共教学楼 · 门阶与外廊', () => {
    const south = campusFrame(92.35, -21.7);
    curtain(south, -18, 10.1, 0, 21.05, 1.23, 1.56, 4.45);
    entry(south, -18, 8.4, '公共教学楼', clay);
    for (const d of both) solid(brick, south, -18 + d * 5.42, 0, 0.77, 0.93, 22.36, 1.7);
    solid(brick, south, -18, 21.07, 0.84, 11.81, 1.6, 1.82);
    // Straight high bays meet the curved soffit at a tangent. The old
    // stacked rectangular caps concealed the radius from the street.
    const corner = campusFrame(156, 5);
    curtain(corner, 0, 17.78, 0.02, 20.05, 0.76, 1.52);
    solid(brick, corner, -8.82, 0, 2.51, 1.08, 19.91, 5.18);
    for (const x of [5.62, 6.9, 8.18]) solid(brick, corner, x, 0, 1.35, 0.47, 19.91, 2.91);
    entry(corner, -1.18, 9.15, '公共教学楼东区', cream, 2.94, 6);
    const east = campusFrame(169, 42, pi / 2);
    curtain(east, -2, 32, 0.15, 20.1, 0.85, 1.97);
    for (let k = -4; k <= 4; k++) {
      const u = -2 + k * 3.98;
      solid(brick, east, u, 0, 1.2, 0.68, 20.03, 2.67);
      east.box(u - 0.33, 10.03, 2.44, 0.08, 19.87, 0.15, '#753c31');
    }
    // A radius in plan, modelled as an annulus. The deep soffit sweeps
    // from the high lake-side portal to the east-facing brick blades.
    const arc = campusFrame(148, 23.95);
    const vertex = (i, r, y) => [r * Math.sin((i * pi) / 48), y, r * Math.cos((i * pi) / 48)];
    for (let i = 0; i < 24; i++) {
      const a = vertex(i, 24.78, 19.67),
        b = vertex(i + 1, 24.78, 19.67),
        c = vertex(i + 1, 24.78, 22.27),
        d = vertex(i, 24.78, 22.27);
      quad(brick, arc, a, b, c, d);
      quad(stone, arc, vertex(i, 15, 19.67), vertex(i + 1, 15, 19.67), b, a);
      quad(brick, arc, d, c, vertex(i + 1, 15, 22.27), vertex(i, 15, 22.27));
      if (i % 3 === 0)
        arc.box(
          19.84 * Math.sin((i * pi) / 48),
          19.53,
          19.84 * Math.cos((i * pi) / 48),
          0.27,
          0.29,
          9.63,
          metal,
          (i * pi) / 48,
        );
    }
    // Narrow metal caps, a brick ventilation screen and the deep reveal
    // on the far corner are visible in the university street elevation.
    const darkVent = batch('公共教学楼 · 砖格栅', photos.red_brick, 0x432c2a);
    solid(brick, east, 19.98, 0, 1.14, 11.93, 22.22, 2.43);
    solid(darkVent, east, 15.84, 3.08, 2.39, 2.47, 16.21, 0.12);
    for (let j = 0; j < 5; j++) solid(brick, east, 14.78 + j * 0.53, 3.04, 2.49, 0.21, 16.33, 0.19);
    for (let j = 0; j < 54; j++) solid(brick, east, 15.84, 3.1 + j * 0.3, 2.51, 2.31, 0.13, 0.19);
    solid(brick, east, -2, 19.7, 1.39, 32.93, 2.57, 2.9);
    east.box(-2, 22.31, 1.39, 32.95, 0.082, 2.99, metal);
    const recess = edge('teach_e', 5);
    curtain(recess, 0, 13.25, 0.04, 19.85, 0.43, 2.19);
    for (let i = -2; i <= 2; i++) solid(brick, recess, i * 2.36, 0.18, 0.95, 0.51, 19.8, 2.22);
    // White columns are set inside the edge of the dark red roof.
    const southCourt = edge('teach_e', 1);
    curtain(southCourt, 0, 27.22, 4.41, 19.86, 0.48);
    for (const i of [-2, -1, 0, 1, 2]) southCourt.box(i * 5.11, 12.15, 1.94, 0.51, 15.45, 0.57, cream);
    solid(brick, southCourt, 0, 19.71, 1.37, 29.71, 2.45, 3.05);
    solid(brick, southCourt, 0, 0.07, 0.82, 28.98, 4.46, 2.09);
    const north = campusFrame(132.5, 66, pi);
    curtain(north, 10, 32, 4.53, 20.64, 1.05);
    for (let i = -4; i <= 4; i++) solid(brick, north, 10 + i * 3.98, 4.51, 1.01, 0.51, 16.2, 2.06);
    entry(north, 10, 10.3, '公共教学楼', cream);
    const northEnd = campusFrame(153, 66, pi);
    // Perpendicular return above the entrance at the street corner.
    curtain(northEnd, -8.84, 9.3, 4.37, 20.1, 0.73, 1.63);
    for (const x of [-14.87, -3.03]) solid(brick, northEnd, x, 0, 1.47, 2.72, 22.11, 3.18);
    solid(brick, northEnd, -8.83, 20.01, 1.34, 12.62, 2.15, 2.97);
    const hall = campusFrame(93.5, 65, pi);
    solid(brick, hall, 0, 6.55, 1.14, 17.24, 9.48, 2.37);
    for (let k = -8; k <= 8; k++) hall.box(k * 0.85, 11.3, 2.44, 0.21, 7.6, 0.48, clay);
    for (const x of [-7.42, 7.42]) hall.box(x, 3.36, 1.07, 0.67, 6.72, 0.73, cream);
    // The lake-side gallery climbs from the forecourt to the elevated
    // entrance landing. Long cheek walls guard the open flight.
    const stair = campusFrame(142.5, 5.0);
    for (let k = 0; k < 26; k++) {
      const rise = 0.168 * (k + 1);
      stair.box(0, rise / 2, 9.88 - k * 0.35, 6.2, rise, 0.36, '#bfb3a3');
    }
    for (const dir of both) {
      solid(brick, stair, 3.39 * dir, 0, 4.32, 0.54, 4.71, 9.52);
      stair.box(3.39 * dir, 4.84, 4.32, 0.6, 0.19, 9.52, cream);
    }
    solid(stone, stair, 0, 0, -4.59, 7.11, 4.37, 11.14);
    const west = edge('teach_w', 3);
    solid(brick, west, 0, 0.04, 0.19, 16.95, 22.95, 0.55);
    oriel(west, -3.91, 1.26, 3.38, 20.01, 0.87);
    // Blank end wall beside the upper passage, including the cut-through
    // at the top of the landing seen across the lake.
    const westHead = edge('teach_w', 1);
    solid(brick, westHead, 0, 0, 0.27, 16.95, 23, 0.65);
    curtain(westHead, 3.5, 7.61, 6.86, 21.33, 0.71, 1.48);
    for (const i of [-1, 1]) solid(brick, westHead, 3.5 + i * 4, 6.79, 1.05, 0.5, 14.82, 2.22);
    solid(brick, westHead, 3.49, 21.2, 1.05, 8.59, 1.81, 2.23);
    const over = edge('teach_mid', 3);
    for (let i = -4; i <= 4; i++) over.box(i * 3.29, 12.74, 0.68, 0.31, 13.6, 1.4, cream);
    for (const h of [6, 10.5, 15, 19.5]) over.box(0, h, 0.62, 28.27, 0.31, 1.49, cream);
    const gallery = edge('teach_pass', 1);
    for (let k = -8; k <= 8; k++) gallery.box(k * 3.7, 11.5, 0.52, 0.16, 8.9, 0.46, cream);
    for (const y of [7.08, 11.45, 15.84]) gallery.box(0, y, 0.47, 66.2, 0.26, 1.21, cream);
  });
  // S1–S3. The survey photos show a grey brick precinct, free-standing
  // stair flights and deeply notched ends overlooking the forecourts.
  mark('智慧教学楼与工程实验楼 · 庭院和外梯', () => {
    const pale = '#d9d8d1',
      stoneGrey = '#8b8c8c';
    function terrace(f, x, y, w, d, tone) {
      f.box(x, y, d / 2, w, 0.31, d, tone);
      f.box(x, y - 0.2, d - 0.16, w, 0.08, 0.29, metal);
      f.box(x, y + 0.53, d - 0.1, w, 1.02, 0.28, tone);
      f.box(x, y + 1.08, d - 0.1, w, 0.072, 0.34, metal);
    }
    function flight(f, x, y, length, rise, z, w) {
      const n = Math.ceil(Math.abs(rise) / 0.171);
      for (let i = 0; i < n; i++) {
        const t = (i + 0.5) / n;
        f.box(x + length * t, y + rise * t - 0.14, z, length / n + 0.011, 0.28, w, pale);
      }
      for (const s of both) {
        const d = z + (s * w) / 2;
        for (const [offset, h, mesh] of [
          [-0.36, 0.46, stone],
          [0.05, 0.92, grey],
          [1.06, 0.075, trim],
        ]) {
          const a = y + offset,
            b = a + rise;
          quad(mesh, f, [x, a, d], [x + length, b, d], [x + length, b + h, d], [x, a + h, d]);
        }
        for (let i = 0; i < 6; i++)
          f.box(x + (length * i) / 5, y + (rise * i) / 5 + 1, d, 0.052, 0.3, 0.063, metal);
      }
    }
    const smart = edge('smart', 2);
    entry(smart, 29.5, 9.44, '智慧教学楼', stoneGrey, 3.82);
    for (const x of [-24, 15, 32]) {
      oriel(smart, x, 4.48, 6.04, 6.79, 1.27);
      for (const side of both) smart.box(x + side * 3, 7.89, 1.38, 0.21, 6.94, 0.42, pale);
    }
    const west = edge('smart', 3);
    solid(grey, west, 0, 0.06, 0.16, 24.93, 20.87, 0.41);
    curtain(west, -1, 20, 0, 20.22, 0.62);
    for (let i = 0; i < 4; i++) terrace(west, -1, 4.16 + i * 4.18, 20.1, 2.38, i === 1 ? pale : stoneGrey);
    for (const dir of both) solid(grey, west, dir * 10.45, 0, 1.42, 3.77, 21.22, 2.99);
    entry(west, 4.88, 6.16, '智慧教学楼', sand, 3.54);
    for (const [id, i, label] of [
      ['east_b', 0, '工程实验楼'],
      ['east_c', 3, ''],
    ]) {
      const f = edge(id, i);
      if (label) {
        entry(f, -36.87, 8.34, label, stoneGrey, 3.65);
        entry(edge('east_b', 3), -2.16, 7.44, label, stoneGrey, 3.37);
      } else curtain(f, 0, 10.07, 0.06, 4.12, 0.93, 1.14);
      if (id === 'east_b') {
        oriel(f, -27, 12.05, 7.25, 7.07, 1.19);
        oriel(f, 23, 8.21, 7, 6.92, 1.19);
      } else {
        curtain(f, -1.86, 25.4, 4.27, 16.4, 0.6);
        terrace(f, -1.86, 4.13, 26, 3.8, pale);
        for (let k = 0; k < 3; k++) {
          terrace(f, 7.41, 8.21 + k * 4.04, 7.48, 3.52, stoneGrey);
          terrace(f, -11.1, 8.21 + k * 4.04, 7.47, 3.52, stoneGrey);
        }
        flight(f, -7.44, 8.22, 11.06, -4.09, 2.24, 2.28);
        flight(f, -7.44, 12.25, 11.06, -4.03, 2.24, 2.28);
        flight(f, -7.44, 16.29, 11.06, -4.04, 2.24, 2.28);
        solid(grey, f, 14.51, 0, 0.94, 6.73, 17.24, 2.11);
        oriel(f, 13.09, 0.43, 1.67, 15.51, 2.16);
      }
    }
    const lane = edge('east_d', 3);
    for (let i = -6; i <= 6; i++) lane.box(i * 1.71, 9, 0.29, 0.092, 7.92, 0.58, metal);
    for (const y of [5.2, 9, 12.82]) lane.box(0, y, 0.48, 21.98, 0.29, 1.06, pale);
    // A flat fascia and continuous low glass return run between the
    // flight and the opposite wing. Keep the pedestrian opening clear.
    const joint = edge('east_d', 1);
    for (const skin of [joint, lane]) {
      solid(grey, skin, 0, 4.78, 0.74, 22.26, 0.48, 1.61);
      solid(grey, skin, 0, 12.91, 0.67, 22.23, 0.54, 1.52);
      skin.box(0, 13.48, 0.69, 22.42, 0.083, 1.75, metal);
      for (const x of [-9.61, 9.61]) skin.box(x, 2.41, 0.38, 0.65, 4.82, 0.74, stoneGrey);
    }
    // The long bars along the engineering court have bands of dark
    // openings, with selected inset balustrades on the lower lights.
    function rails(f, span, bays, h, levels) {
      const w = span / bays;
      for (let k = 0; k < bays; k++) {
        const x = (k + 0.5 - bays / 2) * w;
        for (let j = 1; j < levels; j++) {
          const y = (j * h) / levels + 0.81;
          if (k % 4 === 0 || (k + j) % 5 === 3) {
            f.box(x, y + 0.71, 0.29, 0.61 * w, 0.051, 0.067, metal);
            for (let i = -4; i <= 4; i++) f.box(x + i * 0.067 * w, y + 0.34, 0.29, 0.021, 0.72, 0.035, metal);
          }
        }
      }
    }
    rails(edge('smart', 0), 92, 20, 21, 5);
    rails(edge('human', 3), 50, 11, 21, 5);
    const northCourt = edge('smart', 0);
    for (const x of [-30.13, 11.72]) {
      oriel(northCourt, x, 8.72, 5.68, 7.16, 0.86);
      surround(northCourt, x, 6.47, 16.23, 1.35, 0.31, metal, 8.46);
    }
    // Close the return of the stair. Treads are all supported by the
    // inclined side plates, with glazing continuing behind the landings.
    const westWing = edge('east_c', 3);
    for (const x of [-14.82, -7.47, 3.64, 11.08]) {
      westWing.box(x, 10.4, 1.94, 0.21, 12.33, 2.84, stoneGrey);
      westWing.box(x, 10.38, 3.36, 0.069, 12.49, 0.14, metal);
    }
    for (const k of [0, 1, 2]) {
      const a = 8.22 + k * 4.03,
        b = 4.13 + k * 4.045;
      quad(
        stone,
        westWing,
        [-7.44, a - 0.35, 1.09],
        [3.62, b - 0.35, 1.09],
        [3.62, b - 0.35, 3.39],
        [-7.44, a - 0.35, 3.39],
      );
    }
    for (const [id, i, xs] of [
      ['east_a', 1, [-20, 11]],
      ['east_a', 3, [-14, 8]],
      ['east_b', 2, [-5, 13]],
      ['marx', 0, [-29, 28]],
      ['human', 1, [-10, 11]],
    ]) {
      const wall = edge(id, i);
      for (const x of xs) oriel(wall, x, 8.63, 6.29, 6.59, 1.04);
    }
    const h = edge('human', 3);
    entry(h, -11.56, 9.5, '人文学院', sand);
    oriel(h, 12.3, 5.13, 9.65, 11.93, 0.98);
    // S2's door is on the west end of the bar in the student plan.
    // The blank wall carries the department name, clear of the glazed
    // entrance on the right. The seven light-coloured window fins are
    // above the name, not an extra storey of repetitive classroom bays.
    const wall = edge('marx', 3);
    const end = 9.03;
    solid(grey, wall, 0, 0, 0.36, 2 * end, 21.17, 0.95);
    solid(grey, wall, -3.85, 0, 1.13, 10.38, 21.28, 2.47);
    const bay = -3.84;
    curtain(wall, bay, 7.86, 13.54, 19.83, 2.45, 1.125, 6.38);
    for (let k = -3; k <= 3; k++) wall.box(bay + k * 1.08, 16.7, 2.74, 0.11, 6.41, 0.63, '#d1d1c9');
    for (const x of [bay - 4.54, bay + 4.54]) solid(grey, wall, x, 13.2, 1.42, 1.18, 8.1, 3.03);
    for (const [y, h] of [
      [0, 13.53],
      [19.87, 1.46],
    ])
      solid(grey, wall, bay, y, 1.39, 7.94, h, 2.99);
    wall.box(bay, 13.51, 2.94, 8.09, 0.083, 0.27, '#777974');
    wall.box(bay, 21.36, 1.42, 10.49, 0.084, 3.12, metal);
    wall.sign(bay, 3.21, 2.916, 7.27, 1.19, '马克思主义学院', '#dfad54', '#00000000');
    const door = 5.12;
    curtain(wall, door, 7.24, 0.16, 4.34, 1.27, 1.21, 4.35);
    wall.box(door, 4.49, 2.18, 8.11, 0.43, 4.69, '#bdbcb7');
    wall.box(door, 4.18, 4.23, 7.92, 0.17, 0.31, '#5b6469');
    wall.box(door, 3.26, 1.43, 7.44, 0.096, 0.16, '#425461');
    for (const s of both) {
      wall.box(door + s * 0.16, 1.76, 1.55, 0.054, 0.92, 0.075, '#bdc7c8');
      wall.box(door + s * 3.61, 2.28, 1.24, 0.29, 4.57, 1.72, '#74777a');
    }
    solid(stone, wall, door, 0, 2.11, 7.26, 0.64, 2.24);
    for (let i = 0; i < 4; i++) solid(stone, wall, door, 0, 3.4 + i * 0.366, 7.26, 0.64 - i * 0.16, 0.368);
    for (const side of both) {
      const x = door + side * 3.27;
      for (const [z, h] of [
        [1.82, 0.64],
        [3.17, 0.64],
        [4.7, 0.02],
      ])
        wall.box(x, h + 0.49, z, 0.047, 0.98, 0.048, '#7a8589');
      for (const height of [0.53, 0.97]) {
        wall.box(x, 0.64 + height, 2.46, 0.054, 0.053, 1.51, '#7a8589');
        for (const dx of [-0.024, 0.024]) {
          const a = 0.64 + height,
            b = height + 0.02;
          quad(
            trim,
            wall,
            [x + dx, a, 3.17],
            [x + dx, b, 4.7],
            [x + dx, b + 0.045, 4.7],
            [x + dx, a + 0.045, 3.17],
          );
        }
      }
    }
  });

  // Science: the glass corner rises above the continuous masonry screen.
  mark('理学楼 · 街角玻璃体与北院', () => {
    const n = campusFrame(448.5, -178, pi);
    curtain(n, 0, 20.65, 0, 17.95, 0.89, 1.39, 4.02);
    entry(n, 0, 12.87, '理学楼', sand, 4.55, 5);
    for (const x of [-12, 12]) {
      solid(stone, n, x, 0, 10.88, 9, 0.31, 5.81);
      solid(stone, n, x, 0.31, 10.88, 7.9, 0.32, 4.9);
      n.box(x, 0.8, 10.88, 7.3, 0.4, 4.34, '#667748');
    }
    for (const [id, w] of [
      [1, 23.71],
      [5, 18.66],
    ]) {
      const end = edge('1101746101', id);
      oriel(end, 0, 4.89, w * 0.46, 13.58, 0.66);
      surround(end, 0, w * 0.46 + 1.43, 19, 1.51, 0.82, '#797978', 4.38);
    }
    const south = edge('1101746101', 3);
    curtain(south, 5.83, 68.6, 0.03, 7.29, 0.58);
    for (let i = -19; i <= 19; i++) south.box(5.83 + i * 1.8, 2.49, 1.32, 0.13, 4.87, 1.18, metal);
    solid(grey, south, 5.83, 4.25, 1.16, 68.93, 1.18, 2.46);
    solid(grey, south, 5.83, 6.89, 0.71, 68.95, 0.94, 1.54);
    for (const x of [-28.4, 40.07]) solid(grey, south, x, 0, 1.25, 1.25, 5.34, 2.55);
    // The street-facing canopy is continuous below the strip windows.
    // A short glazed return closes the base of the projecting corner.
    solid(stone, south, 6.05, 4.98, 1.26, 68.85, 0.16, 2.67);
    for (let j = -19; j <= 18; j++) south.box(6.73 + j * 1.8, 2.09, 0.69, 0.051, 4.09, 0.14, '#323a41');
    const east = edge('1101746101', 4);
    curtain(east, -14.78, 12.82, 0.16, 5.36, 0.57, 1.35, 3.57);
    solid(grey, east, -14.78, 4.41, 0.68, 13.14, 1.14, 1.51);
    solid(grey, east, -10.39, 0.02, 0.73, 2.16, 5.43, 1.62);
    oriel(south, 36.34, 5.6, 11.65, 15.06, 2.68);
    oriel(east, -16.51, 5.6, 10.03, 15.06, 1.62);
    solid(grey, east, -9.23, 0, 0.72, 3.76, 19.83, 1.68);
    solid(stone, south, 36.35, 20.55, 1.14, 12.16, 0.35, 3.38);
  });
  // The assembly above the Media lobby is skewed: the red box follows
  // the local wing, the ivory exoskeleton follows Hongyan Road.
  mark('学院楼组团 · 白色外框和砖箱', () => {
    const ivory = '#ede9e1';
    const face = batch('数媒砖箱 · 外墙', skin('arts'), 0xffebe3);
    if (glassShader) face.m.onBeforeCompile = glassShader;
    function boxFace(f, x, w, n, depth) {
      const lo = 5.32,
        hi = 21.39;
      solid(brick, f, x, lo, depth / 2, w, hi - lo, depth);
      const d = depth + 0.018;
      for (const v of [
        [-1, lo],
        [1, lo],
        [1, hi],
        [-1, lo],
        [1, hi],
        [-1, hi],
      ]) {
        face.p.push(...f.xyz(x + (v[0] * w) / 2, v[1], d));
        face.uv.push(v[0] < 0 ? 0 : n / 6, v[1] === lo ? 0 : 4 / 3);
      }
      for (let j = 0; j < 4; j++)
        for (let k = 0; k < n; k++) {
          const u = x + w * ((k + 0.5) / n - 0.5),
            h = lo + ((hi - lo) * (j + 0.241)) / 4;
          const half = (w * 0.27) / n;
          f.box(u, h, d + 0.095, 2 * half + 0.17, 0.11, 0.31, metal);
          for (const side of both) f.box(u + side * half, h + 1.09, d + 0.082, 0.09, 2.23, 0.21, '#724535');
          f.box(u, h + 2.25, d + 0.09, 2 * half + 0.11, 0.11, 0.26, '#663e34');
        }
    }
    const main = edge('1099680764', 3),
      west = edge('1099680764', 0);
    for (const [f, w] of [
      [main, 24.21],
      [west, 36.31],
    ]) {
      solid(stone, f, 0, 0, 0.35, w, 5.31, 0.79);
      curtain(f, 0, w * 0.8, 0.05, 5.25, 0.85, 1.46);
    }
    boxFace(main, -1, 22.17, 6, 3.27);
    boxFace(west, -1.44, 27.88, 7, 2.45);
    const front = campusFrame(392.54, 127.72, 0.001);
    surround(front, 0, 38.32, 23.15, 2.24, 2.87, ivory);
    const side = campusFrame(376.73, 152.8, -Math.PI / 2 + 0.22);
    surround(side, 0, 37.08, 23.15, 1.45, 2.17, ivory);
    for (const [f, w, d] of [
      [front, 38.32, 2.24],
      [side, 37.08, 1.45],
    ]) {
      for (const s of both) {
        for (let j = 1; j < 13; j++)
          f.box(s * (w / 2 - 1.14), j * 1.8, d + 0.019, 2.19, 0.025, 0.04, '#aaa7a1');
        f.box(s * (w / 2 - 1.14), 11.52, d + 0.011, 0.024, 22.91, 0.035, '#aaa7a1');
      }
      for (let i = -7; i <= 7; i++) f.box(i * 1.86, 22.04, d + 0.022, 0.031, 2.19, 0.05, '#b3b0ac');
    }
    solid(stone, main, 8.73, 0, 1.63, 7.07, 5.32, 3.31);
    entry(main, -4.34, 8.08, '数字媒体与设计艺术学院', ivory, 2.52, 4);
    // The lower front corner of the perforated red volume stands proud
    // of the white inner wall. Return the sheet cladding into the recess.
    for (const x of [-17.66, 17.66]) {
      front.box(x, 11.45, -2.85, 2.89, 22.91, 5.79, ivory);
      front.box(x, 11.45, 2.244, 0.029, 22.92, 0.036, '#afaeac');
    }
    front.box(-16.84, 22.18, -3.61, 6.06, 1.94, 7.56, ivory);
    for (let j = 0; j < 7; j++) front.box(-18.96 + j * 0.77, 22.2, -3.74, 0.034, 1.93, 7.52, '#c8c5be');
    // Recessed ground-storey shutter and projecting terrace corner.
    solid(stone, main, -10.73, 0, 1.02, 2.94, 5.21, 2.19);
    for (const sign of both) main.box(-4.34 + sign * 4.32, 2.67, 0.99, 0.135, 5.16, 0.29, metal);
    const automation = edge('1099680763', 17);
    curtain(automation, 0, 48.32, 0.11, 4.32, 0.62, 1.37);
    oriel(automation, 17, 3.85, 12.7, 18.74, 0.83);
    for (let i = 1; i < 7; i++) automation.box(17, i * 3.84, 1.02, 12.87, 0.94, 0.65, ivory);
    for (const x of [10.37, 23.48]) solid(grey, automation, x, 0.04, 0.78, 0.69, 23.5, 1.64);
    surround(automation, -12, 21.2, 5.13, 2.67, 1, ivory);
    solid(stone, automation, -19.74, 0, 1.48, 6.72, 5.08, 3.07);
    entry(automation, -9, 10.45, '智能工程与自动化学院', ivory, 2.88);
    const westCorner = edge('1099680763', 16);
    oriel(westCorner, 19.54, 4.24, 13.26, 17.2, 0.92);
    surround(westCorner, 19.54, 15.89, 23.54, 2.56, 1.43, '#88888b', 3.17);
    // The student plan shows two different occupants sharing the L-shaped
    // source footprint. Network security faces the interior court; the
    // south door on Hongyan Road serves engineering and automation.
    const cyber = edge('1099680763', 11);
    curtain(cyber, 0, 14.65, 0.12, 5.21, 0.81);
    entry(cyber, 0, 8.56, '网络空间安全学院', ivory, 2.95);
    const courtNorth = edge('1099680763', 9);
    curtain(courtNorth, 0, 26.9, 0.05, 4.47, 0.58);
    solid(stone, courtNorth, 0, 4.2, 1.04, 28.05, 0.39, 2.18);
    for (let j = -3; j <= 3; j++) courtNorth.box(j * 4.39, 2.15, 1.72, 0.32, 4.3, 0.38, ivory);
    const northWing = edge('1099680763', 2);
    oriel(northWing, 0, 5.15, 13.48, 16.24, 1.04);
    surround(northWing, 0, 17.74, 23.56, 2.36, 1.58, '#88888b', 4.35);
    const back = edge('1099680763', 21);
    oriel(back, 30.5, 3.36, 12.08, 19.68, 1.69);
    surround(back, 30.5, 15.86, 24.32, 2.43, 1.51, '#88888b', 2.73);
    for (const [i, span] of [
      [18, 102.11],
      [21, 77.11],
    ]) {
      const f = edge('1099680763', i);
      for (let k = 0; k < 3; k++) {
        const x = (k - 1) * span * 0.23;
        oriel(f, x, 4.37, 5.96, 15.82, 1.18);
        for (const y of [8, 12, 16]) f.box(x, y, 1.28, 6.11, 0.71, 0.39, ivory);
      }
    }
  });
  mark('综合办公楼 · 北立面', () => {
    const court = edge('685054786', 2);
    curtain(court, 0, 27.2, 0, 7.12, 0.52);
    for (let i = -4; i <= 4; i++) solid(brick, court, i * 3.31, 7.1, 0.65, 0.49, 11.89, 1.44);
    solid(stone, court, 0, 7.1, 1.05, 28.33, 0.41, 2.57);
    const office = edge('685054786', 4);
    curtain(office, 0, 16.11, 0, 18.24, 0.76, 1.35, 3.75);
    for (const x of both) solid(brick, office, x * 8.84, 0, 1.02, 1.39, 19.34, 2.18);
    for (let i = 1; i < 5; i++) office.box(0, 3.72 * i, 0.93, 16.5, 0.2, 0.73, cream);
    entry(office, 0, 8.87, '综合办公楼', cream, 2.02, 2);
  });
  // Construction-stage massing only. The Future Science City illustration
  // shows tall pale frames, narrow uprights, a horizontal steel crown and
  // a recessed base: https://xinwen.bjd.com.cn/content/s694a5e2fe4b0cd719e9b0ef2.html
  // Building A is reported topped out with a curved cantilever and hung
  // canopy (https://news.10jqka.com.cn/20261117/c681909986.shtml). Retain
  // the existing slab, temporary mesh and lift locations. The other blocks
  // have no verified complete elevations, so show their structural edges.
  const north = new Map(model.buildings.filter((b) => b.status === '在建').map((b) => [b.id, b]));
  function constructionFace(b, i) {
    const p = b.pts[i],
      q = b.pts[(i + 1) % b.pts.length];
    return [
      frame((p[0] + q[0]) / 2, (p[1] + q[1]) / 2, Math.atan2(q[1] - p[1], q[0] - p[0])),
      Math.hypot(q[0] - p[0], q[1] - p[1]),
    ];
  }
  for (const [id, b] of north) {
    if (
      !/^(research_(arc_[we]|west|east)|cs_(north|south)|automation_new|north_dorm_[ab]|north_dining)$/.test(
        id,
      )
    )
      continue;
    mark(b.name + ' · 结构进深', () => {
      const steel = '#727879',
        frameGrey = '#c7c5bd',
        beam = '#acada7';
      const top = b.h,
        pitches = Math.max(1, Math.round(top / 4.05)),
        dy = top / pitches;
      if (id.startsWith('research_arc_')) {
        const west = id === 'research_arc_w';
        for (let i = 0; i < b.pts.length; i++) {
          const [x, y] = b.pts[i],
            [X, Y] = b.pts[(i + 1) % b.pts.length];
          const axial = ((x + X) * Math.cos(0.33) + (y + Y) * Math.sin(0.33)) / 2;
          const du = (X - x) * Math.cos(0.33) + (Y - y) * Math.sin(0.33);
          if (du < 4 || du > 14 || Math.abs(188 - axial) < 12 || Math.abs(188 - axial) > 72) continue;
          const [f, len] = constructionFace(b, i);
          // Follow each actual segment of the polygon, including the
          // return of the steel floor edge under the projecting galleries.
          for (const y of [7.2, 11.23, 15.11]) {
            const d = y === 7.2 ? 5.28 : 4.26;
            for (const s of [-1, 1]) f.box(0, y + s * 0.16, d, len + 0.36, 0.056, 0.35, steel);
            f.box(0, y, d, len + 0.32, 0.33, 0.096, steel);
            for (const t of [-0.41, -0.08, 0.26]) f.box(len * t, y, d / 2, 0.15, 0.31, d, steel);
          }
          if (west) {
            for (const j of [-1, 0, 1]) {
              const x = (len * j) / 3;
              f.box(x, 21.21, 1.26, 0.28, 11.56, 0.95, frameGrey);
              f.box(x, 26.84, -1.06, 0.27, 0.36, 5.72, beam);
            }
            f.box(0, 27.16, 1.23, len + 0.18, 0.35, 1.16, frameGrey);
          }
        }
        return;
      }
      // Work from real edges, leaving the localised hoists and glazed
      // patches in service_details.js free of secondary frames.
      const edges = {
        research_west: [1, 2, 3],
        research_east: [1, 2, 3],
        automation_new: [1, 3, 4, 5, 6],
        cs_north: [0, 2, 4, 6, 7],
        cs_south: [0, 2, 3, 5, 7],
        north_dorm_a: [0, 2, 4],
        north_dorm_b: [1, 2, 3],
        north_dining: [1, 2, 3],
      };
      for (const i of edges[id]) {
        if (i >= b.pts.length) continue;
        const [f, len] = constructionFace(b, i);
        if (len < 7) continue;
        const interval = id.startsWith('north_dorm') ? 3.87 : id === 'automation_new' ? 6.5 : 5.85;
        const n = Math.max(1, Math.round(len / interval));
        const low = id.startsWith('research') ? 2 * dy : dy;
        const upper = top - 0.21;
        const east = id === 'research_east' || id === 'automation_new' || id === 'cs_south';
        for (let j = 1; j < n; j++) {
          const x = (j / n - 0.5) * len;
          f.box(x, (low + upper) / 2, 0.67, east ? 0.21 : 0.35, upper - low, 0.79, east ? steel : frameGrey);
          if (j % 2 === 0) f.box(x, low / 2, 0.58, 0.39, low, 0.63, beam);
        }
        for (let j = 1; j <= pitches; j++) {
          const y = j * dy - 0.18;
          f.box(0, y, 0.58, len + 0.06, 0.29, 1.28, beam);
          f.box(0, y - 0.21, 1.08, len, 0.115, 0.25, steel);
        }
        if (id.startsWith('research')) {
          // Recessed head and short horizontal outriggers within the roof
          // silhouette. Do not turn a concept view into a completed facade.
          for (let j = 0; j < n; j++)
            for (const sign of both)
              f.box(((j + 0.5 + sign * 0.24) / n - 0.5) * len, upper - 0.16, -0.55, 0.15, 0.33, 3.43, steel);
        }
      }
    });
  }
  for (const b of groups) {
    if (!b.p.length) continue;
    const geometry = new T.BufferGeometry();
    geometry.setAttribute('position', new T.Float32BufferAttribute(b.p, 3));
    geometry.setAttribute('uv', new T.Float32BufferAttribute(b.uv, 2));
    if (b.index.length) geometry.setIndex(b.index);
    geometry.computeVertexNormals();
    const o = new T.Mesh(geometry, b.m);
    o.name = b.name;
    scene.add(o);
    towers.push(o);
  }
}
