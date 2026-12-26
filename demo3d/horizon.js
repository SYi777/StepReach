/* Illustrative surroundings only; nothing here participates in campus navigation.
 * The four roads continue the same local u/v axes and footprints as campus.js.
 * An outer ground ring shares its painted sheet with the edges of the map. */
function shaheHorizon(T, scene, model, boxes, g, rand, surface, canvas) {
  const angle = 0.33,
    C = Math.cos(angle),
    S = Math.sin(angle),
    tau = Math.PI * 2;
  const xyz = (u, v, y) => [u * C - v * S, y, -u * S - v * C];
  const range = (lo, hi) => lo + (hi - lo) * rand();
  const pick = (a) => a[Math.floor(rand() * a.length)];
  const mesh = (name, geom, mat) => {
    const m = new T.Mesh(geom, mat);
    m.name = name;
    scene.add(m);
    return m;
  };
  const geom = (positions, uv, indices, colors) => {
    const b = new T.BufferGeometry();
    b.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
    b.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
    if (colors) b.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
    b.setIndex(indices);
    b.computeVertexNormals();
    return b;
  };
  const radius = 2140,
    size = 3072,
    scale = size / (2 * radius),
    land = canvas(size, size),
    p = land.getContext('2d');
  const rect = (x, y, w, h, c) => {
    p.fillStyle = c;
    p.fillRect(x, y, w, h);
  };
  function dab(u, v, a, b, c, rotation = 0) {
    p.beginPath();
    p.ellipse(u, v, a, b, rotation, 0, tau);
    p.fillStyle = c;
    p.fill();
  }
  p.setTransform(scale, 0, 0, -scale, size / 2, size / 2);
  p.rotate(angle);
  rect(-3700, -3700, 7400, 7400, '#93a383');
  // Soft patchwork of open land behind the built-up blocks.
  for (let i = 0; i < 920; i++) {
    const u = range(-2350, 2350),
      v = range(-2350, 2350);
    rect(u, v, range(36, 270), range(24, 125), pick(['#b7b38861', '#7291796d', '#b4bb9166', '#74897661']));
  }
  const U = (i) => -466 + i * 245.125 + (i < -1 || i > 5 ? 33 * Math.sin(11.7 * i) : 0),
    V = (j) => -328 + j * 236.5 + (j < -1 || j > 5 ? 37 * Math.sin(7.3 * j) : 0);
  const facets = [],
    facadeUV = [],
    triangles = [],
    colors = [];
  const masonry = ['#c7baa4', '#c2c0b4', '#acb8b9', '#c8bdb0', '#b5b9af'];
  function block(u, v, w, d, floors, tone) {
    const h = 3.15 * floors + 0.6;
    const [x, , z] = xyz(u, v, 0);
    const a = u - w / 2,
      b = v - d / 2;
    const corners = [
      [a, b],
      [a + w, b],
      [a + w, b + d],
      [a, b + d],
    ];
    // One continuous wall mesh with a tiled apartment frontage. Caps and
    // lift overruns go through the existing instanced architecture batch.
    const tint = new T.Color(tone).toArray();
    for (let i = 0; i < 4; i++) {
      const [l, m] = corners[i],
        [r, s] = corners[(i + 1) % 4],
        n = facets.length / 3;
      facets.push(...xyz(l, m, -0.14), ...xyz(r, s, -0.14), ...xyz(r, s, h), ...xyz(l, m, h));
      const tx = Math.max(0.5, Math.round((i % 2 ? d : w) / 16) * 0.5),
        ty = floors / 4;
      facadeUV.push(0, 0, tx, 0, tx, ty, 0, ty);
      for (let k = 0; k < 4; k++) colors.push(...tint);
      triangles.push(n, n + 1, n + 2, n, n + 2, n + 3);
    }
    const box = (px, pz, y, width, height, depth, col) =>
      boxes.push([px, y, pz, width, height, depth, col, angle, '校外远景 · 示意']);
    box(x, z, h, w + 1, 0.9, d + 1, pick(['#868986', '#9b9e9c', '#aaada6', '#afaea5']));
    const offset = range(-0.23, 0.06) * w;
    box(x + offset * C, z - offset * S, h + 1.31, w * range(0.17, 0.28), 1.93, d * 0.41, '#a5aaa6');
    if (floors > 8) box(x + w * 0.28 * C, z - w * 0.28 * S, h + 0.94, w * 0.18, 1, d * 0.32, '#939a98');
    p.beginPath();
    for (const [l, m] of [
      [a, b],
      [a + w, b],
      [a + w, b + d],
      [a + w - 0.45 * h, b + d + 0.53 * h],
      [a - 0.45 * h, b + d + 0.53 * h],
      [a - 0.45 * h, b + 0.53 * h],
    ])
      p.lineTo(l, m);
    p.closePath();
    p.fillStyle = '#374e5652';
    p.fill();
  }
  const stands = Array.from({ length: 5 }, () => []);
  let count = 0;
  function tree(u, v, h, species) {
    if (count >= 2370) return;
    const w = h * (species === 1 ? 0.26 : range(0.4, 0.6));
    const [x, , z] = xyz(u, v, 0);
    stands[species].push([x, z, w, h, range(0.8, 1.13) * w, rand() * tau]);
    count++;
    dab(u - 0.27 * h, v + 0.3 * h, w * 1.42, w, '#1a353c56', -0.79);
    dab(u, v, w, w * 0.88, '#334a385c');
  }
  // Double shelter belts with breaks at junctions. Keep the adjacent side
  // of each road entirely clear, including the west gate and bus stop.
  for (let side = 0; side < 4; side++) {
    const pitch = side < 2 ? 236.5 : 245.125;
    for (let t = 22; t < 4 * pitch - 24; t += range(6.1, 9.3)) {
      if (rand() < 0.08) continue;
      for (let row = 0; row < 2; row++) {
        if (row > 0 && rand() < 0.23) continue;
        const off = 24 + row * 13 + range(-2, 2),
          along = t + row * 4 + range(-2, 2);
        if (Math.abs(along - Math.round(along / pitch) * pitch) < 13) continue;
        const u = side === 0 ? U(0) - off : side === 1 ? U(4) + off : U(0) + along;
        const v = side === 2 ? V(0) - off : side === 3 ? V(4) + off : V(0) + along;
        tree(u, v, range(6.5, 11.7) + row * 1.6, row === 0 ? 1 : Math.floor(rand() * 5));
      }
    }
  }
  // The immediate neighbours are asymmetric. Apartment gardens face the
  // west gate, the south is a mixture of workshops and housing, with
  // nursery beds to the east. All off-campus footprints are illustrative.
  const piece = (u, v, h, w, t, d, col, rotation = 0) =>
    boxes.push([...xyz(u, v, h), w, t, d, col, angle + rotation, '校外邻里 · 示意']);
  const roofs = ['#9ca6a4', '#8d969a', '#b5b6ac', '#c3c6bc', '#809aa6', '#8696a1'];
  function lane(x, y, w, d) {
    rect(x - 1.6, y - 1.6, w + 3.2, d + 3.2, '#c0beae');
    rect(x, y, w, d, '#828786');
  }
  function parked(x, y, n, near) {
    for (let j = 0; j < n; j++) {
      const u = x + 3.06 * j;
      rect(u, y, 0.34, 5.6, '#e8e6d5');
      if (rand() < 0.42) continue;
      const colour = pick(['#daddd9', '#4d575e', '#a49f91', '#858c93', '#b9bdbe', '#705c55']);
      if (near) {
        piece(u + 1.48, y + 2.45, 0.51, 1.88, 1.01, 4.4, colour);
        piece(u + 1.48, y + 2.42, 1.18, 1.68, 0.46, 2.56, '#52616a');
      }
      rect(u + 0.55, y + 0.34, 1.97, 4.48, colour);
    }
  }
  function workshop(x, y, w, d, h, col, detail) {
    piece(x, y, h * 0.5, w, h, d, '#b5b1a5');
    piece(x, y, h, w + 1.2, 0.47, d + 1.2, col);
    if (detail) {
      for (let j = -1; j <= 1; j++) piece(x, y + d * 0.26 * j, h + 0.37, w * 0.83, 0.42, 1.17, '#c6cfd0');
      for (let j = -1; j <= 1; j += 2)
        piece(x + j * w * 0.28, y - d * 0.5 - 0.11, h * 0.29, w * 0.19, h * 0.58, 0.3, '#6a777d');
    }
    rect(x - w * 0.5 - h * 0.48, y - d * 0.5, w + h * 0.48, d + h * 0.47, '#172f433c');
  }
  function field(x, y, w, d, orchard, near) {
    rect(x, y, w, d, '#b5a88a');
    const n = orchard ? 5 : 3;
    for (let k = 0; k < n; k++) {
      const u = x + (k * w) / n + 1.5,
        span = w / n - 3;
      const soil = pick(orchard ? ['#708060', '#6a805c', '#788766'] : ['#ae9e77', '#9f976f', '#9b9c6c', '#adab83']);
      rect(u, y + 2, span, d - 4, soil);
      for (let l = 1; l < span; l += orchard ? 5 : 3) {
        rect(u + l, y + 3, 0.96, d - 6, '#514c353a');
        if (orchard)
          for (let t = 6; t < d - 5; t += 6) {
            const v = y + t + range(-0.8, 0.8);
            dab(u + l - 1, v + 1, 2.5, 2.8, '#233e326a');
            dab(u + l, v, 2.2, 2.1, pick(['#6f8759', '#627d51', '#8a975c']));
          }
      }
    }
    rect(x - 1, y + d * 0.57, w + 2, 3, '#bfac88');
    if (near) {
      for (let v = y + 7; v < y + d - 7; v += 10) tree(x + 2, v, range(7, 12), 1);
      for (let u = x + 11; u < x + w - 10; u += 9) tree(u, y + 2, range(6, 11), 2);
    }
  }
  function neighbourhood(i, j, near) {
    const x = U(i),
      y = V(j),
      r = Math.hypot(x + 104, y - 25);
    if (r > 1600) return;
    const west = i === -1 && j >= 0 && j < 4,
      south = j === -1 && i >= 0 && i < 4;
    const a = x + (i === 4 ? 49 : 18),
      b = y + (j === 4 ? 48 : 17);
    const w = U(i + 1) - a - (i === -1 ? 51 : 18),
      d = V(j + 1) - b - (j === -1 ? 51 : 17);
    const cx = a + w * 0.5,
      cy = b + d * 0.5;
    const mode = west
      ? ['court', 'estate', 'estate', 'farm'][j]
      : south
        ? ['depot', 'estate', 'depot', 'court'][i]
        : i === 4 && j >= 0 && j <= 4
          ? 'nursery'
          : j === 4 && i < 2
            ? 'depot'
            : pick(['estate', 'estate', 'court', 'depot', 'farm', 'nursery', 'towers']);
    const tone = pick(masonry);
    rect(a - 7, b - 7, w + 14, d + 14, pick(['#8e9b75', '#859b76', '#9ba477']));
    for (let patch = 0; patch < 50; patch++)
      dab(range(a, a + w), range(b, b + d), range(4, 18), range(3, 11), pick(['#3a583422', '#d9b38b30', '#365b552a']));
    if (mode === 'farm' || mode === 'nursery') {
      field(a, b, w, d, mode === 'nursery', near);
    } else {
      lane(a, b, 5, d);
      lane(a + w - 5, b, 5, d);
      lane(a, b, w, 5);
      lane(a, b + d - 5, w, 5);
      if (mode === 'depot') {
        rect(a + 7, b + 7, w - 14, d - 14, '#aca99c');
        lane(cx - 3, b, 7, d);
        for (const side of [-1, 1]) {
          const n = rand() < 0.54 ? 3 : 4;
          const u = cx + w * 0.23 * side;
          for (let k = 0; k < n; k++) {
            const v = b + 18 + ((k + 0.5) * (d - 36)) / n;
            workshop(u, v, range(0.29, 0.365) * w, (d - 36) / n - 9, range(5.1, 10), pick(roofs), near);
          }
        }
        parked(a + 10, b + 8, near ? 12 : 28, near);
        if (south) lane(cx - 3, b + d, 7, 33);
      } else if (mode === 'court') {
        const h = Math.floor(range(3, 7));
        block(cx, b + d * 0.81, w * 0.75, 21, h, tone);
        block(a + w * 0.19, cy, 20, d * 0.48, h + 1, tone);
        block(a + w * 0.66, b + d * 0.23, w * 0.49, 21, h - 1, tone);
        block(a + w * 0.81, b + d * 0.59, 21, d * 0.28, h, tone);
        rect(a + w * 0.29, b + d * 0.34, w * 0.45, d * 0.36, '#c8bdab');
        dab(cx, cy, 22, 22, '#8f9e72');
        dab(cx, cy, 11, 11, '#bdc1ae');
        if (west) lane(cx + 21, cy - 4, w * 0.5 + 13, 7);
        parked(a + 12, b + 9, near ? 17 : 30, near);
        if (near)
          for (let k = 0; k < 25; k++) {
            const theta = (tau * k) / 25;
            tree(cx + 32 * Math.cos(theta), cy + 30 * Math.sin(theta), range(5.5, 11), k % 4);
          }
      } else if (mode === 'estate') {
        const n = west ? 4 : Math.floor(range(3, 5));
        const h = near ? Math.floor(range(6, 10)) : Math.floor(range(6, 16));
        const spine = cx + range(-17, 17);
        lane(spine - 3, b, 6, d);
        for (let k = 0; k < n; k++) {
          const v = b + 16 + ((k + 0.5) * (d - 32)) / n;
          lane(a, v - 16, w, 4);
          for (const side of [-1, 1]) {
            const u = side < 0 ? (a + spine) / 2 : (spine + a + w) / 2;
            const len = Math.abs(spine - (side < 0 ? a : a + w)) * range(0.61, 0.82);
            const levels = h + (k % 3 === 0 ? 1 : 0);
            block(u, v, len, 17, levels, tone);
            const green = v + 12;
            for (let t = u - len / 2; t < u + len / 2; t += 6.8) {
              dab(t, green, 4, 3.2, '#516948c4');
              if (near) tree(t, green, range(5, 8.7), Math.floor(rand() * 4));
            }
            if (near)
              for (let l = -1; l <= 1; l++) {
                const t = u + l * len * 0.31;
                piece(t, v - 8, levels * 1.54, 4.1, levels * 3.08, 3.4, '#98968b');
                piece(t, v + 3, levels * 3.15 + 1.1, 6, 1.7, 5, '#898e87');
              }
          }
        }
        if (west) lane(a + w - 4, b + 14, 37, 6);
        if (south) lane(spine - 3, b + d, 6, 33);
        parked(a + 11, b + 8, near ? 12 : 30, near);
      } else {
        const h = Math.floor(range(9, 19));
        const wings = rand() < 0.5 ? 1 : -1;
        for (let k = 0; k < 4; k++) {
          const u = cx + w * (k % 2 ? -0.26 : 0.26) + range(-7, 7),
            v = cy + d * (k < 2 ? 0.24 : -0.24) + range(-6, 6);
          block(u, v, range(26, 43), range(21, 28), Math.floor(h * range(0.58, 1.15)), tone);
        }
        block(cx + w * 0.28 * wings, cy, w * 0.31, 22, 3, pick(masonry));
        rect(cx - w * 0.16, cy - d * 0.36, w * 0.32, d * 0.72, '#adae9d');
        for (let k = 0; k < 6; k++) {
          dab(cx + range(-15, 12), cy + range(-18, 24), 15, 11, '#728962');
          if (near) tree(cx + range(-15, 12), cy + range(-18, 24), range(9, 14), k % 5);
        }
      }
    }
    for (let k = 0; k < 11; k++) {
      const u = range(a + 6, a + w - 6),
        v = k % 2 ? b - 7 : b + d + 7;
      for (let n = 0; n < 12; n++) {
        const l = u + range(-9, 9),
          m = v + range(-4, 4);
        dab(l, m, range(2, 6), range(3, 6), pick(['#405c468c', '#516f5380', '#617b5378']));
      }
      if (near || (r < 1150 && rand() < 0.21)) {
        const species = Math.floor(rand() * 5);
        for (let n = -1; n <= 1; n++) tree(u + n * 5, v, range(6, 14), species);
      }
    }
  }
  // Prioritise the first ring of neighbourhoods for detailed vegetation.
  for (const near of [true, false])
    for (let i = -5; i < 9; i++)
      for (let j = -5; j < 9; j++) {
        if (i >= 0 && i < 4 && j >= 0 && j < 4) continue;
        if (near === (i >= -1 && i <= 4 && j >= -1 && j <= 4)) neighbourhood(i, j, near);
      }
  // Lamps and small wayfinding panels on the outer sidewalks.
  for (let side = 0; side < 4; side++) {
    for (let t = 36; t < 924; t += 38) {
      const u = side === 0 ? U(0) - 20 : side === 1 ? U(4) + 17 : U(0) + t;
      const v = side === 2 ? V(0) - 21 : side === 3 ? V(4) + 17 : V(0) + t;
      piece(u, v, 3.72, 0.18, 7.44, 0.18, '#4f5d5e');
      piece(u, v, 7.45, 1.36, 0.19, 0.49, '#c6ccce', side < 2 ? 0 : Math.PI / 2);
      if (t % 190 === 36) piece(u, v, 4.91, 2.64, 1.18, 0.11, '#486b86', side < 2 ? 0 : Math.PI / 2);
    }
  }
  // Continue the through roads and their medians past the old map corners.
  function road(pos, vertical, width, start, end) {
    const strip = (w, c) =>
      vertical ? rect(pos - w / 2, start, w, end - start, c) : rect(start, pos - w / 2, end - start, w, c);
    strip(width + 7, '#bbbcb1');
    strip(width, '#7c8586');
    strip(0.76, '#c7c7b4');
  }
  for (let i = -5; i <= 9; i++) {
    if (i === 0 || i === 4) continue;
    for (const vertical of [true, false]) {
      const v = vertical ? U(i) : V(i);
      if (i > 0 && i < 4) {
        road(v, vertical, 9, -1800, vertical ? V(0) : U(0));
        road(v, vertical, 9, vertical ? V(4) : U(4), 2050);
      } else road(v, vertical, 11, -1800, 2050);
    }
  }
  road(U(0), true, 26, -2100, 2200);
  road(U(4), true, 19, -2100, 2200);
  road(V(0), false, 28, -2100, 2200);
  road(V(4), false, 20, -2100, 2200);
  const air = p.createRadialGradient(0, 0, 630, 0, 0, radius * 0.94);
  air.addColorStop(0, '#b7c4c100');
  air.addColorStop(0.55, '#becac688');
  air.addColorStop(1, '#cbd6d6');
  rect(-3700, -3700, 7400, 7400, air);
  g.save();
  g.rotate(angle);
  g.beginPath();
  g.rect(-1700, -1700, 3400, 3400);
  g.rect(-482, -345, 1009, 976);
  g.clip('evenodd');
  g.rotate(-angle);
  g.scale(1, -1);
  g.drawImage(land, -radius, -radius, 2 * radius, 2 * radius);
  g.restore();
  // A real horizontal annulus with shared world UVs prevents coplanar
  // overlap with the detailed map, including in the Blender export.
  const ground = [],
    groundUV = [],
    faces = [];
  for (const edge of [768, radius, 5000]) {
    const tEdge = Math.min(edge, radius - 2) / (2 * radius);
    for (const [s, t] of [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ]) {
      ground.push(s * edge, 0, -t * edge);
      groundUV.push(0.5 + s * tEdge, 0.5 + t * tEdge);
    }
  }
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4;
    faces.push(i, i + 4, j + 4, i, j + 4, j, i + 4, i + 8, j + 8, i + 4, j + 8, j + 4);
  }
  const site = surface(land);
  mesh('校外远景 · 平原', geom(ground, groundUV, faces), new T.MeshBasicMaterial({ map: site }));

  const facade = canvas(512, 256),
    f = facade.getContext('2d');
  f.fillStyle = '#f8f6f2';
  f.fillRect(0, 0, 512, 256);
  for (let j = 0; j < 4; j++)
    for (let i = 0; i < 8; i++) {
      const x = i * 64,
        y = j * 64;
      f.fillStyle = i % 4 === 0 ? '#c3c4c1' : '#eae9e6';
      f.fillRect(x, y, 64, 64);
      f.fillStyle = pick(['#93a5ab', '#a2acae', '#b9bebd', '#97a3a5']);
      f.fillRect(x + 9, y + 8, 46, 33);
      f.fillStyle = '#788992';
      f.fillRect(x + 9, y + 8, 46, 4);
      f.fillStyle = '#f0eeeb';
      f.fillRect(x + 37, y + 8, 3, 33);
      f.fillStyle = '#c7c7c1';
      f.fillRect(x, y + 41, 64, 6);
      if (i % 4 < 2) {
        f.fillStyle = '#a8afae';
        f.fillRect(x, y + 49, 64, 9);
        f.fillStyle = '#ffffff';
        f.fillRect(x, y + 58, 64, 5);
      }
    }
  const windows = surface(facade);
  windows.wrapS = windows.wrapT = T.RepeatWrapping;
  mesh(
    '校外远景 · 居住街坊',
    geom(facets, facadeUV, triangles, colors),
    new T.MeshLambertMaterial({ map: windows, vertexColors: true }),
  );

  // Each stand uses a fully rounded crown. Sparse gaps in the leaf texture
  // break the outline without crossed impostor cards or camera-facing code.
  const crown = canvas(256, 256),
    q = crown.getContext('2d');
  q.fillStyle = '#dfe0d9';
  q.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 2100; i++) {
    const x = rand() * 256,
      y = rand() * 256,
      r = range(1, 6);
    q.fillStyle = pick(['#4f534762', '#81857380', '#ffffffa0', '#f4ffde69']);
    q.beginPath();
    q.arc(x, y, r, 0, tau);
    q.fill();
  }
  q.globalCompositeOperation = 'destination-out';
  q.fillStyle = '#000';
  for (let i = 0; i < 580; i++) {
    q.beginPath();
    q.arc(rand() * 256, rand() * 256, range(0.9, 3.3), 0, tau);
    q.fill();
  }
  q.globalCompositeOperation = 'source-over';
  q.fillStyle = '#e1e1db';
  q.fillRect(23, 227, 6, 7);
  const leaf = surface(crown);
  leaf.wrapS = leaf.wrapT = T.RepeatWrapping;
  const foliage = new T.MeshBasicMaterial({
    map: leaf,
    vertexColors: true,
    alphaTest: 0.4,
    side: T.DoubleSide,
  });
  const palette = ['#779065', '#739474', '#7e985f', '#6e926e', '#97a96e'];
  const transform = new T.Object3D();
  stands.forEach((trees, species) => {
    if (!trees.length) return;
    const pts = [],
      uv = [],
      idx = [],
      tint = [];
    const point = (x, y, z, u, v, rgb) => {
      pts.push(x, y, z);
      uv.push(u, v);
      tint.push(...rgb);
      return pts.length / 3 - 1;
    };
    const bark = new T.Color('#6c6455').toArray();
    for (let i = 0; i < 4; i++) {
      const a = (i * tau) / 4;
      for (const y of [0, 0.46]) point(0.045 * Math.cos(a), y, 0.045 * Math.sin(a), 0.1, 0.1, bark);
      const n = 2 * i,
        k = (2 * i + 2) % 8;
      idx.push(n, n + 1, k, k, n + 1, k + 1);
    }
    const leafColor = new T.Color(palette[species]);
    const bottom = point(0, 0.18, 0, 0.5, 0, leafColor.clone().multiplyScalar(0.42).toArray());
    const top = point(0.06, 1, 0.04, 0.5, 1, leafColor.clone().multiplyScalar(1.42).toArray());
    const segments = 9;
    for (let layer = 0; layer < 3; layer++) {
      const ring = pts.length / 3;
      for (let i = 0; i <= segments; i++) {
        const a = ((i % segments) * tau) / segments + layer * 0.18;
        const t = species * 19 + (i % segments) * 11 + layer;
        const r = [0.7, 1, 0.66][layer] * (1 + 0.148 * Math.sin(t * 2.4));
        const y = [0.32, 0.56, 0.816][layer] + 0.057 * Math.sin(t * 5.7);
        const tone = leafColor.clone().multiplyScalar((0.21 + 1.22 * y) * (0.97 + 0.15 * Math.cos(t)));
        point(r * Math.cos(a), y, -r * Math.sin(a), (2 * i) / segments, y, tone.toArray());
        if (i === segments) continue;
        const n = ring + i,
          l = n - segments - 1;
        if (layer === 0) idx.push(bottom, n + 1, n);
        else idx.push(l, l + 1, n + 1, l, n + 1, n);
        if (layer === 2) idx.push(n, n + 1, top);
      }
    }
    const woods = new T.InstancedMesh(geom(pts, uv, idx, tint), foliage, trees.length);
    woods.name = 'Shahe · 校外林带 ' + (species + 1);
    trees.forEach(([x, z, w, h, d, yaw], i) => {
      transform.position.set(x, 0, z);
      transform.scale.set(w, h, d);
      transform.rotation.y = yaw;
      transform.updateMatrix();
      woods.setMatrixAt(i, transform.matrix);
    });
    scene.add(woods);
  });
}
