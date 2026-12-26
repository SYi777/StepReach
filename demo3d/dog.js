/**
 * StepReach delivery robot. Local axes are +X forward, +Y up, in metres.
 * No external models, fonts or textures. Only the three.js global is needed.
 * Wheel travel and leg poses are evaluated from the replay clock, so seeking
 * forwards or backwards does not rely on the previous animation frame.
 */
function createDog(THREE, color, id) {
  const T = THREE,
    PI = Math.PI,
    TAU = 2 * PI;
  const robot = new T.Group();
  const number = String(id == null ? '1' : id).match(/\d+$/);
  const code = number ? number[0].padStart(2, '0') : String(id).slice(-3);
  const paint = new T.Color(color == null ? 0x14aec1 : color);
  const phase = (Number(code) || 0) * 1.67;
  const white = 0xe8eef3,
    pearl = 0xcad4dd,
    silver = 0x9faebd;
  const gun = 0x394553,
    black = 0x171e28,
    trim = 0x222b35,
    ink = 0x0a1019;
  const R = 0.137,
    AXLE = 0.46,
    HIP = 0.352,
    TRACK = 0.276;
  const UPPER = 0.324,
    LOWER = 0.36;
  robot.name = 'StepReach SR-' + code;
  const body = new T.Group();
  body.name = 'Sprung chassis';
  robot.add(body);

  const enamel = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.36, metalness: 0.22 });
  const metal = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.32, metalness: 0.53 });
  const rubber = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.88, metalness: 0.02 });
  const lens = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.12, metalness: 0.31 });
  const runningLight = new T.MeshBasicMaterial({ color: paint });
  const loadLight = new T.MeshBasicMaterial({ color: 0xaebac5 });
  const tailLight = new T.MeshBasicMaterial({ color: 0xff5441 });
  const headLight = new T.MeshBasicMaterial({ color: 0xcaffff });
  const sides = [-1, 1];

  // Bake local transforms and vertex colours into one indexed mesh per finish
  // per rigid link. The four legs then share the same three sets of geometries.
  function batch(parent, material) {
    const pos = [],
      nor = [],
      rgb = [],
      idx = [],
      uv = [];
    const pt = new T.Vector3(),
      c = new T.Color(),
      q = new T.Quaternion();
    const ang = new T.Euler();
    function put(g, col, x, y, z, rx = 0, ry = 0, rz = 0) {
      const base = pos.length / 3;
      q.setFromEuler(ang.set(rx, ry, rz, 'ZYX'));
      c.set(col);
      const a = g.attributes;
      for (let i = 0; i < a.position.count; ++i) {
        pt.fromBufferAttribute(a.position, i).applyQuaternion(q);
        pos.push(pt.x + x, pt.y + y, pt.z + z);
        pt.fromBufferAttribute(a.normal, i).applyQuaternion(q);
        nor.push(pt.x, pt.y, pt.z);
        rgb.push(c.r, c.g, c.b);
        if (material.map) uv.push(a.uv.getX(i), a.uv.getY(i));
      }
      if (g.index) {
        for (let i = 0; i < g.index.count; ++i) idx.push(base + g.index.getX(i));
      } else {
        for (let i = 0; i < a.position.count; ++i) idx.push(base + i);
      }
      g.dispose();
    }
    function box(col, x, y, z, w, h, d, r = 0, rz = 0, ry = 0, rx = 0) {
      // A rounded cuboid with planar panels. Only the bevels get extra segments.
      const n = r > 0 ? (r >= 0.027 ? 5 : 3) : 1;
      const g = new T.BoxGeometry(w, h, d, n, n, n);
      if (r > 0) {
        r = Math.min(r, w * 0.499, h * 0.499, d * 0.499);
        const p = g.attributes.position,
          norm = g.attributes.normal;
        const dx = w / 2 - r,
          dy = h / 2 - r,
          dz = d / 2 - r;
        // Move every interior grid vertex to its nearest bevel boundary.
        // Each edge shares the exact same normal on adjoining panels.
        for (let i = 0; i < p.count; i++) {
          const x0 = p.getX(i),
            y0 = p.getY(i),
            z0 = p.getZ(i);
          const bx = Math.sign(x0) * dx,
            by = Math.sign(y0) * dy,
            bz = Math.sign(z0) * dz;
          pt.set(
            Math.sign(x0) * Math.round((Math.abs(x0) * n) / w - 0.5),
            Math.sign(y0) * Math.round((Math.abs(y0) * n) / h - 0.5),
            Math.sign(z0) * Math.round((Math.abs(z0) * n) / d - 0.5),
          ).normalize();
          p.setXYZ(i, bx + r * pt.x, by + r * pt.y, bz + r * pt.z);
          norm.setXYZ(i, pt.x, pt.y, pt.z);
        }
      }
      put(g, col, x, y, z, rx, ry, rz);
    }
    function cyl(col, x, y, z, r, d, axis = 'z', n = 24, top = r) {
      put(
        new T.CylinderGeometry(top, r, d, n),
        col,
        x,
        y,
        z,
        axis === 'z' ? PI / 2 : 0,
        0,
        axis === 'x' ? -PI / 2 : 0,
      );
    }
    function ring(col, x, y, z, r, t, axis = 'z', n = 28) {
      put(new T.TorusGeometry(r, t, 6, n), col, x, y, z, axis === 'y' ? PI / 2 : 0, axis === 'x' ? PI / 2 : 0);
    }
    function finish(name, shadow = true) {
      if (!idx.length) return;
      const g = new T.BufferGeometry();
      g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
      g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3));
      if (material.vertexColors) g.setAttribute('color', new T.Float32BufferAttribute(rgb, 3));
      if (material.map) g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
      g.setIndex(idx);
      const mesh = new T.Mesh(g, material);
      mesh.name = name;
      mesh.castShadow = shadow;
      mesh.receiveShadow = shadow;
      parent.add(mesh);
    }
    return { put, box, cyl, ring, finish };
  }

  function canvasTexture(w, h, paintTexture) {
    if (typeof document === 'undefined') return null;
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    paintTexture(ctx, w, h);
    const map = new T.CanvasTexture(canvas);
    map.colorSpace = T.SRGBColorSpace;
    map.anisotropy = 4;
    return map;
  }

  // Fine woven composite on the lower links. Mipmaps prevent the weave from
  // sparkling when the camera pulls back to street level.
  const weave = canvasTexture(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#222b35';
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < w; i += 8)
      for (let j = 0; j < h; j += 8) {
        const vertical = (i + j) % 32 < 16;
        ctx.fillStyle = vertical ? '#343e49' : '#293541';
        ctx.fillRect(i, j, vertical ? 7 : 8, vertical ? 8 : 7);
      }
  });
  const composite = new T.MeshStandardMaterial({
    color: weave ? 0xffffff : trim,
    map: weave,
    metalness: 0.22,
    roughness: 0.48,
  });

  // Main shell, exposed service panels, shoulder pivots and underside skid.
  const shell = batch(body, enamel),
    alloy = batch(body, metal);
  const glass = batch(body, lens),
    leds = batch(body, runningLight);
  const cargoLEDs = batch(body, loadLight),
    rear = batch(body, tailLight);
  const lamps = batch(body, headLight);
  shell.box(trim, 0, -0.013, 0, 0.855, 0.193, 0.327, 0.055);
  shell.box(white, 0.002, 0.03, 0, 0.882, 0.159, 0.338, 0.054);
  alloy.box(gun, -0.005, -0.094, 0, 0.606, 0.052, 0.243, 0.021);
  shell.box(black, 0, 0.111, 0, 0.582, 0.036, 0.303, 0.014);
  for (const s of sides) {
    shell.box(gun, 0, 0, s * 0.165, 0.483, 0.144, 0.032, 0.015);
    shell.box(pearl, 0, 0.002, s * 0.18, 0.417, 0.113, 0.015, 0.007);
    shell.box(paint, 0, 0.047, s * 0.189, 0.364, 0.012, 0.004);
    for (const x of [-0.105, 0.105]) {
      shell.box(ink, x, -0.006, s * 0.189, 0.113, 0.058, 0.012, 0.005);
      for (let i = -2; i <= 2; ++i)
        alloy.box(gun, x + i * 0.018, -0.005, s * 0.196, 0.009, 0.038, 0.004, 0, -0.15);
    }
    for (const a of sides) {
      alloy.cyl(black, a * HIP, 0, s * 0.163, 0.094, 0.057);
      alloy.cyl(silver, a * HIP, 0, s * 0.186, 0.083, 0.034);
      shell.cyl(trim, a * HIP, 0, s * 0.205, 0.073, 0.019);
    }
    // Angled side rails protect the underbody.
    alloy.cyl(silver, 0, -0.087, s * 0.137, 0.009, 0.475, 'x', 12);
    leds.box(white, 0, -0.006, s * 0.19, 0.05, 0.012, 0.004);
  }

  // Stereo optics, status strip and laser scanner on the forward deck.
  shell.box(black, 0.43, 0.007, 0, 0.073, 0.133, 0.298, 0.032);
  glass.box(ink, 0.464, 0.011, 0, 0.022, 0.092, 0.267, 0.01);
  for (const s of sides) {
    alloy.cyl(gun, 0.476, 0.014, s * 0.085, 0.033, 0.015, 'x');
    glass.cyl(0x153458, 0.484, 0.014, s * 0.085, 0.025, 0.008, 'x');
    lamps.cyl(white, 0.489, 0.021, s * 0.085 - 0.006, 0.006, 0.002, 'x', 10);
    lamps.box(white, 0.465, -0.046, s * 0.085, 0.006, 0.009, 0.074);
    rear.box(white, -0.444, 0.014, s * 0.092, 0.01, 0.025, 0.058, 0.004);
  }
  leds.box(white, 0.477, 0.017, 0, 0.006, 0.014, 0.077);
  alloy.cyl(trim, 0.347, 0.113, 0, 0.075, 0.025, 'y', 32);
  glass.cyl(0x173144, 0.347, 0.141, 0, 0.066, 0.037, 'y', 32);
  leds.cyl(white, 0.347, 0.16, 0, 0.067, 0.006, 'y', 32);
  shell.cyl(white, 0.347, 0.171, 0, 0.072, 0.016, 'y', 32, 0.061);
  shell.box(trim, -0.424, -0.002, 0, 0.04, 0.115, 0.275, 0.017);
  for (let j = -2; j <= 2; j++) alloy.box(gun, -0.445, 0, j * 0.019, 0.008, 0.072, 0.009);
  alloy.cyl(black, -0.341, 0.113, -0.063, 0.025, 0.045, 'y', 12);
  shell.cyl(trim, -0.341, 0.214, -0.063, 0.009, 0.168, 'y', 10, 0.005);
  leds.cyl(white, -0.341, 0.298, -0.063, 0.006, 0.014, 'y', 10);

  // Lockable insulated delivery case. Its lid, handles and latches stay
  // mounted when empty. The status screens change as an order is picked up.
  const boxX = -0.035;
  alloy.box(gun, boxX, 0.14, 0, 0.548, 0.038, 0.391, 0.016);
  shell.box(pearl, boxX, 0.288, 0, 0.526, 0.286, 0.382, 0.026);
  shell.box(white, boxX, 0.294, 0, 0.533, 0.247, 0.39, 0.022);
  shell.box(paint, boxX, 0.179, 0, 0.536, 0.033, 0.394, 0.013);
  shell.box(black, boxX, 0.414, 0, 0.537, 0.017, 0.395, 0.008);
  shell.box(white, boxX, 0.441, 0, 0.555, 0.049, 0.412, 0.021);
  shell.box(paint, boxX, 0.441, 0, 0.556, 0.015, 0.413, 0.007);
  for (const s of sides) {
    // Lid runners, corner protectors, a handle and a locking clasp.
    shell.box(pearl, boxX, 0.467, s * 0.135, 0.442, 0.011, 0.026, 0.005);
    for (const a of sides) {
      alloy.box(silver, boxX + a * 0.244, 0.299, s * 0.191, 0.021, 0.216, 0.014, 0.006);
      alloy.cyl(gun, boxX + a * 0.244, 0.227, s * 0.199, 0.005, 0.004, 'z', 8);
      alloy.cyl(gun, boxX + a * 0.244, 0.373, s * 0.199, 0.005, 0.004, 'z', 8);
    }
    shell.box(trim, boxX + s * 0.267, 0.319, 0, 0.015, 0.067, 0.184, 0.007);
    alloy.box(silver, boxX + s * 0.277, 0.324, 0, 0.015, 0.023, 0.135, 0.007);
    for (const a of sides) {
      shell.box(black, boxX + s * 0.269, 0.406, a * 0.128, 0.023, 0.074, 0.044, 0.01);
      alloy.box(silver, boxX + s * 0.28, 0.4, a * 0.128, 0.01, 0.043, 0.028, 0.004);
    }
    cargoLEDs.box(white, boxX + s * 0.268, 0.228, 0, 0.008, 0.019, 0.216);
  }
  shell.box(trim, boxX, 0.465, 0, 0.21, 0.01, 0.081, 0.004);
  alloy.box(silver, boxX, 0.475, 0, 0.174, 0.013, 0.035, 0.006);
  shell.finish('Ceramic white shell and case');
  alloy.finish('Alloy hardpoints');
  glass.finish('Stereo cameras and lidar');
  leds.finish('Vehicle status lights', false);
  rear.finish('Rear markers', false);
  lamps.finish('Headlights', false);
  cargoLEDs.finish('Locker indicator strips', false);

  function lockerScreen(full) {
    return canvasTexture(1024, 384, (ctx, w, h) => {
      ctx.fillStyle = '#f3f6f8';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#' + paint.getHexString();
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(391, 0);
      ctx.lineTo(327, 234);
      ctx.lineTo(0, 234);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.font = 'italic 900 189px "Arial Black",Arial,sans-serif';
      ctx.fillText('SR', 24, 184);
      ctx.fillStyle = '#162538';
      ctx.font = 'bold 94px Arial,sans-serif';
      ctx.fillText('StepReach', 421, 103, 566);
      ctx.font = 'bold 77px "Microsoft YaHei",sans-serif';
      ctx.fillText('越 达    /    ' + code, 426, 219, 551);
      ctx.fillStyle = '#172637';
      ctx.fillRect(0, 260, w, 124);
      ctx.fillStyle = full ? '#ffbd40' : '#8dabbc';
      ctx.fillRect(28, 285, 74, 74);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 76px "Microsoft YaHei",sans-serif';
      ctx.fillText(full ? '已装载   IN TRANSIT' : '空 仓    EMPTY', 139, 350, 842);
    });
  }
  const screens = [lockerScreen(false), lockerScreen(true)];
  let display = null;
  if (screens[0]) {
    display = new T.MeshBasicMaterial({ map: screens[0] });
    const plate = new T.PlaneGeometry(0.438, 0.164);
    for (const s of sides) {
      const nameplate = new T.Mesh(plate, display);
      nameplate.position.set(boxX, 0.301, s * 0.1959);
      nameplate.rotation.y = s === 1 ? 0 : PI;
      nameplate.name = 'SR-' + code + ' locker display';
      body.add(nameplate);
    }
  }
  const roofLabel = canvasTexture(512, 128, (ctx, w, h) => {
    ctx.fillStyle = '#eef3f6';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#172637';
    ctx.font = 'italic 900 132px Arial,sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('SR-' + code, w / 2, 111, 480);
  });
  if (roofLabel) {
    const plate = new T.PlaneGeometry(0.27, 0.0675);
    const decal = new T.Mesh(plate, new T.MeshBasicMaterial({ map: roofLabel }));
    decal.name = 'Roof vehicle identifier';
    decal.rotation.x = -PI / 2;
    decal.position.set(boxX, 0.4662, 0.084);
    body.add(decal);
  }

  // The authored side is +Z. Mirroring only local Z keeps the rotation axes
  // consistent on the two sides of the robot.
  const upperPrototype = new T.Group(),
    lowerPrototype = new T.Group();
  const wheelPrototype = new T.Group();
  const upper = batch(upperPrototype, enamel),
    caps = batch(upperPrototype, metal);
  const shin = batch(lowerPrototype, metal),
    carbon = batch(lowerPrototype, composite);
  const tyre = batch(wheelPrototype, rubber),
    hub = batch(wheelPrototype, enamel);
  const rim = batch(wheelPrototype, metal);
  upper.box(pearl, UPPER * 0.48, 0, 0, UPPER * 0.94, 0.124, 0.091, 0.041);
  upper.box(white, UPPER * 0.49, 0, 0.016, UPPER * 0.955, 0.116, 0.078, 0.034);
  upper.cyl(white, 0, 0, 0, 0.081, 0.103, 'z', 32);
  upper.cyl(white, UPPER, 0, 0, 0.068, 0.09, 'z', 28);
  upper.box(paint, 0.165, 0.026, 0.055, 0.133, 0.012, 0.004);
  caps.box(gun, 0.169, -0.007, 0.055, 0.103, 0.015, 0.005);
  caps.cyl(silver, 0, 0, 0.052, 0.067, 0.014);
  caps.cyl(black, 0, 0, 0.062, 0.055, 0.012);
  upper.cyl(pearl, 0, 0, 0.069, 0.043, 0.008);
  upper.ring(paint, 0, 0, 0.074, 0.032, 0.004);
  caps.cyl(gun, 0, 0, 0.074, 0.012, 0.008, 'z', 6);
  for (let i = 0; i < 6; ++i) {
    const a = (i * TAU) / 6;
    caps.cyl(trim, 0.061 * Math.cos(a), 0.061 * Math.sin(a), 0.059, 0.004, 0.004, 'z', 6);
  }
  upper.finish('Hip servo and upper shell');
  caps.finish('Shoulder bearing and fasteners');

  // Outboard knee motors, recessed carbon struts and the ankle hub carrier.
  carbon.box(white, LOWER * 0.51, 0, 0, LOWER * 0.935, 0.08, 0.056, 0.021);
  for (const s of sides) {
    shin.box(gun, LOWER * 0.49, s * 0.036, 0.005, 0.264, 0.012, 0.053, 0.005);
    shin.cyl(silver, LOWER * 0.49, s * 0.039, 0.025, 0.005, 0.238, 'x', 8);
  }
  shin.box(black, 0.15, 0, 0.028, 0.107, 0.016, 0.007);
  shin.cyl(gun, 0, 0, 0, 0.063, 0.102, 'z', 28);
  shin.cyl(black, 0, 0, 0.055, 0.055, 0.018);
  shin.cyl(trim, 0, 0, 0.067, 0.042, 0.011);
  shin.ring(silver, 0, 0, 0.072, 0.034, 0.003, 'z', 22);
  shin.cyl(gun, 0, 0, 0.073, 0.017, 0.005, 'z', 6);
  shin.cyl(trim, LOWER, 0, 0, 0.057, 0.071);
  shin.cyl(silver, LOWER, 0, 0.024, 0.045, 0.04);
  shin.finish('Knee actuator and ankle carrier');
  carbon.finish('Carbon fibre lower link');

  // Pneumatic tyre with rounded shoulders and paired directional tread lugs.
  // Axle is Z and tread tips sit at exactly R above or below the centre.
  const profile = [
    [0.087, -0.039],
    [0.098, -0.044],
    [0.114, -0.044],
    [0.125, -0.038],
    [0.132, -0.029],
    [0.133, 0.029],
    [0.125, 0.038],
    [0.114, 0.044],
    [0.098, 0.044],
    [0.087, 0.039],
    [0.087, -0.039],
  ].map(([r, y]) => new T.Vector2(r, y));
  tyre.put(new T.LatheGeometry(profile, 40), black, 0, 0, 0, PI / 2);
  for (let i = 0; i < 28; ++i)
    for (const s of sides) {
      const a = ((i + 0.13 * s) * TAU) / 28;
      tyre.box(
        0x232a33,
        0.132 * Math.cos(a),
        0.132 * Math.sin(a),
        0.016 * s,
        0.008,
        0.019,
        0.035,
        0,
        a,
        0,
        s * 0.29,
      );
    }
  tyre.ring(0x30353b, 0, 0, 0.043, 0.111, 0.002, 'z', 36);
  rim.cyl(gun, 0, 0, 0, 0.093, 0.084, 'z', 36);
  rim.ring(silver, 0, 0, 0.041, 0.091, 0.004, 'z', 36);
  hub.cyl(pearl, 0, 0, 0.043, 0.083, 0.009, 'z', 36, 0.078);
  hub.cyl(white, 0, 0, 0.049, 0.068, 0.009, 'z', 36, 0.06);
  hub.ring(paint, 0, 0, 0.052, 0.056, 0.004, 'z', 32);
  rim.cyl(black, 0, 0, 0.055, 0.033, 0.012);
  rim.cyl(silver, 0, 0, 0.063, 0.021, 0.008, 'z', 8);
  for (let i = 0; i < 6; ++i) {
    const a = (i * TAU) / 6;
    rim.cyl(gun, 0.073 * Math.cos(a), 0.073 * Math.sin(a), 0.049, 0.005, 0.003, 'z', 6);
  }
  hub.box(paint, 0.069, 0, 0.052, 0.032, 0.013, 0.004);
  tyre.finish('Directional rubber tread');
  rim.finish('Alloy rim and axle');
  hub.finish('Wheel fairing');

  const legs = [];
  for (const front of sides)
    for (const side of sides) {
      const thigh = upperPrototype.clone(),
        calf = lowerPrototype.clone();
      const wheel = wheelPrototype.clone();
      const tag = (front === 1 ? 'Front' : 'Rear') + (side === 1 ? ' right' : ' left');
      thigh.name = tag + ' hip';
      calf.name = tag + ' knee';
      wheel.name = tag + ' wheel';
      thigh.scale.z = calf.scale.z = wheel.scale.z = side;
      robot.add(thigh, calf, wheel);
      legs.push({ front, side, thigh, calf, wheel });
    }

  const pivot = new T.Vector3();
  const batteryGreen = new T.Color(0x41ffae),
    warning = new T.Color(0xff382e);
  const empty = new T.Color(0x95c4d6),
    loaded = new T.Color(0xffb62e);
  let lastLoad = false;
  robot.userData.animate = function (timeSec, speedMps, carrying, state, distanceM) {
    const t = Number.isFinite(timeSec) ? timeSec : 0;
    const speed = Number.isFinite(speedMps) ? speedMps : 0;
    const travel = Number.isFinite(distanceM) ? distanceM : t * speed;
    const fault = state === 'FAULT',
      charging = state === 'CHARGING';
    const driving = fault || charging || state === 'IDLE' ? 0 : Math.min(1, Math.abs(speed) / 1.15);
    const roll = travel / R,
      swing = travel * 5.1 + phase;
    const resting = fault ? 0.075 : charging ? 0.054 : 0;
    const bounce = 0.002 * Math.sin(2.2 * t + phase) + driving * 0.009 * Math.sin(swing);
    body.position.y = 0.709 - resting - (carrying ? 0.008 : 0) + bounce;
    body.rotation.x = driving * 0.015 * Math.sin(swing * 0.5);
    body.rotation.z = fault ? -0.045 : driving * 0.014 * Math.cos(swing * 0.75);

    // Analytic, planar two-link inverse kinematics. A little fore/aft travel
    // on opposite diagonal pairs simulates suspension compliance. Tyres stay
    // planted on the local ground while the sprung mass heaves and pitches.
    for (const { front, side, thigh, calf, wheel } of legs) {
      pivot
        .set(front * HIP, 0, side * 0.227)
        .applyQuaternion(body.quaternion)
        .add(body.position);
      const flex = driving * front * side * 0.009 * Math.sin(swing * 0.5);
      const wx = front * AXLE + flex;
      const dx = wx - pivot.x,
        dy = R - pivot.y;
      const d = Math.hypot(dx, dy);
      const a = (UPPER * UPPER - LOWER * LOWER + d * d) / (2 * d);
      const h = Math.sqrt(Math.max(0, UPPER * UPPER - a * a));
      const kx = pivot.x + (a * dx + front * h * dy) / d;
      const ky = pivot.y + (a * dy - front * h * dx) / d;
      thigh.position.copy(pivot);
      thigh.rotation.z = Math.atan2(ky - pivot.y, kx - pivot.x);
      calf.position.set(kx, ky, side * 0.237);
      calf.rotation.z = Math.atan2(R - ky, wx - kx);
      wheel.position.set(wx, R, side * TRACK);
      wheel.rotation.z = -roll - flex / R;
    }

    runningLight.color.copy(fault ? warning : charging ? batteryGreen : paint);
    if (fault) runningLight.color.multiplyScalar(Math.sin(t * 8) > 0 ? 1 : 0.14);
    if (charging) runningLight.color.multiplyScalar(0.65 + 0.35 * Math.sin(t * 3.3));
    loadLight.color.copy(carrying ? loaded : empty);
    if (display && lastLoad !== !!carrying) {
      lastLoad = !!carrying;
      display.map = screens[Number(lastLoad)];
    }
  };
  robot.userData.animate(0, 0, false, 'IDLE', 0);
  return robot;
}
