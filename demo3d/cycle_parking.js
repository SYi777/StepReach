/* Small painted bicycle bays. Positions are visual approximations in the
 * campusFrame coordinate system, independent of the dispatch graph.
 * Each colourway is one linked, vertex-coloured mesh in both renderers. */
const shaheRackLocations = (() => {
  const halfPi = Math.PI / 2;
  // Bay centre, direction along curb, number of spaces, free slot.
  const racks = [
    [121, -146, halfPi, 8, 5], // student dining, beyond the north landing
    [411, -141, 0, 7, 1], // science, west of the court entrance
    [387, -43, halfPi, 8, 3], // engineering, by the exterior stair
    [458, -112, Math.PI, 6, 4], // engineering south
    [-76.5, 169, halfPi, 7, 2], // Yanbei
    [-21, -117, 0, 6, 1], // Yannan
    [-172, -155, 0.043, 8, 4], // Yanxi, east and west courts
    [-224, -202, Math.PI + 0.043, 6, 3],
  ];
  return racks;
})();
function shaheBikeRacks(T, scene, model, campusFrame, boxes) {
  const racks = shaheRackLocations,
    halfPi = Math.PI / 2;
  const paint = ['#edaf12', '#2483ae', '#37a699'],
    placements = paint.map(() => []);
  const tyre = '#22282c',
    silver = '#bdc5c5',
    steel = '#596268',
    dark = '#31383b';
  const slab = 0.046,
    gap = 0.91;
  let seed = 72551;
  function rnd() {
    return (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  }
  for (const [u, v, a, n, vacant] of racks) {
    const f = campusFrame(u, v, a),
      first = boxes.length,
      w = n * gap + 0.14;
    f.box(0, slab / 2, 0, w, slab, 2.16, '#aba8a0');
    for (const side of [-1, 1]) f.box(0, slab + 0.003, side * 1.012, w - 0.06, 0.006, 0.063, '#f5efda');
    for (let k = 0; k <= n; k++) {
      f.box((k - n / 2) * gap, slab + 0.003, 0, 0.048, 0.006, 2.04, '#f5efda');
      if (k === n || k === vacant) continue;
      const x = (k + 0.5 - n / 2) * gap + (rnd() - 0.5) * 0.105;
      const angle = a + 0.33 + halfPi + (rnd() - 0.5) * 0.245 + (rnd() < 0.08 ? Math.PI : 0);
      const m = new T.Matrix4().makeRotationY(angle);
      m.setPosition(...f.xyz(x, slab, (rnd() - 0.5) * 0.19));
      placements[rnd() < 0.61 ? 0 : rnd() < 0.72 ? 1 : 2].push(m);
    }
    for (let k = first; k < boxes.length; k++) boxes[k][8] = '自行车停放区';
  }
  // A few individual bicycles under the two dining galleries. Their
  // kickstands rest directly on the stone paving, outside the thruway.
  const court = model.buildings.find((b) => b.id === '685054785');
  if (court) {
    const [du, dv] = court.detailOffset;
    for (const [u, v, angle, paint] of [
      [87.36, 181.64, 0.44, 1], [86.82, 182.67, -0.36, 0],
      [96.6, 211.44, 0.98, 1], [76.41, 201.85, 1.42, 0],
    ]) {
      const m = new T.Matrix4().makeRotationY(angle + 0.33);
      m.setPosition(...campusFrame(u + du, v + dv).xyz(0, 0.114, 0));
      placements[paint].push(m);
    }
  }
  function bike(colour) {
    const vertices = [],
      colours = [],
      faces = [];
    const V = (...v) => new T.Vector3(...v);
    function vertex(p, c) {
      vertices.push(p.x, p.y, p.z);
      colours.push(c.r, c.g, c.b);
    }
    function join(a, b, n) {
      for (let i = 0; i < n; i++) {
        const j = (i + 1) % n;
        faces.push(a + i, a + j, b + j, a + i, b + j, b + i);
      }
    }
    // Capped tubing and wire runs. All profiles have real thickness, so
    // they survive conversion to a triangle-only Blender mesh.
    function tube(a, b, r, hex, n = 5, capped = false) {
      const p = V(...a),
        q = V(...b),
        axis = q.clone().sub(p).normalize();
      const e = V(0, 0, 1);
      if (Math.abs(axis.z) > 0.88) e.set(0, 1, 0);
      const u = e.cross(axis).normalize(),
        v = axis.clone().cross(u),
        c = new T.Color(hex);
      const start = vertices.length / 3;
      for (const centre of [p, q])
        for (let k = 0; k < n; k++) {
          const t = (2 * Math.PI * k) / n;
          vertex(
            centre
              .clone()
              .addScaledVector(u, r * Math.cos(t))
              .addScaledVector(v, r * Math.sin(t)),
            c,
          );
        }
      join(start, start + n, n);
      if (capped)
        for (let k = 1; k < n - 1; k++)
          faces.push(start, start + k + 1, start + k, start + n, start + n + k, start + n + k + 1);
    }
    function wheelArc(x, r, t, hex, end = Math.PI * 2, n = 28, sides = 5) {
      const c = new T.Color(hex),
        start = vertices.length / 3;
      const closed = end === Math.PI * 2;
      for (let j = 0; j <= (closed ? n - 1 : n); j++) {
        const a = (end * j) / n;
        for (let k = 0; k < sides; k++) {
          const b = (2 * Math.PI * k) / sides,
            d = r + t * Math.cos(b);
          vertex(V(x + d * Math.cos(a), 0.33 + d * Math.sin(a), t * Math.sin(b)), c);
        }
        if (j) join(start + j * sides, start + (j - 1) * sides, sides);
      }
      if (closed) join(start, start + (n - 1) * sides, sides);
    }
    for (const x of [-0.54, 0.54]) {
      wheelArc(x, 0.305, 0.025, tyre, 2 * Math.PI, 28, 6);
      wheelArc(x, 0.278, 0.014, colour, 2 * Math.PI, 24, 4);
      wheelArc(x, 0.348, 0.013, steel, Math.PI, 14, 4);
      tube([x, 0.33, -0.073], [x, 0.33, 0.073], 0.039, steel, 8, true);
      for (let j = 0; j < 12; j++) {
        const a = (j * Math.PI) / 6;
        tube(
          [x, 0.33, j % 2 ? 0.031 : -0.031],
          [x + 0.277 * Math.cos(a), 0.33 + 0.277 * Math.sin(a), 0],
          0.0038,
          silver,
          3,
        );
      }
    }
    const crank = [-0.1, 0.305, 0],
      head = [0.405, 0.822, 0],
      neck = [0.464, 0.611, 0];
    tube(crank, neck, 0.048, colour, 7);
    tube(neck, head, 0.047, colour, 7);
    tube(crank, [-0.215, 0.735, 0], 0.033, colour, 7);
    tube([-0.215, 0.735, 0], [-0.247, 0.855, 0], 0.02, silver);
    tube([-0.318, 0.864, 0], [-0.145, 0.864, 0], 0.056, dark, 7, true);
    tube([-0.312, 0.869, -0.063], [-0.312, 0.869, 0.063], 0.049, dark, 7, true);
    tube([-0.1, 0.305, -0.056], [-0.1, 0.305, 0.056], 0.108, steel, 10, true);
    tube([-0.54, 0.33, 0.052], [-0.1, 0.305, 0.052], 0.049, colour, 6, true);
    tube([-0.54, 0.33, 0.071], [-0.54, 0.33, 0.095], 0.09, colour, 9, true);
    tube(head, [0.372, 1.021, 0], 0.022, silver);
    tube([0.372, 1.021, -0.246], [0.372, 1.021, 0.246], 0.018, steel);
    // Ring lock, reflector, paired seat stays, cranks and kickstand.
    tube([-0.322, 0.677, -0.075], [-0.322, 0.677, 0.075], 0.053, dark, 8, true);
    tube([-0.325, 0.689, 0.076], [-0.325, 0.689, 0.084], 0.032, colour, 7, true);
    tube([-0.742, 0.61, -0.04], [-0.742, 0.61, 0.04], 0.024, '#bd382d', 6, true);
    for (const s of [-1, 1]) {
      tube([-0.54, 0.33, s * 0.05], [-0.205, 0.705, s * 0.035], 0.016, colour);
      tube([-0.54, 0.33, s * 0.053], crank, 0.019, colour);
      tube([0.54, 0.33, s * 0.055], neck, 0.022, colour);
      tube([0.372, 1.021, s * 0.242], [0.27, 1.037, s * 0.286], 0.027, dark, 6, true);
      tube([-0.1, 0.305, s * 0.085], [-0.1 + s * 0.108, 0.305 + s * 0.064, s * 0.085], 0.015, silver);
      tube(
        [-0.1 + s * 0.108, 0.305 + s * 0.064, s * 0.085],
        [-0.1 + s * 0.108, 0.305 + s * 0.064, s * 0.176],
        0.023,
        dark,
        4,
        true,
      );
      tube([0.55, 0.33, s * 0.044], [0.646, 0.715, s * 0.108], 0.007, steel, 4);
    }
    tube([-0.446, 0.302, -0.064], [-0.499, 0.007, -0.237], 0.011, steel);
    // Tapered open basket with a rolled lip and vertical mesh.
    function corner(i, t) {
      return [
        0.619 + (i === 0 || i === 3 ? -1 : 1) * (0.115 + t * 0.027),
        0.709 + 0.238 * t,
        (i < 2 ? -1 : 1) * (0.133 + 0.044 * t),
      ];
    }
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4;
      for (const t of [0, 0.45, 1]) tube(corner(i, t), corner(j, t), t === 1 ? 0.012 : 0.007, dark, 4);
      for (let k = 0; k < 4; k++) {
        const point = (t) => corner(i, t).map((v, m) => v + ((corner(j, t)[m] - v) * k) / 4);
        tube(point(0), point(1), 0.005, dark, 3);
      }
    }
    tube([0.416, 0.751, 0], [0.62, 0.711, 0], 0.021, steel);
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(vertices, 3));
    g.setAttribute('color', new T.Float32BufferAttribute(colours, 3));
    g.setIndex(faces);
    g.computeVertexNormals();
    g.computeBoundingBox();
    return g;
  }
  const material = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.56, metalness: 0.15 });
  placements.forEach((matrices, i) => {
    if (!matrices.length) return;
    const rack = new T.InstancedMesh(bike(paint[i]), material, matrices.length);
    rack.name = '校园共享单车 · ' + ['黄', '蓝', '青'][i];
    matrices.forEach((m, j) => rack.setMatrixAt(j, m));
    rack.instanceMatrix.needsUpdate = true;
    rack.castShadow = rack.receiveShadow = true;
    scene.add(rack);
  });
}
