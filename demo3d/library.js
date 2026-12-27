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
  // Same centre as the circular reading room in shahe_library.py. Use true
  // plan bearings measured from the campus u axis. The first nosing is due
  // south (-90 degrees) and the flights climb west towards the vestibule.
  const polar = (r, a) => [281 + r * cos(a * rad), 188 + r * sin(a * rad)];
  const arc = (r, a, b, n) => Array.from({ length: n + 1 }, (_, i) => polar(r, a + ((b - a) * i) / n));
  const at = (r, a) => campusFrame(...polar(r, a), a * rad + pi / 2);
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
      float exposed=smoothstep(55.,68.,length(q-vec2(281.,188.)));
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
    if (id === 'lib_arcade' || id === 'lib_landing') continue;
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
        const lights = high && p[1] < 146.7 && p[0] > 266.8 && radius < 44;
        const bays = Math.max(1, Math.round(w / (outer ? 1.17 : 1.55)));
        wall(lights ? atrium : glass, a, z, lift, h, bays / 8, 3, cursor / 8);
        cursor += bays;
        // The entrance curtain wall descends a further storey behind the
        // porch columns. Respect the same mullion spacing at the corner.
        if (lights) {
          wall(atrium, a, z, 4.7, lift, bays / 8, 1, (cursor - bays) / 8);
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
      // South end of the west wing. The two tall openings face the
      // street and the vertical name faces west, on the return.
      if (id === 'lib_s' && i === 0) {
        wall(brick, a, z, 0, 10.63);
        slab(stone, 221.94, 136.22, 27.94, 0.6, 10.63, 10.77);
        for (const u of [236.38, 242.54]) punchedWindow(f, u - 235.9, 6.33, 1.74, 3.19);
        return;
      }
      if (id === 'lib_s' && i === pts.length - 1) {
        wall(brick, a, z, 0, 10.63);
        slab(stone, 221.92, 136.3, 0.63, 48.75, 10.63, 10.77);
        for (let j = 0; j < 8; j++) {
          const x = w / 2 - 7.65 - j * 5.35;
          punchedWindow(f, x, 5.68, 1.38, 3.19);
          if (j !== 0) punchedWindow(f, x - 2.11, 0.66, j === 2 ? 2.5 : 1.36, 3.29);
        }
        return;
      }
      if (id === 'lib_s' && i < 27) {
        wall(brick, a, z, 0, 4.68);
        wall(glass, a, z, 4.68, h, w / 10, 1);
        return;
      }
      wall(brick, a, z, lift, h);
      f.box(0, h - 0.012, 0.03, w + 0.04, 0.15, 0.25, '#aa9d8e');
      if (!lift) f.box(0, 0.14, 0.016, w, 0.28, 0.055, '#64544c');
      if (w < 5) return;
      const count = Math.floor(w / 4.9);
      for (let j = 0; j < count; j++) {
        for (let level = 0; level < 2; level++) {
          const x = (j + 0.5 - count * 0.5) * 4.9;
          punchedWindow(f, x, lift + 0.64 + level * 4.57, 2.2, 3.13);
        }
      }
    });
  }

  // Carry the south curtain down to the terrace at the end of the fins.
  // The secondary wing above the western walk has a full-height glass
  // return. Without it the drum appears to hover above the south doors.
  const lowerCorner = [249.8, 136.3];
  const elbow = polar(55.8, -108.3);
  const jamb = polar(43.65, -108.3);
  for (const [p, q] of [
    [lowerCorner, elbow],
    [elbow, jamb],
  ]) {
    const f = facing(p, q),
      width = distance(p, q),
      bays = Math.round(width / 1.38);
    wall(atrium, p, q, 4.69, 9.38, bays / 8, 1);
    for (let j = 0; j <= bays; j++)
      f.box(width * (j / bays - 0.5), 7.03, 0.071, 0.079, 4.69, 0.143, '#a0aeb1');
    for (const h of [4.86, 7.85, 9.29]) f.box(0, h, 0.07, width, 0.118, 0.185, '#858f92');
    f.box(0, 4.81, 0.07, width, 0.2, 0.36, '#635147');
  }
  flat(roof, [lowerCorner, elbow, jamb, [249.8, 147.56]], 9.34);
  wall(brick, [249.8, 136.3], [249.8, 147.65], 4.68, 9.37);
  for (let k = 0; k < 3; k++)
    punchedWindow(campusFrame(249.8, 138.43 + k * 3.21, pi / 2), 0, 5.48, 1.35, 2.91);
  // The upper canopy continues around the recessed ceremonial entrance and
  // ends over the court. Its soffit spans the white circular colonnade.
  const eaves = Array.from({ length: 129 }, (_, i) => {
    const a = (12.7 + (275.86 * i) / 128) * rad;
    return [281 + 57.2 * cos(a), 188 + 57.2 * sin(a)];
  });
  const outline = [...eaves, [299.2, 174.96], [248.65, 174.96], [248.65, 200.13]];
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
    [-1, [-45, -15, 1, 13]],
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
      if (y > 0 && u > 13) continue;
      main.box(u, 24.38, y * (12 + length / 2), 0.11, 0.035, length, '#837e73');
    }
    main.box(-8, 24.84, y * 10.75, 55, 1.05, 0.65, '#c3c0b5');
    main.box(-8, 25.39, y * 10.75, 55.12, 0.13, 0.77, '#e9e4d8');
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
  // Continue the atrium glass up to the southern roof lip.
  quad(
    rooflight,
    roofPoint(-33.16, 13.23),
    roofPoint(10.67, 13.23),
    roofPoint(10.67, 6.03),
    roofPoint(-33.16, 6.03),
    4.5,
    2.14,
  );
  for (let k = 0; k <= 18; k++) main.box(-33.16 + 2.435 * k, 24.3, 9.63, 0.116, 0.199, 7.26, '#38484b');
  for (const d of [6.03, 9.57, 13.13]) main.box(-11.23, 24.258, d, 44.04, 0.145, 0.112, '#697a7d');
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
    for (let i = -44; i < (side > 0 ? 44 : 12); i += 1.35) {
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
    main.box(12.5 + sign * 2.36, 22.62, 0.35, 0.27, 0.81, 25.84, '#9b998f');
    for (const y of [10.36, 14.29, 18.36, 22.11])
      main.box(12.5 + sign * 2.6, y, 0.35, 0.47, 0.29, 25.84, '#a6a59e');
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
      [216.8, 117.4],
      [345.1, 117.4],
      [338, 198.6],
      [296, 198.6],
      [286, 156],
      [216.8, 137.13],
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
  // Radial bands and small seating beds in the east court are separate
  // from the entrance. Low granite curbs never turn into a second stair.
  for (const radius of [32.8, 41.4, 50.6, 57.8]) {
    const start = radius < 40 ? -48 : -53;
    for (const a of [start, -33, -14]) {
      const b = a === start ? -38 : a + 13;
      if (b <= a) continue;
      const line = (r1, r2, h, batch) => flat(batch, [...arc(r1, a, b, 15), ...arc(r2, b, a, 15)], h);
      line(radius - 0.26, radius + 0.26, 0.038, stone);
      line(radius - 0.48, radius - 0.35, 0.039, roof);
      if (radius > 34 && radius < 55) {
        ring(roof, radius + 0.62, radius + 2.68, a + 0.3, b - 0.3, 0.024, 0.24, 12);
        ring(stone, radius + 0.55, radius + 2.75, a + 0.2, b - 0.2, 0.24, 0.31, 12);
        line(radius + 1.02, radius + 2.27, 0.317, brick);
      }
    }
  }
  // West-facing three-character title at the southwest corner.
  const sw = campusFrame(222, 138.43, -pi / 2);
  [...'圖書館'].forEach((ch, k) =>
    sw.sign(0, 8.49 - 1.76 * k, 0.095, 1.48, 1.64, ch, '#956a46', '#00000000'),
  );
  sw.box(0.05, 4.03, 0.135, 0.227, 0.201, 0.183, '#9b3e26');
  for (let j = 0; j < 7; j++)
    sw.box(-22.25, 0.18 + 0.038 * j, 0.083, 48.6, 0.024, 0.102, j % 2 ? '#885845' : '#986451');
  slab(brick, 222, 136.3, 27.8, 0.49, 9.35, 10.63);
  slab(brick, 222, 136.3, 0.49, 48.7, 9.35, 10.63);
  // Granite is laid in long slabs. Give each course its own UV interval
  // instead of stretching the courtyard's square tiles over a tall solid box.
  const granite = canvas(768, 256),
    rock = granite.getContext('2d');
  rock.drawImage(photos.concrete_tiles_02, 36, 28, 83, 78, 0, 0, 768, 256);
  rock.fillStyle = '#a19f9cca';
  rock.fillRect(0, 0, 768, 256);
  for (let j = 0; j < 54000; j++) {
    const q = (j * 1.753 + sin(j * 31.32)) * 331.7;
    rock.fillStyle = j % 3 ? '#fffaf441' : '#39363169';
    rock.fillRect(q % 768, (j * 37.141 + cos(q) * 27.7) % 256, 1.24, 1.34);
  }
  for (let i = 0; i < 4; i++) {
    rock.fillStyle = ['#1f212213', '#fffdef0f', '#1421200b', '#fffcec06'][i];
    rock.fillRect(i * 192, 0, 192, 256);
    rock.fillStyle = '#393736a9';
    rock.fillRect(i * 192, 0, 1.4, 256);
    rock.fillStyle = '#ddd8ce';
    rock.fillRect(i * 192 + 1.4, 0, 1.15, 256);
  }
  stairs.m.map = surface(granite);
  stairs.m.map.wrapS = stairs.m.map.wrapT = T.RepeatWrapping;
  stairs.m.color.setHex(0xd2d2d2);
  const tread = batch('flamed granite', granite, 0xf5f6f6);
  const nosing = batch('granite arris', granite, 0xfffbf4);
  const darkRails = [];
  function step(a, b, c, d, low, high, k) {
    const w = distance(a, b) / 4.4,
      u = (k % 2) * 0.125,
      v = (k * 0.27) % 0.74;
    const A = xyz(a, high),
      B = xyz(b, high);
    quad(stairs, xyz(a, low), xyz(b, low), xyz(b, high - 0.019), xyz(a, high - 0.019), w, 0.11, u, v);
    quad(nosing, xyz(a, high - 0.019), xyz(b, high - 0.019), B, A, w, 0.016, u, v + 0.11);
    quad(tread, A, B, xyz(c, high), xyz(d, high), w, 0.24, u, v);
  }
  function railRun(path, pieces, attached = 0, dark = false) {
    const group = dark ? darkRails : rails;
    for (let i = 0; i <= pieces; i++) {
      const t = i / pieces,
        p = path(t, 0.91, 0);
      if (i) post(group, path((i - 1) / pieces, 0.91, 0), p, 0.024);
      if (attached) {
        post(group, path(t, 0.815, 0), p, 0.015);
        post(group, path(t, 0.815, 0), path(t, 0.815, attached), 0.017);
      } else {
        post(group, path(t, 0, 0), p, 0.021);
        post(group, path(t, 0, 0), path(t, 0.037, 0), 0.056);
      }
    }
  }

  // Hongyan Road elevation. The western flight climbs east between the
  // parallel brick walls. The ground-level slot next to it stays open.
  const grade = 0.032,
    top = 4.7;
  const end = 232.75,
    foot = 222,
    north = 132.05,
    south = 127.7;
  const west = campusFrame(235.08, 134.52, -pi / 2);
  flat(
    court,
    [
      [214.62, 120.94],
      [222, 120.94],
      [222, 136.38],
      [214.62, 136.38],
    ],
    0.038,
  );
  slab(stone, 222, 132.77, 12.98, 3.53, 0.031, 0.063);
  slab(stone, end, 132.77, 2.39, 3.53, 4.02, top - 0.03);
  west.box(0, 4.04, 1.11, 3.49, 0.08, 2.34, '#726965');
  west.box(0, 1.997, 0.02, 3.54, 4, 0.18, '#303235');
  wall(glass, [234.95, 136.27], [234.95, 132.8], 0.064, 3.68, 0.38, 1);
  for (const x of [-1.68, -0.82, 0, 0.82, 1.68]) west.box(x, 1.88, 0.2, 0.067, 3.64, 0.095, '#464849');
  west.box(0, 2.56, 0.21, 3.5, 0.102, 0.14, '#4f5252');
  fittings(west, 0.065, 1.54, 0.22);

  function parapet(x, y, w, depth, base, h) {
    slab(brick, x, y, w, depth, base, h);
    slab(stone, x - 0.053, y - 0.067, w + 0.106, depth + 0.134, h, h + 0.123);
    campusFrame(x + w / 2, y).box(0, h - 0.14, 0.008, w, 0.027, 0.019, '#a16f52');
  }
  // The rear wall is interrupted above the first landing. The long front
  // wall carries a double louvre and the service door seen from the street.
  for (const [v, h] of [
    [south - 0.72, 5.57],
    [north, 6.24],
  ]) {
    slab(stone, foot - 0.24, v, end - foot + 0.24, 0.72, 0.018, 0.38);
    parapet(foot - 0.24, v, end - foot + 0.24, 0.72, 0.38, h);
    const cheek = campusFrame(foot - 0.24, v + 0.36, -pi / 2);
    for (let k = -4; k <= 4; k++) cheek.box(k * 0.079, h - 0.132, 0.008, 0.006, 0.264, 0.013, '#c2967e');
    cheek.box(0, h - 0.278, 0.008, 0.715, 0.012, 0.016, '#b6927a');
  }
  const westRuns = [
    [foot, 227.15, grade, 2.44, 15],
    [228.35, end, 2.44, top, 14],
  ];
  for (const [from, to, lo, hi, n] of westRuns) {
    const d = (to - from) / n,
      h = (hi - lo) / n;
    for (let k = 0; k < n; k++) {
      const u = from + k * d;
      step([u, north], [u, south], [u + d, south], [u + d, north], lo + k * h, lo + (k + 1) * h, k);
    }
    for (const [v, side] of [
      [south, 1],
      [north, -1],
    ]) {
      const path = (t, z, off) =>
        xyz([from + d * (0.52 + (n - 1) * t), v + side * 0.109 + off], lo + h * (1 + (n - 1) * t) + z);
      railRun(path, 5, -side * 0.115, true);
      for (const t of [0, 1]) post(darkRails, path(t, 0.91, 0), path(t, 0.91, -side * 0.115), 0.024);
      for (const k of [1, 8, 13]) {
        const f = campusFrame(from + (k + 0.51) * d, v, side > 0 ? pi : 0);
        f.box(0, lo + h * (k + 1) + 0.29, 0.011, 0.183, 0.11, 0.03, '#756d5d');
        f.box(0, lo + h * (k + 1) + 0.29, 0.029, 0.137, 0.065, 0.014, '#f1e7d2');
      }
    }
  }
  slab(tread, 227.15, south, 1.2, north - south, 2.36, 2.44);
  // Joined terrace: the east end meets the radial top landing. Its visible
  // sides follow the supporting walls, with no cross-wall through the path.
  const longDeck = buildings
    .find((b) => b.id === 'lib_landing')
    .pts.map(([x, y]) => [x * c + y * s, -x * s + y * c]);
  flat(tread, longDeck, top);
  flat(roof, longDeck, 4.04, true);
  wall(brick, [end, south], [end, 132.77], 0, top);
  wall(brick, [end, 132.77], [235.1, 132.77], 0, 4.05);
  wall(brick, [261.32, 126.98], [261.32, 132.56], 0, top);
  slab(brick, end, 126.98, 28.61, 1.12, 0, top - 0.01);
  // The west gallery continues around the back of the inner parapet.
  for (const [x, span] of [
    [222, 12.58],
    [239.72, 23.11],
  ]) {
    const front = campusFrame(x + span / 2, 132.05);
    front.box(0, 6.13, 0.009, span, 0.026, 0.024, '#8d5542');
    for (const d of [1.36, 3.2]) front.box(-span / 2 + d, 5.59, -0.76, 0.12, 0.19, 0.068, '#644638');
  }
  // Recessed west side door under the slab and a short guard at its edge.
  const guard = (v, h) => xyz([232.92, v], h);
  post(darkRails, guard(132.81, 5.78), guard(136.28, 5.78), 0.032);
  for (let i = 0; i <= 26; i++) {
    const v = 132.81 + (3.47 * i) / 26;
    post(darkRails, guard(v, top), guard(v, 5.78), 0.015);
  }
  parapet(232.75, north, 1.83, 0.72, top, 6.24);
  parapet(239.72, north, 23.11, 0.72, top, 6.24);
  parapet(232.75, 126.98, 39.51, 0.72, top, 5.57);
  slab(brick, 261.29, 126.98, 10.97, 0.72, 0.03, top);
  slab(stone, 261.3, 126.97, 10.96, 2.03, top - 0.18, top);
  wall(brick, [272.26, 126.98], [272.26, 129.0], 0.03, top);
  wall(brick, [261.3, 128.99], [272.26, 128.99], 0.03, top);
  // Weathering strips and brick reveals on the long street wall.
  const curb = campusFrame(247.08, 126.98);
  for (let k = 0; k < 8; k++)
    curb.box(0, 0.23 + k * 0.061, 0.006, 50.08, 0.016, 0.018, k % 2 ? '#9a7158' : '#805341');
  for (let i = 0; i < 6; i++) curb.box(4.95 + i * 2.31, 2.49, 0.016, 0.038, 4.21, 0.047, '#704534');
  for (let i = 0; i < 3; i++) {
    const t = 253.45 + 3.18 * i;
    const p = campusFrame(t, 126.98);
    p.box(0, 2.92, 0.038, 2.52, 2.32, 0.088, '#784331');
    for (const q of [-1, 1]) p.box(q * 1.216, 2.96, 0.108, 0.082, 2.37, 0.116, '#a86649');
    p.box(0, 1.76, 0.13, 2.56, 0.081, 0.16, '#a06449');
    for (let j = 0; j < 19; j++) p.box(0, 1.89 + j * 0.116, 0.112, 2.39, 0.089, 0.102, '#8c513a');
  }
  // The low street plinth runs on past the high parapet and ends in a rake.
  const plinth = campusFrame(278.72, 126.98);
  for (const d of [0, -0.42]) {
    const p = (x, h) => plinth.xyz(x, h, d);
    quad(brick, p(-6.46, 0), p(2.53, 0), p(2.53, 0.32), p(-6.46, 2.17), 5.1, 1.2);
  }
  quad(
    stone,
    plinth.xyz(-6.46, 2.17, 0.06),
    plinth.xyz(2.53, 0.32, 0.06),
    plinth.xyz(2.53, 0.32, -0.48),
    plinth.xyz(-6.46, 2.17, -0.48),
    2.4,
    0.23,
  );
  wall(brick, [281.25, 126.98], [281.25, 127.4], 0.03, 0.32);
  const wallFace = campusFrame(237.64, 126.98);
  for (const u of [-7.84, -6.97]) {
    wallFace.box(u, 1.95, 0.034, 0.795, 0.95, 0.1, '#442d27');
    for (let k = 0; k < 11; k++) wallFace.box(u, 1.52 + 0.085 * k, 0.094, 0.783, 0.045, 0.122, '#9b5741');
  }
  wallFace.box(0, 1.61, 0.054, 1.88, 3.21, 0.125, '#382925');
  for (const s of [-1, 1]) wallFace.box(s * 0.39, 1.38, 0.136, 0.765, 2.47, 0.075, '#6a3d31');
  wallFace.box(0, 3.23, 0.17, 2.16, 0.154, 0.41, '#bfaf9a');
  fittings(wallFace, 0.12, 1.56, 0.205);
  for (let k = 0; k < 3; k++)
    wallFace.box(0, 0.145 - k * 0.045, 0.33 + k * 0.24, 1.98, 0.07, 0.26, '#b5afa6');
  for (const [u, w] of [
    [229.77, 13.05],
    [251.0, 22.7],
    [272.9, 18.91],
  ]) {
    slab(roof, u - w / 2, 124.56, w, 1.47, 0.028, 0.114);
    slab(stone, u - w / 2, 124.53, w, 0.15, 0.079, 0.21);
  }

  // South entrance on the plaza side. Cut actual openings all the way through the arc of
  // brickwork. The deep reveals and cantilevered lintels cast real shadows.
  const R = 52.5,
    soffit = 4.11,
    door = 3.44;
  const openings = [
    [-95.378, -91.328],
    [-89.456, -84.808],
    [-82.816, -77.902],
  ];
  const soffitPlan = [...arc(R, -95.378, -64.888, 40), ...arc(46.4, -64.888, -95.378, 40)];
  flat(stone, soffitPlan, top + 0.009);
  flat(roof, soffitPlan, soffit, true);
  for (const [start, end] of openings) {
    const f = at(R - 1.17, (start + end) / 2);
    for (const u of [-0.92, 0.92]) {
      f.box(u, soffit - 0.026, 0, 0.31, 0.052, 0.31, '#66645d');
      f.box(u, soffit - 0.06, 0, 0.246, 0.026, 0.246, '#fff4d4');
    }
  }
  let prev = -95.378;
  for (const [start, end] of [...openings, [-64.888, -64.888]]) {
    if (start > prev) ring(brick, R - 0.67, R, prev, start, 0, top, Math.ceil((start - prev) / 2));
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
  along(arc(46.4, -95.378, -64.888, 24), (a, z) => wall(brick, a, z, 0.02, soffit));
  along(arc(50, -83.214, -77.57, 6), (a, z) => wall(brick, a, z, 0, soffit));
  // Recessed sill behind the closed end of the arc. The lower plant room
  // sits under the outer walkway rather than opening onto the upper floor.
  flat(stone, [...arc(46.45, -95.378, -70.85, 22), ...arc(43.38, -70.85, -95.378, 22)], 4.703);
  wall(brick, polar(43.38, -70.85), polar(46.45, -70.85), 0, top);
  // Separate reveal at each of the three open bays, below the curved deck.
  for (const [left, right] of openings) {
    const dir = arc(51.65, left, right, 2);
    const f = facing(dir[0], dir[2]);
    f.box(0, 3.409, 0, distance(dir[0], dir[2]), 0.1, 0.54, '#695c51');
    f.box(0, 3.348, 0, 1.84, 0.034, 0.175, '#e4decd');
  }
  wall(brick, polar(46.4, -64.888), polar(R, -64.888), 0, top);
  wall(brick, polar(46.4, -95.378), polar(48.96, -95.378), 0, top);
  wall(stone, polar(48.96, -95.378), polar(51.84, -95.378), soffit, top);
  const sideReturn = polar(46.4, -64.888);
  wall(brick, [294.28, 145.79], sideReturn, 0.025, 4.68);
  flat(stone, [[294.28, 145.79], sideReturn, polar(46.4, -70.85), polar(43.38, -70.85)], 4.7);
  // The low walls step down twice beyond the lettered wall towards the
  // shadowed side entrance. They are independent of the raised arcade.
  for (const [start, end, y] of [
    [-64.888, -61.7, 3.51],
    [-61.7, -58.626, 2.98],
  ]) {
    ring(brick, 49.66, 50.59, start, end, 0.025, y, 4);
    ring(stone, 49.59, 50.65, start, end, y, y + 0.112, 4);
  }
  // The right-hand opening looks into a real recess, with two projecting
  // stone courses and a utility control on its back wall (photo 1079).
  const recess = at(50, -80.412);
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
  const board = at(52.82, -85.14),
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
  along(arc(R, -95.378, -64.888, 35), (a, z) => {
    const f = facing(a, z);
    f.box(0, top, 0.01, distance(a, z) + 0.02, 0.1, 0.23, '#aa998a');
    f.box(0, top - 0.07, 0.011, distance(a, z) + 0.02, 0.044, 0.126, '#684636');
    for (let k = -3; k <= 3; k++)
      f.box((k * distance(a, z)) / 7, top - 0.199, 0.013, 0.014, 0.212, 0.018, '#c6a38b');
  });
  // Paired raised labels on the curved wall. Alpha testing allows the Blender
  // and browser renderers to share the same transparent lettering masks.
  const label = at(R, -72.006);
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
    o.rotation.y = 0.33 + pi / 2 + -72.006 * rad;
    o.position.set(...label.xyz(0, y, 0));
    o.name = 'Shahe · ' + txt;
    scene.add(o);
    towers.push(o);
  }
  raised(3.72, 2.28, 0.85, '圖 書 館', '"STKaiti","KaiTi",serif');
  raised(3.01, 3.26, 0.347, '北京邮电大学沙河校区', '"SimSun",serif');
  raised(2.73, 3.88, 0.135, 'Beijing University of Posts and Telecommunications', 'Georgia,serif');
  at(R, -75.678).box(0, 0.52, 0.05, 0.21, 0.24, 0.11, cream);

  // Stone columns and round stainless steel rails, instanced rather than
  // creating an object per post. The cylindrical stone is subtly mottled.
  function post(list, a, b, r) {
    list.push([new T.Vector3(...a), new T.Vector3(...b), r]);
  }
  // Five bayside columns in the full elevation (shahefengmao1).
  // The first two land on the stair divider, clear of the walking line.
  const colonnade = [-104.15, -95.9, -87.65, -79.4, -71.15];
  for (const angle of colonnade) {
    const p = polar(51.83, angle);
    const seat = angle === colonnade[0] ? 5.862 : angle === colonnade[1] ? 4.752 : top;
    post(shafts, xyz(p, seat), xyz(p, 23.45), 0.443);
    post(shafts, xyz(p, seat), xyz(p, seat + 0.16), 0.48);
    post(rails, xyz(p, seat + 0.16), xyz(p, seat + 0.205), 0.439);
    post(shafts, xyz(p, 23.34), xyz(p, 23.45), 0.468);
    for (const y of [9.37, 14.03, 18.71]) post(rails, xyz(p, y), xyz(p, y + 0.024), 0.449);
    const rib = at(48.14, angle);
    rib.box(0, 23.09, 0, 0.58, 0.73, 10.34, '#9b9388');
    rib.box(0, 22.73, 0, 0.6, 0.056, 10.34, '#756c64');
  }
  // Deep radial beams are visible from both approaches.
  along(arc(51.83, -107, -71.1, 33), (a, z) => {
    const f = facing(a, z);
    f.box(0, 23.1, 0, distance(a, z) + 0.055, 0.72, 0.49, '#a19382');
  });
  for (let i = 1; i < colonnade.length; i++) {
    const angle = (colonnade[i - 1] + colonnade[i]) / 2;
    const f = at(50.26, angle);
    f.box(0, 23.407, 0, 1.12, 0.078, 0.28, '#625949');
    f.box(0, 23.36, 0, 1.02, 0.036, 0.204, '#eadfc4');
  }
  // The court stairs turn in three runs. Landings, masonry, wall
  // brackets and the covered approach use the same station angles. See
  // university photo 1079 and the reverse view from the admissions office.
  const ledge1 = grade + (top - grade) / 3,
    ledge2 = grade + ((top - grade) * 2) / 3;
  const level = (inner, outer, a, b, h) => {
    const segments = Math.max(2, Math.ceil(Math.abs(a - b) / 1.1));
    flat(tread, [...arc(outer, a, b, segments), ...arc(inner, b, a, segments)], h);
  };
  function flight(l, r, start, end, lo, hi, count, supports) {
    const angle = (k) => start + ((end - start) * k) / count;
    const h = (hi - lo) / count;
    for (let k = 0; k < count; k++) {
      const a = angle(k),
        b = angle(k + 1),
        rise = lo + (k + 1) * h;
      step(polar(l, a), polar(r, a), polar(r, b), polar(l, b), lo + h * k, rise, k);
      for (const radius of [l, r]) wall(stairs, polar(radius, a), polar(radius, b), grade, rise);
    }
    for (const [radius, off = 0] of supports) {
      const path = (t, z, offset) =>
        xyz(polar(radius + offset, angle(0.47 + t * (count - 1))), lo + (1 + t * (count - 1)) * h + z);
      railRun(path, off ? 4 : 3, off);
      for (const t of [0, 1]) {
        if (off) post(rails, path(t, 0.91, 0), path(t, 0.91, off), 0.023);
        else post(rails, path(t, 0.91, 0), path(t, 0.79, 0), 0.024);
      }
    }
  }
  // On the plaza side the lower run is wider than the following runs.
  // The stainless handrails stop on the landings. No inclined tube
  // runs across a horizontal path or floats over the last riser.
  flight(52.52, 58.76, -90, -93.645, grade, ledge1, 10, [[52.63], [54.24], [56.06], [58.69]]);
  level(52.5, 58.19, -93.645, -95.378, ledge1);
  flight(52.52, 58.19, -95.378, -99.123, ledge1, ledge2, 10, [[52.63, -0.14], [55.02], [58.07, 0.14]]);
  level(52.5, 57.4, -99.123, -100.896, ledge2);
  flight(52.52, 57.4, -100.896, -104.714, ledge2, top, 10, [
    [52.63, -0.14],
    [57.28, 0.14],
  ]);
  level(43.41, 56.68, -104.714, -109.508, top);
  // Low granite edging and a comb of flat balusters on the exposed
  // outside of the lowest landing. The rest of the rise has solid sides.
  for (let j = 1; j < 18; j++) {
    const a = -90 - (3.645 * (j + 0.4)) / 19,
      q = polar(58.69, a),
      k = Math.floor(((j + 0.4) * 10) / 19);
    const h = grade + ((k + 1) * (ledge1 - grade)) / 10;
    post(rails, xyz(q, h), xyz(q, grade + (ledge1 - grade) * ((j + 0.4) / 19 + 0.053) + 0.91), 0.014);
  }
  const apron = campusFrame(275.26, 127.24);
  function apronPost(u, h) {
    return apron.xyz(u, h, 0);
  }
  post(rails, apronPost(-3, 3.06), apronPost(1, 3.06), 0.033);
  post(rails, apronPost(1, 3.06), apronPost(5.98, 1.19), 0.033);
  for (let i = 0; i <= 72; i++) {
    const u = -3 + (8.98 * i) / 72,
      h = 3.06 - Math.max(0, u - 1) * 0.375;
    const base = 2.17 - ((u + 3) * 1.85) / 8.99;
    post(rails, apronPost(u, base), apronPost(u, h), 0.018);
  }
  // Stepped outer cheek walls keep their backs towards the garden.
  // Projecting coping and a header course break the brick at each level.
  function cheek(r1, r2, a, b, y) {
    const n = Math.ceil((b - a) / 1.3);
    ring(brick, r1, r2, a, b, 0.022, y, n);
    ring(stone, r1 - 0.048, r2 + 0.048, a - 0.065, b + 0.065, y, y + 0.112, n);
    const p = polar(r1, b),
      q = polar(r2, b),
      f = facing(p, q),
      w = r2 - r1;
    f.box(0, y - 0.234, 0.002, w, 0.012, 0.024, '#c08d74');
    for (let i = 1; i < Math.round(w / 0.075); i++)
      f.box((i * w) / Math.round(w / 0.075) - w / 2, y - 0.113, 0.004, 0.009, 0.22, 0.019, '#bc9583');
  }
  cheek(58.19, 58.86, -109.535, -93.645, 3.86);
  cheek(57.4, 58.19, -109.535, -99.123, 5.18);
  cheek(56.68, 57.4, -109.535, -104.714, 6.14);
  // The brick wall between the main run and the passage ends at each
  // landing, allowing the two routes to meet through the first portal.
  cheek(51.5, 52.5, -99.123, -95.378, 4.64);
  cheek(51.5, 52.5, -104.714, -100.896, 5.75);
  // Finish the east end of the upper terrace where the straight and
  // curved parapets meet. Close the spandrel without crossing either flight.
  const apronEnd = polar(58.86, -98.54);
  flat(tread, [[261.28, 128.98], [272.26, 128.98], apronEnd, ...arc(58.86, -98.66, -109.53, 15)], top);
  wall(brick, [272.26, 128.98], apronEnd, 0, top);
  wall(brick, polar(56.68, -109.508), polar(58.86, -109.508), 0.03, 5.2);
  parapet(271.82, 127.5, 0.44, 2.43, top, 5.57);
  ring(brick, 58.84, 59.12, -109.53, -98.62, top, 5.54, 15);
  ring(stone, 58.78, 59.17, -109.53, -98.62, 5.54, 5.65, 15);
  // The inner edge of the stair descends beside the reading-room wall.
  // The pedestrian path on the gallery side stays level at the upper sill.
  flat(stone, [...arc(48.96, -104.714, -95.378, 15), ...arc(43.38, -95.378, -104.714, 15)], top);
  ring(brick, 48.55, 48.96, -104.714, -95.378, 0.015, 5.67, 14);
  ring(stone, 48.49, 49, -104.714, -95.378, 5.67, 5.765, 14);
  wall(brick, polar(46.37, -95.378), polar(48.96, -95.378), 4.02, top);
  // A narrow gap under the arcade connects the lower door to its landing.
  flat(roof, [...arc(46.43, -104.714, -95.378, 15), ...arc(43.38, -95.378, -104.714, 15)], 4.03, true);
  // Landing and panel behind the upper corner of the glass curtain.
  // Full-height glazed return over the upper threshold.
  along(arc(47.19, -110.25, -104.71, 5), (a, b) => wall(atrium, a, b, top, 9.45));
  wall(atrium, polar(47.19, -110.25), polar(43.45, -110.25), top, 9.45);
  wall(atrium, polar(47.19, -104.71), polar(43.45, -104.71), top, 9.45);
  flat(roof, [...arc(47.2, -110.25, -104.71, 5), ...arc(43.45, -104.71, -110.25, 5)], 9.46);
  for (const a of [-110.25, -109.04, -107.78, -106.52, -105.26, -104.71]) {
    const m = at(47.22, a);
    m.box(0, 7, 0.018, 0.092, 4.68, 0.146, metal);
  }
  const lobby = at(47.5, -107.078);
  lobby.box(0, 6.57, 0.018, 4.32, 3.76, 0.18, '#26363c');
  for (let j = -2; j <= 2; j++) lobby.box(j * 1.05, 6.58, 0.18, 0.074, 3.72, 0.13, metal);
  for (let j = -2; j < 2; j++)
    quad(
      lobbyGlass,
      lobby.xyz(j * 1.05, top, 0.136),
      lobby.xyz((j + 1) * 1.05, top, 0.136),
      lobby.xyz((j + 1) * 1.05, 8.34, 0.136),
      lobby.xyz(j * 1.05, 8.34, 0.136),
    );
  lobby.box(0, 7.42, 0.18, 4.22, 0.094, 0.18, metal);
  fittings(lobby, top, 1.9, 0.254);

  // Inside the second portal ten short risers reach the first landing.
  // There is a clear route across that landing, not stairs into a wall.
  const inside = at(48.89, -87.165);
  for (let k = 0; k < 10; k++) {
    const f = 52.33 - 0.331 * k,
      h = grade + ((ledge1 - grade) * (k + 1)) / 10;
    const point = (x, v) => polar(v, -87.165 + x * 1.109);
    step(
      point(-1.74, f),
      point(1.74, f),
      point(1.74, f - 0.331),
      point(-1.74, f - 0.331),
      grade + ((ledge1 - grade) * k) / 10,
      h,
      k,
    );
  }
  for (const x of [-1.46, 1.46])
    railRun((t, z) => inside.xyz(x, grade + (ledge1 - grade) * (0.1 + 0.9 * t) + z, 3.276 - 2.979 * t), 3);
  level(47.7, 49.02, -85.173, -89.323, ledge1);
  level(47.7, 51.8, -89.323, -95.378, ledge1);
  level(51.79, 52.52, -93.645, -95.378, ledge1);
  wall(stairs, polar(51.8, -93.645), polar(52.5, -93.645), grade, ledge1);
  const innerWall = at(48.79, -92.204);
  innerWall.box(0, 2.71, 0, 4.19, 2.24, 0.135, '#414d52');
  for (const x of [-2, -1, 0, 1, 2]) innerWall.box(x, 2.74, 0.096, 0.054, 2.38, 0.109, '#9ba2a1');
  // A return parallel to the last two runs, separated by the cheek wall
  // in the reverse photograph. Its hidden connections are approximate.
  flight(48.96, 51.5, -95.378, -99.123, ledge1, ledge2, 10, [[51.37, 0.14]]);
  level(48.94, 52.52, -99.123, -100.896, ledge2);
  flight(48.96, 51.5, -100.896, -104.714, ledge2, top, 10, [[51.37, 0.14]]);

  // Three staggered wayfinding steles engraved with the library name and
  // a short floor directory. No image of the campus is baked into the signs.
  const guide = campusFrame(281.89, 128.25, 1.125);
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
    m.rotation.y = 0.33 + 1.125;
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
  cylinders(
    darkRails,
    new T.MeshStandardMaterial({ color: 0x514b48, metalness: 0.52, roughness: 0.33 }),
    'south stair handrails',
    10,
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
