/* Site plan and axonometric: https://tuijb.lsnu.edu.cn/info/1069/1476.htm §4.2.
 * The entrance colonnade is fitted to the southeast courtyard reference.
 * All lettering, window panels and details are generated at load time.
 */
function shaheLibrary(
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
    sin = Math.sin,
    cos = Math.cos,
    rad = pi / 180;
  const c = cos(0.33),
    s = sin(0.33);
  const buildings = model.buildings.filter((b) => b.style === 'library');
  if (!buildings.length) return;
  const xyz = ([u, v], h) => [u * c - v * s, h, -u * s - v * c];
  // The enclosed porch uses a second, tighter curve in the southeast court.
  const inset = 37;
  const polar = (r, a) => [283 + r * cos((a + inset) * rad), 167 + r * sin((a + inset) * rad)];
  const arc = (r, a, b, n) => Array.from({ length: n + 1 }, (_, i) => polar(r, a + ((b - a) * i) / n));
  const at = (r, a) => campusFrame(...polar(r, a), (a + inset) * rad + pi / 2);
  const distance = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]);
  const midpoint = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  const facing = (a, b) => campusFrame(...midpoint(a, b), Math.atan2(b[1] - a[1], b[0] - a[0]));
  const along = (pts, cb) =>
    pts.forEach((p, i) => {
      if (i) cb(pts[i - 1], p, i - 1);
    });
  const loop = (pts, cb) => along([...pts, pts[0]], cb);
  const batches = [];
  function batch(name, image, tint) {
    const texture = surface(image);
    texture.wrapS = texture.wrapT = T.RepeatWrapping;
    const m = new T.MeshLambertMaterial({ map: texture, side: T.DoubleSide, color: tint });
    const b = { name, m, vs: [], uv: [] };
    batches.push(b);
    return b;
  }
  const brick = batch('hand-set brick', photos.red_brick, 0xbaa9a4);
  const stone = batch('paving', photos.concrete_tiles_02, 0xbbb5ac);
  const stairs = batch('granite stair', photos.concrete_tiles_02, 0xc2c3c2);
  const roof = batch('coping', photos.concrete_tiles_02, 0x97938c);
  const court = batch('forecourt', photos.concrete_tiles_02, 0xeab89c);
  // The gallery's winter viewpoint shares the Blender paving grid. Fade
  // out remaining snow under the covered part of the entrance.
  const winter = { value: 0 };
  scene.userData.winterCourt = winter;
  court.m.onBeforeCompile = (shader) => {
    shader.uniforms.winter = winter;
    shader.vertexShader =
      'varying vec3 courtPosition;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\n courtPosition=position;',
      );
    shader.fragmentShader =
      `
      uniform float winter;
      varying vec3 courtPosition;
      float fleck(vec2 st) {
        vec3 p = fract(vec3(st.xyx) * vec3(.1031,.1030,.0973));
        p += dot(p,p.yzx+33.33);
        return fract((p.x+p.y)*p.z);
      }
      float drifting(vec2 st) {
        vec2 p=floor(st),f=fract(st);
        f=f*f*(3.-2.*f);
        return mix(mix(fleck(p),fleck(p+vec2(1.,0.)),f.x),
                   mix(fleck(p+vec2(0.,1.)),fleck(p+1.),f.x),f.y);
      }
    ` +
      shader.fragmentShader.replace(
        '#include <map_fragment>',
        `
      #include <map_fragment>
      vec2 q=mat2(.946042,-.324043,.324043,.946042)*vec2(courtPosition.x,-courtPosition.z);
      vec2 grid=q/vec2(.26,.132);
      grid.x+=mod(floor(grid.y),2.)*.5;
      vec2 edge=abs(fract(grid)-.5);
      float mortar=smoothstep(.45,.495,max(edge.x,edge.y));
      float dust=.53*drifting(q*2.7)+.25*drifting(q*7.)+.14*drifting(q*21.)+.08*drifting(q*49.);
      vec3 tile=vec3(.36,.163,.104)*(.74+.4*fleck(floor(grid))+dust*.18);
      float exposed=smoothstep(39.,56.,length(q-vec2(283.,167.)));
      float frost=winter*smoothstep(.74,.84,dust+.41*exposed);
      diffuseColor.rgb=mix(mix(tile,vec3(.11,.076,.065),mortar*.6),vec3(.79,.88,.96)*(.75+dust*.35),frost);
    `,
      );
  };
  // The neutral spandrel and pale aquamarine vision glass remain visible
  // in non-WebGL renderers even without the dynamic sky sheen.
  function windows(light) {
    const a = canvas(1024, 512),
      ctx = a.getContext('2d');
    const rect = (x, y, w, h, col) => {
      ctx.fillStyle = col;
      ctx.fillRect(x, y, w, h);
    };
    const grad = ctx.createLinearGradient(0, 0, 0, 512);
    grad.addColorStop(0, light ? '#78909b' : '#344855');
    grad.addColorStop(0.41, light ? '#bed6d6' : '#86a4b0');
    grad.addColorStop(0.78, light ? '#a1bfc3' : '#708791');
    grad.addColorStop(1, '#4f6671');
    rect(0, 0, 1024, 512, grad);
    for (let i = 0; i < 8; i++) {
      const x = i * 128;
      rect(x, 0, 128, 512, 'rgba(28,36,39,' + 0.11 * (1 + sin(i * 4)) + ')');
      if (light) {
        rect(x, 0, 128, 111, i % 3 ? '#8a8982' : '#505353');
        rect(x + 9, 6, 111, 98, i % 3 ? '#d5d2c638' : '#27293469');
        rect(x, 416, 128, 96, i % 4 ? '#758c9c' : '#84959b');
      } else if (i === 2 || i === 6) {
        rect(x + 9, 55, 108, 306, '#3f525b');
        rect(x + 16, 62, 94, 289, '#5f7785');
      }
      rect(x, 0, 4, 512, '#384248');
      rect(x + 4, 0, 3, 512, '#dce0de');
    }
    for (const y of light ? [0, 111, 175, 234, 298, 356, 416, 508] : [0, 49, 361, 431, 504]) {
      rect(0, y, 1024, 5, '#3c4d57');
      rect(0, y + 5, 1024, 2, '#dfe2d9');
    }
    const b = batch(light ? 'curved atrium' : 'reading rooms', a, 0xffffff);
    glazing(b.m);
    return b;
  }
  const glass = windows(false),
    atrium = windows(true);
  function quad(b, a, p, q, d, w = 1, h = 1, u = 0, v = 0) {
    b.vs.push(...a, ...p, ...q, ...a, ...q, ...d);
    b.uv.push(u, v, u + w, v, u + w, v + h, u, v, u + w, v + h, u, v + h);
  }
  function wall(
    b,
    a,
    p,
    lo,
    hi,
    w = distance(a, p) / (b === brick ? 1.78 : 3),
    h = (hi - lo) / (b === brick ? 1.78 : 3),
    u = 0,
    v = 0,
  ) {
    if (hi - lo < 0.001 || distance(a, p) < 0.001) return;
    quad(b, xyz(a, lo), xyz(p, lo), xyz(p, hi), xyz(a, hi), w, h, u, v);
  }
  function flat(b, pts, h, flip = false) {
    const tri = T.ShapeUtils.triangulateShape(
      pts.map(([x, y]) => new T.Vector2(x, y)),
      [],
    );
    for (const face of tri)
      for (const j of flip ? face.reverse() : face) {
        const p = pts[j];
        b.vs.push(...xyz(p, h));
        b.uv.push(p[0] / 6, p[1] / 6);
      }
  }
  function prism(b, pts, lo, hi) {
    loop(pts, (a, z) => wall(b, a, z, lo, hi));
    flat(b, pts, hi);
  }
  function slab(b, x, y, w, d, lo, hi) {
    prism(
      b,
      [
        [x, y],
        [x + w, y],
        [x + w, y + d],
        [x, y + d],
      ],
      lo,
      hi,
    );
  }
  function ring(b, r1, r2, a, z, lo, hi, n) {
    prism(b, [...arc(r2, a, z, n), ...arc(r1, z, a, n)], lo, hi);
  }
  const metal = '#bbc0bd',
    trim = '#8e918e',
    cream = '#e1ddd1';
  // Only structural bays use individual boxes. The masonry, recess backs,
  // large panes, roofs and stairs share static texture batches.
  function punchedWindow(f, x, y, w, h) {
    const pos = (u, t) => f.xyz(x + u, y + t, 0.025);
    quad(glass, pos(-w / 2, 0), pos(w / 2, 0), pos(w / 2, h), pos(-w / 2, h), 0.25, 1);
    f.box(x, y + h + 0.065, 0.12, w + 0.19, 0.13, 0.4, '#b3aa9d');
    f.box(x, y + 0.05, 0.056, w + 0.11, 0.1, 0.19, '#615047');
    for (const sign of [-1, 1]) f.box(x + (sign * w) / 2, y + h * 0.5, 0.049, 0.095, h, 0.13, '#523d32');
  }
  for (const b of buildings) {
    const { id, h, lift = 0 } = b;
    if (id === 'lib_arcade') continue;
    const pts = b.pts.map(([x, y]) => [x * c + y * s, -x * s + y * c]);
    const high = id === 'lib_reading',
      bridge = id === 'lib_bridge',
      porch = id.endsWith('_door');
    if (!high) flat(roof, pts, h);
    if (high || bridge) flat(roof, pts, lift, true);
    let cursor = 0;
    loop(pts, (a, z, i) => {
      const w = distance(a, z);
      if (w < 0.03) return;
      const f = facing(a, z),
        p = midpoint(a, z),
        radius = distance(p, [281, 188]);
      if (high || bridge) {
        const outer = high && radius > 55.5 && w < 2.6;
        const lights = high && p[0] > 302 && p[1] < 185;
        const bays = Math.max(1, Math.round(w / (outer ? 1.17 : 1.55)));
        wall(lights ? atrium : glass, a, z, lift, h, bays / 8, 3, cursor / 8);
        cursor += bays;
        // The entrance curtain wall descends a further storey behind the
        // porch columns. Respect the same mullion spacing at the corner.
        if (lights) {
          wall(atrium, a, z, 4.7, lift, bays / 8, 1, (cursor - bays) / 8);
          if (w > 5) wall(brick, a, z, 0, 4.7);
          for (let k = 0; k < bays; k++) f.box(w * (k / bays - 0.5), 7.02, 0.08, 0.046, 4.65, 0.14, '#b6c0bf');
        }
        if (outer) {
          for (let k = 0; k < bays; k++) f.box(w * (k / bays - 0.5), 16.4, 0.27, 0.105, 14.1, 0.6, cream);
          for (const y of [9.48, 14.05, 18.75, 23.27]) f.box(0, y, 0.115, w + 0.055, 0.15, 0.31, '#a5adb0');
        } else if (w > 5) {
          for (let k = 0; k <= bays; k += 2)
            f.box(w * (k / bays - 0.5), 0.5 * (lift + h), 0.1, 0.1, h - lift, 0.22, metal);
        }
        return;
      }
      if (porch) {
        wall(glass, a, z, 0, h, w / 10, 1);
        f.box(0, h - 0.2, 0.25, w + 0.08, 0.4, 0.76, '#958c81');
        if (w > 20) {
          for (const x of [-2, -1, 0, 1, 2]) f.box(x * 1.27, 1.6, 0.14, 0.08, 3.2, 0.13, '#bec5bd');
          f.box(0, 3.27, 1.14, 8, 0.32, 2.45, '#8f9390');
        }
        return;
      }
      if ((id === 'lib_w' || id === 'lib_e') && radius < 56 && w < 4) return;
      if (id === 'lib_landing' && i === 2) return;
      wall(brick, a, z, lift, h);
      f.box(0, h - 0.012, 0.03, w + 0.04, 0.15, 0.25, '#aa9d8e');
      if (!lift) f.box(0, 0.14, 0.016, w, 0.28, 0.055, '#64544c');
      if (id === 'lib_landing' || w < 5) return;
      const front = id === 'lib_s' && i === 0;
      const count = front ? 6 : Math.floor(w / 4.9);
      for (let j = 0; j < count; j++) {
        for (let level = 0; level < 2; level++) {
          const x = front ? [-17, -14, -10, -5, 1, 8][j] + level * 0.8 : (j + 0.5 - count * 0.5) * 4.9;
          punchedWindow(f, x, lift + 0.64 + level * 4.57, front ? 1.44 : 2.2, 3.13);
        }
      }
    });
  }

  // The upper canopy continues around the recessed ceremonial entrance and
  // ends over the court. Its soffit spans the white circular colonnade.
  const eaves = Array.from({ length: 129 }, (_, i) => {
    const a = (12.7 + (276.6 * i) / 128) * rad;
    return [281 + 57.2 * cos(a), 188 + 57.2 * sin(a)];
  });
  const outline = [
    ...eaves,
    [311.9, 150.55],
    ...arc(34.5, -63.5, -11.6, 24),
    [289.9, 181.78],
    [248.65, 181.78],
    [248.65, 200.13],
  ];
  const membrane = batch('warm grey membrane', photos.concrete_tiles_02, 0xfafbf5);
  flat(membrane, outline, 24.35);
  flat(roof, outline, 23.45, true);
  loop(outline, (a, z) => {
    wall(roof, a, z, 23.45, 24.35);
    const f = facing(a, z);
    f.box(0, 24.34, 0, distance(a, z) + 0.035, 0.085, 0.15, '#acada8');
  });
  const main = campusFrame(281, 188);
  for (const y of [-1, 1]) {
    for (let u = -46; u < 47; u += 4) {
      const length = Math.sqrt(54 ** 2 - u ** 2) - 12;
      if (y > 0 && u > 16) continue;
      main.box(u, 24.38, y * (12 + length / 2), 0.11, 0.035, length, '#837e73');
    }
    main.box(-5, 24.84, y * 10.75, 61, 1.05, 0.65, '#c3c0b5');
    main.box(-5, 25.39, y * 10.75, 61.12, 0.13, 0.77, '#e9e4d8');
    for (let i = 0; i < 3; ++i) main.box(-10, 24.55, y * (12 + i * 0.52), 42, 0.33, 0.37, '#888985');
  }
  for (let i = 0; i < 18; i++) {
    main.box(-32 + 2.44 * i, 24.04, -2.3, 2.38, 0.22, 16.72, '#35474d');
    main.box(-33.2 + 2.44 * i, 24.19, -2.3, 0.12, 0.13, 17, '#647174');
  }
  for (const [x, d, w, h] of [
    [-8, -29, 16, 7],
    [-31, -23, 10, 10],
    [-10, 25, 22, 4],
    [-28, 18, 8, 5],
  ]) {
    main.box(x, 24.66, d, w, 0.64, h, '#858b8b');
    main.box(x, 25.02, d, w + 0.36, 0.13, h + 0.36, '#c7c7bf');
    for (let k = 1; k < w; k += 1.2) main.box(x + k - w * 0.5, 25.1, d, 0.11, 0.045, h, '#a2a6a2');
  }

  // Forecourt and the sheltered pedestrian passages, kept clear of Wangyu Road.
  flat(
    court,
    [
      [269, 117.4],
      [345.1, 117.4],
      [338, 198.6],
      [296, 198.6],
      [286, 156],
      [269, 150],
    ],
    0.024,
  );
  flat(
    stone,
    [
      [217, 185.3],
      [288, 185.3],
      [288, 201.7],
      [217, 201.7],
    ],
    0.022,
  );
  // The western street frontage has a separate, vertical title.
  const sw = campusFrame(259.65, 136.3);
  [...'圖書館'].forEach((ch, k) => sw.sign(0, 7.75 - 1.77 * k, 0.095, 2.06, 2.03, ch, '#dcc7a6', '#00000000'));

  // Southern ceremonial stair and its brick wing walls.
  for (let k = 0; k < 29; k++) slab(stone, 265.1, 129.4 + k * 0.4, 6.36, 0.401, 0.025, ((k + 1) * 4.7) / 29);
  for (const [x, y, h] of [
    [264.38, 128.5, 7.05],
    [271.46, 128.5, 5.52],
  ]) {
    slab(brick, x, y, 0.72, 141 - y, 0, h);
    slab(stone, x - 0.08, y - 0.07, 0.88, 141.14 - y, h, h + 0.16);
  }
  const entry = campusFrame(268.5, 150.15);
  for (let k = -3; k <= 3; k++) entry.box(k, 6.72, 0.16, 0.08, 4.03, 0.16, metal);
  entry.box(0, 8.82, 0.66, 7.4, 0.25, 1.54, trim);
  wall(glass, [265.5, 150.05], [271.5, 150.05], 4.7, 8.75, 0.75, 1);
  // Southeast porch. Cut actual openings all the way through the arc of
  // brickwork. The deep reveals and cantilevered lintels cast real shadows.
  const R = 34.1,
    top = 4.7,
    soffit = 4.11,
    door = 3.44;
  const openings = [
    [-53.5, -47],
    [-44, -37],
    [-34, -26.6],
  ];
  const soffitPlan = [...arc(R, -65, -7, 48), ...arc(28, -7, -65, 48)];
  flat(stone, soffitPlan, top + 0.009);
  flat(roof, soffitPlan, soffit, true);
  let prev = -57;
  for (const [start, end] of [...openings, [-7, -7]]) {
    ring(brick, R - 0.67, R, prev, start, 0, top, Math.ceil((start - prev) / 2));
    if (start !== end) {
      ring(brick, R - 0.67, R, start, end, door, top, 4);
      const a = polar(R, start),
        z = polar(R, end),
        f = facing(a, z);
      f.box(0, door + 0.102, 0.2, distance(a, z) + 0.28, 0.21, 0.53, '#e3d4bf');
      f.box(0, door + 0.012, 0.1, distance(a, z) + 0.1, 0.034, 0.3, '#756357');
    }
    prev = end;
  }
  along(arc(28, -55, -7, 24), (a, z) => wall(brick, a, z, 0.02, soffit));
  along(arc(31.6, -34.6, -26.1, 6), (a, z) => wall(brick, a, z, 0, soffit));
  // Close the side of the sub-stair enclosure all the way to the landing.
  // The piers remain open to the sheltered steps from the front.
  wall(brick, polar(26, -59), polar(R, -59), 0, top);
  wall(brick, polar(28, -59), polar(28, -55), 0, soffit);
  wall(brick, polar(28, -7), polar(R, -7), 0, top);
  wall(brick, polar(R, -62), polar(R, -57), 0, top);
  along(arc(R, -57, -7, 35), (a, z) => {
    facing(a, z).box(0, top, 0.01, distance(a, z) + 0.02, 0.1, 0.23, '#968777');
  });
  // Paired raised labels on the curved wall. Alpha testing allows the Blender
  // and browser renderers to share the same transparent lettering masks.
  const label = at(R, -17.72);
  function raised(y, w, h, txt, font) {
    const a = canvas(1536, 384),
      ctx = a.getContext('2d');
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = 'bold 285px ' + font;
    ctx.translate(768, 195);
    ctx.scale(1370 / ctx.measureText(txt).width, 1);
    ctx.fillStyle = '#3b3029';
    ctx.fillText(txt, 9, 19);
    ctx.fillStyle = '#e5e4df';
    ctx.fillText(txt, 0, 0);
    const m = new T.MeshBasicMaterial({ map: surface(a), alphaTest: 0.36, side: T.DoubleSide });
    const geo = new T.PlaneGeometry(w, h, 18, 1);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const theta = pos.getX(i) / R;
      pos.setXYZ(i, (R + 0.045) * sin(theta), pos.getY(i), (R + 0.045) * cos(theta) - R);
    }
    const o = new T.Mesh(geo, m);
    o.rotation.y = 0.33 + pi / 2 + (inset - 17.72) * rad;
    o.position.set(...label.xyz(0, y, 0));
    o.name = 'Shahe · ' + txt;
    scene.add(o);
    towers.push(o);
  }
  raised(3.72, 1.98, 0.73, '圖 書 館', '"STKaiti","KaiTi",serif');
  raised(3.01, 3.05, 0.295, '北京邮电大学沙河校区', '"SimSun",serif');
  raised(2.75, 3.88, 0.135, 'Beijing University of Posts and Telecommunications', 'Georgia,serif');
  at(R, -23.25).box(0, 0.52, 0.05, 0.21, 0.24, 0.11, cream);

  // Stone columns and round stainless steel rails, instanced rather than
  // creating an object per post. The cylindrical stone is subtly mottled.
  const shafts = [],
    rails = [];
  function post(list, a, b, r) {
    list.push([new T.Vector3(...a), new T.Vector3(...b), r]);
  }
  for (const angle of [-63, -55, -45, -35.6, -24.6, -13.6]) {
    const p = polar(33.43, angle);
    post(shafts, xyz(p, top), xyz(p, 23.45), 0.415);
    post(shafts, xyz(p, top), xyz(p, top + 0.16), 0.48);
  }
  // Sweeping stair at the left of the arcade. Steps are individual treads
  // with dark stone risers. Handrails follow the rise between landings.
  const n = 29,
    begin = -45,
    span = 16.7;
  const theta = (k) => begin - (span * k) / n;
  for (let k = 0; k < n; k++) {
    const end = theta(k + 1),
      start = theta(k),
      rise = (top * (k + 1)) / n;
    const a = polar(R + 0.025, start),
      z = polar(39.5, start);
    wall(stairs, a, z, Math.max(0.022, (top * k) / n), rise);
    flat(stone, [a, polar(R + 0.025, end), polar(39.5, end), z], rise);
    wall(stairs, z, polar(39.5, end), 0.022, rise);
    facing(a, z).box(0, rise - 0.022, 0.008, distance(a, z), 0.041, 0.056, '#aaa9a5');
  }
  ring(stone, R - 0.01, 39.49, -69, theta(n), 0.02, top, 8);
  ring(brick, 39.5, 40.15, -70, -61.7, 0, 5.52, 8);
  ring(stone, 39.44, 40.21, -70, -61.7, 5.52, 5.7, 8);
  for (const radius of [34.3, 36.94, 39.38]) {
    const point = (k, h) => xyz(polar(radius, theta(k)), (top * k) / n + h);
    for (let k = 0; k < n; k += 5) {
      const next = Math.min(n, k + 5);
      post(rails, point(k, 0.04), point(k, 0.96), 0.036);
      if (radius > 39.3) for (let j = k + 1; j < next; j++) post(rails, point(j, 0.06), point(j, 0.93), 0.018);
      post(rails, point(k, 0.96), point(next, 0.96), 0.038);
      if (next === n) post(rails, point(n, 0), point(n, 0.96), 0.036);
    }
  }
  for (const a of [-50.3, -40.5]) {
    const f = at(28.5, a);
    for (let k = 0; k < 11; k++)
      f.box(0, 0.15 + k * 0.15, 4.47 - k * 0.33, 3.36, 0.3 + k * 0.3, 0.331, '#807875');
    for (const x of [-1.44, 1.44]) post(rails, f.xyz(x, 1, 4.6), f.xyz(x, 4.23, 0.98), 0.035);
  }
  // Three staggered wayfinding steles engraved with the library name and
  // a short floor directory. No image of the campus is baked into the signs.
  const guide = campusFrame(323.6, 158.9, 2.545);
  const guideFaces = canvas(1024, 1024),
    ink = guideFaces.getContext('2d');
  const titles = ['圖書館', '閱覽區', '自習區'];
  const guidePanels = [];
  for (let j = 0; j < 3; j++) {
    const h = [1.96, 2.62, 2.22][j],
      x = (j - 1) * 0.89;
    guide.box(x, h / 2, 0.02 * j, 0.857, h, 0.175, '#c6c4ba');
    ink.fillStyle = '#514d48';
    ink.textAlign = 'center';
    const t = j * 342 + 171;
    ink.font = 'bold 65px "KaiTi","STKaiti",serif';
    ink.fillText(titles[j], t, 262);
    ink.font = '27px Georgia,serif';
    ink.fillText(['LIBRARY', 'READING', 'STUDY'][j], t, 316);
    if (j)
      for (let k = 0; k < 5; k++) {
        ink.font = 'bold 32px Georgia,serif';
        ink.fillText(5 - k + 'F', t - 98, 467 + k * 83);
        for (let ii = 0; ii < 3; ii++) ink.fillRect(t - 58, 440 + k * 83 + ii * 13, 153 - ii * 13, 5);
      }
    const p = new T.PlaneGeometry(0.85, h);
    const uv = p.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setX(i, (uv.getX(i) + j) / 3);
    guidePanels.push([p, x, h, j]);
  }
  const art = new T.MeshBasicMaterial({ map: surface(guideFaces), alphaTest: 0.42 });
  for (const [p, x, h, j] of guidePanels) {
    const m = new T.Mesh(p, art);
    m.name = 'Library · directory';
    m.rotation.y = 0.33 + 2.545;
    m.position.set(...guide.xyz(x, h / 2, 0.091 + j * 0.02));
    scene.add(m);
    towers.push(m);
  }
  const mineral = canvas(128, 512),
    ctx = mineral.getContext('2d');
  ctx.fillStyle = '#c5beb0';
  ctx.fillRect(0, 0, 128, 512);
  for (let j = 0; j < 5800; j++) {
    ctx.fillStyle = j % 2 ? '#523b2616' : '#fdfae31e';
    ctx.fillRect((j * 193.17) % 128, (j * 27.1248) % 512, 1.2 + sin(j), 1 + 3 * Math.abs(cos(j * 7)));
  }
  function cylinders(rows, material, name, sides) {
    const m = new T.InstancedMesh(new T.CylinderGeometry(1, 1, 1, sides), material, rows.length);
    const tr = new T.Object3D(),
      up = new T.Vector3(0, 1, 0);
    rows.forEach(([a, z, r], i) => {
      tr.position.copy(a).lerp(z, 0.5);
      tr.scale.set(r, a.distanceTo(z), r);
      tr.quaternion.setFromUnitVectors(up, z.clone().sub(a).normalize());
      tr.updateMatrix();
      m.setMatrixAt(i, tr.matrix);
    });
    m.name = 'Library · ' + name;
    scene.add(m);
    towers.push(m);
  }
  cylinders(shafts, new T.MeshLambertMaterial({ map: surface(mineral) }), 'round columns', 22);
  cylinders(
    rails,
    new T.MeshStandardMaterial({ color: 0xbec4c3, metalness: 0.32, roughness: 0.4 }),
    'handrails',
    8,
  );
  for (const b of batches) {
    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.Float32BufferAttribute(b.vs, 3));
    geo.setAttribute('uv', new T.Float32BufferAttribute(b.uv, 2));
    geo.computeVertexNormals();
    const mesh = new T.Mesh(geo, b.m);
    mesh.name = 'Library · ' + b.name;
    scene.add(mesh);
    towers.push(mesh);
  }
}
