/* Static, illustrative site furniture. Local (u,h,d) in an architectural frame
 * is east, height and SOUTH; campusFrame's origin is specified in east/north.
 * No fixtures change walkable edges or the simulated delivery entrances. */
function campusGrounds(T, scene, model, boxes, g, campusFrame, frame, rand) {
  const sides = [-1, 1],
    steel = '#3e555a',
    white = '#f5f4df',
    blue = '#245699';
  const wires = [],
    wireColors = [],
    braces = [];
  function strand(f, a, b, tint) {
    wires.push(...f.xyz(...a), ...f.xyz(...b));
    const c = new T.Color(tint);
    wireColors.push(c.r, c.g, c.b, c.r, c.g, c.b);
  }
  // Sloping truss members share a separate instanced draw. Horizontal and
  // vertical components use the campus-wide architectural box batch.
  function bar(f, a, b, width, color) {
    braces.push([new T.Vector3(...f.xyz(...a)), new T.Vector3(...f.xyz(...b)), width, color]);
  }
  function meshGrid(f, point, n, m, color) {
    for (let i = 0; i <= n; i++) strand(f, point(i / n, 0), point(i / n, 1), color);
    for (let i = 0; i <= m; i++) strand(f, point(0, i / m), point(1, i / m), color);
  }

  // Keep these transforms and the goal lines at +/-47 m in sync with the
  // painted track and courts in campus.js. The athletic field is off-axis
  // relative to the newer buildings and the outer campus grid.
  const pitch = frame(-294.25, 170.53, 0.31);
  // Tall green ball stops, inside the running lanes. The angled returns
  // leave both corner flags and the access from the straight unobstructed.
  // References: BV1bh411o7Rz at 3543/3754 s and BV1G5411Q7oN at 1015 s.
  const green = '#1d674c';
  function ballStop(x, d, dx, dz, bays) {
    const point = (u, h) => [x + dx * u, h, d + dz * u];
    for (let k = 0; k <= bays; k++) {
      const [u, , v] = point(k / bays, 0);
      pitch.box(u, 3.09, v, 0.118, 6.18, 0.118, green);
      pitch.box(u, 0.2, v, 0.245, 0.4, 0.245, '#687a73');
      pitch.box(u, 6.2, v, 0.158, 0.067, 0.158, '#95afa0');
    }
    for (const h of [0.14, 2.11, 4.1, 6.1]) bar(pitch, point(0, h), point(1, h), 0.073, green);
    // Support wires also survive the mesh-only offline export.
    for (let i = 1; i < bays * 4; i++)
      if (i % 4) bar(pitch, point(i / (bays * 4), 0.14), point(i / (bays * 4), 6.1), 0.019, green);
    for (let i = 1; i < 12; i++)
      if (i % 4) {
        const h = 0.14 + (5.96 * i) / 12;
        bar(pitch, point(0, h), point(1, h), 0.019, green);
      }
    for (const s of sides) {
      const start = s < 0 ? 0 : 1;
      bar(pitch, point(start, 2.1), point(start - s / bays, 0.16), 0.055, green);
    }
    meshGrid(pitch, (u, v) => point(u, 0.14 + 5.96 * v), Math.ceil(Math.hypot(dx, dz) / 0.19), 31, '#205e45');
  }
  for (const s of sides) {
    const front = 47 * s;
    ballStop(-12, 52.5 * s, 24, 0, 8);
    for (const end of sides) ballStop(12.14 * end, 52.49 * s, 5.85 * end, -2.25 * s, 2);
    ballStop(28.05 * s, -27.6, 0, 55.2, 18);
    pitch.box(0, 2.505, front, 7.56, 0.13, 0.13, white);
    pitch.box(0, 0.07, front + 2 * s, 7.46, 0.09, 0.09, white);
    for (const x of [-3.72, 3.72]) {
      pitch.box(x, 1.23, front, 0.12, 2.46, 0.12, white);
      pitch.box(x, 0.07, front + s, 0.1, 0.1, 2, white);
      pitch.box(x, 0.098, front, 0.17, 0.195, 0.17, '#dbe2da');
      bar(pitch, [x, 2.44, front], [x, 2.44, front + 0.9 * s], 0.08, white);
      bar(pitch, [x, 2.44, front + 0.9 * s], [x, 0.07, front + 2 * s], 0.07, white);
      meshGrid(pitch, (u, v) => [x, 2.44 * v, front + s * u * (2 - 1.1 * v)], 10, 15, white);
    }
    bar(pitch, [-3.72, 2.44, front + 0.9 * s], [3.72, 2.44, front + 0.9 * s], 0.061, white);
    // Coarser structural cords remain visible when line primitives are
    // omitted by a mesh-only export of the finer net.
    for (let k = -6; k <= 6; k++) {
      const x = k * 0.53;
      bar(pitch, [x, 2.44, front + 0.9 * s], [x, 0.07, front + 2 * s], 0.014, white);
    }
    for (let i = 1; i < 6; i++) {
      const h = 0.07 + (2.37 * i) / 6,
        d = front + s * (2 - (1.1 * i) / 6);
      bar(pitch, [-3.72, h, d], [3.72, h, d], 0.014, white);
    }
    meshGrid(pitch, (u, v) => [7.44 * u - 3.72, 2.44 * v, front + s * (2 - 1.1 * v)], 46, 15, white);
    meshGrid(pitch, (u, v) => [7.44 * u - 3.72, 2.44, front + s * 0.9 * v], 46, 6, white);
    for (const x of [-26, 26]) {
      pitch.box(x, 0.79, front, 0.05, 1.58, 0.05, white);
      pitch.box(x + 0.17, 1.42, front, 0.34, 0.28, 0.025, '#ed7338');
    }
  }
  // Four corner floodlight towers behind the bends of the blue running track.
  for (const x of [-32, 32])
    for (const d of [-70, 70]) {
      const [east, , z] = pitch.xyz(x, 0, d);
      const f = frame(east, -z, 0.31 + Math.atan2(-x, -d));
      f.box(0, 0.4, 0, 1.12, 0.8, 1.12, '#929591');
      f.box(0, 8.5, 0, 0.35, 17, 0.35, '#81919a');
      f.box(0, 17.2, 0, 4.3, 2, 0.26, steel);
      f.box(0, 16.1, -0.25, 4.6, 0.13, 1.04, steel);
      for (const end of sides) {
        bar(f, [0, 14.65, 0], [end * 1.94, 16.1, -0.16], 0.096, steel);
        f.box(end * 1.81, 17.14, -0.22, 0.097, 2.1, 0.116, steel);
        f.box(end * 0.247, 8.58, -0.22, 0.053, 14.97, 0.053, steel);
      }
      for (let k = 0; k < 40; k++) f.box(0, 1.41 + 0.366 * k, -0.236, 0.525, 0.035, 0.044, '#738181');
      for (let i = -2; i <= 2; i++)
        for (const y of [16.77, 17.62]) {
          f.box(i * 0.81, y, 0.2, 0.74, 0.76, 0.26, '#7e8b92');
          f.box(i * 0.81, y, 0.35, 0.64, 0.64, 0.07, '#fff6d0');
        }
    }
  // Stepped bleachers on the east straight. Leave breaks for the stairs.
  for (let k = 0; k < 6; k++) {
    const d = (k - 2.5) * 13.8;
    for (let row = 0; row < 4; row++) {
      const x = 38.88 + row * 0.74,
        h = 0.22 + row * 0.35;
      pitch.box(x, h / 2, d, 0.75, h, 12.5, '#b4afa3');
      pitch.box(x - 0.33, h, d, 0.08, 0.04, 12.5, '#ebe3d3');
      if (k < 5) {
        pitch.box(x - 0.185, h / 2 - 0.08, d + 6.9, 0.37, h - 0.16, 1.3, '#afa998');
        pitch.box(x + 0.185, h / 2, d + 6.9, 0.37, h, 1.3, '#cdc5b6');
      }
      for (let seat = 0; seat < 22; seat++) {
        const z = d + (seat - 10.5) * 0.545;
        const color = seat === 10 || seat === 11 ? '#ede5ca' : [blue, '#4986b7', '#3485ac'][k % 3];
        pitch.box(x, h + 0.19, z, 0.41, 0.29, 0.48, color);
        pitch.box(x + 0.19, h + 0.5, z, 0.09, 0.45, 0.48, color);
      }
    }
    pitch.box(41.48, 2.29, d, 0.07, 0.07, 12.56, steel);
    for (let j = -2; j <= 2; j++) pitch.box(41.48, 1.15, d + 3.1 * j, 0.075, 2.3, 0.075, steel);
  }
  for (const x of [-4, 4]) pitch.box(x, 2.45, -87, 0.29, 4.9, 0.29, steel);
  pitch.box(0, 5.2, -87, 11.6, 3.36, 0.42, '#2f414c');
  pitch.sign(0, 5.2, -86.77, 11.35, 3.18, '北京邮电大学', '#f5edcf', '#153662');

  // Blue cantilever supports and paired light banks along the court
  // boundaries (BV1zJ411y7ch, 175 s). The paired rims face inwards.
  function basketball(court, s) {
    const paint = '#206cb3',
      edge = '#1a4f89';
    court.box(14.35 * s, 0.23, 0, 1.35, 0.46, 1.04, edge);
    court.box(14.35 * s, 0.48, 0, 1.4, 0.083, 1.07, paint);
    court.box(14.3 * s, 1.57, 0, 0.219, 3.14, 0.29, paint);
    court.box(14.16 * s, 1.19, 0, 0.39, 1.82, 0.51, blue);
    court.box(13.94 * s, 1.22, 0, 0.068, 1.73, 0.422, paint);
    court.box(13.09 * s, 3.34, 0, 2.47, 0.164, 0.213, paint);
    for (const z of [-0.18, 0.18]) {
      bar(court, [14.3 * s, 1.94, z], [12.43 * s, 3.34, z], 0.092, paint);
      bar(court, [14.85 * s, 0.51, z], [14.3 * s, 2.47, z], 0.087, edge);
      bar(court, [12.78 * s, 3.34, z], [11.96 * s, 3.88, z * 3.75], 0.059, edge);
    }
    court.box(11.87 * s, 3.45, 0, 0.11, 1.1, 1.8, white);
    for (const y of [2.91, 3.99]) court.box(11.86 * s, y, 0, 0.142, 0.069, 1.83, edge);
    for (const z of [-0.89, 0.89]) court.box(11.86 * s, 3.45, z, 0.142, 1.09, 0.059, edge);
    court.box(11.8 * s, 3.28, 0, 0.04, 0.5, 0.67, '#dd572b');
    court.box(11.77 * s, 3.28, 0, 0.03, 0.39, 0.55, white);
    court.box(11.69 * s, 3.05, 0, 0.22, 0.06, 0.08, '#c94b29');
    const rim = (i, r, h) => [11.39 * s + r * Math.cos((i * Math.PI) / 6), h, r * Math.sin((i * Math.PI) / 6)];
    for (let i = 0; i < 12; i++) {
      bar(court, rim(i, 0.23, 3.05), rim(i + 1, 0.23, 3.05), 0.033, '#c94b29');
      strand(court, rim(i, 0.23, 3.05), rim(i + 2, 0.15, 2.66), white);
      strand(court, rim(i, 0.23, 3.05), rim(i - 2, 0.15, 2.66), white);
    }
  }
  function lightBank(court, x, z) {
    const [east, , south] = court.xyz(x, 0, z);
    const [tx, , tz] = court.xyz(0, 0, 0);
    const mast = frame(east, -south, Math.atan2(tx - east, tz - south));
    mast.box(0, 0.26, 0, 0.58, 0.52, 0.58, '#91948e');
    mast.box(0, 3.06, 0, 0.204, 5.81, 0.204, '#667882');
    mast.box(0, 8.65, 0, 0.145, 6.23, 0.145, '#869398');
    mast.box(0, 1.23, -0.164, 0.31, 0.69, 0.16, steel);
    for (const end of sides) bar(mast, [0, 10.17, 0], [end * 1.04, 11.2, 0], 0.072, steel);
    for (const y of [11.2, 11.87]) {
      mast.box(0, y, 0, 2.58, 0.114, 0.15, steel);
      for (let k = 0; k < 4; k++) {
        const u = (k - 1.5) * 0.629;
        mast.box(u, y, 0.193, 0.536, 0.53, 0.253, '#495a61');
        mast.box(u, y - 0.037, 0.338, 0.453, 0.427, 0.048, '#fbf6df');
        mast.box(u, y + 0.238, 0.345, 0.567, 0.038, 0.208, '#849095');
      }
    }
  }
  // Separate paint from the terrain raster. At eye level a painted 64 mm
  // line needs to remain sharp while the 1.5 km ground texture is magnified.
  const courtTexture = document.createElement('canvas');
  courtTexture.width = 1536;
  courtTexture.height = 960;
  const paint = courtTexture.getContext('2d');
  paint.fillStyle = '#508fa0';
  paint.fillRect(0, 0, 1536, 960);
  let state = 78609;
  for (let i = 0; i < 57000; i++) {
    const rand = () => (state = (Math.imul(1664525, state) + 1013904223) >>> 0) / 4294967296;
    paint.fillStyle = i % 2 ? '#20353c22' : '#ffffff21';
    paint.fillRect(rand() * 1536, rand() * 960, rand() * 3, rand() * 3);
  }
  paint.translate(768, 480);
  paint.scale(1536 / 28, 960 / 18);
  paint.strokeStyle = '#f1f0d9';
  paint.lineWidth = 0.071;
  paint.strokeRect(-13, -8, 26, 16);
  paint.strokeRect(-13, -8, 13, 16);
  paint.beginPath();
  paint.arc(0, 0, 1.83, 0, Math.PI * 2);
  paint.stroke();
  for (const s of sides) {
    paint.fillStyle = '#154e7bb8';
    paint.fillRect(7.8 * s, -2.45, 5.2 * s, 4.9);
    paint.strokeRect(7.8 * s, -2.45, 5.2 * s, 4.9);
    paint.beginPath();
    paint.arc(7.8 * s, 0, 1.8, 0, Math.PI * 2);
    paint.stroke();
    paint.beginPath();
    paint.arc(11.43 * s, 0, 6.75, s === 1 ? Math.PI / 2 : -Math.PI / 2, s === 1 ? 1.5 * Math.PI : Math.PI / 2);
    paint.stroke();
  }
  const floorTex = new T.CanvasTexture(courtTexture);
  floorTex.colorSpace = T.SRGBColorSpace;
  floorTex.anisotropy = 8;
  const slab = new T.PlaneGeometry(28, 18);
  slab.rotateX(-Math.PI / 2);
  const coated = new T.MeshStandardMaterial({ map: floorTex, roughness: 0.77 });
  const playingArea = new T.InstancedMesh(slab, coated, 6);
  playingArea.name = '运动场 · 篮球场面漆';
  playingArea.receiveShadow = true;
  scene.add(playingArea);
  for (let j = 0; j < 6; j++) {
    const x = -212 - j * 7.4,
      y = 106 + j * 24;
    const court = frame(x, y, 0.307);
    const m = new T.Matrix4().makeRotationY(0.307);
    m.setPosition(x, 0.023, -y);
    playingArea.setMatrixAt(j, m);
    g.save();
    g.translate(x, y);
    g.rotate(0.307);
    g.lineWidth = 0.27;
    g.strokeStyle = '#fffae5';
    for (const s of sides) {
      g.fillStyle = '#2864808c';
      g.fillRect(7.8 * s, -2.45, 5.2 * s, 4.9);
      g.strokeRect(7.8 * s, -2.45, 5.2 * s, 4.9);
      g.beginPath();
      g.arc(7.8 * s, 0, 1.8, 0, Math.PI * 2);
      g.stroke();
      g.beginPath();
      g.arc(11.43 * s, 0, 6.75, s === 1 ? Math.PI / 2 : -Math.PI / 2, s === 1 ? 1.5 * Math.PI : Math.PI / 2);
      g.stroke();
      basketball(court, s);
      if (j % 2 === 0) lightBank(court, s * 15.49, -9.83);
    }
    g.restore();
  }
  // The seven blue courts south of the track use the campus grid and
  // have their baselines at v=125 and 151, perpendicular to the east row.
  for (let i = 0; i < 7; i++) {
    const court = campusFrame(-251.5 + i * 14.8, 138, Math.PI / 2);
    for (const s of sides) {
      basketball(court, s);
      if (i === 1 || i === 5) lightBank(court, s * 15.69, i === 1 ? 7.32 : -7.32);
    }
  }
  // Six courts share long perimeter fencing. Align the sides with the line
  // through their centres and leave pedestrian gates between adjacent courts.
  const fence = frame(-230.5, 166, Math.atan2(7.4, 24));
  function panel(x, z, dx, dz) {
    const length = Math.hypot(dx, dz),
      n = Math.ceil(length / 3.1);
    for (let i = 0; i <= n; i++)
      fence.box(x + (dx * i) / n, 1.77, z + (dz * i) / n, 0.096, 3.54, 0.096, '#275249');
    for (const h of [0.17, 1.77, 3.46])
      fence.box(x + dx / 2, h, z + dz / 2, Math.abs(dx) || 0.075, 0.075, Math.abs(dz) || 0.075, '#28564c');
    meshGrid(
      fence,
      (u, v) => [x + dx * u, 0.17 + 3.29 * v, z + dz * u],
      Math.ceil(length / 0.32),
      11,
      '#163d38',
    );
  }
  for (const s of sides) {
    panel(-16.35, s * 74.2, 32.7, 0);
    for (let i = 0; i < 6; i++) panel(s * 16.35, -74.2 + 25.06 * i, 0, 23.1);
  }

  // Site yards are confined to the interiors of the north construction groups.
  // Crane orientation, temporary materials and equipment are illustrative.
  function yard(u, v, yaw, h) {
    const f = campusFrame(u, v),
      t = campusFrame(u, v, yaw);
    const yellow = '#e79d20',
      dark = '#ac6219',
      orange = '#c85125',
      pale = '#ffcd4a';
    f.box(0, 0.024, 0, 33.5, 0.046, 11.8, '#b49c78');
    f.box(0, 0.37, 0, 5, 0.74, 5, '#92918e');
    for (const s of sides) {
      // Banded steel sections, stacked precast slabs and temporary hoarding.
      for (let layer = 0; layer < 4; layer++) {
        f.box(9 * s, 0.23 + layer * 0.4, 2.6, 6.4, 0.3, 2, '#b9b7ab');
        for (const a of [-2, 2]) f.box(9 * s + a, 0.42 + layer * 0.4, 2.6, 0.2, 0.08, 2.1, '#8c7151');
      }
      for (let j = 0; j < 9; j++) f.box(9 * s, 0.24, -0.25 - j * 0.16, 8, 0.35, 0.135, '#88583d');
      for (const a of [-2, 2]) f.box(9 * s + a, 0.43, -0.9, 0.12, 0.07, 1.56, steel);

      f.box(16.39 * s, 1, 0, 0.12, 1.98, 11.4, '#407da2');
    }
    for (let j = -4; j <= 4; j++) {
      f.box(j * 3.56, 1, 5.67, 3.54, 1.98, 0.09, '#407da2');
      f.box(j * 3.56 + 1.77, 1.06, 5.67, 0.105, 2.12, 0.16, white);
    }
    for (let i = 0; i < 5; i++) {
      const x = -12 + 6 * i;
      f.box(x, 0.36, -4.86, 3.6, 0.72, 0.46, '#bf5d31');
      for (const a of [-1, 0, 1]) f.box(x + a, 0.39, -4.86, 0.39, 0.67, 0.47, white);
    }
    for (const x of sides) for (const z of sides) t.box(x * 0.86, h / 2, z * 0.86, 0.18, h, 0.18, yellow);
    const levels = Math.ceil(h / 2.8),
      rise = h / levels;
    for (let i = 0; i < levels; i++) {
      const a = i % 2 ? 0.86 : -0.86,
        y = i * rise;
      for (const k of [-0.86, 0.86]) {
        t.box(k, y, 0, 0.13, 0.12, 1.8, dark);
        t.box(0, y, k, 1.8, 0.12, 0.13, dark);
        bar(t, [k, y, a], [k, y + rise, -a], 0.125, pale);
        bar(t, [a, y, k], [-a, y + rise, k], 0.125, pale);
      }
    }
    t.box(0, h, 0, 3.65, 0.68, 3.4, dark);
    t.box(1.7, h + 1.29, 1.51, 2.24, 1.96, 1.36, white);
    t.box(1.74, h + 1.48, 1.51, 2.32, 1.14, 1.39, '#35566a');
    t.box(1.7, h + 2.32, 1.51, 2.54, 0.17, 1.58, yellow);
    for (let j = 0; j < 7; j++) t.box(-14 + j * 0.79, h - 0.42, 0, 0.74, 2.77, 2, '#878988');
    t.box(-7, h + 0.36, 0, 14.7, 0.54, 2.46, yellow);
    const base = h + 2.6,
      tip = h + 10;
    for (const k of [-0.82, 0.82]) {
      t.box(0.28, h + 1.3, k, 0.2, 2.6, 0.2, yellow);
      bar(t, [-1, h, k], [0.2, tip, 0], 0.19, yellow);
      bar(t, [1.4, h, k], [0.2, tip, 0], 0.19, yellow);
      bar(t, [0.2, tip, 0], [-13, h + 0.76, k], 0.085, steel);
      bar(t, [0.2, tip, 0], [43, base, k], 0.081, steel);
      bar(t, [0.2, tip, 0], [19, base, k], 0.078, steel);
    }
    for (let j = 0; j < 20; j++) {
      const a = j * 2.5,
        color = j >= 16 && j % 2 ? orange : yellow;
      t.box(a + 1.25, base + 1.54, 0, 2.51, 0.16, 0.16, color);
      t.box(a, base, 0, 0.1, 0.11, 1.65, dark);
      for (const k of [-0.82, 0.82]) {
        t.box(a + 1.25, base, k, 2.51, 0.17, 0.17, color);
        bar(t, [a, base, k], [a + 1.25, base + 1.54, 0], 0.116, color);
        bar(t, [a + 2.5, base, k], [a + 1.25, base + 1.54, 0], 0.116, color);
      }
    }
    const hook = 27,
      low = 34.4;
    t.box(hook, base - 0.19, 0, 1.74, 0.34, 1.87, dark);
    for (const k of [-0.28, 0.28]) t.box(hook + k, (base + low) / 2, 0, 0.043, base - low, 0.043, steel);
    t.box(hook, low, 0, 0.94, 0.98, 0.52, orange);
    t.box(hook, low - 0.76, 0, 0.14, 0.58, 0.16, steel);
    t.box(hook + 0.15, low - 1.08, 0, 0.46, 0.12, 0.16, steel);
  }
  yard(-37, 509, 0.57, 42);
  yard(105, 513, -0.36, 45);
  yard(385, 397, 2.38, 40);

  const net = new T.BufferGeometry();
  net.setAttribute('position', new T.Float32BufferAttribute(wires, 3));
  net.setAttribute('color', new T.Float32BufferAttribute(wireColors, 3));
  const grid = new T.LineSegments(
    net,
    new T.LineBasicMaterial({
      vertexColors: true,
      transparent: true,
      opacity: 0.29,
      depthWrite: false,
    }),
  );
  grid.name = 'Sports nets and wire fencing';
  scene.add(grid);
  const beams = new T.InstancedMesh(new T.BoxGeometry(), new T.MeshLambertMaterial(), braces.length);
  const up = new T.Vector3(0, 1, 0),
    tmp = new T.Object3D(),
    col = new T.Color();
  braces.forEach(([a, b, w, tint], i) => {
    tmp.position.lerpVectors(a, b, 0.5);
    tmp.scale.set(w, a.distanceTo(b), w);
    tmp.quaternion.setFromUnitVectors(up, b.sub(a).normalize());
    tmp.updateMatrix();
    beams.setMatrixAt(i, tmp.matrix);
    beams.setColorAt(i, col.set(tint));
  });
  beams.castShadow = beams.receiveShadow = true;
  beams.name = 'Site truss and sports equipment';
  scene.add(beams);
}
