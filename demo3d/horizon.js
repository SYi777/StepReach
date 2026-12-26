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
  const radius = 2520,
    size = 2304,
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
  const U = (i) => -466 + i * 245.125,
    V = (j) => -328 + j * 236.5;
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
    box(x, z, h, w + 1, 0.9, d + 1, '#b8b9af');
    box(x, z, h + 1.31, w * 0.21, 1.93, d * 0.41, '#a5aaa6');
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
    if (count >= 2460) return;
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
      for (let row = 0; row < 3; row++) {
        if (row > 0 && rand() < 0.23) continue;
        const off = 24 + row * 11 + range(-2, 2),
          along = t + row * 4 + range(-2, 2);
        if (Math.abs(along - Math.round(along / pitch) * pitch) < 13) continue;
        const u = side === 0 ? U(0) - off : side === 1 ? U(4) + off : U(0) + along;
        const v = side === 2 ? V(0) - off : side === 3 ? V(4) + off : V(0) + along;
        tree(u, v, range(6.5, 11.7) + row * 1.6, row === 0 ? 1 : Math.floor(rand() * 5));
      }
    }
  }
  // Scatter independent neighbourhoods instead of a continuous wall of
  // towers. The first band is low; taller clusters are set further back.
  for (let i = -5; i < 9; i++)
    for (let j = -5; j < 9; j++) {
      if (i >= 0 && i < 4 && j >= 0 && j < 4) continue;
      const x = U(i),
        y = V(j),
        r = Math.hypot(x + 101, y - 35);
      if (r > 1580) continue;
      const near = i >= -1 && i <= 4 && j >= -1 && j <= 4;
      const built = rand() < (near ? 0.54 : 0.74);
      const margin = near ? 56 : 21;
      const a = x + margin,
        b = y + margin,
        w = 245 - 2 * margin,
        d = 236 - 2 * margin;
      if (built) {
        rect(a - 8, b - 8, w + 16, d + 16, '#a9ad9d');
        rect(a - 3, b - 3, w + 6, d + 6, '#919f82');
        const stories = Math.floor(near ? range(3, 7) : range(5, 18));
        const tone = pick(masonry);
        for (let row = 0; row < 3; row++) {
          const v = b + ((row + 0.52) * d) / 3;
          const full = rand() < 0.31;
          rect(a, v - 18, w, 4, '#bdc0b2');
          for (let col = 0; col < (full ? 1 : 2); col++) {
            const u = a + (full ? 0.5 : 0.26 + col * 0.48) * w + range(-4, 4);
            block(
              u,
              v,
              w * (full ? 0.57 : range(0.24, 0.36)),
              range(13, 22),
              Math.max(3, stories + Math.floor(range(-2, 2))),
              tone,
            );
          }
        }
      }
      // Broken hedgerows, ponds of canopy colour and clusters of taller trees.
      for (let k = 0; k < 9; k++) {
        const u = built ? a + range(0, w) : x + range(23, 215);
        const v = built ? (k % 2 ? b - 8 : b + d + 8) : y + range(23, 204);
        for (let n = 0; n < 16; n++) {
          const l = u + range(-18, 18),
            m = v + range(-9, 9);
          dab(l, m, range(3, 9), range(4, 10), pick(['#42705b8a', '#45665280', '#68856378']));
        }
        if (r < 1170 && k % 2 === 0 && rand() < 0.74) {
          const species = Math.floor(rand() * 5);
          for (let n = -2; n <= 2; n++) tree(u + n * 6, v + range(-5, 5), range(7.5, 17), species);
        }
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
