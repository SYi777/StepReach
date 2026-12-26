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
  // Spines and timber shelves, shared by the reading-room reflections and
  // the recessed lobby walls. The pattern is independent of the tree seed.
  const shelves = canvas(768, 384);
  const books = shelves.getContext('2d');
  books.fillStyle = '#594338';
  books.fillRect(0, 0, 768, 384);
  const cloth = ['#c49d76', '#7a8584', '#b9ad8a', '#586471', '#955b45', '#e0c9ac', '#647766'];
  for (let row = 0; row < 5; row++) {
    const baseline = 75 + row * 76;
    for (let x = 3; x < 768; ) {
      const w = 5 + Math.floor(6 * (1 + sin(14.8 * x + row)));
      const h = 48 + 12 * sin(x + 4 * row);
      books.fillStyle = cloth[(row * 9 + x) % cloth.length];
      books.fillRect(x, baseline - h, w - 1, h);
      books.fillStyle = '#f3e5cb8f';
      books.fillRect(x + 1, baseline - 13, w - 3, 4);
      x += w;
    }
    books.fillStyle = '#bd946a';
    books.fillRect(0, baseline, 768, 7);
  }
  for (let x = 0; x < 768; x += 192) {
    books.fillStyle = '#a27c55';
    books.fillRect(x, 0, 10, 384);
  }
  const stackWall = batch('vestibule shelves', shelves, 0xffffff);
  const pane = canvas(128, 256),
    paint = pane.getContext('2d');
  const tint = paint.createLinearGradient(0, 0, 32, 256);
  tint.addColorStop(0, '#7ea4bcba');
  tint.addColorStop(0.52, '#acc6cf61');
  tint.addColorStop(1, '#315669bb');
  paint.fillStyle = tint;
  paint.fillRect(0, 0, 128, 256);
  paint.fillStyle = '#eef2e2d6';
  paint.fillRect(0, 144, 128, 3);
  for (let x = 3; x < 128; x += 11) paint.fillRect(x, 151, 6, 6);
  const lobbyGlass = batch('entrance glass', pane, 0xffffff);
  lobbyGlass.m.transparent = true;
  lobbyGlass.m.depthWrite = false;
  const shafts = [],
    rails = [];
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
    grad.addColorStop(0, light ? '#3d6378' : '#243d47');
    grad.addColorStop(0.41, light ? '#8fb8ce' : '#7298a2');
    grad.addColorStop(0.78, light ? '#94b6c6' : '#4a6878');
    grad.addColorStop(1, '#4f6671');
    rect(0, 0, 1024, 512, grad);
    for (let i = 0; i < 8; i++) {
      const x = i * 128;
      rect(x, 0, 128, 512, 'rgba(28,36,39,' + 0.11 * (1 + sin(i * 4)) + ')');
      if (light) {
        // Continuous pale spandrels and small blue awning sashes in the
        // southeast court (university photo 1079, not a texture source).
        rect(x, 0, 128, 111, i % 3 ? '#c4c7c7' : '#bdc3c4');
        rect(x + 5, 7, 121, 8, '#464f5725');
        rect(x, 416, 128, 96, i % 4 ? '#728b9f' : '#84959b');
        if (i === 1 || i === 6) {
          rect(x + 3, 236, 123, 120, '#294655');
          rect(x + 9, 243, 110, 103, '#628997');
          rect(x + 9, 298, 110, 48, '#396f92');
        }
      } else if (i === 2 || i === 6) {
        rect(x + 9, 55, 108, 306, '#3f525b');
        rect(x + 16, 62, 94, 289, '#5f7785');
      }
      if (!light) {
        ctx.save();
        ctx.globalAlpha = i % 3 === 0 ? 0.27 : 0.15;
        ctx.drawImage(shelves, (i % 4) * 192, 0, 192, 384, x + 2, 158, 126, 202);
        ctx.restore();
        rect(x + 20, 74, 82, 4, '#fbeac298');
        rect(x + 31, 89, 60, 3, '#fff3d56b');
        if (i % 2) {
          rect(x + 5, 56, 121, 41, '#dbd5bf62');
          for (let y = 56; y < 96; y += 5) rect(x + 5, y, 121, 1, '#50483b62');
        }
      } else {
        rect(x + 17, 123, 88, 2, '#fffce691');
        rect(x + 9, 305, 104, 14, '#40545522');
      }
      rect(x, 0, 4, 512, '#384248');
      rect(x + 4, 0, 3, 512, '#dce0de');
      for (let y = 0; y < 80; y++) rect(x + 6, y, 122, 1, 'rgba(28,37,44,' + 0.19 * (1 - y / 80) + ')');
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
  function fittings(f, base, width, offset) {
    const point = (u, y, d) => f.xyz(u, base + y, d + offset);
    for (const side of [-1, 1]) {
      const u = side * 0.109;
      post(rails, point(u, 0.79, 0.126), point(u, 1.64, 0.126), 0.023);
      for (const h of [0.87, 1.56]) post(rails, point(u, h, 0.0), point(u, h, 0.126), 0.019);
      f.box(side * width * 0.24, base + 0.104, offset + 0.015, width * 0.46, 0.167, 0.036, '#898e8e');
      f.box(side * width * 0.36, base + 2.85, offset + 0.047, 0.31, 0.096, 0.114, metal);
    }
  }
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
          if (w > 5) {
            wall(brick, a, z, 0, 4.7);
            // Stepped masonry returns close the landing, which was previously
            // a flat red end face under a 26-metre strip of curtain wall.
            for (const [l, r, d, y] of [
              [-w / 2, -2.46, 0.66, 3.46],
              [-2.46, 5.74, 0.66, 4.03],
              [5.74, w / 2, 1.07, 4.66],
            ]) {
              const panel = (u, t) => f.xyz(u, t, d);
              quad(brick, panel(l, 0.03), panel(r, 0.03), panel(r, y), panel(l, y), (r - l) / 1.78, y / 1.78);
              for (const u of [l, r])
                quad(
                  brick,
                  f.xyz(u, 0.03, 0),
                  panel(u, 0.03),
                  panel(u, y),
                  f.xyz(u, y, 0),
                  d / 1.78,
                  y / 1.78,
                );
              f.box((l + r) / 2, y + 0.045, d / 2, r - l + 0.03, 0.14, d + 0.24, '#beaea1');
              f.box((l + r) / 2, 0.134, d, 0.18 + r - l, 0.26, 0.12, '#6d5547');
            }
          }
          for (let k = 0; k < bays; k++) {
            const x = w * (k / bays - 0.5);
            f.box(x, 14.05, 0.073, 0.054, 18.74, 0.127, '#bcc8cb');
            for (let level = 0; level < 4; level++) {
              if ((cursor - bays + k + level * 3) % 7 !== 2) continue;
              const u = x + (0.5 * w) / bays,
                y = 6.32 + level * 4.69;
              f.box(u, y, 0.098, w / bays - 0.12, 0.87, 0.076, '#426d84');
              f.box(u, y - 0.42, 0.17, w / bays - 0.09, 0.076, 0.213, '#93acbb');
              for (const side of [-1, 1])
                f.box(u + (side * (w / bays - 0.15)) / 2, y, 0.152, 0.047, 0.84, 0.09, '#78949e');
            }
          }
          for (let level = 0; level < 4; level++) {
            const y = 4.72 + level * 4.68;
            f.box(0, y, 0.103, w + 0.02, 0.116, 0.158, '#8f9d9f');
            f.box(0, y + 3.67, 0.103, w + 0.02, 0.068, 0.13, '#c3cdd2');
          }
        }
        if (outer) {
          // West and south fins are offset from the glass. The dark shadow
          // line on each saddle is visible from the street and the air.
          for (let k = 0; k < bays; k++) {
            const x = w * (k / bays - 0.5);
            f.box(x, 16.4, 0.302, 0.092, 14.1, 0.44, '#cccac1');
            f.box(x, 16.4, 0.545, 0.109, 14.1, 0.064, '#e0ded5');
            // The largely opaque bands on the outer drum are interrupted
            // by tall casements with a pale frame (2019 time-lapse 00:46).
            const mid = x + w / (2 * bays);
            for (const y of [11.67, 16.36, 21.04]) {
              const ix = cursor - bays + k + Math.round(y / 4.7);
              if (ix % 4 !== 0 && ix % 7 !== 0) continue;
              const dw = (0.56 * w) / bays;
              f.box(mid, y + 0.14, 0.091, dw, 2.28, 0.08, '#415c6a');
              for (const s of [-1, 1]) {
                f.box(mid + s * dw * 0.5, y + 0.14, 0.159, 0.054, 2.41, 0.103, '#c3c6c5');
                f.box(mid, y + 0.14 + s * 1.17, 0.159, dw + 0.048, 0.063, 0.103, '#c3c6c5');
              }
            }
            if ((cursor + k) % 5 === 1 || (cursor + k) % 9 === 2) {
              const y = [11.68, 16.32, 21.01][(cursor + k) % 3];
              f.box(x + w / bays / 2, y, 0.04, w / bays - 0.097, 4.34, 0.059, '#c8c8c3');
            }
          }
          for (const y of [9.48, 14.05, 18.75, 23.27]) {
            f.box(0, y, 0.29, w + 0.055, 0.136, 0.57, '#a5adb0');
            f.box(0, y - 0.116, 0.292, w + 0.05, 0.091, 0.54, '#525d62');
          }
        } else if (w > 5) {
          for (let k = 0; k <= bays; k += 2)
            f.box(w * (k / bays - 0.5), 0.5 * (lift + h), 0.1, 0.1, h - lift, 0.22, metal);
        }
        return;
      }
      if (porch) {
        const lobby = (id === 'lib_s_door' && i === 2) || (id === 'lib_n_door' && i === 0);
        if (lobby) {
          const half = 3.81;
          for (const side of [-1, 1]) {
            const l = side < 0 ? -w / 2 : half,
              r = side < 0 ? -half : w / 2;
            quad(glass, f.xyz(l, 0, 0), f.xyz(r, 0, 0), f.xyz(r, h, 0), f.xyz(l, h, 0), (r - l) / 10, 1);
            f.box(side * half, 1.56, 0.1, 0.172, 3.12, 0.3, trim);
          }
          quad(
            glass,
            f.xyz(-half, 3.15, 0),
            f.xyz(half, 3.15, 0),
            f.xyz(half, h, 0),
            f.xyz(-half, h, 0),
            0.75,
            0.35,
          );
          quad(
            stackWall,
            f.xyz(-half, 0.05, -1.86),
            f.xyz(half, 0.05, -1.86),
            f.xyz(half, 3.09, -1.86),
            f.xyz(-half, 3.09, -1.86),
            1.5,
            1,
          );
          quad(
            lobbyGlass,
            f.xyz(-half, 0.036, 0.1),
            f.xyz(half, 0.036, 0.1),
            f.xyz(half, 3.15, 0.1),
            f.xyz(-half, 3.15, 0.1),
            6,
            1,
          );
          f.box(0, 0.03, 0.08, 7.65, 0.06, 0.58, trim);
          f.box(0, 3.11, 0.16, 7.72, 0.13, 0.16, '#545f63');
          f.box(0, 0.53, -1.19, 2.9, 1.06, 0.51, '#926448');
          f.box(0, 1.08, -1.19, 3.03, 0.075, 0.62, '#c8af89');
          for (const u of [-2.7, 0, 2.7]) f.box(u, 3.076, 0.86, 1.83, 0.038, 0.15, '#fff3d3');
          fittings(f, 0, 2.54, 0.14);
        } else wall(glass, a, z, 0, h, w / 10, 1);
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
    f.box(0, 23.52, 0.012, distance(a, z) + 0.021, 0.12, 0.16, '#635f5a');
    f.box(-distance(a, z) / 2, 23.95, 0.015, 0.021, 0.74, 0.035, '#736c60');
  });
  const main = campusFrame(281, 188);
  // Roof wells follow the circular edge with a continuous pale perimeter.
  // Their seam lines and raised curbs remain distinct from the atrium glass.
  const sheet = canvas(512, 512),
    deck = sheet.getContext('2d');
  deck.drawImage(photos.concrete_tiles_02, 0, 0, 512, 512);
  deck.fillStyle = '#847f74aa';
  deck.fillRect(0, 0, 512, 512);
  for (let x = 0; x < 512; x += 64) {
    deck.fillStyle = '#555751';
    deck.fillRect(x, 0, 2, 512);
    deck.fillStyle = '#c5c6bc';
    deck.fillRect(x + 2, 0, 3, 512);
    deck.fillStyle = '#605e552e';
    deck.fillRect(x, (x * 3) % 512, 64, 3);
  }
  const trays = batch('service roof', sheet, 0xffffff);
  for (const [side, limits] of [
    [1, [-45, -29, -15, 2, 31, 45]],
    [-1, [-45, -15, 1, 17]],
  ]) {
    along(limits, (lo, hi) => {
      const edge = [];
      for (let j = 0; j <= 12; j++) {
        const x = lo + 0.56 + ((hi - lo - 1.12) * j) / 12;
        edge.push([281 + x, 188 + side * Math.sqrt(49.6 ** 2 - x * x)]);
      }
      const pts = [[281 + lo + 0.56, 188 + side * 14], ...edge, [281 + hi - 0.56, 188 + side * 14]];
      flat(trays, pts, 24.424);
      along(edge, (a, b) => {
        const f = facing(a, b);
        f.box(0, 25.24, 0, distance(a, b) + 0.03, 0.17, 0.39, '#c0bbb1');
      });
      loop(pts, (a, z) => wall(roof, a, z, 24.42, 25.21));
      for (const x of [lo + 0.54, hi - 0.54]) {
        const depth = Math.sqrt(49.6 ** 2 - x * x) - 14;
        main.box(x, 24.82, -side * (14 + depth / 2), 0.47, 0.88, depth, '#626061');
        main.box(x, 25.29, -side * (14 + depth / 2), 0.59, 0.12, depth, '#c6bfaf');
      }
    });
  }
  slab(trays, 233.7, 179.1, 11.9, 20.8, 24.37, 24.46);
  // Vented plant on the northeast roof, inset from every public sight line.
  const fan = canvas(256, 256),
    vent = fan.getContext('2d');
  vent.fillStyle = '#a7a9a6';
  vent.fillRect(0, 0, 256, 256);
  vent.fillStyle = '#3d4748';
  vent.beginPath();
  vent.arc(128, 128, 111, 0, pi * 2);
  vent.fill();
  vent.strokeStyle = '#818783';
  vent.lineWidth = 3;
  for (let r = 17; r < 115; r += 9) {
    vent.beginPath();
    vent.arc(128, 128, r, 0, pi * 2);
    vent.stroke();
  }
  for (let k = 0; k < 12; k++) {
    vent.beginPath();
    vent.moveTo(128, 128);
    vent.lineTo(128 + 109 * cos((k * pi) / 6), 128 + 109 * sin((k * pi) / 6));
    vent.stroke();
  }
  const grille = batch('vent fans', fan, 0xffffff);
  main.box(19, 24.6, -29, 12, 0.32, 7.5, '#6e7470');
  for (let k = 0; k < 4; k++)
    for (const row of [-1, 1]) {
      const x = 14.7 + k * 2.85,
        d = -29 + row * 1.78;
      main.box(x, 25.29, d, 2.43, 1.1, 2.54, '#828782');
      main.box(x, 25.84, d, 2.54, 0.095, 2.65, metal);
      const top = (u, v) => main.xyz(x + u, 25.91, d + v);
      quad(grille, top(-1.17, 1.17), top(1.17, 1.17), top(1.17, -1.17), top(-1.17, -1.17));
    }
  for (const d of [-24.1, -23.6]) {
    post(rails, main.xyz(4, 24.97, d), main.xyz(20, 24.97, d), 0.13);
    for (const u of [4, 20]) post(rails, main.xyz(u, 24.4, d), main.xyz(u, 24.97, d), 0.13);
  }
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
  // Individual panes sit slightly above the atrium trusses. Deep roof
  // mullions and the darker edge frit keep the skylight legible from above.
  const paneTop = canvas(512, 256),
    gl = paneTop.getContext('2d');
  const sky = gl.createLinearGradient(0, 0, 108, 256);
  sky.addColorStop(0, '#263739');
  sky.addColorStop(0.46, '#4a6167');
  sky.addColorStop(1, '#2b424a');
  gl.fillStyle = sky;
  gl.fillRect(0, 0, 512, 256);
  for (let k = 0; k < 4; k++) {
    gl.fillStyle = ['#dcefe70b', '#04202924', '#d5eff511', '#13242e28'][k];
    gl.fillRect(k * 128, 0, 128, 256);
    gl.strokeStyle = '#172f37';
    gl.lineWidth = 5;
    gl.strokeRect(k * 128 + 2, 2, 124, 252);
    gl.fillStyle = '#9aacb365';
    gl.fillRect(k * 128 + 4, 5, 2, 245);
  }
  const rooflight = batch('atrium skylight', paneTop, 0xffffff);
  glazing(rooflight.m);
  const roofPoint = (x, d) => main.xyz(x, 24.176, d);
  quad(
    rooflight,
    roofPoint(-33.16, 6.03),
    roofPoint(10.67, 6.03),
    roofPoint(10.67, -10.62),
    roofPoint(-33.16, -10.62),
    4.5,
    5,
  );
  for (let j = 0; j <= 5; j++) {
    const d = -10.62 + j * 3.33;
    main.box(-11.23, 24.258, d, 44.04, 0.145, 0.112, '#697a7d');
    for (let k = 0; k <= 3; k++) main.box(-33.2 + 14.64 * k, 24.35, d, 0.26, 0.065, 0.28, '#95a3a1');
  }
  main.box(10.72, 24.19, -2.3, 0.17, 0.2, 17, trim);
  // The aerial shows a triangular plant pocket, a narrow strip of
  // equipment behind it, and long clear fields on the opposite side.
  // Do not scatter identical white skylights across all four bays.
  for (const [x, d, w, h] of [
    [17, -19, 14, 5],
    [27, -20, 4, 8],
    [7, -26, 4, 11],
    [-24, -23, 3.7, 11],
  ]) {
    main.box(x, 24.97, d, w, 1.12, h, '#716f67');
    main.box(x, 25.62, d, w + 0.2, 0.18, h + 0.24, '#9d9b93');
    for (let k = 0.9; k < w; k += 1.3) main.box(x + k - w / 2, 25.74, d, 0.076, 0.053, h + 0.15, '#646865');
    for (let i = 0; i < 4; i++)
      main.box(x, 24.66 + i * 0.21, d + h / 2 + 0.03, w - 0.24, 0.105, 0.14, '#464a47');
  }
  // Standing seams follow the shallow semicircular recesses. The end
  // distance is evaluated separately so no seam escapes the lip.
  for (const side of [-1, 1]) {
    for (let i = -44; i < (side > 0 ? 44 : 16); i += 1.35) {
      const n = Math.sqrt(49.05 ** 2 - i * i) - 14.6;
      main.box(i, 24.491, -side * (14.45 + n / 2), 0.047, 0.077, n, '#797973');
    }
    for (const k of [-1, 0, 1]) {
      main.box(-6, 24.73, side * (11.63 + 0.58 * k), 48, 0.51, 0.42, '#7f7f79');
      for (const x of [-26, -15, -4, 7, 17])
        main.box(x, 25.027, side * (11.63 + 0.58 * k), 0.12, 0.087, 0.5, '#c3bfb5');
    }
  }
  // Reflective trusses over the internal street and the separate bridge.
  for (let i = 0; i < 18; i++) main.box(-32.04 + i * 2.43, 24.304, -2.3, 0.118, 0.197, 16.8, '#38484b');
  for (const sign of [-1, 1]) {
    main.box(14 + sign * 3.76, 22.62, -2.98, 0.27, 0.81, 19.18, '#9b998f');
    for (const y of [10.36, 14.29, 18.36, 22.11])
      main.box(14 + sign * 4.17, y, -2.98, 0.47, 0.29, 19.14, '#a6a59e');
  }
  // North corners of the plinth form brick parapets around inset roofs.
  // The ends remain below the C-shaped eaves.
  for (const [u, width] of [
    [222, 38.9],
    [301, 25.1],
  ]) {
    const mid = u + width / 2;
    slab(membrane, u + 0.19, 236.4, width - 0.41, 3.47, 18.56, 18.64);
    for (const x of [u + 0.22, u + width - 0.22]) {
      slab(brick, x - 0.19, 234.3, 0.38, 5.88, 18.55, 19.45);
      slab(stone, x - 0.24, 234.3, 0.48, 5.94, 19.45, 19.56);
    }
    slab(brick, u, 239.73, width, 0.47, 18.55, 19.5);
    slab(stone, u - 0.03, 239.68, width + 0.06, 0.59, 19.5, 19.61);
    const rear = campusFrame(mid, 240.2, pi);
    for (let k = 0; k < Math.floor(width / 4.9); k++) {
      const x = (k + 0.5 - Math.floor(width / 4.9) * 0.5) * 4.9;
      for (const y of [10.02, 14.57]) {
        rear.box(x, y + 2.52, 0.18, 2.19, 0.083, 0.143, '#6a594e');
        rear.box(x, y + 2.79, 0.114, 2.05, 0.38, 0.045, '#bcb7ae');
      }
    }
  }
  // The approaches below the bridge have a recessed glass door line
  // and a shallow dark metal return. Keep both clear of the street.
  for (const sign of [-1, 1]) {
    const lobby = campusFrame(270, sign > 0 ? 202.5 : 187.7, sign > 0 ? 0 : pi);
    for (const x of [-4.03, 4.03]) {
      lobby.box(x, 1.62, 0.29, 0.14, 3.24, 0.65, '#555658');
      lobby.box(x, 1.78, 0.66, 0.073, 1.08, 0.077, '#a8a39c');
    }
    for (let j = -4; j <= 4; j++) lobby.box(j * 0.87, 3.28, 1.08, 0.062, 0.105, 2.06, '#505659');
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
  [...'圖書館'].forEach((ch, k) =>
    sw.sign(0, 7.75 - 1.77 * k, 0.095, 2.06, 2.03, ch, '#dcc7a6', '#00000000'),
  );

  // A lower brick course and projecting dressed heads around the south
  // elevation. The two small returns are visible from either side of the stair.
  const returnWall = campusFrame(262, 143.25, pi / 2);
  for (const x of [-4.12, -0.41, 4.27]) {
    returnWall.box(x, 7.25, 0.161, 1.79, 0.14, 0.39, '#c6b59f');
    returnWall.box(x, 7.15, 0.08, 1.62, 0.06, 0.275, '#6e5a4f');
  }
  for (let j = 0; j < 8; j++) {
    sw.box(-17.65, 0.18 + 0.038 * j, 0.083, 39.93, 0.024, 0.102, j % 2 ? '#885845' : '#986451');
  }
  // Stepped parapet and pale coping visible in the admissions photo.
  for (const [x, y, w, h] of [
    [222, 136.3, 20, 1.25],
    [249, 136.3, 13, 1.25],
    [222, 141.32, 18, 2.36],
    [248.65, 141.32, 13.35, 2.36],
  ]) {
    slab(brick, x, y, w, 0.54, 9.35, 9.35 + h);
    slab(stone, x - 0.047, y - 0.044, w + 0.094, 0.64, 9.35 + h, 9.48 + h);
  }
  for (const x of [222, 261.52]) {
    slab(brick, x, 136.3, 0.48, 13.91, 9.35, 10.58);
    slab(stone, x - 0.04, 136.27, 0.56, 14.04, 10.58, 10.71);
  }
  for (let k = 0; k < 5; k++) slab(stone, 262.01 + k * 2.5, 141.04, 2.485, 9.12, 4.71, 4.75);
  // Paved approach between the stair toe and the north sidewalk.
  flat(court,[[259,117.4],[269.04,117.4],[269.04,129.5],[259,129.5]],0.028);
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
  fittings(entry, 4.7, 2, 0.258);
  entry.box(0, 7.68, 0.213, 6.15, 0.091, 0.108, metal);
  entry.box(0, 4.75, 0.21, 6.14, 0.077, 0.44, trim);
  for (let k = -3; k <= 3; k++) entry.box(k, 6.72, 0.16, 0.08, 4.03, 0.16, metal);
  entry.box(0, 8.82, 0.66, 7.4, 0.25, 1.54, trim);
  for (const u of [265.43, 271.12]) {
    const railPoint = (k, y) => xyz([u, 129.6 + 0.4 * k], 0.162 * (k + 1) + y);
    for (let k = 0; k <= 28; k += 4) {
      post(rails, railPoint(k, 0), railPoint(k, 0.96), 0.032);
      post(rails, railPoint(k, 0), railPoint(k, 0.055), 0.078);
    }
    for (const y of [0.53, 0.96]) post(rails, railPoint(0, y), railPoint(28, y), 0.033);
    post(rails, railPoint(28, 0.96), xyz([u, 141.71], 5.66), 0.033);
  }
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
  for (const [start, end] of openings) {
    const f = at(R - 1.17, (start + end) / 2);
    for (const u of [-0.92, 0.92]) {
      f.box(u, soffit - 0.026, 0, 0.31, 0.052, 0.31, '#66645d');
      f.box(u, soffit - 0.06, 0, 0.246, 0.026, 0.246, '#fff4d4');
    }
  }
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
  // Separate reveal at each of the three open bays, below the curved deck.
  for (const [left, right] of openings) {
    const dir = arc(33.25, left, right, 2);
    const f = facing(dir[0], dir[2]);
    f.box(0, 3.409, 0, distance(dir[0], dir[2]), 0.1, 0.54, '#695c51');
    f.box(0, 3.348, 0, 1.84, 0.034, 0.175, '#e4decd');
  }
  // Close the side of the sub-stair enclosure all the way to the landing.
  // The piers remain open to the sheltered steps from the front.
  wall(brick, polar(26, -59), polar(R, -59), 0, top);
  wall(brick, polar(28, -59), polar(28, -55), 0, soffit);
  wall(brick, polar(28, -7), polar(R, -7), 0, top);
  wall(brick, polar(R, -62), polar(R, -57), 0, top);
  // The low walls step down twice beyond the lettered wall towards the
  // shadowed side entrance. They are independent of the raised arcade.
  for (const [start, end, y] of [
    [-7, -2.2, 3.51],
    [-2.2, 2.43, 2.98],
  ]) {
    ring(brick, 31.26, 32.19, start, end, 0.025, y, 4);
    ring(stone, 31.19, 32.25, start, end, y, y + 0.112, 4);
  }
  // The right-hand opening looks into a real recess, with two projecting
  // stone courses and a utility control on its back wall (photo 1079).
  const recess = at(31.6, -30.38);
  for (const [x, y, w] of [
    [-0.53, 2.09, 2.62],
    [1.28, 2.58, 0.92],
    [0, 3.06, 3.97],
  ]) {
    recess.box(x, y, 0.058, w, 0.118, 0.177, '#c6b5a6');
    recess.box(x, y - 0.073, 0.04, w, 0.03, 0.113, '#5e4539');
  }
  recess.box(-0.23, 1.06, 0.071, 0.24, 0.34, 0.129, '#48708b');
  recess.box(-0.23, 1.07, 0.146, 0.19, 0.24, 0.035, '#6c91a1');
  for (const y of [1.02, 1.12]) recess.box(-0.23, y, 0.169, 0.1, 0.014, 0.018, '#42525a');
  // A small blue directory beside the second stair; paint a diagram only,
  // avoiding invented opening hours, room assignments or QR codes.
  const board = at(34.42, -37.5),
    directory = canvas(160, 288),
    info = directory.getContext('2d');
  info.fillStyle = '#31577a';
  info.fillRect(0, 0, 160, 288);
  info.fillStyle = '#a55940';
  info.fillRect(2, 2, 156, 39);
  info.fillStyle = '#f2ede2';
  info.fillRect(9, 49, 142, 124);
  info.font = 'bold 17px "Microsoft YaHei",sans-serif';
  info.textAlign = 'center';
  info.fillText('图书馆导览', 80, 28);
  for (let i = 0; i < 5; i++) {
    info.fillStyle = '#94a0ab';
    info.fillRect(15, 58 + i * 22, 14, 15);
    info.fillStyle = '#bec5c7';
    info.fillRect(35, 60 + i * 22, 103 - 8 * (i % 3), 4);
    info.fillRect(35, 67 + i * 22, 84 - 11 * (i % 3), 3);
  }
  info.fillStyle = '#92b6c6';
  for (let k = 0; k < 6; k++) info.fillRect(13, 192 + k * 9, 117 - (k % 3) * 14, 2);
  const directoryFace = batch('porch wayfinding', directory, 0xffffff);
  board.box(0, 0.974, 0, 0.94, 1.86, 0.127, '#547082');
  for (const x of [-0.41, 0.41]) board.box(x, 0.058, 0.012, 0.119, 0.086, 0.58, '#3a4d5c');
  quad(
    directoryFace,
    board.xyz(-0.44, 0.088, 0.076),
    board.xyz(0.44, 0.088, 0.076),
    board.xyz(0.44, 1.874, 0.076),
    board.xyz(-0.44, 1.874, 0.076),
  );
  along(arc(R, -57, -7, 35), (a, z) => {
    const f = facing(a, z);
    f.box(0, top, 0.01, distance(a, z) + 0.02, 0.1, 0.23, '#aa998a');
    f.box(0, top - 0.07, 0.011, distance(a, z) + 0.02, 0.044, 0.126, '#684636');
    for (let k = -3; k <= 3; k++)
      f.box((k * distance(a, z)) / 7, top - 0.199, 0.013, 0.014, 0.212, 0.018, '#c6a38b');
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
  raised(3.72, 2.28, 0.85, '圖 書 館', '"STKaiti","KaiTi",serif');
  raised(3.01, 3.26, 0.347, '北京邮电大学沙河校区', '"SimSun",serif');
  raised(2.73, 3.88, 0.135, 'Beijing University of Posts and Telecommunications', 'Georgia,serif');
  at(R, -23.25).box(0, 0.52, 0.05, 0.21, 0.24, 0.11, cream);

  // Stone columns and round stainless steel rails, instanced rather than
  // creating an object per post. The cylindrical stone is subtly mottled.
  function post(list, a, b, r) {
    list.push([new T.Vector3(...a), new T.Vector3(...b), r]);
  }
  const colonnade = [-63, -55, -45, -35.6, -24.6, -13.6];
  for (const angle of colonnade) {
    const p = polar(33.43, angle);
    post(shafts, xyz(p, top), xyz(p, 23.45), 0.443);
    post(shafts, xyz(p, top), xyz(p, top + 0.16), 0.48);
    post(rails, xyz(p, top + 0.16), xyz(p, top + 0.205), 0.439);
    post(shafts, xyz(p, 23.34), xyz(p, 23.45), 0.468);
    for (const y of [9.37, 14.03, 18.71]) post(rails, xyz(p, y), xyz(p, y + 0.024), 0.449);
    const rib = at(31.43, angle);
    rib.box(0, 23.09, 0, 0.53, 0.73, 4.4, '#8c8375');
    rib.box(0, 22.73, 0, 0.55, 0.056, 4.41, '#736c62');
  }
  // Shade under the overhang is broken into bays by the deep radial
  // beams. Short segments give the perimeter beam a continuous curve.
  along(arc(33.43, -63.5, -11.7, 28), (a, z) => {
    const f = facing(a, z);
    f.box(0, 23.1, 0, distance(a, z) + 0.055, 0.72, 0.49, '#a19382');
  });
  for (let i = 1; i < colonnade.length; i++) {
    const angle = (colonnade[i - 1] + colonnade[i]) / 2;
    const f = at(31.86, angle);
    f.box(0, 23.407, 0, 1.12, 0.078, 0.28, '#625949');
    f.box(0, 23.36, 0, 1.02, 0.036, 0.204, '#eadfc4');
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
  // The stepped parapet returns to the facade behind the stair landing.
  for (let k = 0; k < 4; k++) {
    const a = -78 + 2 * k,
      y = 6.96 - 0.36 * k;
    ring(brick, 39.5, 40.15, a, a + 2, 0, y, 2);
    ring(stone, 39.44, 40.21, a, a + 2, y, y + 0.145, 2);
  }
  ring(stone, 28.4, 39.49, -78, -69, 0.026, top, 6);
  ring(stone, 28.4, 34.08, -69, -65, 0.027, top, 4);
  const endWall = facing(polar(29.44, -78), polar(40.14, -78));
  const extent = 10.7;
  for (const side of [-1, 1]) {
    const a = (x, y) => endWall.xyz(x, y, side * 0.31);
    quad(
      brick,
      a(-extent / 2, 0.028),
      a(extent / 2, 0.028),
      a(extent / 2, 5.56),
      a(-extent / 2, 5.56),
      6,
      3.1,
    );
  }
  endWall.box(0, 5.63, 0, extent + 0.14, 0.14, 0.78, '#b6a599');
  for (const radius of [34.3, 36.94, 39.38]) {
    const point = (k, h) => xyz(polar(radius, theta(k)), (top * k) / n + h);
    for (let k = 0; k < n; k += 5) {
      const next = Math.min(n, k + 5);
      post(rails, point(k, 0.04), point(k, 0.96), 0.036);
      if (radius > 39.3)
        for (let j = k + 1; j < next; j++) post(rails, point(j, 0.06), point(j, 0.93), 0.018);
      post(rails, point(k, 0.96), point(next, 0.96), 0.038);
      if (next === n) post(rails, point(n, 0), point(n, 0.96), 0.036);
    }
  }
  for (const a of [-50.3, -40.5]) {
    const f = at(28.5, a);
    for (let k = 0; k < 11; k++)
      f.box(0, 0.15 + k * 0.15, 4.47 - k * 0.33, 3.36, 0.3 + k * 0.3, 0.331, '#807875');
    for (const x of [-1.44, 1.44]) {
      post(rails, f.xyz(x, 1, 4.6), f.xyz(x, 4.23, 0.98), 0.035);
      for (const k of [0, 3, 6, 9]) {
        const z = 4.45 - 0.33 * k;
        post(rails, f.xyz(x, 0.3 * (k + 1), z), f.xyz(x, 1 + ((4.6 - z) * 3.23) / 3.62, z), 0.023);
      }
    }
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
