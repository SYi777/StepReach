/* The free camera uses campus coordinates (east, north, height). Movement
 * is independent of the replay clock. Neither navigation nor map jumps
 * alter the simulated route, dispatch decisions or vehicle pose. */
function shaheFlightSpace(buildings) {
  // The inner street uses (x,z) = (campus v, campus u) before the
  // service cluster's shared offset. Keep the slabs separate from the
  // building footprints so a person can still pass underneath.
  const court = buildings.find(b => b.id === '685054785');
  const [du, dv] = court?.detailOffset || [0, 0];
  const c = Math.cos(.33), s = Math.sin(.33);
  const decks = court && typeof SHAHE_COURT_BRIDGES !== 'undefined'
    ? SHAHE_COURT_BRIDGES.concat(SHAHE_COURT_LANDINGS) : [];
  function over(deck, x, y, margin = 0) {
    const u = x * c + y * s - du, v = y * c - x * s - dv;
    return v >= deck[0] - margin && v <= deck[1] + margin &&
      u >= deck[2] - margin && u <= deck[3] + margin;
  }
  // Intersect the view ray with the highest deck in front of the ground
  // target. A ray starting below a bridge must never land on its roof.
  function landing(eye, x, y) {
    let floor = 0, hitX = x, hitY = y;
    for (const deck of decks) {
      const top = deck[4];
      if (top <= floor || top >= eye.h) continue;
      const t = top / eye.h;
      const px = x + (eye.x - x) * t, py = y + (eye.y - y) * t;
      if (!over(deck, px, py) || !clear(px, py, top + 1.65)) continue;
      floor = top;
      hitX = px;
      hitY = py;
    }
    return { x: hitX, y: hitY, h: floor + 1.65 };
  }
  function onDeck(p) {
    return decks.some(deck => Math.abs(p.h - deck[4] - 1.65) < .01 && over(deck, p.x, p.y));
  }
  const shell = buildings.map((b) => {
    const xs = b.pts.map((p) => p[0]), ys = b.pts.map((p) => p[1]);
    return {
      points: b.pts, base: b.lift || 0, roof: b.h,
      left: Math.min(...xs) - .24, bottom: Math.min(...ys) - .24,
      right: Math.max(...xs) + .24, top: Math.max(...ys) + .24,
    };
  });
  function clear(x, y, h) {
    for (const deck of decks) {
      if (h >= deck[4] - .92 - .22 && h <= deck[4] + .4 && over(deck, x, y, .22)) return false;
    }
    for (const b of shell) {
      if (x < b.left || x > b.right || y < b.bottom || y > b.top ||
          h < b.base - .22 || h > b.roof + .4) continue;
      let inside = false, [a, c] = b.points.at(-1);
      for (const [u, v] of b.points) {
        if (c > y !== v > y && x < a + (y - c) * (u - a) / (v - c)) inside = !inside;
        const dx = u - a, dy = v - c;
        const t = Math.max(0, Math.min(1, ((x - a) * dx + (y - c) * dy) / (dx * dx + dy * dy || 1)));
        if ((a + t * dx - x) ** 2 + (c + t * dy - y) ** 2 < .22 ** 2) return false;
        a = u;
        c = v;
      }
      if (inside) return false;
    }
    return true;
  }
  // When a user chooses a building on the map, land in an open area
  // beside it. Prefer the current approach direction for equal radii.
  function nearest(x, y, h, heading) {
    if (clear(x, y, h)) return { x, y, h };
    for (let r = 1; r < 120; r += 1.5) {
      for (let k = 0; k < 40; k++) {
        const angle = heading + Math.ceil(k / 2) * (k % 2 ? -1 : 1) * Math.PI / 20;
        const u = x - r * Math.sin(angle), v = y - r * Math.cos(angle);
        if (clear(u, v, h)) return { x: u, y: v, h, heading: angle };
      }
    }
    return { x, y, h: 60 };
  }
  // Subdivide long moves to prevent tunnelling through a thin wall at
  // high speed. Slide instead of getting stuck on a blocked diagonal.
  function move(p, dx, dy, dh) {
    const n = Math.max(1, Math.ceil(Math.hypot(dx, dy, dh) / .35));
    // A portrait overview may start farther away than the normal roaming
    // range. Allow returning from there without snapping on the first key.
    const bound = (v, d, min, max) => Math.max(Math.min(min, v), Math.min(Math.max(max, v), v + d / n));
    for (let k = 0; k < n; k++) {
      const x = bound(p.x, dx, -760, 760);
      const y = bound(p.y, dy, -760, 760);
      const h = bound(p.h, dh, .45, 1150);
      if (clear(x, y, h)) {
        p.x = x;
        p.y = y;
        p.h = h;
      } else {
        if (clear(p.x, p.y, h)) p.h = h;
        if (clear(x, p.y, p.h)) p.x = x;
        if (clear(p.x, y, p.h)) p.y = y;
      }
    }
  }
  return { clear, nearest, move, landing, onDeck };
}

function shaheFlight(T, campus, stage, camera, refresh, getBot, palette, exit) {
  const $ = (id) => document.getElementById(id);
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const space = shaheFlightSpace(campus.buildings);
  const pose = { x: 0, y: 0, h: 90, heading: 0, pitch: .5, fov: 52 };
  const direction = new T.Vector3();
  const keys = new Set(), pointers = new Map();
  const stick = $('flightStick'), map = $('flightMap'), panel = $('flightPanel');
  let active = false, walking = false, boost = false, enlarged = false;
  let side = 0, ahead = 0, lift = 0, lastTap = null;
  const speed = () => (walking ? 3.5 : clamp(5 + pose.h * .68, 6.4, 110)) *
    (boost || keys.has('ShiftLeft') || keys.has('ShiftRight') ? 3 : 1);
  function inputReset() {
    side = ahead = lift = 0;
    pointers.clear();
    keys.clear();
    lastTap = null;
    stick.firstElementChild.style.transform = '';
  }
  function locate(x, y, h, heading, pitch) {
    Object.assign(pose, { heading, pitch, fov: 52 }, space.nearest(x, y, h, heading));
    refresh();
  }
  function home() {
    inputReset();
    walking = false;
    locate(-30, -227, 158, -.26, .58);
    expand(false);
  }
  function enter() {
    active = true;
    inputReset();
    walking = boost = false;
    $('flightFast').setAttribute('aria-pressed', 'false');
    panel.hidden = false;
    if (camera.position.lengthSq() < .01) return home();
    // Use the actual last-rendered lens, including close-up, 360° and
    // calibrated site cameras, rather than orbiting the origin.
    const d = camera.getWorldDirection(direction);
    const { x, y, z } = camera.position;
    locate(x, -z, y, Math.atan2(d.x, -d.z), -Math.asin(clamp(d.y, -1, 1)));
    pose.fov = clamp(camera.fov, 24, 90);
  }
  function leave() {
    active = false;
    panel.hidden = true;
    inputReset();
    expand(false);
  }
  function landmark(s) {
    walking = false;
    const d = s.dist * Math.cos(s.pitch);
    locate(s.x + d * Math.sin(s.az), s.y - d * Math.cos(s.az),
      s.h + s.dist * Math.sin(s.pitch), -s.az, s.pitch);
    expand(false);
  }
  function robot() {
    // Choose a short clear line of sight, even under a drop-off arcade.
    const b = getBot();
    if (!b) return;
    for (const distance of [5.5, 3.2, 1.9]) {
      for (let k = 0; k < 16; k++) {
        const a = -b.yaw + .6 + k * Math.PI / 8;
        const dx = distance * Math.sin(a), dy = distance * Math.cos(a);
        const rise = walking ? 1.2 : distance * .49;
        let ok = true;
        for (let i = 1; i <= 16; i++) {
          if (!space.clear(b.x - dx * i / 16, b.y - dy * i / 16, .45 + rise * i / 16)) {
            ok = false;
            break;
          }
        }
        if (ok) {
          locate(b.x - dx, b.y - dy, .45 + rise, a, Math.atan2(rise, distance));
          expand(false);
          return;
        }
      }
    }
    walking = false;
    locate(b.x, b.y, 47, pose.heading, 1.56);
    expand(false);
  }
  function toGround(x, y, ray = true) {
    const target = ray ? space.landing(pose, x, y) : { x, y, h: 1.65 };
    walking = true;
    locate(target.x, target.y, target.h, pose.heading, .035);
  }
  function groundToggle() {
    if (walking) {
      walking = false;
      locate(pose.x, pose.y, 50, pose.heading, .93);
    } else {
      const d = pose.pitch > .15 ? Math.min(1500, pose.h / Math.tan(pose.pitch)) : 0;
      toGround(clamp(pose.x + Math.sin(pose.heading) * d, -742, 742),
        clamp(pose.y + Math.cos(pose.heading) * d, -742, 742));
    }
    expand(false);
  }
  // Project the pointer to the reference ground plane first, then check
  // for a nearer walkable deck along that same line of sight.
  function walkHere(e) {
    const r = stage.getBoundingClientRect();
    const d = direction.set((e.clientX - r.left) / r.width * 2 - 1,
      1 - (e.clientY - r.top) / r.height * 2, .5).unproject(camera).sub(camera.position).normalize();
    if (d.y >= -.001) return;
    const distance = -pose.h / d.y, x = pose.x + distance * d.x, y = pose.y - distance * d.z;
    if (Math.abs(x) <= 752 && Math.abs(y) <= 752) toGround(x, y);
  }
  function travel(right, forward, up) {
    const c = Math.cos(pose.heading), s = Math.sin(pose.heading);
    space.move(pose, right * c + forward * s, forward * c - right * s, up);
    if (walking && pose.h > 1.66 && !space.onDeck(pose)) walking = false;
  }
  function advance(dt) {
    if ($('gallery').open || $('dialog').open) inputReset();
    const key = (code) => Number(keys.has(code));
    const right = side + key('KeyD') - key('KeyA');
    const forward = ahead + key('KeyW') - key('KeyS');
    const up = lift + key('KeyE') - key('KeyQ');
    if (up) walking = false;
    const d = Math.min(.1, dt) * speed() / Math.max(1, Math.hypot(right, forward, up));
    if (right || forward || up) travel(right * d, forward * d, up * d);
  }
  function aim(center, offset, extent) {
    camera.position.set(pose.x, pose.h, -pose.y);
    camera.fov = pose.fov;
    camera.near = clamp(pose.h / 950, .045, .85);
    camera.updateProjectionMatrix();
    const horizontal = Math.cos(pose.pitch);
    offset.set(-Math.sin(pose.heading) * horizontal, Math.sin(pose.pitch),
      Math.cos(pose.heading) * horizontal);
    center.copy(camera.position).addScaledVector(offset, -extent);
  }
  function zoom(factor) {
    pose.fov = clamp(pose.fov / factor, 20, 94);
    refresh();
  }
  function dolly(delta) {
    const d = clamp(delta, -1.4, 1.4) * speed() * .31;
    travel(0, walking ? d : d * Math.cos(pose.pitch), walking ? 0 : -d * Math.sin(pose.pitch));
    refresh();
  }
  function keydown(e) {
    if (['KeyW','KeyS','KeyA','KeyD','KeyQ','KeyE','ShiftLeft','ShiftRight'].includes(e.code)) {
      keys.add(e.code);
    } else if (e.code === 'KeyG') {
      if (!e.repeat) groundToggle();
    } else if (e.code === 'KeyM') {
      if (!e.repeat) expand(!enlarged);
    } else if (e.code === 'Escape') {
      if (enlarged) expand(false);
      else return false;
    } else return false;
    refresh();
    return true;
  }
  addEventListener('keyup', (e) => keys.delete(e.code));
  addEventListener('blur', inputReset);
  document.addEventListener('visibilitychange', inputReset);
  function pointerDown(e) {
    stage.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY, pan: e.button === 2,
      tap: e.button === 0 && !pointers.size });
    if (pointers.size > 1) for (const p of pointers.values()) p.tap = false;
  }
  function pointerMove(e) {
    const p = pointers.get(e.pointerId);
    if (!p) return;
    const dx = e.clientX - p.x, dy = e.clientY - p.y;
    if (dx || dy) p.tap = false;
    if (pointers.size > 1) {
      const q = Array.from(pointers.values()).find((v) => v !== p);
      const a = Math.hypot(q.x - p.x, q.y - p.y);
      const b = Math.hypot(q.x - e.clientX, q.y - e.clientY);
      if (a > 10 && b > 10) dolly(Math.log(b / a) * 6);
    } else if (p.pan) {
      travel(-dx * speed() / 225, dy * speed() / 225, 0);
    } else {
      const scale = (pose.fov * Math.PI / 180) / Math.max(160, stage.clientHeight) * 1.9;
      pose.heading += dx * scale;
      pose.pitch = clamp(pose.pitch + dy * scale, -1.56, 1.569);
    }
    p.x = e.clientX;
    p.y = e.clientY;
    refresh();
  }
  function pointerUp(e) {
    const p = pointers.get(e.pointerId);
    if (!p) return;
    if (p.tap && e.type === 'pointerup') {
      if (lastTap && e.timeStamp - lastTap.timeStamp < 370 &&
          Math.hypot(e.clientX - lastTap.clientX, e.clientY - lastTap.clientY) < 20) {
        walkHere(e);
        lastTap = null;
      } else lastTap = e;
    }
    pointers.delete(e.pointerId);
  }
  function stickMove(e) {
    const r = stick.getBoundingClientRect();
    const dx = e.clientX - r.left - r.width / 2, dy = e.clientY - r.top - r.height / 2;
    const radius = r.width * .33, length = Math.max(radius, Math.hypot(dx, dy));
    side = dx / length;
    ahead = -dy / length;
    stick.firstElementChild.style.transform = 'translate(' + side * radius + 'px,' + -ahead * radius + 'px)';
    refresh();
  }
  stick.onpointerdown = (e) => { stick.setPointerCapture(e.pointerId); stickMove(e); };
  stick.onpointermove = (e) => { if (stick.hasPointerCapture(e.pointerId)) stickMove(e); };
  stick.onlostpointercapture = () => { side = ahead = 0; stick.firstElementChild.style.transform = ''; };
  for (const b of [$('flightUp'), $('flightDown')]) {
    b.onpointerdown = (e) => { b.setPointerCapture(e.pointerId); lift = b === $('flightUp') ? 1 : -1; };
    b.onlostpointercapture = () => { lift = 0; };
  }

  // A static plan in campus axes, with the live route and robots composited
  // over it. Screen-to-world uses the inverse of this exact affine transform.
  const c = Math.cos(.33), s = Math.sin(.33);
  const point = (x, y) => [x * c + y * s + 495, 666 + x * s - y * c];
  const base = document.createElement('canvas');
  base.width = map.width;
  base.height = map.height;
  const g = base.getContext('2d'), ctx = map.getContext('2d');
  function shape(g, pts) {
    g.beginPath();
    for (const [x, y] of pts) g.lineTo(...point(x, y));
  }
  g.fillStyle = '#dae8e3';
  g.fillRect(0, 0, base.width, base.height);
  shape(g, campus.border);
  g.fillStyle = '#f1f4eb';
  g.fill();
  for (const a of campus.areas) {
    shape(g, a.polygon);
    g.fillStyle = a.kind === 'water' ? '#7fbcd2' : a.kind === 'plaza' ? '#e5dfd1' : '#bbd6b2';
    g.fill();
  }
  for (const r of campus.roads) {
    shape(g, r.points);
    g.strokeStyle = r.kind === 'footway' ? '#e0dbcf' : '#c4cbc9';
    g.lineWidth = r.width_m;
    g.stroke();
  }
  for (const b of campus.buildings) {
    shape(g, b.pts);
    g.fillStyle = b.lift ? '#c3cdd5' : '#a1b3c2';
    g.fill();
  }
  function expand(show) {
    enlarged = show;
    panel.classList.toggle('expanded', show);
    $('flightPick').setAttribute('aria-pressed', String(show));
    $('flightExpand').textContent = show ? '收起' : '放大';
    refresh();
  }
  $('flightPick').onclick = () => expand(!enlarged);
  $('flightExpand').onclick = () => expand(!enlarged);
  $('flightRobot').onclick = robot;
  $('flightGround').onclick = groundToggle;
  $('flightFast').onclick = () => {
    boost = !boost;
    $('flightFast').setAttribute('aria-pressed', String(boost));
    refresh();
  };
  $('flightExit').onclick = exit;
  map.onclick = (e) => {
    const r = map.getBoundingClientRect();
    const u = (e.clientX - r.left) * map.width / r.width - 495;
    const v = 666 - (e.clientY - r.top) * map.height / r.height;
    const x = u * c - v * s, y = u * s + v * c;
    if (walking) toGround(x, y, false);
    else {
      // Aim at the chosen spot, so G subsequently lands on this same point.
      const h = clamp(pose.h, 46, 115), pitch = 1.1, d = h / Math.tan(pitch);
      locate(x - d * Math.sin(pose.heading), y - d * Math.cos(pose.heading), h, pose.heading, pitch);
    }
    expand(false);
  };
  function setLabel(id, text) {
    const el = $(id);
    if (el.textContent !== text) el.textContent = text;
  }
  let lastMap = 0;
  function hud(robots, selected, blocked, visible) {
    const degrees = (Math.round(pose.heading * 180 / Math.PI) % 360 + 360) % 360;
    const heading = ['北','东北','东','东南','南','西南','西','西北'][Math.round(degrees / 45) % 8];
    const altitude = (Math.round(pose.h * 10) / 10).toFixed(1);
    setLabel('flightStatus', (walking ? '步行' : '飞行') + ' · ' + altitude + ' m · ' + heading);
    $('flightStatus').title = '东 ' + pose.x.toFixed(1) + ' m　北 ' + pose.y.toFixed(1) + ' m　朝向 ' + degrees + '°';
    setLabel('flightRobot', '定位 SR-' + selected.split('_').at(-1).padStart(2, '0'));
    setLabel('flightGround', walking ? '升空' : '落地');
    const now = performance.now();
    if (!map.clientWidth || (now - lastMap < 48 && (keys.size || side || ahead || lift))) return;
    lastMap = now;
    ctx.drawImage(base, 0, 0);
    const unit = enlarged ? clamp(373 / map.clientWidth, .72, 1.4) : 1.38;
    if (visible) {
      for (const e of campus.edges) {
        shape(ctx, e.pts);
        ctx.strokeStyle = blocked.has(e.id) ? '#e73323' : e.single ? '#df832e' : '#5b7adf';
        ctx.lineWidth = unit * 5.6;
        ctx.stroke();
      }
    }
    function dot(x, y, r, color) {
      ctx.beginPath();
      ctx.arc(x, y, r, 0, 2 * Math.PI);
      ctx.fillStyle = color;
      ctx.fill();
      ctx.lineWidth = unit * 4;
      ctx.strokeStyle = '#fff';
      ctx.stroke();
    }
    if (visible) {
      for (const p of Object.values(robots)) dot(...point(p.x, p.y), unit * 15, palette(p.rid));
    }
    const names = [[76, 540, '西门'], [301, 432, '操场'], [774, 475, '图书馆'],
      [454, 748, '雁南园'], [696, 926, '南门'], [252, 857, '雁西园'], [662, 162, '科研楼']];
    if (enlarged && map.clientWidth > 256) names.push([466, 455, '雁北园'],
      [607, 650, '公教楼'], [774, 650, '实验楼'], [921, 507, '东区'], [590, 507, '食堂'],
      [638, 745, '湖畔'], [161, 422, '体育馆']);
    ctx.textAlign = 'center';
    ctx.lineJoin = 'round';
    ctx.font = '600 ' + unit * 32 + 'px "Microsoft YaHei", sans-serif';
    for (const [x, y, name] of names) {
      ctx.lineWidth = unit * 6;
      ctx.strokeStyle = '#fff';
      ctx.strokeText(name, x, y);
      ctx.fillStyle = '#243650';
      ctx.fillText(name, x, y);
    }
    ctx.save();
    ctx.translate(101, 131);
    ctx.rotate(.33);
    ctx.scale(unit, unit);
    ctx.fillStyle = '#244164';
    ctx.fillText('N', 0, -28);
    ctx.beginPath();
    ctx.moveTo(0, -20);
    ctx.lineTo(14, 18);
    ctx.lineTo(0, 10);
    ctx.lineTo(-14, 18);
    ctx.fill();
    ctx.restore();
    const [x, y] = point(pose.x, pose.y);
    ctx.save();
    ctx.translate(clamp(x, 24, map.width - 24), clamp(y, 24, map.height - 24));
    ctx.rotate(pose.heading + .33);
    ctx.scale(unit, unit);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    const half = Math.atan(Math.tan(pose.fov * Math.PI / 360) * camera.aspect);
    ctx.arc(0, 0, 104, -Math.PI / 2 - half, -Math.PI / 2 + half);
    ctx.fillStyle = '#0a4bd942';
    ctx.fill();
    dot(0, 0, 21, '#1252dc');
    ctx.beginPath();
    ctx.moveTo(0, -15);
    ctx.lineTo(11, 11);
    ctx.lineTo(0, 6);
    ctx.lineTo(-11, 11);
    ctx.fillStyle = 'white';
    ctx.fill();
    ctx.restore();
  }
  return {
    enter, leave, home, aim, hud, advance, keydown, zoom, dolly, pointerDown, pointerMove, pointerUp,
    landmark, robot, pose,
    north() { pose.heading = 0; refresh(); },
    moving() { return active && !!(keys.size || side || ahead || lift); },
    extent() { return clamp((pose.h - .2) / Math.max(.18, Math.sin(pose.pitch)), 8, 900); },
  };
}
