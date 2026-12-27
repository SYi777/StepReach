/* Original, procedural facades. Map [easting,northing] maps to [x, height, -northing].
 * A facade runs left to right when seen from the street. Positive depth faces the street.
 */
function shaheArchitecture(T, model, scene, g, rand, surface, canvas, boxes, towers, photos) {
  const pi = Math.PI,
    tau = 2 * pi,
    sin = Math.sin,
    cos = Math.cos;
  const add = (geo, mat, at = [0, 0, 0], yaw = 0) => {
    const mesh = new T.Mesh(geo, mat);
    mesh.position.set(...at);
    mesh.rotation.y = yaw;
    scene.add(mesh);
    return mesh;
  };
  const mat = (opts) => new T.MeshLambertMaterial({ side: T.DoubleSide, ...opts });
  // Map the reflected street back into the six door leaves. A shared render
  // target is redrawn once on arrival, with the probe just outside the glass.
  const probes = new Map();
  const rt = new T.WebGLRenderTarget(768, 448, {
    minFilter: T.LinearMipmapLinearFilter,
    generateMipmaps: true,
  });
  const mirrorCam = new T.PerspectiveCamera(82, 768 / 448, 0.07, 5600);
  let activeProbe = null;
  function reflectDoor(id, renderer) {
    if (id === activeProbe) return;
    if (activeProbe) probes.get(activeProbe).glass.visible = false;
    activeProbe = id;
    if (!id) return;
    const { position, normal, material } = probes.get(id);
    mirrorCam.position.copy(position).addScaledVector(normal, 0.08);
    mirrorCam.lookAt(position.clone().add(normal));
    const back = renderer.getRenderTarget();
    // Exclude moving vehicles so a replay never leaves a frozen reflection.
    const hidden = scene.children.filter((o) => o.visible && o.userData.animate);
    for (const o of hidden) o.visible = false;
    renderer.setRenderTarget(rt);
    renderer.render(scene, mirrorCam);
    renderer.setRenderTarget(back);
    for (const o of hidden) o.visible = true;
    probes.get(id).glass.visible = true;
    material.opacity = 0.54;
  }
  function doorway(id, xyz, angle) {
    const normal = new T.Vector3(sin(angle), 0, cos(angle));
    const position = new T.Vector3(...xyz(0, 1.8, 0.725));
    const m = new T.MeshBasicMaterial({
      map: rt.texture,
      depthWrite: false,
      transparent: true,
      opacity: 0,
      color: 0xc0dbed,
    });
    m.onBeforeCompile = (shader) => {
      shader.uniforms.facing = { value: normal };
      shader.vertexShader =
        'varying vec3 glassPoint;\n' +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          '#include <begin_vertex>\n glassPoint=(modelMatrix*vec4(position,1.)).xyz;',
        );
      shader.fragmentShader =
        'varying vec3 glassPoint;uniform vec3 facing;\n' +
        shader.fragmentShader.replace(
          '#include <map_fragment>',
          `
        vec3 r=reflect(normalize(glassPoint-cameraPosition),facing);
        vec3 side=vec3(-facing.z,0.,facing.x);
        vec2 uvRefl=.5+vec2(dot(r,side)*.3355,r.y*.5752)/max(.15,dot(facing,r));
        float fade=smoothstep(.0,.11,min(min(uvRefl.x,1.-uvRefl.x),min(uvRefl.y,1.-uvRefl.y)));
        diffuseColor.rgb*=texture2D(map,uvRefl).rgb;
        diffuseColor.a*=fade*(.7+.3*vMapUv.y);
      `,
        );
    };
    const glass = add(new T.PlaneGeometry(6.31, 3.46), m, position.toArray(), angle);
    glass.renderOrder = 1;
    glass.visible = false;
    probes.set(id, { position, normal, material: m, glass });
  }
  // The cloud layer is sampled in world space. Only the blue-grey glazing
  // receives highlights, leaving brick, blinds and mullions opaque.
  const skyTex = surface(photos.sky);
  const localSky = (reflectDoor.localSky = { value: null });
  function glazing(m) {
    m.onBeforeCompile = (shader) => {
      shader.uniforms.clouds = { value: skyTex };
      shader.uniforms.surroundings = localSky;
      shader.vertexShader =
        'varying vec3 worldGlass,normalGlass;\n' +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          '#include <begin_vertex>\nworldGlass=(modelMatrix*vec4(position,1.)).xyz;normalGlass=mat3(modelMatrix)*normal;',
        );
      shader.fragmentShader =
        'uniform samplerCube surroundings;uniform sampler2D clouds; varying vec3 worldGlass,normalGlass;\n' +
        shader.fragmentShader.replace(
          '#include <map_fragment>',
          `
        #include <map_fragment>
        vec3 incoming=normalize(worldGlass-cameraPosition);
        vec3 glassRay=reflect(incoming,normalize(normalGlass));
        vec2 q=vec2(fract(atan(glassRay.z,glassRay.x)*.159155+.57),.525+.39*max(0.,glassRay.y));
        vec3 skySample=texture2D(clouds,q).rgb;
        float mask=smoothstep(.022,.10,diffuseColor.b-diffuseColor.r);
        float sheen=.12+.35*smoothstep(-.18,.25,glassRay.y)+.21*pow(1.-abs(dot(incoming,normalize(normalGlass))),3.);
        vec3 reflection=mix(vec3(.065,.112,.137),skySample*vec3(.57,.72,.82),smoothstep(-.1,.05,glassRay.y));
        vec4 localReflection=textureCube(surroundings,glassRay,1.);
        float signal=smoothstep(.001,.018,dot(localReflection.rgb,vec3(.333)));
        float inStreet=signal*(1.-smoothstep(.12,.52,glassRay.y));
        reflection=mix(reflection,localReflection.rgb*vec3(.73,.87,.92),inStreet*.84);
        diffuseColor.rgb=mix(diffuseColor.rgb,reflection,mask*(sheen+inStreet*.19));
      `,
        );
    };
  }
  // Planting tubs are separate from the avenue foliage, which is cut away
  // along a viewing ray. Batch the bent sprays and blossom clusters together.
  const shoots = [],
    pigments = [];
  function planter(xyz, side, accent) {
    const u = side * 3.32,
      z = 3.62;
    function blade(a, b, c, color) {
      shoots.push(...a, ...b, ...c);
      for (let i = 0; i < 3; i++) pigments.push(...color);
    }
    for (let k = 0; k < 310; k++) {
      const x = u + (rand() - 0.5) * 1.42,
        d = z + (rand() - 0.5) * 0.76;
      const a = rand() * 2 * pi,
        h = 0.82 + rand() * 0.49 - 0.21 * Math.abs(x - u),
        w = 0.042 + rand() * 0.075;
      const endX = x + cos(a) * 0.16,
        endD = d + sin(a) * 0.16;
      const hue = rand(),
        c = new T.Color().setHSL(0.195 + rand() * 0.053, 0.34 + hue * 0.26, 0.16 + hue * 0.24).toArray();
      const l = xyz(x + w * sin(a), h - 0.15, d - w * cos(a)),
        r = xyz(x - w * sin(a), h - 0.15, d + w * cos(a));
      blade(
        l,
        r,
        xyz(x, 0.58, d),
        c.map((n) => n * 0.47),
      );
      blade(r, l, xyz(endX, h, endD), c);
      if (k % 7 === 0) {
        const petals = new T.Color(k % 3 ? accent : '#fff0ca').toArray();
        for (let q = 0; q < 6; q++) {
          const t = (q * pi) / 3;
          blade(
            xyz(endX, h, endD),
            xyz(endX + 0.074 * cos(t), h + 0.048, endD + 0.074 * sin(t)),
            xyz(endX + 0.072 * cos(t + 1), h + 0.071, endD + 0.072 * sin(t + 1)),
            petals,
          );
        }
      }
    }
  }
  const panes = shahePanes(canvas, surface, mat, glazing);
  const facadeCache = new Map();
  const shades = {
    south: '#9d5342',
    north: '#ac6d56',
    dorm: '#9e6351',
    office: '#bc8469',
    library: '#6e8896',
    academic: '#964e3d',
    hall: '#9a5241',
    glass: '#6594ab',
    dining: '#995648',
    science: '#854236',
    smart: '#d4b995',
    arena: '#a5bac3',
    construction: '#a3a7a5',
    lobby: '#44515a',
  };
  // Each tile covers four different structural bays. Independent blinds and reflected
  // sky avoid mirrored repetitions in the close-up handover shots.
  function facade(style, variant) {
    const key = style + variant;
    if (facadeCache.has(key)) return facadeCache.get(key);
    const a = canvas(1024, 256),
      c = a.getContext('2d'),
      room = ['north', 'south', 'dorm'].includes(style);
    const rect = (x, y, w, h, color) => {
      c.fillStyle = color;
      c.fillRect(x, y, w, h);
    };
    const base = shades[style] || shades.academic;
    function brick(x, y, w, h) {
      c.save();
      c.beginPath();
      c.rect(x, y, w, h);
      c.clip();
      for (let i = x; i < x + w; i += 256) c.drawImage(photos.red_brick, i, y, 256, 256);
      c.globalCompositeOperation = 'multiply';
      rect(x, y, w, h, '#e6d6c9');
      c.globalCompositeOperation = 'source-over';
      c.globalAlpha = 0.35;
      rect(x, y, w, h, base);
      c.restore();
    }
    if (!['library', 'glass', 'lobby', 'construction', 'arena'].includes(style)) brick(0, 0, 1024, 256);
    else rect(0, 0, 1024, 256, base);
    const glass = (x, y, w, h, n, frame = '#35434c', reflect = false) => {
      rect(x - 5, y - 6, w + 10, h + 12, '#4939346e');
      rect(x - 3, y - 3, w + 6, h + 6, frame);
      const grad = c.createLinearGradient(x, y, x + w * 0.2, y + h);
      grad.addColorStop(0, reflect ? '#4f7d98' : '#263844');
      grad.addColorStop(0.48, reflect ? '#a7ccdb' : '#6e8b9d');
      grad.addColorStop(0.68, reflect ? '#6d96aa' : '#547487');
      grad.addColorStop(1, reflect ? '#4a677b' : '#28404d');
      rect(x, y, w, h, grad);
      for (let i = 0; i < n; i++) {
        const u = x + (i * w) / n;
        rect(u, y, w / n, h, 'rgba(20,27,35,' + rand() * 0.31 + ')');
        if (rand() < 0.55 && !reflect) {
          rect(u, y, w / n, h * (0.18 + rand() * 0.7), rand() < 0.45 ? '#ebddc283' : '#bcc3bf73');
          rect(u + 3, y, 5, h, '#ffffff18');
        }
        rect(u, y, 3.5, h, frame);
      }
      rect(x, y, w, h * 0.09, '#00000035');
      rect(x, y + h * 0.28, w, 3.6, frame);
      rect(x, y + h - 2, w, 3, '#c9d4d680');
    };
    for (let j = 0; j < 4; j++) {
      const x = j * 256;
      if (room) {
        // The deep slots between windows are louvred. A solid, fluted panel
        // fills the lower third of the window recess on the older courts.
        const north = style === 'north',
          west = style === 'dorm',
          end = variant === 'end';
        const plaster = north ? [184, 174, 155] : west ? [190, 170, 159] : [178, 159, 147];
        const grain = c.createImageData(256, 256);
        let seed = 1009 + j;
        for (let p = 0; p < grain.data.length; p += 4) {
          seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
          const fleck = (seed >>> 27) * 0.52 - 8;
          for (let k = 0; k < 3; k++) grain.data[p + k] = plaster[k] + fleck;
          grain.data[p + 3] = 255;
        }
        c.putImageData(grain, x, 0);
        const panel = (u, y, w, h, fill, step) => {
          rect(x + u, y, w, h, fill);
          for (let v = y + step; v < y + h - 1; v += step) {
            rect(x + u, v, w, 1.4, '#17171366');
            rect(x + u, v + 1.4, w, 1, '#ffefcf39');
          }
          rect(x + u, y, 5, h, '#20150b27');
          rect(x + u, y, w, 4, '#15130f26');
        };
        if (end) {
          // Short return walls have fewer openings and ribbed cladding.
          panel(0, 19, 256, 200, west ? '#b59d90' : north ? '#a09487' : '#958276', 12);
          rect(x + 1, 19, 2, 200, '#5f544a88');
          if (j !== 2) glass(x + 81, 20, 94, 143, 2, '#303332');
          continue;
        }
        const tall = !west && j === 2,
          winH = tall ? 195 : 131;
        const trim = north ? '#303738' : west ? '#373735' : '#332e2d';
        const vent = north ? '#bb934f' : west ? '#795043' : '#834a37';
        panel(194, 20, 38, 204, vent, 4);
        rect(x + 194, 20, 9, 204, '#2416083f');
        rect(x + 194, 20, 38, 16, '#271f1848');
        rect(x + 230, 20, 2, 204, '#f2dabd85');
        if (!tall) panel(24, 153, 154, 71, west ? '#a39289' : north ? '#736e64' : '#796860', 8);
        // Draw the sky-facing panes, inset side casement and folded curtains.
        rect(x + 24, 20, 154, winH + 4, trim);
        const sky = c.createLinearGradient(x + 28, 24, x + 71, 22 + winH);
        sky.addColorStop(0, '#263944');
        sky.addColorStop(0.28, north ? '#4a7585' : '#58788b');
        sky.addColorStop(0.51, west ? '#97b9cf' : '#89a8b9');
        sky.addColorStop(1, '#304754');
        rect(x + 28, 24, 146, winH - 4, sky);
        if (j === 1 || j === 3) {
          const side = j === 1 ? 28 : 127;
          for (let k = 0; k < 46; k += 3) {
            const alpha = 0.14 + 0.21 * (1 + sin(k * 0.43));
            rect(x + side + k, 24, 3, winH - 4, 'rgba(223,216,197,' + alpha + ')');
          }
        }
        const split = j % 2 ? 130 : 66;
        rect(x + split, 24, 4, winH - 4, trim);
        rect(x + split + 4, 24, 1.5, winH - 4, '#e8eef25f');
        if (west) rect(x + (j % 2 ? 66 : 130), 24, 4, winH - 4, trim);
        else rect(x + 28, 47, 146, 4, trim);
        rect(x + 28, 24, 146, 8, '#13151938');
        rect(x + 28, 24, 5, winH - 4, '#13151954');
        if (tall) {
          for (let u = 30; u < 175; u += 7) rect(x + u, 155, 2, 63, trim);
          rect(x + 25, 152, 152, 5, trim);
          rect(x + 24, 151, 154, 1.5, '#bdbcb1');
          rect(x + 24, 215, 154, 9, '#524f48');
        }
      } else if (['library', 'glass', 'lobby'].includes(style)) {
        glass(x + 2, 3, 252, 249, 3, '#324657', true);
        rect(x, 0, 5, 256, '#b1c8d1');
        rect(x, 242, 256, 14, '#405768');
      } else if (['arena', 'construction'].includes(style)) {
        rect(x + 14, 9, 228, 226, '#4e5c60');
        rect(x + 18, 13, 220, 211, '#637675');
        rect(x, 228, 256, 28, '#bdbcb4');
        for (let k = 0; k < 252; k += 9) rect(x + k, 0, 1, 252, '#1e575682');
        for (let k = 0; k < 252; k += 8) rect(x, k, 256, 1, '#cde2e365');
      } else if (style === 'smart') {
        glass(x + 52, 0, 148, 240, 3, '#39444a', true);
        rect(x + 47, 0, 6, 256, '#ded4c9');
        rect(x + 201, 0, 6, 256, '#c3b09c');
        rect(x + 206, 0, 12, 256, '#3627233a');
        rect(x + 53, 201, 146, 44, '#33414e');
        rect(x + 54, 205, 145, 1, '#b3b3ac');
      } else if (style === 'hall') {
        if (j % 2) glass(x + 22, 10, 56, 230, 1);
      } else if (style === 'science') {
        glass(x + 34, 0, 181, 244, 3, '#31454e', true);
        rect(x + 34, 195, 181, 55, '#303a43');
        rect(x + 213, 0, 11, 256, '#573532');
      } else {
        glass(x + 24, 37, 207, 147, 4);
        rect(x + 16, 186, 224, 7, '#eae0cd');
        rect(x + 15, 193, 230, 12, '#33251835');
        if (style === 'office' || j === 3) rect(x + 234, 0, 22, 256, '#d8cebf');
        if (style === 'dining') rect(x, 232, 256, 24, '#d2c3af');
      }
    }
    const tex = surface(a);
    tex.wrapS = tex.wrapT = T.RepeatWrapping;
    const m = mat({ map: tex });
    glazing(m);
    facadeCache.set(key, m);
    return m;
  }
  function frame(x, y, angle) {
    const c = cos(angle),
      s = sin(angle);
    function xyz(u, h, d) {
      return [x + u * c + d * s, h, -y - u * s + d * c];
    }
    function box(u, h, d, w, t, b, color, yaw = 0) {
      boxes.push([...xyz(u, h, d), w, t, b, color, angle + yaw]);
    }
    function sign(u, h, d, w, t, txt, color = '#f3e7c9', background = '#2e3d48') {
      const a = canvas(1024, 256),
        ctx = a.getContext('2d');
      ctx.fillStyle = background;
      ctx.fillRect(0, 0, a.width, a.height);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = color;
      ctx.translate(512, 128);
      ctx.scale((4 * t) / w, 1);
      const fs = Math.floor(Math.min(192, (238 * w) / (txt.length * t)));
      ctx.font = 'bold ' + fs + 'px "Microsoft YaHei",sans-serif';
      ctx.shadowColor = '#090e1866';
      ctx.shadowOffsetY = 4;
      ctx.fillText(txt, 0, 3, (245 * w) / t);
      const o = add(
        new T.PlaneGeometry(w, t),
        new T.MeshBasicMaterial({ map: surface(a), transparent: true, depthWrite: false }),
        xyz(u, h, d),
        angle,
      );
      o.renderOrder = 3;
      return o;
    }
    return { box, sign, xyz };
  }
  const roofCache = new Map();
  function roofMaterial(style) {
    const kind =
      style === 'library'
        ? '#7d878a'
        : style === 'construction'
          ? '#b1aaa0'
          : style === 'dorm'
            ? '#a49783'
            : '#a19d92';
    if (roofCache.has(kind)) return roofCache.get(kind);
    const a = canvas(512, 512),
      c = a.getContext('2d');
    c.fillStyle = kind;
    c.fillRect(0, 0, 512, 512);
    for (let y = 0; y < 16; y++)
      for (let x = 0; x < 16; x++) {
        c.fillStyle = 'rgba(255,254,245,' + (rand() * 0.11 + 0.03) + ')';
        c.fillRect(x * 32 + 1, y * 32 + 1, 30.8, 30.8);
        c.fillStyle = '#615f5b66';
        c.fillRect(x * 32, y * 32, 1, 32);
      }
    const tex = surface(a);
    tex.wrapS = tex.wrapT = T.RepeatWrapping;
    tex.repeat.set(0.0625, 0.0625);
    const m = mat({ map: tex });
    roofCache.set(kind, m);
    return m;
  }
  function facadeMesh(verts, uv, material) {
    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.Float32BufferAttribute(verts, 3));
    geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
    geo.computeVertexNormals();
    return add(geo, material);
  }
  function shadows(pts, h) {
    // Sweep the building footprint along the direction of the sun. Fill the combined path once.
    const dx = -h * 0.6,
      dy = h * 0.36;
    g.beginPath();
    function loop(p) {
      g.moveTo(...p[0]);
      for (let i = 1; i < p.length; i++) g.lineTo(...p[i]);
      g.closePath();
    }
    loop(pts);
    loop(pts.map(([x, y]) => [x + dx, y + dy]));
    for (let i = 0; i < pts.length; i++) {
      const [x, y] = pts[i],
        [u, v] = pts[(i + 1) % pts.length];
      const q = [
        [x, y],
        [u, v],
        [u + dx, v + dy],
        [x + dx, y + dy],
      ];
      loop((u - x) * dy - (v - y) * dx < 0 ? q.reverse() : q);
    }
    g.fillStyle = '#14223987';
    g.fill();
  }
  const dormDoors = [...model.pois.filter((p) => p.wall), ...model.walkins];
  for (const b of model.buildings) {
    const { pts, h, style, lift = 0 } = b;
    const built = b.status !== '在建',
      lib = style === 'library',
      room = ['south', 'north', 'dorm'].includes(style);
    const kind = built ? style : 'construction',
      floors =
        b.id === 'arena'
          ? 5
          : style === 'dorm'
            ? h > 32
              ? 10
              : 9
            : b.id === '1099681651'
              ? 3
              : Math.max(1, Math.round((h - lift) / (room ? 3.25 : 4.05)));
    if (!scene.userData.cycleGround) shadows(pts, h);
    if (lib || style === 'laboratory' || style === 'teaching') continue;
    const start = boxes.length,
      meshStart = towers.length;
    // The dining wing steps back behind the lawn-side second-storey
    // terrace. Its footprint still defines walls and navigation at grade.
    const shape = new T.Shape(pts.map(([x, y], index) => {
      const inset = b.id === '1099681651' && (index === 3 || index === 4) ? 6.64 : 0;
      return new T.Vector2(x - sin(.3152) * inset, y + cos(.3152) * inset);
    }));
    const roof = add(new T.ShapeGeometry(shape), roofMaterial(kind));
    roof.rotation.x = -pi / 2;
    roof.position.y = h;
    towers.push(roof);
    // The new blocks have open decks, fitted bays and structure in roofscape.js.
    if (!built && style !== 'arena') {
      roof.name = b.name + ' · 屋面';
      continue;
    }
    if (b.id === '1099681651') {
      roof.name = b.name + ' · 屋面';
      continue; // All six facades are modelled in service_details.js.
    }
    const faces = new Map();
    const dy = (h - lift) / floors;
    for (let i = 0; i < pts.length; i++) {
      let [x, y] = pts[i];
      const [a, z] = pts[(i + 1) % pts.length];
      // Stop the standard facade at the brick core / copper return;
      // keep the other bays, including the entrances, on the original line.
      const trim = b.id === '685054785' && i === 2 ? 7.6 :
        b.id === '685054786' && i === 2 ? 11.3 : 0;
      const length = Math.hypot(a - x, z - y);
      if (trim && length > trim) {
        x += ((a - x) * trim) / length;
        y += ((z - y) * trim) / length;
      }
      const d = Math.hypot(a - x, z - y);
      if (d < 0.04) continue;
      // No stock ribbon windows or vertical fins behind the new deep reveals.
      if ((b.id === '685054787' && i === 2) ||
          (b.id === '685054788' && i < 4) ||
          (b.id === '685054786' && i === 1) ||
          (b.id === '685054785' && i === 1)) continue;
      const rot = Math.atan2(z - y, a - x),
        f = frame((a + x) * 0.5, (z + y) * 0.5, rot),
        box = f.box;
      const bays = Math.max(1, Math.round(d / (room ? 3.8 : 4.5)));
      const end = room && d < 22;
      if (room && shahePartyWall(b, model.buildings, x, y, a, z)) continue;
      const balcony = room && shaheBalcony(b, rot, bays, floors);
      const recessed = (j, k) => !!balcony && j >= balcony.start && j < balcony.end &&
        k >= balcony.low && k < balcony.high;
      const roomFacing = Math.cos(rot - 0.33);
      const arcSection =
        b.id === 'yb3' && roomFacing > 0.9 && d > 45
          ? [-d / 2, d / 2]
          : b.id === 'yb1' && roomFacing < -0.9 && d > 45
            ? [-d / 2, d / 2 - 18]
            : b.id === 'yb2' && Math.sin(rot - 0.33) > 0.96 && d > 44
              ? [-d / 2, d / 2 - 18]
              : b.id === 'yb4' && Math.sin(rot - 0.33) < -0.96 && d > 31
                ? [-d / 2, d / 2 - 19]
                : null;
      const gallery = (u) => !!arcSection && u >= arcSection[0] && u <= arcSection[1];
      if (
        style === 'dorm' &&
        end &&
        !dormDoors.some(
          (p) =>
            Math.abs((p.wall[0] - x) * sin(rot) - (p.wall[1] - y) * cos(rot)) < 0.1 &&
            Math.abs((p.wall[0] - x) * cos(rot) + (p.wall[1] - y) * sin(rot) - d / 2) < d / 2,
        )
      ) {
        if (d > 6) shaheStairEnd(f, d, h, dy, floors, i % 2 ? 1 : -1, b.id);
        else box(0, h / 2, 0, d, h, 0.22, '#ac9487');
        box(0, h + 0.2, 0.125, d + 0.24, 0.52, 0.68, '#ded4c3');
        continue;
      }
      const material = facade(kind, end ? 'end' : 'front');
      if (!faces.has(material)) faces.set(material, { vs: [], uv: [] });
      const { vs, uv } = faces.get(material);
      const access =
        room &&
        !lift &&
        dormDoors.find((p) => {
          if (!p.type && p.id !== 'yb2') return false;
          if (!p.wall) return false;
          const dx = p.wall[0] - x,
            dz = p.wall[1] - y,
            along = dx * cos(rot) + dz * sin(rot);
          return Math.abs(dx * sin(rot) - dz * cos(rot)) < 0.02 && along > 3.1 && along < d - 3.1;
        });
      const start = Math.floor(rand() * 4) / 4,
        stop = start + bays / 4;
      function strip(left, right, bottom, top = h) {
        if (top <= bottom + 0.001) return;
        const lu = start + ((stop - start) * left) / d,
          ru = start + ((stop - start) * right) / d;
        const v0 = (bottom - lift) / dy;
        const L = f.xyz(left - d / 2, bottom, 0),
          R = f.xyz(right - d / 2, bottom, 0);
        const U = f.xyz(left - d / 2, top, 0),
          V = f.xyz(right - d / 2, top, 0),
          v1 = (top - lift) / dy;
        vs.push(...L, ...R, ...V, ...L, ...V, ...U);
        uv.push(lu, v0, ru, v0, ru, v1, lu, v0, ru, v1, lu, v1);
      }
      // A delivery vestibule and the courtyard loggia can share a wall.
      // Split the facade at every reveal so the entrance remains open.
      const portal = access ? (access.wall[0] - x) * cos(rot) + (access.wall[1] - y) * sin(rot) : null;
      const cuts = [0, d];
      if (balcony) {
        cuts.push(balcony.start * d / bays, balcony.end * d / bays);
        shaheCutBalcony(f, balcony, d / bays, d, dy, style === 'north');
      }
      if (arcSection) cuts.push(...arcSection.map((u) => u + d / 2));
      if (access) cuts.push(portal - 3.14, portal + 3.14);
      cuts.sort((a, b) => a - b);
      for (let j = 1; j < cuts.length; j++) {
        const l = cuts[j - 1],
          r = cuts[j],
          mid = (l + r) / 2;
        if (r - l < 0.01) continue;
        const door = access && Math.abs(mid - portal) < 3.14;
        const colonnade = !door && gallery(mid - d / 2);
        const bottom = door ? (access.type ? 3.57 : 0) : colonnade ? dy : lift;
        if (colonnade) shaheLoggia(f, l - d / 2, r - d / 2, dy);
        if (balcony && recessed(mid * bays / d, balcony.low)) {
          strip(l, r, bottom, balcony.low * dy);
          strip(l, r, balcony.high * dy);
        } else strip(l, r, bottom);
      }
      box(0, h + 0.2, 0, d + 0.15, 0.52, 0.46, built ? '#e2dbce' : '#bbac94');
      if (lift) box(0, lift + 0.16, 0, d, 0.34, 0.6, '#b7b4ab');
      if (!built) {
        box(0, 1, 0.4, d, 2.05, 0.22, '#637f88');
        for (let k = 1; k < floors; k++) box(0, lift + k * dy, 0.25, d, 0.26, 0.48, '#ced0c8');
        continue;
      }
      if (!lift && d > 2 && !arcSection) {
        for (const [l, r] of portal === null
          ? [[0, d]]
          : [
              [0, portal - 3.14],
              [portal + 3.14, d],
            ]) {
          const u = (l + r - d) / 2;
          box(u, 0.41, 0, r - l, 0.82, 0.27, room ? '#665f58' : '#83796d');
          if (room && d > 8) box(u, 3.15, 0.05, r - l, 0.28, 0.54, '#b8ab9a');
        }
      }
      if (room) {
        // Recess the window and vent into a continuous grid of projecting
        // piers and floor edges. Break the grid around the actual door canopy.
        const north = style === 'north',
          west = style === 'dorm',
          bay = d / bays;
        const stone = north ? '#b8ae9b' : west ? '#b8a796' : '#bea99c';
        const depth = west ? 0.34 : north ? 0.27 : 0.21;
        const openings = [];
        for (const p of dormDoors) {
          const dx = p.wall[0] - x,
            dz = p.wall[1] - y;
          const u = dx * cos(rot) + dz * sin(rot) - d / 2;
          if (Math.abs(dx * sin(rot) - dz * cos(rot)) < 0.1 && Math.abs(u) < d / 2) openings.push(u);
        }
        const nearDoor = (u, w) => openings.some((q) => Math.abs(q - u) < 4.29 + w / 2);
        function pier(u, w) {
          const bottom = nearDoor(u, w) ? Math.max(lift, 4.87) : gallery(u) ? dy : lift;
          const section = (l, r) => {
            if (r > l) box(u, (l + r) / 2, depth / 2, w, r - l, depth, stone);
          };
          const j = (u + d / 2) / bay;
          if (balcony && j > balcony.start + 0.01 && j < balcony.end - 0.01) {
            section(bottom, balcony.low * dy);
            section(balcony.high * dy, h);
          } else section(bottom, h);
        }
        const fitted = shaheWindowDetails(f, b, end, bays, bay, dy, floors, nearDoor, start, x, panes, faces, gallery, recessed);
        if (!end) {
          for (let j = 0; j <= bays; j++) {
            const u = j * bay - d / 2;
            pier(u, bay * 0.18);
            if (j < bays) pier(u + (bay * 186) / 256, bay * 0.055);
          }
        }
        for (let k = 0; k < floors; k++) {
          const baseY = lift + k * dy;
          // The western perspective shows grouped white bands with buff
          // infill on intermediate floors. Two wider bands are set back.
          const belt = west && (k === 1 || k === floors - 1 || k % 3 === 1);
          const width = end ? 0.13 : depth + 0.014;
          if (k > 0) {
            const door = openings[0];
            const spans =
              door !== undefined && baseY < 5.2
                ? [
                    [-d / 2, door - 4.29],
                    [door + 4.29, d / 2],
                  ]
                : [[-d / 2, d / 2]];
            for (const [l, r] of spans) {
              if (r <= l) continue;
              box(
                (l + r) / 2,
                baseY + 0.02 * dy,
                width * 0.5,
                r - l,
                0.182 * dy,
                width,
                belt ? '#eaded0' : stone,
              );
              if (belt) box((l + r) / 2, baseY - 0.055 * dy, 0.18, r - l, 0.079, 0.54, '#eee0cc');
            }
          }
          if (end) continue;
          for (let j = 0; j < bays; j++) {
            const u = (j + 101 / 256) * bay - d / 2;
            if (fitted?.(j, k) || recessed(j, k) || (k === 0 && gallery(u)) || (baseY < 4.87 && nearDoor(u, bay * 0.61))) continue;
            const pane = (start * 4 + j) % 4,
              tall = !west && pane === 2;
            // The west residences have inward-opening balcony casements.
            // Use the bay position so changing the camera never moves them.
            if (!west && sin(17.3 * u + 12.7 * baseY + x) > 0.93) {
              const side = pane % 2 ? 1 : -1,
                yaw = side * 0.48,
                w = bay * 0.151;
              const sashU = u + side * (bay * 0.285 - (w * cos(yaw)) / 2);
              const sashY = baseY + dy * 0.6;
              const sashH = dy * 0.407,
                z = 0.046 + (w * sin(0.48)) / 2;
              box(sashU, sashY, z, w, sashH, 0.052, '#303435', yaw);
              box(
                sashU + 0.03 * sin(yaw),
                sashY,
                z + 0.03 * cos(yaw),
                w - 0.068,
                sashH - 0.081,
                0.012,
                '#67889b',
                yaw,
              );
            }
            if (tall) {
              box(u, baseY + 0.397 * dy, depth + 0.02, bay * 0.6, 0.063, 0.075, '#434542');
              for (const side of [-1, 1])
                box(u + side * 0.28 * bay, baseY + 0.26 * dy, depth + 0.02, 0.047, 0.28 * dy, 0.067, '#424341');
            } else {
              box(
                u,
                baseY + 0.399 * dy,
                depth * 0.54,
                bay * 0.614,
                0.06,
                depth + 0.18,
                west ? '#d9cac0' : '#89877e',
              );
            }
          }
        }
        // Dark vertical lettering on the high corner wall overlooking the
        // street, like the Yanbei name visible in the university site photos.
        const northCorner = b.id === 'yb5' && roomFacing > 0.96;
        if (northCorner || (access?.type && openings.length && ['yn4', 'yanxi_5'].includes(b.id))) {
          const u = ((northCorner || openings[0] > 0 ? 1 : -1) * (d - bay)) / 2;
          box(u, h - 1.5 * dy, 0.21, bay + 0.12, 3 * dy, 0.36, b.id === 'yn4' ? '#a27352' : stone);
          const plaque = canvas(192, 640),
            ctx = plaque.getContext('2d');
          ctx.font = 'bold 156px "Microsoft YaHei",sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.shadowColor = '#3329208c';
          ctx.shadowOffsetX = 6;
          ctx.shadowOffsetY = 9;
          ctx.shadowBlur = 4;
          ctx.fillStyle = b.id === 'yn4' ? '#d6c4a8' : '#45423f';
          for (let k = 0; k < 3; k++) ctx.fillText(b.name[k], 93, 106 + k * 210);
          const m = mat({ map: surface(plaque), transparent: true, depthWrite: false });
          towers.push(add(new T.PlaneGeometry(1.89, 6.3), m, f.xyz(u, h - 4.21, 0.406), rot));
        }
        if (d > 2) {
          box(0, h - 0.19, 0.08, d, 0.34, 0.45, stone);
          box(0, h + 0.46, 0.01, d + 0.15, 0.085, 0.53, west ? '#6f6b67' : '#85837d');
        }
      } else if (style === 'smart' || style === 'science') {
        for (let k = 0; k <= bays; k++) {
          const dx = (k * d) / bays - d / 2;
          box(
            dx,
            (h + lift) / 2,
            0.18,
            0.56,
            h - lift,
            0.62,
            style === 'smart' ? '#dfc5a7' : style === 'science' ? '#844033' : '#9c503b',
          );
        }
        if (style === 'smart') box(0, h - 1, 0.85, d + 1.2, 2.2, 2.6, '#d8b899');
      } else if (d > 12) {
        box(0, h - 0.52, 0.1, d, 0.43, 0.83, '#eadfcf');
        for (let k = 0; k <= bays; k += 3)
          box((k * d) / bays - d / 2, (h + lift) / 2, 0.12, 0.57, h - lift, 0.43, '#d0b9a1');
      }
    }
    for (const [m, { vs, uv }] of faces) towers.push(facadeMesh(vs, uv, m));
    for (let k = start; k < boxes.length; k++) boxes[k][8] = b.name;
    for (let k = meshStart; k < towers.length; k++)
      towers[k].name = b.name + (k === meshStart ? ' · 屋面' : ' · 外墙');
  }
  const campusFrame = (u, v, extra = 0) =>
    frame(cos(0.33) * u - sin(0.33) * v, sin(0.33) * u + cos(0.33) * v, 0.33 + extra);
  shaheWestEntry(T, scene, boxes, campusFrame, canvas, surface);
  shaheBikeRacks(T, scene, model, campusFrame, boxes);
  let start = boxes.length;
  shaheLibrary(T, model, scene, g, rand, surface, canvas, boxes, towers, photos, frame, campusFrame, glazing);
  for (let i = start; i < boxes.length; i++) boxes[i][8] = '图书馆 · 框架与楼梯';
  start = boxes.length;
  shaheAcademic(T, model, scene, g, rand, surface, canvas, boxes, towers, photos, frame, campusFrame, glazing);
  for (let i = start; i < boxes.length; i++) boxes[i][8] ||= '教学区连廊与退台';
  // The two monuments follow the university's architectural line drawings.
  const slim = [],
    tmp = new T.Object3D(),
    up = new T.Vector3(0, 1, 0);
  const beam = (f, a, b, r, tint) => {
    const p = new T.Vector3(...f.xyz(...a)),
      q = new T.Vector3(...f.xyz(...b));
    tmp.position.copy(p).lerp(q, 0.5);
    tmp.scale.set(r, q.distanceTo(p), r);
    tmp.quaternion.setFromUnitVectors(up, q.sub(p).normalize());
    tmp.updateMatrix();
    slim.push([tmp.matrix.clone(), new T.Color(tint)]);
  };
  {
    const f = campusFrame(-129, 129);
    for (let j = 0; j < 4; j++) f.box(0, 0.135 + 0.23 * j, 0, 6 - 0.45 * j, 0.24, 5.5 - 0.45 * j, '#aea59a');
    for (let j = 0; j <= 7; j++) {
      const angle = (j - 2) * 0.19;
      const x = -1.33 + 2.4 * cos(angle),
        y = 3.5 + 1.6 * (j - 2);
      beam(f, [-1.4, 3.36, -0.67], [x, y, -0.67], 0.19, '#b99978');
      beam(f, [-1.4, 3.36, 0.67], [x, y, 0.67], 0.19, '#74604a');
      beam(f, [x, y, -0.69], [x, y, 0.69], 0.18, '#95704e');
    }
    beam(f, [-1.4, 3.36, 0], [0, 11.9, 0], 0.83, '#a39784');
    beam(f, [-1.4, 3.36, 0], [-0.25, 0.83, 0], 0.98, '#7c6d59');
    f.box(0, 12.52, 0, 2.63, 2.63, 2.63, '#7d735f');
    for (let n = 0; n < 4; n++) {
      const face = campusFrame(-129, 129, n * pi * 0.5);
      face.box(0, 12.52, 1.32, 2.37, 2.37, 0.047, '#e3dfce');
      for (let j = 0; j < 12; j++) {
        const a = (j * pi) / 6;
        beam(
          face,
          [0.9 * sin(a), 12.52 + 0.9 * cos(a), 1.36],
          [1.07 * sin(a), 12.52 + 1.07 * cos(a), 1.36],
          0.084,
          '#202b32',
        );
      }
      beam(face, [0, 12.52, 1.39], [-0.54, 12.87, 1.39], 0.105, '#202b32');
      beam(face, [0, 12.52, 1.39], [0.74, 12.96, 1.39], 0.064, '#2f3739');
    }
  }
  {
    const f = campusFrame(175, 274),
      radius = (t) => 1.14 + 8.8 * Math.pow(1 - t, 2.75);
    const pt = (t, a) => [cos(a) * radius(t), 0.64 + t * 26, sin(a) * radius(t)];
    for (let j = 0; j < 3; j++) {
      const a = (j * tau) / 3;
      f.box(9.94 * cos(a), 0.37, 9.94 * sin(a), 2.42, 0.74, 2.42, '#a19b8d');
      for (let k = 0; k < 45; k++) {
        const t = k / 45;
        beam(f, pt(t, a), pt((k + 1) / 45, a), 0.26, '#c6c3bd');
        beam(f, pt(t, a), pt((k + 1) / 45, a + tau / 3), 0.095, '#999d9f');
      }
    }
    for (let k = 0; k < 10; k++) {
      const a = (tau * k) / 10;
      const mid = [cos(a) * 2.42, 30.62, sin(a) * 2.42];
      beam(f, [0, 26.6, 0], mid, 0.36, '#9eacae');
      beam(f, mid, [0, 34.46, 0], 0.34, '#bec7c6');
    }
    f.box(0, 33.28, 0, 0.14, 10, 0.14, '#97a0a6');
  }
  // Low precast benches, textured kerbs and crosswalks on Hongyan Road.
  for (const u of [-395, -349, -281, -228, -174, -69, -23, 63, 144, 222, 278, 325]) {
    const f = campusFrame(u, 116);
    for (const side of [-1, 1]) f.box(side * 0.71, 0.235, 0, 0.17, 0.47, 0.64, '#736c60');
    for (let j = -2; j <= 2; j++) f.box(0, 0.49, j * 0.117, 2.03, 0.075, 0.106, '#976245');
    for (let j = 0; j < 3; j++) f.box(0, 0.71 + j * 0.115, -0.32, 2.03, 0.102, 0.05, '#916045');
    for (const side of [-1, 1]) f.box(side * 0.71, 0.72, -0.357, 0.065, 0.61, 0.062, '#464847');
  }
  shaheStreetFurniture(campusFrame);
  const beams = new T.InstancedMesh(new T.BoxGeometry(), mat({}), slim.length);
  slim.forEach(([matrix, color], i) => {
    beams.setMatrixAt(i, matrix);
    beams.setColorAt(i, color);
  });
  beams.name = '甲子钟与北邮星 · 构架';
  beams.castShadow = true;
  scene.add(beams);
  // Every door is anchored independently of the road endpoint. The dog waits
  // outside the vestibule and faces towards the wall.
  for (const p of model.pois.filter((p) => p.wall)) {
    const [x, y] = p.wall,
      angle = Math.atan2(p.y - y, p.x - x) + pi / 2;
    const { box, sign, xyz } = frame(x, y, angle);
    doorway(p.id, xyz, angle);
    const firstBox = boxes.length;
    shaheLobby(frame(x, y, angle), p);
    for (let i = -3; i < 3; i++) {
      const u = i * 1.06 + 0.53;
      box(u, 1.22, 0.74, 1.04, 0.105, 0.02, '#d7b986');
      box(u - 0.525, 1.79, 0.74, 0.046, 3.5, 0.055, '#9eafb1');
      box(u, 2.96, 0.749, 1.065, 0.085, 0.06, '#849294');
      box(u, 0.14, 0.747, 1.05, 0.2, 0.06, '#838585');
      if (i === -2 || i === 1) {
        box(u, 1.78, 0.754, 0.52, 0.63, 0.027, '#d9dbd6');
        box(u, 2.02, 0.772, 0.52, 0.15, 0.021, '#2b5a89');
        sign(u, 2.02, 0.786, 0.46, 0.106, i === 1 ? '来访登记' : '公寓公告');
        for (let j = 0; j < 8; j++)
          box(u - 0.03, 1.9 - j * 0.05, 0.772, j % 4 === 3 ? 0.2 : 0.37, 0.013, 0.02, '#7b8585');
      }
      if (i === 0 || i === -1) box(u * 0.44, 1.36, 0.79, 0.055, 0.74, 0.09, '#e4dbb3');
    }
    shaheThreshold(T, scene, frame(x, y, angle), p, planter);
    for (let k = firstBox; k < boxes.length; k++) boxes[k][8] = p.title + ' · 门厅';
    // Thin markings stay on the ground, clear of the wheels.
    const u = p.x,
      v = p.y;
    g.save();
    g.translate(u, v);
    g.rotate(angle);
    g.fillStyle = '#bdbbb2';
    g.fillRect(-4.2, -2.59, 8.4, 5.6);
    g.fillStyle = '#a7a39b';
    for (let j = 0; j < 13; j++) g.fillRect(-4.2 + j * 0.68, -2.59, 0.03, 5.6);
    for (let j = 0; j < 9; j++) g.fillRect(-4.2, -2.59 + j * 0.67, 8.4, 0.03);
    g.restore();
    const dock = frame(u, v, angle);
    for (let s of [-1, 1]) {
      dock.box(s * 0.94, 0.008, 0, 0.065, 0.012, 1.79, '#f3e2ba');
      dock.box(0, 0.008, s * 0.88, 1.93, 0.012, 0.076, '#f3e2ba');
    }
  }
  const garden = new T.BufferGeometry();
  garden.setAttribute('position', new T.Float32BufferAttribute(shoots, 3));
  garden.setAttribute('color', new T.Float32BufferAttribute(pigments, 3));
  garden.computeVertexNormals();
  const plants = add(garden, mat({ vertexColors: true }));
  plants.castShadow = plants.receiveShadow = true;
  campusGrounds(T, scene, model, boxes, g, campusFrame, frame, rand);
  shaheRoofs(T, model, scene, boxes, towers, photos, frame, campusFrame, rand, surface, canvas);
  shaheWaterfront(T, model, scene, g, boxes, towers, photos, frame, campusFrame, rand, surface, canvas);
  shaheSouthGate(T, model, scene, g, boxes, towers, photos, frame, campusFrame, rand, surface, canvas);
  shaheResidences(T, model, scene, boxes, towers, frame, campusFrame);
  shahePublicTeaching(T, model, scene, boxes, towers, photos, campusFrame, glazing, surface, canvas);
  shaheSchoolDetails(T, model, scene, boxes, towers, photos, frame, campusFrame, rand, surface, canvas);
  shaheServiceDetails(T, model, scene, boxes, towers, photos, frame, campusFrame, rand, surface, canvas);
  shaheInnerStreet(T, scene, model, boxes, campusFrame, surface, canvas);
  return reflectDoor;
}
