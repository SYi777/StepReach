/* Campus renderer. Map (east, north) becomes Three (x, height, -z). */
function buildCampus(T, model, renderer, photos, baking = false) {
  const scene = new T.Scene(),
    V = T.Vector3,
    pi = Math.PI,
    tau = pi * 2;
  const size = 1536,
    res = 4096,
    scale = res / size;
  let seed = 843;
  function rand() {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  const canvas = (w, h) => {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    return c;
  };
  const ground = canvas(res, res),
    g = ground.getContext('2d');
  g.setTransform(scale, 0, 0, -scale, res / 2, res / 2);
  function path(pts, closed = false) {
    g.beginPath();
    pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
    if (closed) g.closePath();
  }
  function fill(c) {
    g.fillStyle = c;
    g.fill();
  }
  function stroke(c, w) {
    g.lineWidth = w;
    g.strokeStyle = c;
    g.stroke();
  }
  function oval(x, y, a, b, c) {
    g.beginPath();
    g.ellipse(x, y, a, b, 0, 0, tau);
    fill(c);
  }
  function box(x, y, w, h, c) {
    g.fillStyle = c;
    g.fillRect(x, y, w, h);
  }
  function surface(c) {
    let t = new T.CanvasTexture(c);
    t.colorSpace = T.SRGBColorSpace;
    t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    return t;
  }
  function add(geom, mat, parent = scene) {
    let m = new T.Mesh(geom, mat);
    parent.add(m);
    return m;
  }
  const basic = (opts) => new T.MeshBasicMaterial(opts);
  const lambert = (opts) => new T.MeshLambertMaterial(opts);
  function plane(size, h, mat) {
    const o = add(new T.PlaneGeometry(size, size, size > 500 ? 48 : 1, size > 500 ? 48 : 1), mat);
    o.rotation.x = -pi / 2;
    o.position.y = h;
    return o;
  }
  scene.fog = new T.FogExp2(0xe4eff6, 0.00046);
  const hemi = new T.HemisphereLight(0xdfeaff, 0xb3a997, 1.41);
  const sun = new T.DirectionalLight(0xfff0d6, 2.8);
  sun.position.set(87, 145, 52);
  const rim = new T.DirectionalLight(0xbfd6fb, 0.39);
  rim.position.set(160, 160, -240);
  scene.add(hemi, sun, rim, sun.target);
  const sky = add(
    new T.SphereGeometry(4200, 64, 36),
    basic({ map: surface(photos.sky), side: T.BackSide, depthWrite: false, fog: false }),
  );
  sky.material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <map_fragment>',
      `
      vec3 skySample=texture2D(map,vec2(vMapUv.x,min(1.,vMapUv.y+.033))).rgb;
      diffuseColor.rgb=mix(vec3(.776,.863,.922),skySample,smoothstep(.494,.562,vMapUv.y));
    `,
    );
  };
  sky.scale.x = -1;
  sky.rotation.y = 0.53;
  sky.renderOrder = -5;
  plane(7200, -6.5, basic({ color: 0xd9e3e5 }));
  const boxes = [],
    towers = [];
  const terrain = shaheLand(g, canvas, boxes);
  scene.userData.cycleGround = baking || !!photos.daylight;
  g.lineCap = g.lineJoin = 'round';
  box(-size / 2, -size / 2, size, size, '#929f78');
  // The ground outside the main campus is kept neutral. The west and south roads
  // continue beyond its boundary to establish the scale from street level.
  g.save();
  g.rotate(0.33);
  for (const [x, y, w, h] of [
    [-479, -640, 26, 1390],
    [-690, -342, 1350, 28],
    [505, -304, 19, 1260],
    [-685, 608, 1340, 20],
  ]) {
    box(x - 3.5, y - 3.5, w + 7, h + 7, '#c3bfac');
    box(x, y, w, h, '#6f7477');
    box(w < h ? x + w * 0.5 : x, w < h ? y : y + h * 0.5, w < h ? 0.5 : w, w < h ? h : 0.5, '#d3bb78');
  }
  g.restore();
  terrain.perimeter();
  path(model.border, true);
  stroke('#b9b7a3', 3.6);
  fill('#6d864d');
  g.save();
  g.clip();
  // Gentle landscaping, paths and the west sports fields.
  terrain.sites();
  for (const b of model.buildings) {
    path(b.pts, true);
    stroke('#b3ad99', 8);
    fill('#e6e5d8');
  }
  for (const a of model.areas) {
    path(a.polygon, true);
    if (a.status === '待建') {
      fill('#91895a');
      g.save();
      g.clip();
      g.save();
      g.rotate(0.33);
      for (let j = 0; j < 39; j++) box(-423, -82 + j * 4, 333, 1.77, j % 6 === 0 ? '#a4986955' : '#726e3a59');
      for (const x of [-395, -344, -297, -175, -167, -125]) box(x, -82, 1.26, 159, '#baaa79a8');
      box(-410, 49, 304, 2.4, '#b4a372');
      box(-410, -71, 304, 1.66, '#b4a372');
      g.restore();
      terrain.noise(0.119, 12);
      terrain.noise(0.171, 1.26);
      g.restore();
      continue;
    }
    if (a.kind === 'plaza') {
      fill('#b4a691');
      stroke('#b8afa6', 0.6);
      continue;
    }
    if (a.kind === 'water') {
      fill('#789660');
    } else {
      fill(a.kind === 'sports' ? '#698e83' : '#9ccda3');
      stroke('#e9efda', 2);
    }
  }
  g.save();
  g.translate(-294.25, 170.53);
  g.rotate(0.31);
  for (let i = 0; i < 6; i++) {
    g.beginPath();
    g.roundRect(-38 + i * 1.4, -83 + i * 1.4, 76 - i * 2.8, 166 - i * 2.8, 38 - i * 1.4);
    fill('#355490');
    stroke('#adc8e3', 0.38);
  }
  g.beginPath();
  g.roundRect(-29, -74, 58, 148, 29);
  fill('#26714b');
  for (let i = 0; i < 6; i++) box(-26, -47 + i * 16, 52, 8, '#327c52');
  g.strokeStyle = '#eff5d6';
  g.lineWidth = 0.55;
  g.strokeRect(-26, -47, 52, 94);
  g.strokeRect(-26, -47, 52, 47);
  g.beginPath();
  g.arc(0, 0, 8, 0, tau);
  g.stroke();
  for (let j of [-1, 1]) {
    g.strokeRect(-14, 32 * j, 28, 15 * j);
    g.strokeRect(-7, 42 * j, 14, 5 * j);
  }
  g.restore();
  for (let j = 0; j < 6; j++) {
    g.save();
    g.translate(-212 - j * 7.4, 106 + j * 24);
    g.rotate(0.307);
    box(-14, -9, 28, 18, j % 2 ? '#5d9dba' : '#679fae');
    g.strokeStyle = '#fffae5';
    g.lineWidth = 0.46;
    g.strokeRect(-13, -8, 26, 16);
    g.strokeRect(-13, -8, 13, 16);
    g.beginPath();
    g.arc(0, 0, 2.8, 0, tau);
    g.stroke();
    g.restore();
  }
  g.restore();
  // Blue courts along the south end of the oval.
  g.save();
  g.rotate(0.33);
  box(-261, 121, 107, 34, '#6b9ac7');
  for (let i = 0; i < 7; i++) {
    const x = -258 + i * 14.8;
    box(x, 125, 13, 26, '#4068a0');
    g.strokeStyle = '#e3ebeb';
    g.lineWidth = 0.26;
    g.strokeRect(x, 125, 13, 26);
    g.strokeRect(x, 125, 13, 13);
    g.beginPath();
    g.arc(x + 6.5, 138, 1.9, 0, tau);
    g.stroke();
  }
  g.restore();
  terrain.courts();
  const roads = model.roads.map((r) => ({
    pts: r.points,
    w: Math.max(r.width_m || 2, 3.5),
    small: ['path', 'footway', 'steps'].includes(r.kind),
  }));
  for (const e of model.edges)
    roads.push({ pts: e.pts, w: e.width, small: e.single || e.terrain === 'footway' || e.width < 4.5 });
  for (const r of roads) {
    path(r.pts);
    stroke('#a69f90', r.w + 3.7);
    stroke('#c4bfad', r.w + 2.65);
  }
  for (const r of roads) {
    path(r.pts);
    stroke(r.small ? '#bcb6a7' : '#74797a', r.w);
  }
  for (const r of roads) {
    if (r.small || r.w < 5) continue;
    g.setLineDash([2.6, 4.4]);
    path(r.pts);
    stroke('#f7f6e7', 0.35);
    g.setLineDash([]);
  }
  for (const e of model.edges) {
    if (e.terrain !== 'steps') continue;
    g.setLineDash([0.45, 0.35]);
    path(e.pts);
    stroke('#fff9dd', 4.1);
    g.setLineDash([]);
  }
  // Instance ornamental plantings, using the same exclusion mask as the ground.
  const mask = canvas(size, size),
    ctx = mask.getContext('2d');
  ctx.setTransform(1, 0, 0, -1, size / 2, size / 2);
  function maskShape(pts, w, area, c = '#000') {
    ctx.strokeStyle = c;
    ctx.fillStyle = c;
    ctx.lineWidth = w;
    ctx.lineJoin = ctx.lineCap = 'round';
    ctx.beginPath();
    for (const [x, y] of pts) ctx.lineTo(x, y);
    if (area) {
      ctx.closePath();
      ctx.fill();
    }
    ctx.stroke();
  }
  maskShape(model.border, 1, true, '#fff');
  maskShape(model.labCourt.pts, 12, true);
  for (const b of model.buildings) maskShape(b.pts, 7, true);
  for (const a of model.areas) maskShape(a.polygon, a.kind === 'water' ? 9 : 5, true);
  for (const r of roads) maskShape(r.pts, r.w + 5, false);
  for (const p of model.pois) {
    maskShape(
      [
        [p.x - 6, p.y - 6],
        [p.x + 6, p.y - 6],
        [p.x + 6, p.y + 6],
        [p.x - 6, p.y + 6],
      ],
      3,
      true,
    );
  }
  for (const [u, v] of [
    [-37, 509],
    [105, 513],
    [385, 397],
  ]) {
    const q = (i, j) => [
      (u + i) * Math.cos(0.33) - (v + j) * Math.sin(0.33),
      (u + i) * Math.sin(0.33) + (v + j) * Math.cos(0.33),
    ];
    maskShape([q(-17, -6), q(17, -6), q(17, 6), q(-17, 6)], 4, true);
  }
  // Use the same clearances for trees and the instanced low shrubs.
  for (const [u, v] of shaheRackLocations) {
    const pts = [
      [-4.8, -4.8],
      [4.8, -4.8],
      [4.8, 4.8],
      [-4.8, 4.8],
    ].map(([i, j]) => [
      (u + i) * Math.cos(0.33) - (v + j) * Math.sin(0.33),
      (u + i) * Math.sin(0.33) + (v + j) * Math.cos(0.33),
    ]);
    maskShape(pts, 1, true);
  }
  let pixels = ctx.getImageData(0, 0, size, size).data;
  const trees = [],
    used = new Set();
  function plant(x, y, sz) {
    const east = x * Math.cos(0.33) + y * Math.sin(0.33),
      north = y * Math.cos(0.33) - x * Math.sin(0.33);
    if (terrain.clear(east, north)) return;
    if (east > 57 && east < 129 && north > -40 && north < -20) sz *= .68;
    if (east > 126 && east < 207 && north > -76 && north < -40) sz *= .46;
    if (east > 172 && east < 210 && north > 18 && north < 97) sz *= .50;
    if (east > -58 && east < 1 && north > 151 && north < 190) sz *= 0.37;
    if (east > 370 && east < 397 && north < -20 && north > -60) sz *= 0.42;
    if (east > 114 && east < 142 && north < -136 && north > -181) sz *= 0.44;
    let k = Math.floor(x / 5) + '/' + Math.floor(y / 5);
    if (!pixels[(Math.floor(size / 2 - y) * size + Math.floor(x + size / 2)) * 4] || used.has(k)) return;
    used.add(k);
    trees.push([x, y, sz]);
  }
  for (const r of roads) {
    for (let j = 1; j < r.pts.length; j++) {
      const [x, y] = r.pts[j - 1],
        [a, b] = r.pts[j],
        d = Math.hypot(a - x, b - y),
        u = (a - x) / d,
        v = (b - y) / d;
      if (!d) continue;
      for (let l = 3; l < d; l += 7.9)
        for (let side of [-1, 1]) {
          const off = (r.w * 0.5 + 3.8 + rand()) * side;
          plant(x + u * l - v * off, y + v * l + u * off, 8.3 + rand() * 5.2);
        }
    }
  }
  for (const [x, y, w, d, n] of [
    [-161, 354, 39, 219, 255],
    [-432, -276, 320, 35, 220],
    [-420, -84, 18, 168, 97],
    [-86, -270, 60, 495, 175],
    [54, -230, 83, 100, 118],
    [237, -222, 124, 80, 130],
    [-401, 65, 285, 21, 83],
    [50, 74, 388, 14, 102],
  ]) {
    for (let j = 0; j < n; j++) {
      const u = x + w * rand(),
        v = y + d * rand();
      plant(
        u * Math.cos(0.33) - v * Math.sin(0.33),
        u * Math.sin(0.33) + v * Math.cos(0.33),
        7.4 + rand() * 6.6,
      );
    }
  }
  for (let i = 0; i < 568; i++) {
    const x = rand() * 1080 - 540,
      y = rand() * 1020 - 355;
    for (let j = 0; j < 8; j++) plant(x + (rand() - 0.5) * 42, y + (rand() - 0.5) * 42, 6.5 + rand() * 7.5);
  }
  const cutTrees = plantCampus(T, scene, trees, rand, { roads, pixels, size, model });
  const tr = new T.Object3D(),
    color = new T.Color();
  function batch(geo, n, draw, mat = lambert({ color: 0xffffff })) {
    const o = new T.InstancedMesh(geo, mat, n);
    let idx = 0;
    draw((x, y, z, w, h, d, tint, angle = 0) => {
      tr.position.set(x, y, z);
      tr.scale.set(w, h, d);
      tr.rotation.set(0, angle, 0);
      tr.updateMatrix();
      o.setMatrixAt(idx, tr.matrix);
      o.setColorAt(idx++, color.set(tint));
    });
    o.count = idx;
    if (idx) scene.add(o);
    o.name = 'Architectural details';
    return o;
  }
  // Scaled roadside lights and a station canopy next to the west gate.
  for (const e of model.edges) {
    if (e.single) continue;
    for (let i = 1; i < e.pts.length; i++) {
      let [x, y] = e.pts[i - 1],
        [a, b] = e.pts[i],
        d = Math.hypot(a - x, b - y),
        u = (a - x) / d,
        v = (b - y) / d;
      const ang = Math.atan2(v, u);
      const verge = e.id.startsWith('edge_hongyan') ? 13.7 : e.width * 0.5 + 1.85;
      for (let l = 13; l < d - 5; l += 32) {
        let X = x + u * l - v * verge,
          Y = y + v * l + u * verge;
        boxes.push(
          [X, 2.65, -Y, 0.102, 5.3, 0.102, '#5b6873', ang],
          [X + 0.44 * v, 5.26, -Y + 0.44 * u, 0.14, 0.1, 1.03, '#52616e', ang],
          [X + 0.87 * v, 5.17, -Y + 0.87 * u, 0.34, 0.12, 0.75, '#fffaeb', ang],
          [X, 0.25, -Y, 0.23, 0.5, 0.23, '#344050', ang],
        );
      }
    }
  }
  const reflectDoor = shaheArchitecture(T, model, scene, g, rand, surface, canvas, boxes, towers, photos);
  shaheHorizon(T, scene, model, boxes, g, rand, surface, canvas);
  const fixtures = batch(new T.BoxGeometry(), boxes.length, (put) => boxes.forEach((p) => put(...p)));
  fixtures.userData.groups = boxes.map((p) => p[8] || '街道及场地设施');
  // Retain the authored aerial map and blend detailed CC0 surfaces by terrain in
  // fragment space. Texture scale stays fixed in metres even at sidewalk level.
  const tiled = (a) => {
    const t = surface(a);
    t.wrapS = t.wrapT = T.RepeatWrapping;
    return t;
  };
  // The orthographic daylight pass retains indirect light and tree shadows
  // at all interactive altitudes, independent of the orbit direction.
  const groundMaterial = basic({ map: surface(photos.daylight || ground) });
  if (photos.daylight) {
    for (const child of scene.children) if (child.name.includes('shade')) child.visible = false;
  }
  const lawn = tiled(photos.grass),
    road = tiled(photos.asphalt),
    tile = tiled(photos.concrete_tiles_02);
  groundMaterial.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, {
      grassTex: { value: lawn },
      roadTex: { value: road },
      tileTex: { value: tile },
    });
    shader.fragmentShader =
      'uniform sampler2D grassTex, roadTex, tileTex;\n' +
      shader.fragmentShader.replace(
        '#include <map_fragment>',
        `
      #include <map_fragment>
      vec3 albedo=diffuseColor.rgb;
      vec2 m=(vMapUv-0.5)*1536.;
      vec3 geo=texture2D(grassTex,m/6.).rgb;
      vec3 bitumen=texture2D(roadTex,m/4.3).rgb;
      vec2 alignRoad=mat2(.946,-.324,.324,.946)*m;
      vec3 paving=texture2D(tileTex,alignRoad/4.6).rgb;
      float green=smoothstep(.02,.08,albedo.g-albedo.r)*smoothstep(.04,.12,albedo.g-albedo.b);
      float asphalt=(1.-smoothstep(.18,.32,albedo.r))*(1.-smoothstep(.025,.08,abs(albedo.r-albedo.g)));
      vec3 detail=mix(clamp((paving+.1)*2.2,.36,1.32),clamp((bitumen+.04)*5.4,.38,1.65),asphalt);
      detail=mix(detail,clamp((geo+.08)*4.,.35,1.8),green);
      float sharp=1.-smoothstep(55.,470.,(gl_FragCoord.z / gl_FragCoord.w));
      diffuseColor.rgb*=mix(vec3(1.),detail,.24+sharp*.68);
      `,
      );
  };
  // One real aperture through the ground, shared with the Cycles export.
  // Keep the texture in the same east/north coordinates as the original plane.
  const half = size / 2;
  const outline = new T.Shape([
    new T.Vector2(-half, -half), new T.Vector2(-half, half),
    new T.Vector2(half, half), new T.Vector2(half, -half),
  ]);
  outline.holes.push(new T.Path(model.labCourt.pts.map(([x, y]) => new T.Vector2(x, y))));
  const campusMesh = new T.ShapeGeometry(outline);
  const uv = campusMesh.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, 0.5 + uv.getX(i) / size, 0.5 + uv.getY(i) / size);
  const groundPlane = add(campusMesh, groundMaterial);
  groundPlane.rotation.x = -pi / 2;
  groundPlane.name = '沙河校区 · 道路与绿地';
  // Static structures can reuse a single sun shadow pass. Tight bounds at an
  // entrance preserve detail in the railings, paving and canopy on modest GPUs.
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate = false;
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.normalBias = 0.015;
  sun.shadow.bias = -0.000105;
  for (const m of [...towers, fixtures]) m.castShadow = m.receiveShadow = true;
  for (const tree of scene.children) {
    if (tree.isInstancedMesh && tree.name.startsWith('Shahe · ') && tree.material.alphaTest > 0)
      tree.castShadow = true;
  }
  const sh = plane(1, 0.015, new T.ShadowMaterial({ opacity: 0.34, depthWrite: false }));
  sh.receiveShadow = true;
  let shadowKey = '';
  // The fixed Cycles views have different sun positions for front-lit
  // details. Match them while orbiting the same landmark (north is -Z).
  function siteLight(id) {
    if (/^door/.test(id)) return /^(door6|door8)$/.test(id) ? [-105, 118, -90] : [107, 101, 112];
    if (/^view_(smart|engineering|office|west|laboratory|labwest|labstreet|s2|yannan)$/.test(id))
      return [-104, 118, -65];
    if (id === 'view_labcourt') return [88, 62, 29];
    if (id === 'view_sciencecourt') return [77, 165, -89];
    if (id === 'view_clinic' || id === 'view_cybercourt') return [31, 125, 85];
    if (id === 'view_teachstreet') return [74,99,-107];
    if (id === 'view_yanbei') return [83, 138, -42];
    if (id === 'view_yan5') return [-52, 151, -102];
    if (id === 'view_foodbridge') return [27, 103, 125];
    if (/^view_(gym|yanxi|activity|librarysouth|dormstreet)$/.test(id)) return [-31, 103, 132];
    return [127, 86, 51];
  }
  function sunlight(center, extent, id = '') {
    const r = extent < 40 ? 35 : extent < 90 ? 81 : extent < 280 ? 155 : 790;
    const x = r === 790 ? 0 : Math.round(center.x / 10) * 10,
      z = r === 790 ? 0 : Math.round(center.z / 10) * 10;
    const key = [r, x, z, id].join('/');
    if (key === shadowKey) return;
    shadowKey = key;
    sun.target.position.set(x, 0, z);
    const [east, up, south] = siteLight(id);
    const bounce = /^door[123]$/.test(id) ? 1.62 : /^door/.test(id) || id === 'view_foodbridge' || id === 'view_labcourt' ? 1.23 : 1;
    hemi.intensity = 1.41 * bounce;
    sun.position.set(x + (east * r) / 35, (up * r) / 35, z + (south * r) / 35);
    Object.assign(sun.shadow.camera, { left: -r, right: r, top: r, bottom: -r, near: 1, far: 8 * r });
    sun.shadow.camera.updateProjectionMatrix();
    sh.visible = r < 790 && !photos.daylight;
    sh.position.set(x, 0.015, z);
    sh.scale.setScalar(r * 1.64);
    renderer.shadowMap.needsUpdate = true;
  }
  const orbit =
    !baking && shaheOrbit(T, renderer, scene, fixtures, sky.material.map, tile, reflectDoor.localSky);
  const cycles = !baking && photos.overview ? shaheCycles(T, scene, renderer, photos, towers) : () => false;
  // Road ribbons are independently toggleable and can reflect closures at time t.
  function strip(pts, width, tint, y, opacity) {
    const vertices = [];
    for (let j = 1; j < pts.length; j++) {
      let [x, z] = pts[j - 1],
        [a, b] = pts[j],
        n = (width * 0.5) / (Math.hypot(a - x, b - z) || 1),
        u = (z - b) * n,
        v = (a - x) * n;
      const p = [x + u, y, -z - v],
        q = [x - u, y, -z + v],
        r = [a + u, y, -b - v],
        s = [a - u, y, -b + v];
      vertices.push(...p, ...q, ...r, ...r, ...q, ...s);
    }
    const geom = new T.BufferGeometry();
    geom.setAttribute('position', new T.Float32BufferAttribute(vertices, 3));
    const o = add(
      geom,
      basic({ color: tint, side: T.DoubleSide, transparent: true, opacity, depthWrite: false }),
    );
    o.renderOrder = width > 3 ? 1 : 2;
    return o;
  }
  const routes = model.edges.map((e) => {
    const center = e.pts[Math.floor(e.pts.length / 2)];
    const a = e.pts[0],
      b = e.pts[1];
    const gate = new T.Group();
    gate.rotation.y = Math.atan2(b[1] - a[1], b[0] - a[0]);
    gate.position.set((a[0] + b[0]) / 2, 0.05, -(a[1] + b[1]) / 2);
    for (let j = -4; j <= 4; j++) {
      let m = add(new T.BoxGeometry(0.15, 0.38, 0.42), lambert({ color: j % 2 ? 0xfff7ec : 0xff502e }), gate);
      m.position.set(0, 0.85, j * 0.42);
    }
    for (let j of [-1, 1]) {
      let m = add(new T.BoxGeometry(0.18, 1.1, 0.16), lambert({ color: 0x4d5a65 }), gate);
      m.position.set(0, 0.52, j * 1.5);
    }
    scene.add(gate);
    return {
      edge: e,
      gate,
      center,
      wide: strip(e.pts, 4.4, 0xf7fbff, 0.11, 0.8),
      narrow: strip(e.pts, 2.55, 0x4a74f5, 0.16, 0.94),
    };
  });
  const neutral = new T.Color(0x3559e8),
    restricted = new T.Color(0xe28519);
  function roadState(blocked, distant, show) {
    for (const r of routes) {
      const closed = blocked.has(r.edge.id);
      r.gate.visible = closed;
      r.wide.visible = show && distant;
      r.narrow.visible = show && (distant || closed);
      r.narrow.material.color.copy(closed ? new T.Color(0xeb4b31) : r.edge.single ? restricted : neutral);
    }
  }
  function dogShadow() {
    const a = canvas(128, 128),
      c = a.getContext('2d'),
      grad = c.createRadialGradient(64, 64, 0, 64, 64, 64);
    grad.addColorStop(0, '#10182ab8');
    grad.addColorStop(0.6, '#1421346a');
    grad.addColorStop(1, '#0d243100');
    c.fillStyle = grad;
    c.fillRect(0, 0, 128, 128);
    // Tyre contact patches in the chassis frame, including the asymmetric wheelbase.
    for (const x of [0.218, -0.169]) for (const z of [-0.183, 0.183]) {
      c.save();
      c.translate(64 + x * 128 / 1.15, 64 + z * 128 / 0.76);
      c.scale(1.45, 1);
      const contact = c.createRadialGradient(0, 0, 0, 0, 0, 10);
      contact.addColorStop(0, '#060b12ff');
      contact.addColorStop(0.52, '#0e1116b8');
      contact.addColorStop(1, '#0c111800');
      c.fillStyle = contact;
      c.fillRect(-10, -10, 20, 20);
      c.restore();
    }
    const sh = plane(1, 0.008, basic({ map: surface(a), transparent: true, depthWrite: false }));
    sh.renderOrder = 4;
    return sh;
  }
  return {
    cycles,
    orbit,
    scene,
    sky,
    ground,
    size,
    sunlight,
    reflectDoor,
    roadState,
    dogShadow,
    towers,
    cutTrees,
  };
}
