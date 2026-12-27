/* School buildings. Built photographs, design references and the public
 * campus plans are guides to proportion rather than measured elevations:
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
    smart: 'smart',
    human: 'human',
    // The two courtyard photographs show single openings with kick
    // panels on S2. The paired slits belong on the outer S3 elevation.
    marx: 'smart',
    east_a: 'engineering',
    east_b: 'wings',
    east_c: 'engineering',
    east_d: 'atrium',
    1101746101: 'science',
    1099680763: 'cyber',
    east_auto: 'automation',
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
    arts: [[41, 40, 110, 110]],
    automation: [[48, 22, 96, 141]],
    cyber: [[41, 28, 110, 126]],
    office: [[20, 12, 153, 148]],
  };
  const darkWall = new Set(['science', 'smart', 'human', 'engineering', 'wings', 'cyber', 'automation']);
  function pattern(type, row) {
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
          type === 'automation' ? '#1f273583' : type === 'cyber' ? '#41455550' : type === 'engineering' ? '#555d6933' : '#c7c3ba24',
        );
      } else masonry(type === 'arts' ? '#8e453d77' : '#8b493967');
      switch (type) {
        case 'arts':
        case 'automation':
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
            if (type === 'arts' || type === 'automation') {
              // Completion photo. One large fixed light, with an opening
              // transom only in the narrow, right-hand leaf of the sash.
              const split = Math.round(w * (type === 'arts' ? 0.59 : 0.31));
              const glazing = c.createLinearGradient(x, y, x + 8, y + h);
              glazing.addColorStop(0, '#23333f');
              glazing.addColorStop(0.43, '#5b7d92');
              glazing.addColorStop(1, '#223744');
              fill(x - 3, y - 3, w + 6, h + 6, '#301e19b0');
              fill(x, y, w, h, glazing);
              fill(x + split, y, w - split, h, '#0c162840');
              if (k % 5 === 2 || k % 5 === 4) {
                const drop = (0.15 + 0.11 * (k % 4)) * h;
                fill(x, y, split, drop, '#c6bdaa8a');
                fill(x, y + drop, split, 2, '#ece0d07a');
              }
              fill(x, y, w, 9, '#10181fa2');
              fill(x + split, y, 4, h, '#121b21');
              const sash = type === 'arts' ? x + split : x;
              const size = type === 'arts' ? w - split : split;
              fill(sash, y + h * 0.29, size, 4, '#192027');
              fill(sash + 4, y + h * 0.29 + 4, size - 4, 1, '#b3bebb');
              fill(sash + 6, y + h * 0.56, 1.7, h * 0.09, '#87959c');
              continue;
            }
            panes(x, y, w, h, w > 120 ? 3 : w > 80 ? 2 : 1);
            fill(x, y, w, h, slot ? '#0f233353' : '#0f223225');
            fill(x, y, w, 6, '#121c23ad');
            if (slot) {
              for (const u of [x, x + w - 1.9]) fill(u, y, 1.9, h, '#191f23');
              fill(x, y + h * 0.72, w, 2, '#24313b');
              if (k % 3 !== 1) fill(x, y + h * 0.72 + 2, w, h * 0.28 - 2, '#16304177');
            }
            if (type === 'engineering') fill(x, y + h - 19, w, 19, '#26292f75');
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
    if (type === 'atrium') mat.map = surface(greyTile);
    const uv = m.geometry.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) * 4) / 6, uv.getY(i) / 3);
    uv.needsUpdate = true;
    m.material = mat;
    wallMeshes.set(m.name.slice(0, -' · 外墙'.length), m);
  }
  // Remove the generic applied piers on these facades. They bisected some
  // windows and hid the joints of the grey brickwork.
  let kept = 0;
  const eastRoofOwners = new Set(
    ['smart', 'human', 'marx', 'east_a', 'east_b', 'east_c', 'east_auto', '1099680763', '1101746101']
      .map(id => buildings.get(id)?.name + ' · 屋顶构件'),
  );
  for (const p of boxes) {
    // Roofscape also serves the red-brick precinct. The western view of
    // S3 shows a grey lift overrun and a thin, dark cap in this group.
    if (eastRoofOwners.has(p[8]) && (p[6] === '#995d49' || p[6] === '#915744')) p[6] = '#868583';
    const type = byOwner.get(p[8]);
    if (type === 'atrium') continue;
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
  const charcoal = batch('智能学院深灰砖', greyTile, 0x989ca5);
  const panels = batch('学院幕墙 · 外墙', skin('atrium'), 0xcbd6db);
  if (glassShader) panels.m.onBeforeCompile = glassShader;
  const stone = batch('外廊与大台阶', photos.concrete_tiles_02, 0xe4d9c8);
  const lawn = batch('东区庭院草坪', photos.grass, 0xbccc91);
  const paving = batch('北院折线铺地', photos.concrete_tiles_02, 0xca9381);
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
    const fixtureStart = boxes.length;
    const pos = [],
      uv = [],
      indices = [];
    const base = b.lift || 0,
      rows = Math.max(1, Math.round((b.h - base) / 4.05));
    const raised = brickSlots.has(type) && rows > 2 ? 0.42 : 0;
    const pitch = (b.h - base - raised) / rows;
    const wall = type === 'automation' ? charcoal : darkWall.has(type) ? grey : brick;
    const depth = type === 'arts' ? 0.27 : brickSlots.has(type) ? 0.245 : 0.19;
    for (let i = 0; i < b.pts.length; i++) {
      const a = b.pts[i],
        z = b.pts[(i + 1) % b.pts.length];
      const length = Math.hypot(z[0] - a[0], z[1] - a[1]);
      if (length < 0.04) continue;
      // The west wing's old notch is closed by a continuous window
      // wall. Return walls at the ends are inside the envelope.
      if (id === 'east_c' && (i === 4 || i === 6 || i === 7)) continue;
      // The automation school's west end is an open loggia, not a
      // window wall. Its recessed glazing and return are built below.
      if (id === 'east_auto' && i === 5) continue;
      const westFacade = id === 'east_c' && i === 5;
      const module = type === 'cyber' ? 3.85 : type === 'automation' ? 3.43 : id === 'smart' && i === 0 ? 3.82 : 4.5;
      const cols = (id === 'marx' && i === 2) ? 24 :
        type === 'arts' ? 7 : id === 'east_auto' && i === 0 ? 14 : id === 'human' && i === 3 ? 12
        : Math.max(1, Math.round(length / module));
      const bay = length / cols;
      const f = westFacade ? campusFrame(398, -32, -pi / 2) : edge(id, i);
      if (westFacade) {
        solid(stone, f, 0, b.h - 0.26, -1.8, length + 0.03, 0.26, 3.63);
        f.box(0, b.h + 0.04, 0.13, length + 0.14, 0.09, 0.39, metal);
      }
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
          // Nine narrow windows, a blind west pier, then the deep
          // four-bay ribbon window on the right in the IEA photograph.
          if (id === 'east_auto' && i === 0 && (col === 0 || col >= 10 || row === 0)) continue;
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
            if (type === 'cyber' && i === 3 && row >= 2) {
              const sillHeight = 0.237 * (t - y);
              const split = l + 0.621 * (r - l);
              const frame = '#272f35';
              f.box((l + r) / 2, y + sillHeight / 2, 0.076, r - l, sillHeight, 0.093, '#596168');
              f.box((l + r) / 2, y + sillHeight, 0.112, r - l, 0.051, 0.108, frame);
              for (const x of [l + 0.032, split, r - 0.032])
                f.box(x, (t + y + sillHeight) / 2, 0.065, 0.057, t - y - sillHeight, 0.094, frame);
              f.box((split + r) / 2, t - 0.173 * (t - y), 0.068, r - split, 0.042, 0.081, frame);
              f.box((l + r) / 2, t - 0.033, 0.1, r - l, 0.065, 0.132, frame);
            } else if ((id === 'smart' && i === 0) || (id === 'human' && i === 3)) {
              const mullion = 0.5;
              const upright = l + (r - l) * mullion;
              const baseHeight = (t - y) * 0.23;
              f.box(upright, (y + baseHeight + t) / 2, 0.049, 0.059, t - y - baseHeight, 0.076, '#33383a');
              f.box((upright + r) / 2, t - (t - y) * 0.24, 0.051, r - upright, 0.057, 0.082, '#33383a');
              f.box((l + r) / 2, y + baseHeight, 0.053, r - l, 0.06, 0.089, '#35393c');
            }
            if (type === 'arts' || type === 'automation') {
              // The metal returns and opening light stand forward of the
              // glass. They cast real shadows at low oblique view angles.
              const split = l + (r - l) * (type === 'arts' ? 0.59 : 0.31);
              const bar = t - 0.29 * (t - y), ink = '#202632';
              for (const a of [l + 0.029, split + 0.03, r - 0.029])
                f.box(a, (y + t) / 2, 0.052, 0.061, t - y, 0.098, ink);
              for (const a of [y + 0.033, t - 0.033])
                f.box((l + r) / 2, a, 0.058, r - l, 0.068, 0.106, ink);
              const arts = type === 'arts';
              f.box(((arts ? r : l) + split) / 2, bar - 0.03, 0.06, arts ? r - split : split - l, 0.066, 0.105, ink);
              if (!arts) {
                const panel = (t - y) * 0.22;
                f.box((l + r) / 2, y + panel / 2, 0.127, r - l - 0.08, panel, 0.057, '#c5c7c3');
                f.box((l + r) / 2, y + panel, 0.15, r - l, 0.066, 0.087, ink);
              }
            }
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
    for (let k = fixtureStart; k < boxes.length; k++) boxes[k][8] = b.name;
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
  // S1–S3. The plan and east/west elevations at the end of section 4.4
  // https://tuijb.lsnu.edu.cn/info/1069/1476.htm distinguish S1's stairs
  // from S3's glazed stairwell. The built west entry supersedes the drawing.
  mark('智慧教学楼与工程实验楼 · 庭院和外梯', () => {
    const pale = '#d9d8d1',
      stoneGrey = '#8b8c8c';
    function terrace(f, x, y, w, d, tone) {
      f.box(x, y, d / 2, w, 0.31, d, tone);
      f.box(x, y - 0.2, d - 0.16, w, 0.08, 0.29, metal);
      f.box(x, y + 0.53, d - 0.1, w, 1.02, 0.28, tone);
      f.box(x, y + 1.08, d - 0.1, w, 0.072, 0.34, metal);
    }
    function flight(f, x, y, length, rise, z, w, openRail = false) {
      const n = Math.ceil(Math.abs(rise) / 0.171);
      for (let i = 0; i < n; i++) {
        const t = (i + 0.5) / n;
        f.box(x + length * t, y + rise * t - 0.14, z, length / n + 0.011, 0.28, w, pale);
      }
      const bottom = y - 0.4;
      quad(stone, f, [x, bottom, z - w / 2], [x + length, bottom + rise, z - w / 2],
        [x + length, bottom + rise, z + w / 2], [x, bottom, z + w / 2]);
      for (const s of both) {
        const d = z + s * (w / 2 + 0.015);
        // In the built S3 west view light passes between vertical
        // metal balusters. Only the stringer is opaque.
        if (openRail) {
          const count = Math.ceil(length / 0.161);
          const at = (t, h) => [x + length * t, y + rise * t + h, d];
          for (const [lo, hi, mat] of [[-0.44, 0.19, stone], [0.19, 0.25, trim], [1.08, 1.16, trim]])
            quad(mat, f, at(0, lo), at(1, lo), at(1, hi), at(0, hi));
          for (let i = 0; i <= count; i++) {
            const t = i / count;
            f.box(x + t * length, y + t * rise + 0.65, d, 0.036, 0.91, 0.042, metal);
          }
          continue;
        }
        for (const [offset, h, mesh] of [
          [-0.4, 0.5, stone],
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
    // S1 has a stair at its west end and an open, low link across the
    // entire mouth of its court. The slab turns into the second-floor
    // landing. The photo shows sky under it between individual piers.
    const smart = edge('smart', 2);
    entry(smart, 25.7, 9.44, '智慧教学楼', stoneGrey, 3.82);
    const west = edge('smart', 3);
    curtain(west, -0.5, 17, 0.12, 20.48, 0.6);
    for (const x of [-9.91, 9.91]) solid(grey, west, x, 0, 1, 3.38, 21.24, 2.3);
    for (let i = 0; i < 3; i++) {
      const y = 4.2 * (i + 1);
      // Deep horizontal returns before the central diagonal. The
      // outside face of both landings is brick, visible from S2.
      if (i) terrace(west, -6.25, y, 4.3, 3.36, stoneGrey);
      if (i) terrace(west, 5.88, y, 5.04, 3.36, stoneGrey);
      flight(west, -4.1, y + 4.2, 7.46, -4.2, 1.76, 2.15);
    }
    terrace(west, -6.25, 16.8, 4.3, 3.36, stoneGrey);
    for (const y of [8.4, 12.6]) {
      // The rear circulation bridge joins the two opposite landings.
      solid(stone, west, -0.37, y - 0.23, -0.32, 7.51, 0.24, 1.92);
      west.box(-0.37, y + 0.98, 0.59, 7.51, 0.076, 0.068, metal);
      for (let i = -4; i <= 4; i++) west.box(-0.37 + i * 0.9, y + 0.48, 0.59, 0.046, 0.99, 0.05, metal);
    }
    // The upper corner of S1 facing the court is an inset strip of
    // glazing and a guard behind the outer wall. Preserve two narrow
    // openings between it and the end pier.
    const s1court = edge('smart', 0);
    solid(grey, s1court, -36.02, 4.1, 0.23, 15.1, 16.96, 0.17);
    for (let row = 1; row < 5; row++) {
      const y = 4.2 * row + 0.58;
      for (const x of [-40.95, -38.49]) {
        curtain(s1court, x, 1.02, y, y + 2.98, 0.34, 1.15);
        s1court.box(x, y + 0.55, 0.44, 1.04, 0.07, 0.1, metal);
      }
      const bay = -33.15;
      curtain(s1court, bay, 6.52, y + 0.02, y + 2.96, 0.36, 1.18);
      s1court.box(bay, y + 1.96, 0.47, 6.6, 0.07, 0.12, metal);
      s1court.box(bay, y + 0.88, 0.74, 6.64, 0.063, 0.098, metal);
      for (let j = -11; j <= 11; j++)
        s1court.box(bay + j * 0.289, y + 0.42, 0.74, 0.035, 0.91, 0.05, metal);
      for (const side of both) solid(grey, s1court, bay + side * 3.45, y, 0.59, 0.37, 3, 0.64);
      solid(grey, s1court, bay, y + 2.95, 0.58, 7.25, 0.6, 0.65);
    }
    solid(grey, west, 0, 19.26, 1.34, 17.23, 1.91, 3.06);
    terrace(west, 0, 4.2, 16.35, 2.84, stoneGrey);
    entry(west, 4.68, 6.16, '智慧教学楼', sand, 3.54);
    const porch = campusFrame(395, 23.5, -pi / 2 + 0.155);
    solid(stone, porch, 0, 3.76, 0, 44.3, 0.51, 4.25);
    for (const side of both) {
      solid(grey, porch, 0, 4.17, 2.01 * side, 44.3, 0.95, 0.34);
      porch.box(0, 5.15, side * 2.01, 44.4, 0.08, 0.39, metal);
      for (let j = -2; j <= 2; j++)
        solid(grey, porch, j * 7.69, 0, side * 1.63, 0.72, 3.78, 0.63);
    }
    // S1's open link has a continuous top deck and a full brick
    // fascia. The photograph from S2 shows grass between door paths.
    solid(grey, porch, 0, 3.56, 2.01, 44.3, 0.69, 0.37);
    for (const x of [-15.5, -4.31, 14.68]) {
      solid(lawn, porch, x, 0.054, 3.73, 6.5, 0.046, 3.11);
    }
    // Wrap the north side of S2 with the short return of the gallery.
    const turn = campusFrame(399.1, 3.6);
    solid(stone, turn, 0, 3.76, 0, 7.41, 0.5, 4.1);

    // S3 west elevation, from the university photograph. Two independent
    // decks and a single cranked stair leave the court visible behind.
    const lane = edge('east_d', 3);
    for (const y of [4.19, 16.71]) {
      solid(stone, lane, 0, y - 0.43, -3.46, 13.1, 0.47, 7.25);
      for (const d of [-6.87, 0.03]) {
        lane.box(0, y + 0.32, d, 13.02, 1, 0.32, '#babdbf');
        lane.box(0, y + 0.86, d, 13.11, 0.1, 0.39, metal);
        for (let j = -3; j <= 3; j++) lane.box(j * 1.84, y + 0.32, d + 0.174, 0.022, 1, 0.034, metal);
      }
    }
    // Both runs meet at the same landing. The first descends toward
    // the south pier, the second returns behind it toward the north.
    for (const [y, rise, z] of [[12.6, -4.2, -1.79], [4.2, 4.2, -4.45]]) {
      // Two horizontal end sections with the inclined run between.
      // The southern landing joins both parallel runs at level 8.4.
      const a = -4.63, b = 3.35;
      flight(lane, a, y, b - a, rise, z, 2.44, true);
      for (const [start, end, level] of [[-6.51, a, y], [b, 4.84, y + rise]]) {
        const span = end - start;
        solid(stone, lane, (start + end) / 2, level - 0.4, z, span, 0.4, 2.44);
        for (const side of both) {
          const d = z + side * 1.23;
          lane.box((start + end) / 2, level - 0.1, d, span, 0.64, 0.09, '#bcbfc1');
          lane.box((start + end) / 2, level + 1.12, d, span, 0.08, 0.091, metal);
          for (let i = 0; i <= 11; i++)
            lane.box(start + i * span / 11, level + 0.63, d, 0.036, 0.93, 0.044, metal);
        }
      }
    }
    solid(stone, lane, 5.67, 8.01, -3.12, 1.68, 0.39, 5.16);
    for (const z of [-0.57, -5.67]) {
      lane.box(5.67, 8.88, z, 1.68, 0.96, 0.17, '#a9aeb1');
      lane.box(5.67, 9.46, z, 1.68, 0.081, 0.21, metal);
    }
    // The next 11 m are a solid pier with a single recessed glass slit,
    // not a stair attached to the 3.6 m return across the north windows.
    const wing = edge('east_c', 7);
    solid(grey, wing, 0, 0, -1.73, 11.04, 17.07, 3.47);
    curtain(wing, 0.37, 2.57, 0.13, 15.87, 0.09, 1.32, 2.09);
    for (const x of [-3.18, 3.59]) solid(grey, wing, x, 0, 0.22, x < 0 ? 4.66 : 3.89, 17.09, 0.46);
    solid(grey, wing, 0.37, 15.86, 0.18, 2.65, 1.24, 0.54);
    wing.box(0, 17.16, 0.11, 11.07, 0.1, 0.87, metal);

    // Grouped projecting bays on the S3 west elevation. This datum
    // belongs to the straight wall, not the little recessed return.
    const westLabs = campusFrame(398, -32, -pi / 2);
    for (const [x, base] of [[-7.25, 8.94], [2.03, 4.71], [7.13, 13.14]]) {
      solid(grey, westLabs, x, base - 0.43, 0.27, 5.05, 3.85, 0.21);
      oriel(westLabs, x, base, 4.58, 2.82, 0.96);
      westLabs.box(x, base + 2.08, 1.08, 4.56, 0.077, 0.074, metal);
      westLabs.box(x, base + 0.31, 1.05, 4.54, 0.59, 0.103, '#4c5559');
      westLabs.box(x, base - 0.13, 0.68, 4.82, 0.14, 0.96, metal);
    }
    // Under the bridge the pavement continues into S3's inner court.
    solid(stone, lane, 0, 0.012, -3.6, 13.1, 0.046, 14.1);
    for (const y of [4.19, 16.71]) {
      for (const dy of [-0.4, -0.01, 0.79])
        lane.box(0, y + dy, 0.205, 13.14, 0.041, 0.065, metal);
    }
    // The main door is in the recessed northern part of the west face.
    // Three broad dark ribbon windows sit behind the projecting bands.
    const main = edge('east_b', 5);
    curtain(main, 0, 13.96, 0.09, 16.5, 0.43, 1.37, 4.2);
    for (const y of [4.17, 8.39, 12.61, 16.38]) {
      solid(stone, main, 0, y - 0.32, 1.77, 14.04, 0.36, 3.62);
      // The middle balcony is open, with a dark guard rail. A full
      // brick spandrel here used to obscure the set-back glazing.
      const balcony = y === 8.39;
      if (balcony) {
        main.box(0, y - 0.09, 3.43, 14.03, 0.59, 0.43, '#bfc3c5');
        for (let i = -34; i <= 34; i++)
          main.box(i * 0.203, y + 0.55, 3.42, 0.032, 0.83, 0.046, metal);
        main.box(0, y + 0.46, 3.42, 13.61, 0.036, 0.046, metal);
      } else {
        solid(grey, main, 0, y - 0.46, 3.43, 14.04, 1.25, 0.41);
      }
      main.box(0, y + (balcony ? 0.96 : 0.81), 3.44, 14.11, 0.07, balcony ? 0.111 : 0.47, metal);
    }
    main.sign(0, 4.54, 3.654, 6.12, 0.72, '工程实验楼', '#332f26', '#00000000');
    main.sign(0, 3.98, 3.66, 6.25, 0.38, 'Engineering Laboratory Building', '#332f26', '#00000000');
    main.box(0, 3.51, 1.89, 13.72, 0.14, 3.19, '#565859');
    for (let i = -2; i <= 2; i++) main.box(i * 2.46, 3.43, 2.56, 0.27, 0.042, 0.27, cream);
    for (const x of [-5.86, 5.86]) solid(grey, main, x, 0.54, 1.63, 1.83, 3.17, 3.41);
    for (const x of [-1.395, 1.395]) {
      main.box(x, 3.03, 0.64, 2.75, 0.103, 0.14, metal);
      main.box(x, 1.74, 0.66, 2.71, 0.076, 0.042, '#874038');
      // The west photo shows dark-framed entrances, side lights and
      // a narrow transom in shadow under the name band.
      for (const dx of [-1.35, 0, 1.35])
        main.box(x + dx, 1.77, 0.643, 0.069, 2.47, 0.117, '#322e2b');
      main.box(x, 0.662, 0.615, 2.71, 0.229, 0.064, '#463932');
      for (const direction of both)
        main.box(x + direction * 0.69, 2.84, 0.662, 1.29, 0.057, 0.08, metal);
      for (const side of both) main.box(x + side * 0.18, 1.75, 0.71, 0.06, 0.99, 0.09, cream);
    }
    solid(stone, main, 0, 0.018, 2.26, 14.3, 0.522, 4.02);
    for (let i = 0; i < 3; i++) {
      const y = 0.424 - i * 0.119, z = 4.46 + i * 0.378;
      solid(stone, main, 0, 0.021, z, 14.3, y - 0.021, 0.379);
      main.box(0, y + 0.008, z + 0.13, 14.3, 0.018, 0.052, '#8d8d89');
    }
    for (const x of [-3.86, 3.86]) {
      main.box(x, 3.03, 0.636, 2.13, 0.093, 0.14, metal);
      main.box(x, 0.72, 0.627, 2.11, 0.34, 0.08, '#373d38');
    }
    // Light granite apron and ochre path in the west-facing photograph.
    // The paving continues under the open bridge without a threshold.
    solid(stone, main, 0, 0.01, 7.61, 15.76, 0.057, 4.18);
    const forecourt = campusFrame(398, -50, -pi / 2);
    solid(paving, forecourt, 3.08, 0.018, 7.47, 72.23, 0.039, 7.68);
    solid(stone, forecourt, -10.75, 0.014, 1.89, 47.19, 0.037, 3.68);
    for (let i = -4; i <= 4; i++)
      main.box(i * 1.74, 0.072, 7.61, 0.023, 0.014, 4.16, '#898378');
    const southPier = edge('east_b', 7);
    solid(grey, southPier, -9.04, 0, 0.22, 11.93, 16.84, 0.58);
    // The four narrow openings are recessed in the masonry rather than
    // boxed in a projecting frame. Keep the glass in front of the backing.
    for (let j = 0; j < 4; j++) {
      const y = j * 4.2 + 0.58;
      curtain(southPier, -12.59, 1.43, y, y + 3.04, 0.565, 0.78);
      southPier.box(-12.59, y + 2.29, 0.633, 1.45, 0.06, 0.078, metal);
      southPier.box(-12.59, y + 0.045, 0.66, 1.57, 0.095, 0.29, metal);
      for (const side of both)
        solid(grey, southPier, -12.59 + side * 0.84, y - 0.07, 0.594, 0.162, 3.18, 0.27);
    }
    // The broad blank pier extends from the narrow stack at the
    // southwest end. The photo has only one column of four windows.
    solid(grey, southPier, 5.93, 0, 0.2, 18.17, 16.84, 0.62);
    main.box(5.66, 2.34, 3.43, 0.77, 0.38, 0.092, '#a68055');
    for (const z of [0.69, 1.45, 2.21, 2.97])
      main.box(0, 3.42, z, 10.97, 0.046, 0.04, '#33373a');
    entry(edge('east_b', 0), -28.8, 8.34, '工程实验楼', stoneGrey, 3.65);

    // The long bars along the engineering court have bands of dark
    // openings, with selected inset balustrades on the lower lights.
    function rails(f, span, bays, h, levels) {
      const w = span / bays;
      for (let k = 0; k < bays; k++) {
        const x = (k + 0.5 - bays / 2) * w;
        for (let j = 1; j < levels; j++) {
          const y = (j * h) / levels + 0.81;
          if (f === s1court && k < 4) continue;
          if (k % 4 === 0 || (k + j) % 5 === 3) {
            f.box(x, y + 0.71, 0.29, 0.61 * w, 0.051, 0.067, metal);
            for (let i = -4; i <= 4; i++) f.box(x + i * 0.067 * w, y + 0.34, 0.29, 0.021, 0.72, 0.035, metal);
          }
        }
      }
    }
    rails(s1court, 87, 23, 21, 5);
    rails(edge('human', 3), 37.25, 12, 21, 5);
    // East elevation, S2/S3 sheet. Two glazed stair cores with a
    // horizontal ribbon on every floor; the long field between stays
    // narrow and vertical. Distances are scaled to the survey footprint.
    const road = edge('east_a', 1);
    // The S2/S3 east sheet spans pixels 58..957. The two cores
    // occupy 156..224 and 646..713. Their glass slits point toward
    // opposite ends. The second one straddles the Humanities joint.
    const fullRun = Math.hypot(10.55, 124) + Math.hypot(3.45, 36) + Math.hypot(2, 23);
    const facadeAt = (pixel) => (pixel - 58) * fullRun / 899 - Math.hypot(10.55, 124) / 2;
    for (const [lo, hi, handed] of [[156, 224, 1], [646, 713, -1]]) {
      const x = facadeAt((lo + hi) / 2), w = facadeAt(hi) - facadeAt(lo);
      // The adjoining face is a few centimetres behind the continuation
      // of this plane. Carry the reveal through that offset.
      const d = handed > 0 ? 0.35 : 0.54;
      solid(grey, road, x, 0, d - 0.13, w, 20.07, 0.77);
      curtain(road, x + handed * 4.85, 3.27, 0.07, 19.69, d + 0.36, 1.13, 2);
      const axis = x - handed * 1.56;
      for (let k = 0; k < 5; k++) {
        const y = k * 4;
        curtain(road, axis, 8.96, y + 1.41, y + 3.23, d + 0.45, 1.32);
        road.box(axis, y + 1.35, d + 0.47, 9.05, 0.13, 0.58, '#96999a');
        road.box(axis, y + 3.27, d + 0.49, 9.05, 0.09, 0.54, '#636565');
      }
      for (const dx of [-6.28, 3.02, 6.55])
        solid(grey, road, x + handed * dx, 0, d + 0.39, 0.36, 20.1, 0.83);
      road.box(x, 20.17, d + 0.22, w + 0.1, 0.11, 1.53, metal);
    }
    // Keep the court-facing side of the lab free of the random box bays.
    // Recessed slots along the outer east road alternate with larger
    // grouped casements. Two tall glazed returns mark the inside ends.
    const eastLab = edge('east_a', 4);
    for (const x of [-34.1, 33.95]) {
      oriel(eastLab, x, 0.49, 3.25, 18.84, 0.44);
      for (let k = 1; k <= 4; k++)
        eastLab.box(x, k * 4.05, 0.5, 3.34, 0.42, 0.21, metal);
    }
    const h = edge('human', 3);
    // The east end of the northern court has a deep portal with
    // enclosed cheeks. The two paired box windows occupy bays 2-3
    // and 8-9 in a twelve-bay field in the built courtyard photo.
    const entrance = -7.77;
    curtain(h, entrance, 14.12, 0.14, 4.14, 0.43, 1.22, 3.02);
    for (const side of both) {
      solid(grey, h, entrance + side * 7.24, 0, 2.39, 0.54, 4.62, 4.87);
      h.box(entrance + side * 7.24, 2.32, 4.84, 0.55, 4.64, 0.12, '#777e83');
      h.box(entrance + side * 0.17, 1.45, 0.64, 0.047, 0.94, 0.1, cream);
    }
    h.box(entrance, 4.25, 2.39, 15.04, 0.53, 4.91, '#c4c5c1');
    h.box(entrance, 4.54, 2.39, 15.19, 0.09, 4.97, metal);
    solid(stone, h, entrance, 0.018, 2.39, 14.62, 0.16, 4.91);
    for (const [x, y] of [[-12.42, 12.81], [6.21, 16.94]]) {
      oriel(h, x, y, 5.34, 3.53, 0.98);
      surround(h, x, 5.79, y + 3.74, 1.27, 0.25, metal, y - 0.19);
      h.box(x, y + 0.58, 1.08, 5.32, 0.09, 0.11, '#888d8c');
      h.box(x, y + 2.68, 1.08, 5.32, 0.08, 0.11, metal);
    }
    // Recessed canopy soffit, projecting sill and three door bays on
    // the central axis of the narrow H-shaped porch in the east view.
    h.box(entrance, 3.98, 2.55, 13.98, 0.08, 4.19, '#626568');
    h.box(entrance, 3.06, 0.58, 13.96, 0.092, 0.127, metal);
    for (let j = -3; j <= 3; j++) {
      h.box(entrance + j * 1.19, 1.61, 0.61, 0.073, 2.88, 0.118, metal);
      h.box(entrance + j * 1.92, 3.92, 2.97, 0.24, 0.045, 0.24, cream);
    }
    const north = edge('marx', 2);
    // Window slots in the brick return of the low corridor are visible
    // in the view to the east. Keep the return clear of the entrance.
    for (const dx of [-2.14, -0.52, 1.1])
      curtain(turn, dx, 0.35, 0.57, 3.61, 2.19, 1);
    solid(grey, north, 26.33, 4.97, 0.34, 11.61, 16.12, 0.41);
    rails(north, 64.26, 24, 21, 5);
    for (const x of [-29.3, 29.3]) curtain(north, x, 1.79, 0.1, 20.32, 0.36, 1.83, 4.2);
    // Two corner windows wrap the north-west end of S2 in the built
    // court photo, above the one-storey return of the open walkway.
    for (const y of [8.84, 13.02]) {
      oriel(north, 27.61, y, 3.99, 2.29, 0.55);
      const turn = campusFrame(398, 0.73, -pi / 2);
      oriel(turn, 0, y, 3.43, 2.29, 0.51);
    }
    // Looking from S1 toward the low western link, the 2021 courtyard
    // photos show a broken terracotta axis, pale transverse terraces and
    // seats facing each other between the strips of grass.
    const pavingFrame = campusFrame(0, 0);
    function patch(material, y, a, b, c, d) {
      const v = ([x, z]) => [x, y, -z];
      quad(material, pavingFrame, v(a), v(b), v(c), v(d));
    }
    patch(lawn, 0.036, [398, 2], [462, 7.8], [460, 45], [398, 45]);
    patch(stone, 0.062, [397, 2], [462, 7.8], [462, 9.64], [397, 3.84]);
    patch(stone, 0.062, [397, 42.74], [460, 42.74], [460, 45.04], [397, 45.04]);
    const walk = [
      [392.1, 20.1, 24.8], [409.3, 20.1, 24.8], [420.2, 17, 21.89],
      [439.2, 25.48, 30.34], [453.8, 24.3, 29.03], [460.85, 24.3, 29.03],
    ];
    for (let i = 1; i < walk.length; i++) {
      const [x, l, r] = walk[i - 1], [u, m, n] = walk[i];
      patch(paving, 0.094, [x, l], [u, m], [u, n], [x, r]);
    }
    for (const [x, z, w, d] of [
      [402, 24.6, 10.6, 37.4], [413.58, 19.2, 13.1, 19.21], [424.44, 21.7, 8.6, 14.98],
      [432.84, 26.19, 8.23, 20.64], [442.92, 28.47, 11.96, 23.25], [454.83, 25.69, 12.16, 33.36],
    ]) {
      solid(stone, pavingFrame, x, 0.037, -z, w, 0.042, d);
    }
    for (const [x, z] of [[411.4, 10.02], [424.9, 28.8], [432.2, 16.21], [442.8, 39.25]]) {
      for (const dx of [-1.21, 1.21])
        pavingFrame.box(x + dx, 0.28, -z, 0.12, 0.42, 0.59, metal);
      for (let i = -2; i <= 2; i++)
        pavingFrame.box(x, 0.537, -z + i * 0.113, 3.16, 0.08, 0.103, '#7a6651');
    }
    // S2 west. In the school's photograph the sheltered opening
    // is LEFT of the gold lettering. The low name wall is continuous
    // with the gallery, not the front of a tall vertical window tower.
    const wall = edge('marx', 3);
    const door = -5.09;
    solid(grey, wall, 3.92, 0, 4.21, 10.21, 5.19, 0.61);
    solid(grey, wall, 8.71, 0, 2.14, 0.63, 5.19, 4.31);
    solid(grey, wall, -1.43, 0, 2.2, 0.53, 5.19, 4.46);
    solid(grey, wall, -8.75, 0, 2.2, 0.56, 5.19, 4.46);
    solid(grey, wall, -5.1, 3.83, 4.21, 7.94, 1.36, 0.61);
    solid(stone, wall, 0, 3.69, 2.14, 18.01, 0.34, 4.31);
    wall.box(0, 5.24, 4.21, 18.14, 0.11, 0.76, metal);
    wall.sign(3.81, 2.35, 4.544, 7.49, 0.94, '马克思主义学院', '#dfad54', '#00000000');
    wall.sign(3.81, 1.68, 4.545, 7.55, 0.48, 'SCHOOL OF MARXISM STUDIES · BUPT', '#dfad54', '#00000000');
    curtain(wall, door, 6.77, 0.16, 3.7, 0.62, 1.21, 4.35);
    wall.box(door, 3.26, 0.74, 6.77, 0.096, 0.16, '#425461');
    for (const s of both) wall.box(door + s * 0.16, 1.76, 0.78, 0.054, 0.92, 0.075, '#bdc7c8');
    solid(stone, wall, door, 0, 1.85, 6.77, 0.64, 2.88);
    for (let i = 0; i < 4; i++) solid(stone, wall, door, 0, 3.4 + i * 0.366, 6.77, 0.64 - i * 0.16, 0.368);
    // Lawn and the narrow threshold crossing are distinct from the
    // red walkway, which does not run all the way into the name wall.
    solid(lawn, wall, 4.08, 0.059, 6.12, 10.19, 0.047, 3.18);
    solid(stone, wall, door, 0.04, 6.44, 6.86, 0.049, 3.91);
    for (const x of [-0.71, 3.38, 7.41]) {
      wall.box(x, 0.47, 7.21, 0.16, 0.8, 0.16, '#a4a5a6');
      wall.box(x, 0.78, 7.299, 0.12, 0.11, 0.04, cream);
    }
    // Two horizontal corner lights under a brick hood. Keep the
    // short open balcony beside the glass clear of the name wall.
    solid(grey, wall, 0, 4.04, 0.27, 18, 16.97, 0.87);
    for (const y of [8.42, 12.63]) {
      curtain(wall, -5.57, 6.94, y + 0.06, y + 2.47, 1.08, 1.47, 2.69);
      solid(grey, wall, -5.56, y + 2.47, 0.57, 6.93, 1.78, 1.26);
      wall.box(-5.57, y + 0.03, 0.64, 6.97, 0.09, 1.27, metal);
    }
    curtain(wall, 3.5, 10.96, 5.32, 19.61, 0.77, 1.39, 4.19);
    solid(grey, wall, 3.46, 19.54, 0.73, 11.11, 1.51, 1.62);
    for (const y of [8.46, 12.63, 16.84]) {
      solid(stone, wall, 3.48, y - 0.19, 1.39, 11.09, 0.28, 2.81);
      solid(grey, wall, 3.48, y + 0.07, 2.66, 11.09, 1.11, 0.37);
      wall.box(3.48, y + 1.21, 2.66, 11.16, 0.07, 0.44, metal);
    }
    solid(grey, wall, 8.68, 4.07, 1.34, 0.66, 16.97, 2.92);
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
    const n = campusFrame(442.5, -178, pi);
    // North court. The 7 December 2026 photo sequence on math.bupt.edu.cn
    // shows broad paired window lights and a dark kick panel above the
    // continuous white canopy. Leave the narrow slots on the street side.
    const cladding = batch('理学楼北院褐灰面砖', greyTile, 0xb4a49f);
    const glazedBays = (f, width, count, start) => {
      const bay = width / count, w = bay * 0.57;
      solid(cladding, f, 0, start, 0.32, width, 19 - start, 0.36);
      const rows = start > 4 ? 3 : 5, dy = (19 - start) / rows;
      for (let k = 0; k <= count; k++) {
        const end = k === 0 || k === count;
        const shift = end ? (k === 0 ? 1 : -1) * (bay - w) / 4 : 0;
        solid(cladding, f, k * bay - width / 2 + shift, start, 0.61,
          (bay - w) / (end ? 2 : 1), 19 - start, 0.43);
      }
      for (let j = 0; j < rows; j++) {
        const y = start + dy * j;
        solid(cladding, f, 0, y, 0.63, width, 0.54, 0.41);
        for (let k = 0; k < count; k++) {
          const x = (k + 0.5 - count / 2) * bay;
          curtain(f, x, w, y + 0.51, y + dy - 0.66, 0.54, w * 0.55);
          f.box(x, y + 0.89, 0.62, w, 0.74, 0.085, '#414348');
          f.box(x, y + 1.28, 0.67, w, 0.069, 0.11, '#23282b');
          f.box(x, y + 0.51, 0.73, w + 0.08, 0.074, 0.31, '#888985');
          if ((j + k) % 3 === 1)
            f.box(x + w / 4, y + dy - 1.21, 0.675, w / 2, 0.063, 0.09, '#292b2e');
        }
        solid(cladding, f, 0, y + dy - 0.68, 0.62, width, 0.69, 0.43);
      }
    };
    glazedBays(campusFrame(442.85, -178, pi), 53.7, 14, 7.51);
    glazedBays(edge('1101746101', 0), 21.67, 6, 0.03);
    glazedBays(edge('1101746101', 6), 22.95, 6, 0.03);
    curtain(n, -0.37, 51.31, 0.08, 7.42, 0.66, 1.34, 4.05);
    for (let k = -4; k <= 4; k++) solid(stone, n, k * 6.39, 0, 0.62, 0.75, 7.61, 1.33);
    solid(cladding, n, -0.3, 7.15, 0.63, 52.71, 0.61, 1.42);
    // The snow-clearing photos show a shallow horizontal strip of
    // windows above the canopy and an uninterrupted dark head panel.
    solid(cladding, n, -0.32, 5.97, 1.16, 52.74, 1.58, 0.55);
    for (let k = -4; k < 4; k++) {
      const x = (k + 0.5) * 6.39;
      curtain(n, x, 5.66, 4.34, 5.97, 1.12, 1.19);
      n.box(x, 5.51, 1.21, 5.69, 0.07, 0.096, '#242c34');
    }
    n.box(-0.29, 5.97, 1.47, 52.74, 0.09, 0.21, '#4a4c4f');
    // The north-court group portrait places the public doors to the
    // left of the five plaques. The right bay is a fixed window behind
    // the name wall, not another reflecting copy of the entrance.
    const lobby = -15.9;
    const ink = '#23292e';
    for (const s of both) {
      const x = lobby + s * 3.04;
      n.box(lobby + s * 5.89, 2.14, 2.22, 0.91, 4.28, 4.47, '#939596');
      solid(panels, n, x, 0.67, 1.36, 5.22, 2.57, 0.37);
      for (let j = 0; j <= 7; j++)
        n.box(x + (j - 3.5) * 0.744, 1.955, 1.605, 0.057, 2.57, 0.126, ink);
      for (const h of [0.72, 2.78, 3.23]) n.box(x, h, 1.63, 5.25, 0.081, 0.156, ink);
      n.box(x, 0.91, 1.598, 5.22, 0.34, 0.087, '#2d363e');
      if (s < 0) {
        for (const off of [-1.12, 0.37]) {
          n.box(x + off, 2.67, 1.74, 1.46, 0.063, 0.116, ink);
          for (const dir of both) {
            n.box(x + off + dir * 0.69, 1.69, 1.734, 0.052, 1.96, 0.094, ink);
            n.box(x + off + dir * 0.137, 1.62, 1.798, 0.038, 0.77, 0.054, '#cdccc2');
          }
        }
      } else {
        for (const off of [-2.23, 0, 2.23]) {
          n.box(x + off, 2.935, 1.685, 0.74, 0.047, 0.09, ink);
          n.box(x + off, 2.87, 1.692, 0.16, 0.037, 0.08, metal);
        }
      }
    }
    n.box(lobby, 3.58, 1.73, 10.99, 0.69, 0.13, '#303436');
    n.box(lobby, 2.29, 2.11, 0.91, 3.27, 1.03, '#a09c98');
    for (let i = 0; i < 5; i++) {
      const y = 1.79 + i * 0.391;
      const brass = i !== 1;
      n.box(lobby, y, 2.65, 0.537, 0.332, 0.069, brass ? '#dbb775' : '#bbc9cf');
      for (const dy of [-0.049, 0.031, 0.099])
        n.box(lobby, y + dy, 2.693, dy > 0.05 ? 0.21 : 0.38, 0.012, 0.017, '#68543a');
      for (const dx of [-0.228, 0.228])
        n.box(lobby + dx, y, 2.694, 0.017, 0.021, 0.02, '#9e895d');
    }
    // Pale projecting canopy with a dark fascia cap. The underside
    // outside the lobby changes to flush metal panels with spotlights.
    n.box(-0.63, 4.23, 2.22, 51.92, 0.53, 4.6, '#e1e0dd');
    n.box(-0.63, 4.54, 4.44, 52.03, 0.1, 0.24, metal);
    n.box(-0.63, 3.91, 4.3, 51.92, 0.13, 0.23, '#48474a');
    for (let j = -10; j <= 10; j++) {
      n.box(j * 2.46, 4.22, 4.533, 0.023, 0.54, 0.037, '#a4a6a7');
      if (Math.abs(j * 2.46 - lobby) > 6.21)
        n.box(j * 2.46, 3.95, 2.88, 0.36, 0.1, 0.36, '#d2cdb9');
    }
    n.box(lobby, 3.91, 2.95, 12.11, 0.086, 2.91, '#343b3f');
    for (let j = -8; j <= 8; j++) {
      n.box(lobby + j * 0.69, 3.858, 2.91, 0.019, 0.025, 2.91, '#606467');
      if (!(j % 3)) n.box(lobby + j * 0.69, 3.841, 3.51, 0.085, 0.042, 0.085, '#fff1cb');
    }
    for (const z of [2.06, 2.94, 3.82])
      n.box(lobby, 3.857, z, 12.08, 0.022, 0.023, '#64686a');
    n.box(lobby - 5.88, 2.73, 4.476, 0.21, 0.14, 0.057, '#f1ebda');
    // Staggered charcoal and pale slabs in the snow-clearing photograph.
    // Only the approach to the sheltered entrance has this paving.
    const granite = canvas(768, 512), g = granite.getContext('2d');
    g.fillStyle = '#706e68';
    g.fillRect(0, 0, 768, 512);
    const palette = ['#8c8984', '#898886', '#6d6c6b', '#999692', '#85827c', '#777471'];
    for (let j = 0; j < 16; j++) {
      for (let i = -1; i < 8; i++) {
        const x = (i + (j % 2) / 2) * 96, y = j * 32;
        g.fillStyle = palette[((i + 3) * (j + 9) + 5 * j + (i + 1) ** 2) % palette.length];
        g.fillRect(x, y, 95, 31);
        g.fillStyle = '#fff5ea3c';
        g.fillRect(x, y, 94, 1.15);
      }
    }
    const graniteFloor = batch('理学楼北院 · 入口铺地 paving', granite, 0xffffff);

    // East wing: stair in the deep, open-ended return. The landings
    // alternate between the brick jambs under a short roof slab.
    const eastEnd = edge('1101746101', 5);
    solid(grey, eastEnd, 0, 0, 0.19, 18.4, 19.18, 0.52);
    for (const sign of both) solid(grey, eastEnd, sign * 6.28, 0, 2.14, 5.73, 19.37, 4.26);
    solid(grey, eastEnd, 0, 18.09, 2.14, 7.04, 1.33, 4.24);
    for (let j = 0; j < 9; j++) {
      const dir = j % 2 ? -1 : 1, z = j % 2 ? 1.33 : 3.2;
      const x = -2.31 * dir, y = j * 1.97;
      for (let k = 0; k < 12; k++)
        eastEnd.box(x + dir * (k + 0.5) * 0.385, y + k * 0.164, z, 0.393, 0.24, 1.69, '#a8a5a1');
      solid(stone, eastEnd, -x + 0.45 * dir, y + 1.72, 2.3, 1.08, 0.31, 3.78);
      for (const d of [z - 0.84, z + 0.84]) {
        quad(trim, eastEnd, [x, y - 0.21, d], [-x, y + 1.76, d], [-x, y + 2.83, d], [x, y + 0.86, d]);
        quad(stone, eastEnd, [x, y + 0.86, d], [-x, y + 2.83, d], [-x, y + 2.91, d], [x, y + 0.94, d]);
      }
    }
    // Behind the west colonnade only the inner bays are enclosed.
    // The short return faces the court with full-height, divided glazing.
    const porch = campusFrame(418.4, -148.05, pi);
    solid(grey, porch, 0, 4.23, -4.11, 22.49, 0.64, 8.52);
    porch.box(0, 4.91, -4.11, 22.59, 0.09, 8.59, metal);
    for (let i = -3; i <= 3; i++)
      for (const d of [-0.19, -7.98]) solid(stone, porch, i * 3.62, 0, d, 0.57, 4.24, 0.62);
    solid(grey, porch, 2.02, 0, -4.16, 13.98, 4.24, 6.66);
    const passage = campusFrame(424.1, -152.21, pi / 2);
    curtain(passage, 0, 6.21, 0.21, 4.16, 0.66, 1.08, 3.11);
    for (const d of [-7.46, -0.77])
      for (let i = -1; i <= 2; i++) {
        const pane = campusFrame(418.4 - i * 3.62 + 1.81, -148.05 + d, d < -4 ? 0 : pi);
        curtain(pane, 0, 3.36, 0.17, 4.13, 0.45, 1.2, 3.05);
      }

    // S3 west entrance photograph, right background. The end of the
    // science wing has four open decks above the white single-storey
    // return. The slit and the recessed window bands face the west road.
    const streetEnd = edge('1101746101', 2);
    const courtEnd = edge('1101746101', 1);
    solid(cladding, streetEnd, -13.19, 0, 0.25, 11.66, 19.22, 0.31);
    solid(cladding, courtEnd, 0, 0, 0.22, 13.08, 19.22, 0.43);
    for (let k = 0; k < 4; k++) {
      const y = 4.64 + k * 3.63;
      curtain(streetEnd, -12.89, 5.47, y + 0.03, y + 2.76, 0.49, 1.11, 1.83);
      curtain(streetEnd, -9.32, 0.74, y + 0.15, y + 2.65, 0.51, 0.84);
      curtain(courtEnd, 2.78, 6.35, y, y + 2.83, 0.48, 1.27, 1.89);
      courtEnd.box(2.96, y - 0.16, 1.34, 7.08, 0.45, 2.33, '#e4e3df');
      for (const sign of both) {
        const x = 2.96 + sign * 3.33;
        courtEnd.box(x, y + 1.32, 1.31, 0.39, 3.31, 2.38, '#d9d9d8');
      }
      courtEnd.box(2.95, y + 0.86, 2.31, 6.7, 0.055, 0.083, metal);
      for (let j = -6; j <= 6; j++)
        courtEnd.box(2.95 + j * 0.51, y + 0.38, 2.32, 0.038, 0.94, 0.049, metal);
      streetEnd.box(-12.91, y + 3.12, 0.68, 6.12, 0.86, 0.74, '#b8b9bc');
    }
    courtEnd.box(2.98, 18.68, 1.37, 7.07, 1.15, 2.37, '#dedfdb');
    // The single-storey pavilion wraps around the foot of the west
    // return. Its long street side has several narrow openings.
    const annex = campusFrame(405.15, -152.24, -pi / 2);
    solid(stone, annex, 0, 0.02, 0, 8.42, 4.31, 4.24);
    annex.box(0, 4.52, 0, 8.6, 0.6, 4.46, '#e1e2dc');
    annex.box(0, 4.85, 0, 8.69, 0.11, 4.51, metal);
    for (const x of [-2.68, -1.04, 0.6, 2.24]) {
      curtain(annex, x, 0.84, 0.69, 3.81, 2.19, 0.9);
      annex.box(x, 0.76, 2.27, 0.93, 0.09, 0.29, metal);
    }
    // Grey pavers in the forecourt, a raised entrance apron and a shallow
    // accessible ramp parallel to the lobby. Long joints break at the ramp.
    solid(stone, n, -0.4, 0, 14.94, 51.34, 0.088, 29.41);
    solid(stone, n, -0.46, 0, 2.96, 50.92, 0.66, 5.58);
    solid(graniteFloor, n, lobby - 0.27, 0.093, 13.13, 10.28, 0.014, 12);
    for (let k = 0; k < 4; k++) {
      const z = 5.938 + k * 0.367, h = 0.563 - 0.115 * k;
      solid(graniteFloor, n, lobby - 0.27, 0.09, z, 10.29, h - 0.09, 0.368);
      n.box(lobby - 0.27, h, z + 0.135, 10.28, 0.022, 0.077, '#a6a29e');
    }
    for (let i = -10; i <= 10; i++)
      n.box(i * 2.44, 0.091, 18.28, 0.023, 0.009, 22.66, '#77746f');
    for (let i = 0; i < 10; i++)
      n.box(-0.4, 0.092, 7.6 + i * 2.33, 51.28, 0.009, 0.026, '#77746f');
    const rampStart = -9.91, run = 8.13;
    quad(stone, n, [rampStart, 0.665, 5.63], [rampStart + run, 0.091, 5.63],
      [rampStart + run, 0.091, 7.42], [rampStart, 0.665, 7.42]);
    for (const z of [5.71, 7.39]) {
      quad(trim, n, [rampStart, 0.084, z], [rampStart + run, 0.084, z],
        [rampStart + run, 0.091, z], [rampStart, 0.653, z]);
      for (let i = 0; i <= 7; i++)
        n.box(rampStart + (run * i) / 7, 1.16 - i * 0.082, z, 0.053, 1.01, 0.054, '#a7abad');
      for (const h of [0.58, 0.99])
        for (const dz of [-0.028, 0.028])
          quad(trim, n, [rampStart, 0.66 + h, z + dz], [rampStart + run, 0.086 + h, z + dz],
            [rampStart + run, 0.148 + h, z + dz], [rampStart, 0.722 + h, z + dz]);
    }
    // The low dark masonry name wall and return planter flank the entrance.
    solid(cladding, n, -9.78, 0.65, 3.94, 11.43, 1.21, 0.47);
    solid(stone, n, -9.78, 1.86, 3.94, 11.52, 0.083, 0.54);
    for (const [x, name, width] of [[-12.97, '数学科学学院', 4.81], [-7.37, '物理科学与技术学院', 6.14]])
      n.sign(x, 1.44, 4.21, width, 0.54, name, '#d6b981', '#00000000');
    for (const x of [-23.56, 13.15]) {
      solid(grey, n, x, 0.08, 13.24, 4.39, 0.53, 9.8);
      solid(stone, n, x, 0.61, 13.24, 4.54, 0.11, 9.97);
      n.box(x, 0.86, 13.24, 4.17, 0.38, 9.41, '#64714a');
    }
    const south = edge('1101746101', 3);
    // The southeast project view puts a recessed portal west of the
    // low screen. Keep the three upper rows of slot windows intact.
    solid(grey, south, -22.68, 0, 0.21, 10.97, 7.74, 0.21);
    curtain(south, -22.68, 8.83, 0.11, 7.59, 0.35, 1.31, 3.66);
    for (const dx of [-4.86, 4.86])
      solid(grey, south, -22.68 + dx, 0, 1.25, 0.94, 7.63, 2.58);
    solid(grey, south, -22.68, 7.27, 1.23, 10.66, 0.46, 2.61);
    solid(stone, south, -22.68, 0.018, 3.06, 10.57, 0.11, 6.11);
    solid(stone, south, 0, 0.017, 3.86, 88.11, 0.054, 7.89);
    for (let k = -13; k <= 13; k++)
      south.box(k * 3.27, 0.074, 5.18, 0.026, 0.01, 5.28, '#979089');
    curtain(south, 12.54, 59.57, 0.03, 7.28, 0.56, 1.38);
    for (let i = 0; i <= 30; i++)
      south.box(-16.69 + i * 1.817, 2.17, 1.46, 0.126, 4.32, 2.01, '#aaa9a5');
    solid(grey, south, 13.16, 4.21, 1.21, 60.74, 1.16, 2.67);
    solid(grey, south, 13.16, 7.24, 0.62, 60.74, 0.43, 1.39);
    solid(grey, south, 40.62, 0, 1.21, 5.83, 5.29, 2.67);
    solid(stone, south, 13.16, 5.32, 1.17, 60.88, 0.11, 2.82);
    const east = edge('1101746101', 4);
    // The higher curtain wall projects EAST from the east wing in the
    // design view. A glass return, rather than a second broad projection,
    // is seen from the south. Keep the body above the podium.
    solid(grey, east, -13.29, 0, 0.78, 13.54, 5.32, 1.56);
    for (const x of [-15.4, -12.77, -10.14, -7.51])
      curtain(east, x, 1.15, 0.36, 4.19, 1.62, 1.22, 2.89);
    solid(grey, east, -5.34, 0, 0.73, 2.64, 19.07, 1.68);
    const towerX = -10.93, width = 9.05, depth = 4.15;
    curtain(east, towerX, width, 7.13, 20.67, depth, 1.37, 4.41);
    for (const s of both)
      for (let j = 0; j < 4; j++)
        east.box(towerX + s * (width / 2 + 0.025), 13.91, 0.22 + j * 1.29,
          0.106, 13.71, 0.104, '#92989d');
    for (const y of [7.16, 11.52, 15.97, 20.49]) {
      east.box(towerX, y, depth + 0.07, width + 0.16, 0.17, 0.17, '#9ca0a1');
      for (const s of both)
        east.box(towerX + s * width / 2, y, depth / 2, 0.121, 0.17, depth + 0.21, '#919a9c');
    }
    solid(stone, east, towerX, 20.59, depth / 2, width + 0.31, 0.28, depth + 0.26);
  });
  // The completion photo shows a seven-bay red brick volume with a
  // cantilevered entrance, passing through a rotated white frame. Build
  // its soffit, rear lobby and cladding on separate structural axes.
  mark('数媒楼 · 斜置框架与架空入口', () => {
    const ivory = '#e7e6e0', seam = '#b5b6b6';
    const atrium = campusFrame(396.4, 148.6, -0.218);
    const red = campusFrame(393.3, 146.05);
    red.box(0, 5.31, 0, 27.29, 0.24, 29.36, '#303336');
    red.box(0, 21.73, 0, 27.28, 0.14, 29.35, '#39383a');
    // Shallow, dark joints on the cantilever underside and a fine edge
    // around the top of the projecting red brick box.
    for (let k = -9; k <= 9; k++)
      red.box(k * 1.39, 5.177, 11.54, 0.021, 0.032, 6.06, '#151a1c');
    for (const z of [9.89, 11.48, 13.07])
      red.box(0, 5.171, z, 26.61, 0.038, 0.028, '#161c20');
    // Deep return panels at the four corners, with individual zinc joints.
    for (const sx of both) for (const sz of both) {
      const x = sx * 17.16, z = sz * 16.11;
      atrium.box(x, 11.6, z, 4.04, 23.2, 4.48, ivory);
      for (let j = 1; j < 13; j++) {
        atrium.box(x, j * 1.79, z + sz * 2.249, 4.05, 0.025, 0.038, seam);
        atrium.box(x + sx * 2.026, j * 1.79, z, 0.028, 0.025, 4.49, seam);
      }
      atrium.box(x, 11.6, z + sz * 2.243, 0.027, 23.2, 0.029, seam);
      atrium.box(x + sx * 2.025, 11.6, z, 0.028, 23.2, 0.028, seam);
    }
    for (const s of both) {
      atrium.box(0, 22.15, s * 16.11, 30.3, 2.1, 4.48, ivory);
      atrium.box(s * 17.16, 22.15, 0, 4.04, 2.1, 27.8, ivory);
      for (let k = -7; k <= 7; k++) {
        atrium.box(k * 1.9, 22.14, s * 18.36, 0.028, 2.1, 0.035, seam);
        atrium.box(s * 19.19, 22.14, k * 1.81, 0.032, 2.1, 0.029, seam);
      }
    }
    // The flat grey roof behind the white frame encloses the shortfall
    // between the two grids and carries the raised ventilation housings.
    atrium.box(0, 21.91, 0, 33.81, 0.27, 31.51, '#999a99');
    for (const [x,z] of [[-10, -7],[-7, 9],[8, 11],[4, -10]]) {
      atrium.box(x, 22.87, z, 4.43, 1.65, 3.91, '#8c8f8d');
      atrium.box(x, 23.74, z, 4.65, 0.17, 4.11, ivory);
      for (let k = -2; k <= 2; k++)
        atrium.box(x, 22.92 + k * 0.2, z + 1.98, 3.35, 0.119, 0.15, metal);
    }
    const entryWall = campusFrame(393.3, 137.5);
    solid(stone, red, 0, 0, -2.62, 26.52, 5.26, 22.2);
    curtain(entryWall, -6.82, 12.87, 0.18, 5.21, 0.49, 1.41, 3.28);
    entryWall.box(6.44, 2.64, 2.78, 13.7, 5.27, 6.08, ivory);
    for (let i = 0; i < 7; i++) entryWall.box(0.3 + i * 2, 2.58, 5.83, 0.03, 5.1, 0.04, seam);
    for (const y of [1.84, 3.57]) entryWall.box(6.44, y, 5.84, 13.71, 0.032, 0.024, seam);
    for (const side of both) entryWall.box(-6.83 + side * 0.18, 1.83, 0.73, 0.055, 0.99, 0.09, cream);
    for (let j = 0; j < 4; j++) solid(stone, entryWall, -6.72, 0, 4.01 + j * 0.42, 12.9, 0.52 - j * 0.13, 7.06);
    for (const y of [0.29, 0.49, 0.69, 0.89, 1.11]) entryWall.box(6.82, y, 7.45, 13.28, 0.047, 0.056, metal);
    for (let i = -2; i <= 2; i++) {
      const x = -6.82 + i * 2.37;
      entryWall.box(x, 2.78, 0.73, 2.37, 0.087, 0.125, '#20282d');
      entryWall.box(x, 1.66, 0.668, 0.067, 2.23, 0.104, '#171f23');
    }
    // The entrance photo shows a shadow joint under the red volume
    // and a glazed lobby that wraps the left corner. The end of the
    // white frame has a recessed vertical panel between its cheeks.
    const flank = campusFrame(380.07, 141.85, -pi / 2);
    curtain(flank, -0.19, 8.21, 0.47, 5.14, 0.27, 1.19, 2.79);
    entryWall.box(-6.92, 5.09, 3.11, 12.99, 0.17, 5.86, '#282c2e');
    for (const x of [-12.16, -9.52, -4.17, -1.53])
      entryWall.box(x, 3.94, 0.72, 0.069, 2.32, 0.11, '#14191c');
    for (let k = 0; k <= 8; k++)
      entryWall.box(-6.83, 2.78 + k * 0.29, 0.675, 12.83, 0.032, 0.043, '#3c464d');
    // Stepped grass islands are visible at the road edge in the wide
    // completion photograph. Leave a level stone path along the lobby.
    solid(stone, entryWall, 2.29, 0.015, 12.22, 36.67, 0.048, 9.36);
    for (const [x, z, w, d, rise] of [[7.94, 9.46, 13.9, 3.04, 0.46],
      [6.39, 12.96, 18.26, 2.74, 0.3], [4.48, 15.74, 22.45, 2.04, 0.14]]) {
      solid(stone, entryWall, x, 0.06, z, w, rise, d);
      solid(lawn, entryWall, x, 0.06 + rise, z, w - 0.31, 0.029, d - 0.31);
    }
    for (let k = 0; k <= 10; k++) entryWall.box(0.19 + k * 1.323, 0.57, 7.45, 0.054, 1.14, 0.054, metal);
  });
  mark('网安与智能学院 · 分院及内街', () => {
    const ivory = '#e8e6df';
    // https://iea.bupt.edu.cn/xygk/xyjj.htm, southwest oblique. Set
    // the white sign wall beside the portal. The balcony void faces west.
    const automation = edge('east_auto', 0);
    const extent = Math.hypot(49.5, 0.7) / 2, module = extent / 7;
    const ribbon = extent - 4 * module, span = 4 * module;
    solid(charcoal, automation, -extent + module / 2, 0, -0.13, module, 21, 0.64);
    solid(charcoal, automation, extent - 0.61, 0, -0.13, 1.22, 21, 0.64);
    solid(charcoal, automation, ribbon + 0.37, 0, -0.13, 0.74, 21, 0.64);
    solid(charcoal, automation, ribbon + span / 2, 19.99, -0.13, span, 1.01, 0.64);
    const xGlass = ribbon + span / 2 - 0.24;
    const glassWidth = span - 1.96;
    // A full-depth sill closes the gap between the bracketed glass
    // and the upper masonry. The horizontal panels turn onto the end.
    curtain(automation, xGlass, glassWidth, 0.07, 20, 0.055, 1.41, 4.2);
    for (let k = 1; k <= 4; k++) {
      automation.box(xGlass, 4.2 * k - 0.1, 0.119, glassWidth, 1.13, 0.43, ivory);
      automation.box(xGlass, 4.2 * k + 0.49, 0.14, glassWidth, 0.07, 0.44, metal);
    }
    // Broad stone wing walls and a line of open roof slats form the
    // porch. The raised right panel carries the lettering in the photo.
    const gateL = -17.28, gateR = -4.78, depth = 4.16;
    solid(charcoal, automation, -7.1, 0, -0.19, 35.31, 4.21, 0.46);
    curtain(automation, -10.92, 14.09, 0.38, 4.08, 0.29, 1.28, 2.87);
    for (const [left, right] of [[-extent, gateL], [gateR, ribbon]]) {
      automation.box((left + right) / 2, 2.35, depth - 0.32, right - left, 4.7, 0.64, ivory);
      for (const x of [left + 0.14, right - 0.14])
        automation.box(x, 2.35, depth - 0.73, 0.28, 4.7, 0.82, ivory);
    }
    automation.box((gateL + gateR) / 2, 4.31, depth - 0.32, gateR - gateL, 0.78, 0.64, ivory);
    automation.box(-7.07, 4.77, depth - 0.36, 35.43, 0.14, 0.8, '#42494b');
    for (let k = 0; k < 24; k++)
      automation.box(-24.62 + k * 1.52, 4.45, 1.84, 0.12, 0.27, 3.69, ivory);
    automation.sign(2.85, 2.2, depth + 0.03, 10.24, 1.04, '智能工程与自动化学院', '#56463e', '#00000000');
    for (const x of [-13.5, -10.92, -8.34]) {
      automation.box(x, 2.94, 0.53, 2.52, 0.093, 0.137, metal);
      for (const side of both) automation.box(x + side * 0.15, 1.71, 0.52, 0.06, 0.96, 0.086, ivory);
    }
    solid(stone, automation, -7.04, 0.01, 8.5, 35.45, 0.083, 10.1);
    solid(stone, automation, -7.08, 0.01, 2.21, 35.35, 0.37, 4.44);
    for (let k = 0; k < 2; k++)
      solid(stone, automation, -11.03, 0, 4.62 + k * 0.4, 12.61, 0.29 - 0.1 * k, 0.41);
    // The rail visible behind the white west pier runs parallel
    // to the front. Match it to the short approach to the landing.
    const rampL = -extent - 4.91, rampR = -extent;
    quad(stone, automation, [rampL, 0.04, 1.02], [rampR, 0.393, 1.02],
      [rampR, 0.393, 3.19], [rampL, 0.04, 3.19]);
    for (const z of [1.02, 3.19]) {
      quad(trim, automation, [rampL, 0, z], [rampR, 0, z],
        [rampR, 0.39, z], [rampL, 0.04, z]);
      for (let i = 0; i < 4; i++)
        automation.box(rampL + i * 1.635, 0.51 + i * 0.117, z, 0.059, 0.94, 0.059, metal);
      for (const y of [0.58, 0.94])
        quad(trim, automation, [rampL, y, z], [rampR, y + 0.35, z],
          [rampR, y + 0.41, z], [rampL, y + 0.06, z]);
    }
    // West end. Deep open balconies with solid ivory parapets and a
    // recessed glass line in shadow. Keep the outer brick pier to grade.
    const westCorner = edge('east_auto', 5);
    const half = Math.hypot(3.5, 16) / 2, recess = 2.82;
    const loggia = campusFrame(423.45 + recess * 16 / (2 * half),
      138.5 - recess * 3.5 / (2 * half), Math.atan2(-16, -3.5));
    solid(charcoal, westCorner, half - 0.89, 0, -1.39, 1.78, 21, 3.16);
    solid(charcoal, westCorner, -half + 3.43, 0, -1.44, 6.86, 21, 3.26);
    solid(charcoal, westCorner, 2.53, 19.7, -1.39, 8.02, 1.3, 3.16);
    curtain(loggia, 2.54, 7.78, 0.04, 19.81, 0.14, 1.31, 4.2);
    for (let k = 1; k <= 4; k++) {
      const y = 4.2 * k;
      westCorner.box(2.54, y - 0.14, -1.4, 7.84, 0.28, 2.86, '#57595b');
      westCorner.box(2.54, y + 0.43, -0.15, 7.84, 1.32, 0.29, ivory);
      westCorner.box(2.54, y + 1.12, -0.15, 7.86, 0.09, 0.36, '#46494e');
    }
    for (let k = 0; k < 3; k++)
      solid(stone, westCorner, 2.58, 0, -0.82 + 0.43 * k, 7.83, 0.39 - 0.13 * k, 3.98);
    // The built west entrance joins a broad paved walk. The pavers
    // continue through the ramp and turn along the south frontage.
    solid(stone, automation, -6.98, 0.017, 9.36, 46.26, 0.069, 7.45);
    for (let k = 0; k <= 12; k++)
      automation.box(-29.94 + k * 3.82, 0.104, 9.33, 0.028, 0.014, 7.47, '#807f7b');
    for (const x of [gateL + 0.42, gateR - 0.42]) {
      automation.box(x, 2.08, 2.08, 0.12, 3.44, 0.14, metal);
      for (let k = 0; k < 4; k++)
        automation.box(x, 3.81, 0.92 + k * 0.83, 0.11, 0.11, 0.74, metal);
    }
    // The horizontal bands stop short of the corner. A deep east cheek
    // and an unbroken vertical slot frame the final glazing module.
    solid(charcoal, automation, extent - 0.48, 0, 0.33, 0.97, 21, 0.67);
    for (let k = 0; k < 5; k++) {
      const y = k * 4.2;
      automation.box(ribbon + 1.74, y + 1.96, 0.312, 0.12, 3.32, 0.16, metal);
      automation.box(xGlass, y + 2.67, 0.202, glassWidth, 0.063, 0.1, '#434651');
    }
    // Two views of the same portico: the SCSS exhibition gives its
    // width and the right return. The procurement office photograph
    // resolves the deep reveals and three lamps above the glazed doors.
    const court = edge('1099680763', 3);
    const chalk = '#e8e6dd', bronze = '#936936', jamb = '#1d262b';
    // Deep sheltered centre and two narrower side bays. The opaque head
    // panel drops below the crossbeams and turns around the side windows.
    court.box(3.4, 6.21, 0.73, 21.45, 4.22, 1.18, chalk);
    for (const [x, w] of [[-6.32, 2.43], [0.66, 5.59], [5.37, 2.17], [12.18, 3.03]]) {
      curtain(court, x, w, 0.52, 4.18, 0.55, 1.22);
      court.box(x, 3.22, 0.72, w, 0.105, 0.14, jamb);
      court.box(x, 0.79, 0.72, w, 0.51, 0.12, '#34383a');
    }
    for (const [x,w] of [[-3.66,2.95],[3.87,0.76],[8.61,4.37]])
      court.box(x, 2.31, 0.58, w, 3.62, 1.12, chalk);
    for (const x of [-0.39, 1.78]) {
      court.box(x, 3.11, 0.82, 2.16, 0.12, 0.17, jamb);
      for (const off of [-1.05, 0, 1.05]) court.box(x + off, 1.81, 0.8, 0.071, 2.53, 0.17, jamb);
      for (const side of both) {
        const handle = x + side * 0.12;
        court.box(handle, 1.83, 0.97, 0.047, 0.87, 0.067, '#c2bcb0');
        for (const h of [1.48,2.18]) court.box(handle, h, 0.9, 0.042, 0.041, 0.15, metal);
      }
    }
    court.box(0.66, 4.08, 1.03, 5.72, 0.125, 0.65, jamb);
    for (const x of [-0.92, 0.66, 2.24]) {
      court.box(x, 4.04, 1.21, 0.134, 0.145, 0.16, metal);
      court.box(x, 4.01, 1.31, 0.087, 0.092, 0.065, '#fff6d0');
    }
    // The right return carries projecting black casements with a raised,
    // charcoal kick panel and a small opening light above the narrow leaf.
    const returnWall = edge('1099680763', 4);
    for (let row = 1; row <= 4; row++) {
      const y = 4.2 * row + 0.82;
      for (let j = 0; j < 4; j++) {
        const x = (j - 1.5) * 3.376;
        oriel(returnWall, x, y, 2.02, 2.71, 0.59);
        returnWall.box(x, y + 0.37, 0.72, 2.09, 0.74, 0.13, '#393d42');
        returnWall.box(x - 0.49, y + 2.18, 0.68, 0.97, 0.052, 0.065, jamb);
        returnWall.box(x, y + 0.74, 0.79, 2.12, 0.055, 0.14, '#252e34');
      }
    }
    court.box(3.4, 6.24, 3.15, 20.68, 0.14, 5.66, chalk);
    for (const x of [-6.81, -3.95, 10.94, 13.61]) {
      court.box(x, 3.25, 5.51, 0.91, 6.51, 1.02, chalk);
      court.box(x, 6.09, 2.94, 0.68, 0.66, 5.85, chalk);
      court.box(x, 0.57, 5.51, 0.95, 0.14, 1.08, '#c3c2bd');
    }
    court.box(3.4, 7.26, 3.05, 21.44, 1.98, 6.08, chalk);
    court.box(3.4, 8.32, 3.05, 21.64, 0.16, 6.24, metal);
    for (const x of [-0.48, 3.46, 7.38]) court.box(x, 5.97, 3.52, 0.36, 0.72, 4.89, chalk);
    court.box(3.4, 6.18, 5.86, 21.32, 0.27, 0.41, chalk);
    // Redraw the blue disc at the left of the raised bilingual lettering.
    // Both layers share the facade transform, including the oblique view.
    const plate = canvas(1536, 192), ctx = plate.getContext('2d');
    ctx.translate(96, 96);
    for (const [radius, color] of [[89, '#075aaf'], [85, '#ecf1f3'], [81, '#075aaf'], [63, '#f5f9fa'], [60, '#075aaf']]) {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(0, 0, radius, 0, 2 * pi);
      ctx.fill();
    }
    ctx.fillStyle = '#e4f6ff';
    ctx.textAlign = 'center';
    ctx.font = 'bold 12px sans-serif';
    const ring = '网络空间安全学院';
    for (let i = 0; i < ring.length; i++) {
      ctx.save();
      ctx.rotate((i - 3.5) * 0.31);
      ctx.fillText(ring[i], 0, -67);
      ctx.restore();
    }
    for (let i = 0; i < 15; i++) {
      ctx.save();
      ctx.rotate(pi + (i - 7) * 0.162);
      ctx.fillRect(-1, -72, 2.8, 2.8);
      ctx.restore();
    }
    ctx.strokeStyle = '#e0f0ff';
    ctx.lineWidth = 4.2;
    ctx.beginPath();
    ctx.moveTo(-41, -23);
    ctx.quadraticCurveTo(-7, -29, 0, -48);
    ctx.quadraticCurveTo(9, -29, 41, -23);
    ctx.bezierCurveTo(41, 25, 12, 52, 0, 53);
    ctx.bezierCurveTo(-27, 44, -40, 15, -41, -23);
    ctx.quadraticCurveTo(0, 14, 41, -23);
    ctx.stroke();
    ctx.translate(-96, -96);
    const line = (label, start, width, baseline, font) => {
      ctx.font = font;
      for (let i = 0; i < label.length; i++) {
        const x = start + (i + 0.5) * width / label.length;
        ctx.fillStyle = '#604b39';
        ctx.fillText(label[i], x + 2, baseline + 4);
        ctx.fillStyle = bronze;
        ctx.fillText(label[i], x, baseline);
      }
    };
    line('网络空间安全学院', 228, 1281, 99, 'bold 91px "KaiTi","Microsoft YaHei",sans-serif');
    line('School of Cyberspace Security', 230, 1276, 163, 'bold 52px Arial,sans-serif');
    const crest = new T.Mesh(new T.PlaneGeometry(12.92, 1.615), new T.MeshBasicMaterial({
      map: surface(plate), transparent: true, depthWrite: false, side: T.DoubleSide,
    }));
    crest.position.set(...court.xyz(3.4, 7.26, 6.121));
    const [cx,,cz] = court.xyz(4.4, 7.26, 6.121);
    crest.rotation.y = Math.atan2(crest.position.z - cz, cx - crest.position.x);
    crest.name = '网安学院 · 门楣双语铜字与院徽';
    crest.renderOrder = 4;
    scene.add(crest);
    towers.push(crest);
    solid(stone, court, 3.4, 0.02, 3.18, 20.44, 0.5, 6.36);
    // Individual stone nosings and a broken-bond apron.
    for (let j = 0; j < 3; j++) {
      const height = 0.41 - j * 0.11, z = 6.55 + j * 0.4;
      solid(stone, court, 3.4, 0.02, z, 20.44, height - 0.02, 0.4);
      court.box(3.4, height, z + 0.17, 20.44, 0.031, 0.102, '#b7b4b2');
    }

    // Extend the portal paving up to the courtyard, keeping the centre
    // passage level. The extent of the apron is estimated from the photo.
    solid(stone, court, 3.4, 0.014, 10.205, 22.2, 0.061, 5.73);
    solid(stone, court, 3.4, 0.012, 16.05, 5.87, 0.05, 6.08);
    for (const x of [-7.5,14.3]) court.box(x,0.093,10.28,0.18,0.085,5.54,metal);
    // West-to-east return and the narrow link on the east edge of the
    // court. The through path is open below the elevated connector.
    const link = campusFrame(461.17, 186.46, -pi / 2 + 0.115);
    for (const y of [4.19, 8.38]) {
      solid(stone, link, 0, y - 0.27, 0, 32.86, 0.47, 3.27);
      for (const side of both) link.box(0, y + 0.22, side * 1.61, 32.91, 0.77, 0.24, ivory);
    }
    solid(panels, link, 0, 4.23, 0, 32.8, 3.94, 2.94);
    for (let j = -8; j <= 8; j++)
      for (const s of both) link.box(j * 1.94, 6.21, s * 1.5, 0.07, 4.1, 0.12, metal);
    for (const x of [-10.54, 0, 10.54])
      for (const s of both) link.box(x, 2.11, s * 1.3, 0.43, 4.22, 0.44, ivory);
    const northWing = edge('1099680763', 0);
    oriel(northWing, -8.45, 8.1, 12.41, 11.91, 0.63);
    surround(northWing, -8.45, 14.5, 21.24, 3.07, 1.03, '#85858b', 7.43);
    const back = edge('1099680763', 9);
    curtain(back, -3.11, 64.04, 4.41, 7.69, 0.54, 1.41);
    oriel(back, 30.5, 8.1, 11.64, 11.96, 0.71);
    surround(back, 30.5, 13.26, 21.24, 3.07, 0.83, '#83848a', 7.47);
    // A second, lower portal appears on the exterior facade in the
    // completion photograph. Keep the framed glazing above the ribbon,
    // independent of the taller bilingual courtyard porch.
    curtain(northWing, -6.17, 20.24, 4.39, 7.34, 0.53, 1.31, 2.23);
    for (const [f, x, w] of [[back, 30.5, 11.48], [northWing, -8.45, 12.3]]) {
      for (const level of [8.32, 12.41, 16.52]) {
        f.box(x, level, 0.9, w, 0.48, 0.28, '#343b45');
        f.box(x, level + 1.04, 0.86, w, 0.067, 0.12, '#43505c');
      }
      f.box(x, 8.04, 2.19, w, 0.31, 1.93, '#999995');
      f.box(x, 9.13, 2.79, w, 0.091, 0.142, '#4b5861');
      for (let k = -4; k <= 4; k++)
        f.box(x + k * w / 9, 8.68, 2.8, 0.043, 1.02, 0.065, metal);
    }
    curtain(back, -5.55, 11.74, 0.16, 4.32, 0.62, 1.33, 2.87);
    for (const side of both) {
      back.box(-5.55 + side * 5.79, 2.14, 1.92, 0.52, 4.31, 4, ivory);
      back.box(-5.55 + side * 0.17, 1.59, 0.81, 0.05, 0.83, 0.08, metal);
    }
    back.box(-5.55, 4.29, 1.96, 12.15, 0.49, 4.1, ivory);
    solid(stone, back, -5.55, 0.013, 3.61, 12.42, 0.124, 7.26);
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
