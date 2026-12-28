/* The UI is a deterministic reader of exported events. No orders or random
   indicators are generated in the browser. All angles are in radians. */
(async function () {
  'use strict';
  const $ = (id) => document.getElementById(id),
    qa = (s) => Array.from(document.querySelectorAll(s));
  const data = JSON.parse($('model').textContent),
    campus = data.campus,
    T = window.THREE;
  if (data.trackLabels) {
    for (const strategies of Object.values(data.runs))
      for (const replay of Object.values(strategies))
        for (const track of Object.values(replay.tracks))
          for (const frame of track)
            for (let i = 5; i < 9; i++) frame[i] = data.trackLabels[frame[i]];
  }
  let bare = false, spinDog = false;
  const paths = {
    scene: 'M3 7l9-5 9 5-9 5z M3 12l9 5 9-5M3 17l9 5 9-5',
    route:
      'M8 5a3 3 0 1 1-6 0 3 3 0 1 1 6 0M16 19a3 3 0 1 0 6 0 3 3 0 1 0-6 0 M8 5h8a3.5 3.5 0 1 1 0 7H8a3.5 3.5 0 1 0 0 7h8',
    chart: 'M4 19v-6m6 6V5m6 14V9m5 10V3',
    down: 'M6 9l6 6 6-6',
    full: 'M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6',
    pin: 'M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0 M15 10a3 3 0 1 1-6 0 3 3 0 0 1 6 0',
    flight: 'M3 10l18-7-7 18-3-8z',
    cube: 'M12 2l9 5v10l-9 5-9-5V7zM3 7l9 5 9-5M12 12v10',
    focus: 'M8 3H3v5m0 8v5h5m8 0h5v-5m0-8V3h-5M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0',
    cam: 'M3 6h12v12H3zM15 10l6-4v12l-6-4',
    map: 'M2 5l7-3 6 3 7-3v17l-7 3-6-3-7 3zM9 2v17m6-14v17',
    plus: 'M12 5v14M5 12h14',
    minus: 'M5 12h14',
    home: 'M3 11l9-8 9 8v10H15v-7H9v7H3z',
    x: 'M6 6l12 12M18 6L6 18',
    replay: 'M3 11a9 9 0 1 1 2 7M3 4v7h7',
    next: 'M6 5l10 7-10 7zM19 5v14',
    play: 'M7 4l12 8-12 8z',
    pause: 'M6 5h3v14H6zM15 5h3v14h-3z',
    film: 'M3 4h18v16H3zM8 4v16m8-16v16M3 9h5m8 0h5M3 15h5m8 0h5',
    help: 'M21.5 12a9.5 9.5 0 1 1-19 0 9.5 9.5 0 0 1 19 0M9 9a3 3 0 1 1 4 2.85q-1 .5-1 2M12 17h.01',
    panel: 'M2 4h20v16H2zM14 4v16M5 9h5M5 14h5',
  };
  const icon = (n, w = 17) =>
    '<svg width="' +
    w +
    '" height="' +
    w +
    '" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" fill="' +
    (['play', 'pause'].includes(n) ? 'currentColor' : 'none') +
    '"><path d="' +
    paths[n] +
    '"/></svg>';
  qa('i[data-i]').forEach((i) => (i.innerHTML = icon(i.dataset.i, i.dataset.i === 'down' ? 14 : 17)));
  const clamp = (x, a, b) => Math.min(Math.max(x, a), b),
    pi = Math.PI;
  const esc = (s) =>
    String(s ?? '').replace(
      /[&<>"']/g,
      (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
    );
  const clock = (t) => {
    let s = Math.floor(Math.max(0, t));
    return [Math.floor(s / 3600), Math.floor(s / 60) % 60, s % 60]
      .map((n) => String(n).padStart(2, '0'))
      .join(':');
  };
  const fmt = (v) => (Number.isFinite(v) ? v.toLocaleString('zh-CN', { maximumFractionDigits: 1 }) : '—');
  const policies = ['nearest_idle', 'cost_aware', 'paired', 'pooled', 'coordinated'];
  const policyLabel = Object.fromEntries([...$('strategy').options].map((option) => [option.value, option.text]));
  const policyNames = policies.map((k) => policyLabel[k]);
  const coordinationRule = '协同双舱从当前待派订单中选配。比较两种送达顺序，兼顾其余订单的合单机会，尽量节省整批行驶时间。派车和装货时均复核。';
  const shortDest = (s) =>
    s
      ?.replace('园', ' ')
      .replace('、', '/')
      .replace(/(共用)?[东西南北]门$/, '') || '西门基地';
  const code = (rid) => (rid ? 'SR-' + rid.split('_').at(-1).padStart(2, '0') : '—'),
    oid = (s) => (s ? '#' + s.split('_').at(-1) : '—');
  const colors = ['#3159e8', '#008d72', '#e37518', '#8646ce', '#cf355b'];
  const palette = (rid) => colors[+rid.split('_').at(-1) - 1] || colors[0];
  const states = {
    IDLE: '待命',
    TO_PICKUP: '去取货',
    LOADING: '装货中',
    TO_DROPOFF: '配送中',
    WAITING_USER: '待取餐',
    RETURNING: '返航中',
    TO_CHARGE: '去充电',
    CHARGING: '充电中',
    FAULT: '故障',
    BLOCKED: '等待通行',
    OFFLINE: '断联',
    RECOVERY_HOLD: '待回收',
    PENDING_VERIFICATION: '待核实',
    PENDING: '排队中',
    ASSIGNED_TO_PICKUP: '去取货',
    DELIVERING: '配送中',
    WAITING_USER_PICKUP: '待取餐',
    NEEDS_RECOVERY: '待回收',
    PENDING_REDELIVERY: '待补送',
    COMPLETED: '已签收',
    UNCOMPLETED: '未完成',
    RETURN_TO_DEPOT: '返航中',
  };
  const categories = {
    ROUTE_BLOCKED: '通路中断',
    CHARGING_START: '开始充电',
    CHARGE_DONE: '充电完成',
    NEW_ORDER: '新订单',
    ARRIVED_PICKUP: '已到取货点',
    ARRIVED_DROPOFF: '到达楼门',
    ORDER_COMPLETED: '签收完成',
    DISPATCH: '派单',
    BATCH: '双舱配载',
    MULTI_STOP: '顺路双站',
    NEXT_STOP: '转往第二站',
    NARROW_DIVERT: '主动避让',
    STATION_HOLD: '留站待派',
    PAIRED_DEPART: '双舱出发',
    DEPART_DROPOFF: '装货出发',
    CARGO_RECOVERY: '载货故障 · 回收',
    RECOVERY_DONE: '回收确认',
    DIRECT_REASSIGN: '空载故障 · 改派',
    ROBOT_RECOVERED: '设备恢复',
    OBSTACLE: '前方受阻',
    OBSTACLE_CLEAR: '障碍清除',
    REROUTE: '重新规划路径',
    ROAD_CLOSED: '道路封闭',
    ROAD_REOPEN: '道路开放',
    OFFLINE: '失去连接',
    RECONNECTED: '重连核对',
    PICKUP_TIMEOUT: '取件超时',
    NARROW_ENTER: '进入受控路段',
    NARROW_WAIT: '窄道预约等待',
    NARROW_EXIT: '释放通行权',
    NARROW_RELEASE: '撤销预约',
    UNREACHABLE: '目的地不可达',
    NO_DETOUR: '无可用绕行路线',
    CMD_REJECTED: '指令被拒绝',
    REDELIVERY: '恢复补送',
    FAULT: '故障停机',
    RETURN: '空载返航',
    LOW_BATTERY: '电量不足',
    UNCOMPLETED: '未完成',
  };
  const keyCats =
    'MULTI_STOP NEXT_STOP NARROW_DIVERT STATION_HOLD PAIRED_DEPART CARGO_RECOVERY RECOVERY_DONE DIRECT_REASSIGN OBSTACLE OBSTACLE_CLEAR REROUTE ROAD_CLOSED ROAD_REOPEN OFFLINE RECONNECTED PICKUP_TIMEOUT NARROW_WAIT ROUTE_BLOCKED UNREACHABLE NO_DETOUR'.split(
      ' ',
    );
  const human = (s) =>
    s
      .replace(/robot_\d+/g, code)
      .replace(/ord_\d+/g, oid)
      .replace(/edge_[a-z0-9_]+/gi, (x) => edgeNames[x] || '配送道路')
      .replace(/poi_[a-z0-9_]+/gi, (x) => campus.pois.find((p) => p.id === x)?.name || '西门基地')
      .replace(/rec_[a-z0-9_]+/gi, '')
      .replace(/TO_PICKUP/g, '取货')
      .replace(/TO_DROPOFF/g, '送餐')
      .replace(/\b(?:cost_aware|paired|pooled|nearest_idle|coordinated)\b/g, (k) => policyLabel[k])
      .replace(/NO_ROUTE_ROAD_CLOSED/g, '封路不可达')
      .replace(/\(含台阶\)/g, '');
  const pill = (s) =>
    '<span class="pill ' +
    (/FAULT|OFFLINE|UNCOMPLETED/.test(s)
      ? 'red'
      : /BLOCKED|WAIT|LOADING|VERIFICATION|RECOVERY|REDELIVERY/.test(s)
        ? 'amber'
        : /CHARGING|COMPLETED/.test(s)
          ? 'green'
          : /IDLE|PENDING|RETURN/.test(s)
            ? 'gray'
            : '') +
    '">' +
    esc(states[s] || s) +
    '</span>';
  function indexAt(rows, t, key = 't') {
    let lo = 0,
      hi = rows.length;
    while (lo < hi) {
      let m = (lo + hi) >> 1;
      if (rows[m][key] <= t) lo = m + 1;
      else hi = m;
    }
    return lo - 1;
  }
  let run,
    ids,
    end,
    time = 0,
    playing = true,
    speed = 5,
    selected = 'robot_1',
    tab = 'events',
    view = 'overview',
    guide = null,
    detail = null;
  let orderById,
    orderHistory,
    botHistory,
    current,
    highlights,
    blocked,
    visible = true,
    paintUi = true,
    lastUi = 0,
    lastFeed = '';
  const allBots = {},
    labels = [],
    thumbs = {},
    pool = [1, 2, 3, 4, 5].map((n) => 'robot_' + n);
  const player = $('map'),
    stage = $('stage');
  let renderer,
    world,
    camera,
    fallback,
    ctx,
    width = 1,
    height = 1,
    canvasEl;
  function label(html, cls, parent = $('labels')) {
    const el = document.createElement(cls === 'r' || cls === 'poi' ? 'button' : 'div');
    el.className = 'tag ' + cls;
    el.innerHTML = html;
    parent.append(el);
    return el;
  }
  const pois = campus.pois.map((p) => ({
    ...p,
    tag: label(
      icon(p.type === 'PICKUP' ? 'cube' : 'pin', 14) +
        (p.type === 'PICKUP' ? '西门取货点' : esc(shortDest(p.name))),
      'poi',
    ),
  }));
  const closureTags = campus.edges.map((e) => ({ ...e, tag: label('道路封闭', 'alert') }));
  const alertTag = label('货物待回收', 'alert');
  const minimap = $('mini').getContext('2d');
  function createRenderer() {
    try {
      renderer = new T.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    } catch (e) {
      fallback = true;
      canvasEl = document.createElement('canvas');
      ctx = canvasEl.getContext('2d');
      stage.append(canvasEl);
      $('modeTag').textContent = '2D · 兼容模式';
      qa('[data-view]').forEach((b) => (b.disabled = b.dataset.view !== 'top'));
      view = 'top';
      return;
    }
    canvasEl = renderer.domElement;
    stage.append(canvasEl);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.55));
    camera = new T.PerspectiveCamera(41, 1, 0.08, 6500);
    world = buildCampus(T, campus, renderer, photos);
    document.querySelector('[data-view=sphere]').hidden = !(data.aerial?.sphere && data.lenses?.sphere);
    // A separate icon render reuses the exact same chassis as the map.
    const portrait = new T.Scene(),
      cam = new T.PerspectiveCamera(32, 1.25, 0.01, 15);
    portrait.add(new T.HemisphereLight(0xffffff, 0xd9e2f3, 2.3));
    const key = new T.DirectionalLight(0xfff6e7, 2.4);
    key.position.set(4, 6, 3);
    portrait.add(key);
    cam.position.set(1.03, 0.85, 1.35);
    cam.lookAt(0, 0.32, 0);
    renderer.setSize(190, 152, false);
    for (const rid of pool) {
      const dog = createDog(T, palette(rid), rid);
      portrait.add(dog);
      renderer.render(portrait, cam);
      thumbs[rid] = canvasEl.toDataURL('image/png');
      world.scene.add(dog);
      const ring = new T.Mesh(
        new T.RingGeometry(0.84, 1.0, 48),
        new T.MeshBasicMaterial({
          color: palette(rid),
          side: T.DoubleSide,
          transparent: true,
          opacity: 0.88,
          depthWrite: false,
        }),
      );
      ring.rotation.x = -pi / 2;
      ring.renderOrder = 5;
      world.scene.add(ring);
      const line = new T.BufferGeometry();
      line.setAttribute('position', new T.BufferAttribute(new Float32Array(270 * 3), 3));
      const trail = new T.Line(
        line,
        new T.LineBasicMaterial({ color: palette(rid), transparent: true, opacity: 0.9, depthTest: false }),
      );
      trail.frustumCulled = false;
      trail.renderOrder = 6;
      world.scene.add(trail);
      allBots[rid] = { dog, ring, shadow: world.dogShadow(), trail };
    }
  }
  function resize() {
    width = Math.max(stage.clientWidth, 1);
    height = Math.max(stage.clientHeight, 1);
    if (renderer) {
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
    } else {
      canvasEl.width = width;
      canvasEl.height = height;
    }
    paintUi = true;
  }
  function prepare() {
    run = data.runs[$('scenario').value][$('strategy').value];
    ids = Object.keys(run.tracks);
    end = run.metrics.total_sim_time_sec;
    orderById = Object.fromEntries(run.orders.map((o) => [o.id, o]));
    orderHistory = {};
    botHistory = {};
    for (const e of run.orderEvents) (orderHistory[e.oid] ??= []).push(e);
    for (const e of run.robotEvents) (botHistory[e.rid] ??= []).push(e);
    run.logs.sort((a, b) => a.t - b.t);
    const departures = new Set(run.logs.filter((e) => e.cat === 'MULTI_STOP')
      .map((e) => e.t + ':' + e.msg.split(' ')[0]));
    highlights = run.logs.filter((e) => keyCats.includes(e.cat) &&
      !(e.cat === 'PAIRED_DEPART' && departures.has(e.t + ':' + e.msg.split(' ')[0])));
    for (const rid of ids) {
      const f = run.tracks[rid];
      let dist = 0;
      f.forEach((a, j) => {
        if (j) dist += Math.hypot(a[1] - f[j - 1][1], a[2] - f[j - 1][2]);
        a[10] = dist;
      });
    }
    $('seek').max = end;
    $('total').textContent = '/ ' + clock(end);
    $('robotTotal').textContent = ids.length + ' 台 · 点击跟随';
    let prev = -999;
    $('marks').innerHTML = highlights
      .map((e, i) => {
        if (e.t - prev < end / 90) return '';
        prev = e.t;
        return (
          '<button title="' +
          clock(e.t) +
          ' ' +
          esc(categories[e.cat]) +
          '" aria-label="' +
          esc(categories[e.cat]) +
          '" data-index="' +
          i +
          '" style="left:' +
          (e.t / end) * 100 +
          '%;--c:' +
          eventColor(e) +
          '"></button>'
        );
      })
      .join('');
    selected = ids[0];
    detail = null;
    $('orderDetail').hidden = true;
    lastFeed = '';
    paintUi = true;
  }
  function botAt(rid, t) {
    const list = run.tracks[rid],
      j = Math.max(0, indexAt(list, t, 0)),
      a = list[j],
      b = list[j + 1] || a,
      k = clamp((t - a[0]) / (b[0] - a[0] || 1), 0, 1);
    const val = (n) => a[n] + (b[n] - a[n]) * k;
    const statuses = botHistory[rid] || [],
      snap = statuses[indexAt(statuses, t)];
    const da = b[3] - a[3],
      yaw = a[3] + Math.atan2(Math.sin(da), Math.cos(da)) * k;
    const vel = (b[10] - a[10]) / (b[0] - a[0] || 1);
    let state = snap?.state || a[8] || 'IDLE';
    if (snap?.online === false) state = 'OFFLINE';
    else if (a[5] === 'BLOCKED' && !/FAULT|RECOVERY/.test(state)) state = 'BLOCKED';
    return {
      rid,
      x: val(1),
      y: val(2),
      yaw,
      speed: vel,
      dist: val(10),
      battery: val(4),
      state,
      oid: snap ? snap.oid : a[7],
      cargo: snap ? snap.cargo : !!a[9],
      partner: snap?.partner,
      onlyB: snap?.onlyB,
      j,
    };
  }
  function orderAt(o) {
    const rows = orderHistory[o.id] || [];
    return rows[indexAt(rows, time)] || { state: time >= end ? o.state : 'PENDING', rid: null };
  }
  function frame() {
    for (const rid of pool) {
      const o = allBots[rid];
      if (!o || ids.includes(rid)) continue;
      o.tag.style.display = 'none';
      if (!fallback) o.dog.visible = o.shadow.visible = o.trail.visible = o.ring.visible = false;
    }
    current = Object.fromEntries(ids.map((r) => [r, botAt(r, time)]));
    blocked = new Set(campus.edges.filter((e) => e.closed).map((e) => e.id));
    for (const c of run.closures)
      if (c.time_sec <= time) c.closed ? blocked.add(c.edge_id) : blocked.delete(c.edge_id);
  }

  let az = 0.15,
    pitch = 0.94,
    zoom = 1,
    shiftX = 0,
    shiftZ = 0,
    drag = null,
    goalAz = 0;
  const pipCam = new T.PerspectiveCamera(41, 1.78, 0.19, 4800);
  const center = new T.Vector3(),
    offset = new T.Vector3(),
    ray = new T.Raycaster();
  // Presets use the same rotated campus grid as shahe_scene.py.
  const sites = new Map();
  let site = null, flight = null;
  function buildSites() {
    if (fallback) {
      $('visit').hidden = true;
      return;
    }
    for (const p of pois.filter((p) => p.wall)) {
      sites.set(p.id, {
        id: p.id,
        title: p.title,
        x: p.wall[0],
        y: p.wall[1],
        plate: 'door' + p.number,
        h: 2.28,
        az: p.yaw - Math.PI / 2 + p.viewAngle,
        pitch: -0.039,
        dist: p.viewDistance,
        ref: p.ref,
        door: true,
      });
      $('doorOptions').append(new Option(String(p.number).padStart(2, '0') + '  ' + p.title, p.id));
    }
    for (const [id, title, info, u, v, h, az, pitch, dist] of campus.views) {
      const x = u * Math.cos(0.33) - v * Math.sin(0.33),
        y = u * Math.sin(0.33) + v * Math.cos(0.33);
      sites.set(id, {
        id,
        title,
        x,
        y,
        h,
        az,
        pitch,
        dist,
        info,
        plate: id === 'portico' ? null : 'view_' + id,
      });
      $('landmarkOptions').append(new Option(title, id));
    }
    for (const p of pois) {
      p.tag.title = p.wall ? '查看楼门 · ' + p.title : '查看西门';
      p.tag.onclick = () => {
        const id = p.wall ? p.id : 'west';
        if (view === 'free') flight.landmark(sites.get(id));
        else visit(id);
      };
    }
    $('entrances').onclick = showPlan;
    $('siteSources').onclick = showReferences;
    $('registrationToggle').onclick = () => {
      if ($('registration').hidden) selectView('site');
      else {
        $('registrationToggle').setAttribute('aria-pressed', 'false');
        $('registration').hidden = true;
      }
    };
    $('court360').onclick = () => {
      eye = $('court360').dataset.eyeTarget;
      selectView('sphere');
    };
    $('site').onchange = (e) => {
      if (e.target.value === 'plan') {
        e.target.value = view === 'site' ? site.id : '';
        showPlan();
      } else if (view === 'free' && e.target.value) {
        flight.landmark(sites.get(e.target.value));
        e.target.value = '';
      } else visit(e.target.value);
      e.target.blur();
    };
    $('nextSite').onclick = () => {
      const keys = [...sites.keys()];
      visit(keys[(keys.indexOf(site.id) + 1) % keys.length]);
    };
    $('exitSite').onclick = () => visit('');
  }
  // The entry plan uses the same local frame and actual terrace outline as
  // the scene. This small offline key is distinct from the original drawings.
  function showLibraryPlan() {
    const wing = campus.buildings.find((b) => b.id === 'lib_s');
    const terrace = campus.buildings.find((b) => b.id === 'lib_landing');
    if (!wing || !terrace) return;
    const map = (u, v) => [(u - 214) * 5.45, (153 - v) * 5.45].map((x) => x.toFixed(1)).join(',');
    const outline = (part) => part.pts.map(([x, y]) =>
      map(x * Math.cos(.33) + y * Math.sin(.33), y * Math.cos(.33) - x * Math.sin(.33))).join(' ');
    const panel = document.createElement('div');
    panel.id = 'libraryPlan';
    panel.innerHTML =
      '<svg viewBox="0 0 500 199" role="img" aria-label="图书馆南翼示意。左边的西南直梯往东上，右边的礼仪大阶往西上，两端在二层平台连通。">' +
      '<rect width="500" height="199" fill="#f2f6fb"/>' +
      '<polygon points="'+outline(wing)+'" fill="#d8e0ed" stroke="#9aaac1" stroke-width="1.5"/>' +
      '<polygon points="'+outline(terrace)+'" fill="#fff" stroke="#92a6c2"/>' +
      '<path d="M258 23 Q338 48 467 24 L477 70 Q350 111 258 76 Z" fill="#e6ebf3" stroke="#aebbd0"/>' +
      '<path d="M91 113 H112 M139 113 H252 M43 142 H309" stroke="#8295ad" stroke-width="4"/>' +
      '<path d="M101 126 H125 V99 H273 L290 56 M273 99 L289 99" fill="none" stroke="#14776a" stroke-dasharray="5 4" stroke-width="4"/>' +
      '<path d="M44 114 H102 V138 H44 Z M288 85 Q324 95 365 95 V129 Q315 127 280 111 Z" fill="#cbdcfd" stroke="#537bc6"/>' +
      '<path d="M23 126 H89 M76 117 L89 126 L76 135 M391 112 Q344 115 297 104 M312 98 L297 104 L308 116" stroke="#1f50cf" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" fill="none"/>' +
      '<g font-size="17" font-weight="600" fill="#203a5d"><text x="59" y="28">南翼</text><text x="59" y="67" fill="#1f50cf">西南直梯</text>' +
      '<text x="279" y="48" fill="#12695e">二层入口</text><text x="378" y="97" fill="#1f50cf">礼仪大阶</text>' +
      '<text x="184" y="133" fill="#12695e" font-size="14">长平台</text></g>' +
      '<path d="M0 176 H500" stroke="#dce4ef" stroke-width="32"/><path d="M0 176 H202 M294 176 H500" stroke="white" stroke-width="2" stroke-dasharray="12 8"/>' +
      '<text x="250" y="182" text-anchor="middle" font-size="16" letter-spacing="5" fill="#465c79">鸿雁路</text>' +
      '<path d="M464 56V28 M457 39L464 28L471 39" stroke="#465c79" stroke-width="2.5" fill="none"/><text x="464" y="21" text-anchor="middle" font-size="15">北</text></svg>' +
      '<small>入口示意　蓝色箭头表示上行方向，虚线表示二层连通路径。</small><div></div>';
    const nav = panel.querySelector('div');
    for (const [id, label] of [['librarydeck','南立面'], ['librarysouth','西南直梯'], ['librarysteps','礼仪大阶'], ['librarywalk','梯顶回望']]) {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = label;
      b.disabled = id === site.id;
      b.onclick = () => { $('dialog').close(); visit(id); };
      nav.append(b);
    }
    $('survey').before(panel);
  }


  function showReferences() {
    const group = data.siteReferences.find((r) => r.views.includes(site.id));
    if (!group) return;
    showDialog(
      site.title + ' · 建模依据',
      '<div id="siteRefs"><p>' +
        esc(group.detail) +
        '</p><div id="survey"></div><div id="sourceList"></div>' +
        '<p class="siteLimit">' +
        esc(group.limits) +
        '</p>' +
        '<small>点选资料会在新标签中打开原网页。原片需联网观看。</small></div>',
    );
    if (site.id === 'portico' || site.id.startsWith('library')) showLibraryPlan();
    showBuildingSurvey();
    for (const item of group.sources) {
      const link = document.createElement('a');
      const address = new URL(item.url);
      if (address.protocol !== 'https:') continue;
      link.href = address.href;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      link.innerHTML =
        '<span>' + esc(item.name) + '</span><b>' + esc(item.caption) + '</b><i aria-hidden="true">↗</i>';
      $('sourceList').append(link);
    }
  }
  // Buildings and cameras have a many-to-many relationship. The catalogue
  // refers to stable scene IDs, including elevated links and stepped roofs.
  function showBuildingSurvey() {
    const rows = data.siteSurvey,
      root = $('survey');
    if (!rows?.length) return;
    const names = new Map(campus.buildings.map((b) => [b.id, b.name]));
    const nearby = rows.filter((r) => r.views.includes(site.id));
    const norm = (s) =>
      s
        .toLowerCase()
        .replace(/[\s·]/g, '')
        .replace(/([一二三四五六])号/g, (_, d) => '一二三四五六'.indexOf(d) + 1 + '号');
    const title = (r) => names.get(r.ids[0]) + (r.ids.length > 1 ? ' 等 ' + r.ids.length + ' 个分块' : '');
    root.innerHTML =
      '<div class="surveyTop"><b>逐楼核对</b><button id="surveyToggle" type="button"></button></div>' +
      '<input id="surveyQuery" type="search" placeholder="搜索全校楼名、分块 ID 或资料类型" aria-label="搜索全校建筑">' +
      '<div id="surveyRows"></div>';
    const list = $('surveyRows'),
      query = $('surveyQuery'),
      toggle = $('surveyToggle');
    let all = false;
    function update() {
      const q = norm(query.value);
      const matches = q
        ? rows.filter((r) =>
            [r.basis, ...r.ids, ...r.ids.map((i) => names.get(i))].some((v) => norm(v).includes(q)),
          )
        : all
          ? rows
          : nearby;
      toggle.textContent = q ? '清除搜索' : all ? '回到当前机位' : '全校 ' + names.size + ' 个分块';
      list.replaceChildren();
      if (!matches.length) {
        if (q) list.textContent = '未找到相应楼栋，试试园区名称或楼号。';
        return;
      }
      for (const r of matches) {
        const row = document.createElement('details');
        row.dataset.parts = r.ids.join(' ');
        row.open = matches.length === 1;
        row.innerHTML =
          '<summary><span>' +
          esc(r.basis) +
          '</span>' +
          esc(title(r)) +
          '</summary>' +
          '<div><small>' +
          esc(r.ids.map((i) => names.get(i) + ' · ' + i).join('　/　')) +
          '</small>' +
          '<p>' +
          esc(r.change) +
          '</p><p class="surveyLimit">' +
          esc(r.limit) +
          '</p></div>';
        const body = row.lastElementChild;
        if (new URL(r.source).protocol === 'https:') {
          const link = document.createElement('a');
          link.href = r.source;
          link.target = '_blank';
          link.rel = 'noopener noreferrer';
          link.textContent = '查阅资料 ↗';
          body.append(link);
        }
        for (const id of r.views) {
          if (id === site.id || !sites.has(id)) continue;
          const go = document.createElement('button');
          go.type = 'button';
          go.textContent = sites.get(id).title + ' →';
          go.onclick = () => {
            $('dialog').close();
            visit(id);
          };
          body.append(go);
        }
        list.append(row);
      }
    }
    query.oninput = () => {
      list.scrollTop = 0;
      update();
    };
    toggle.onclick = () => {
      all = query.value ? false : !all;
      query.value = '';
      list.scrollTop = 0;
      update();
    };
    update();
  }
  function showPlan() {
    stopGuide();
    showDialog(
      '楼门与接驳路线',
      '<div id="doorLinks"></div><div class="planScroll"><img alt="西门至九处公寓门外停车点，方位为估算" id="doorPlan"></div>',
    );
    $('doorPlan').src = data.entrancePlan;
    for (const p of pois.filter((p) => p.wall)) {
      const btn = document.createElement('button');
      btn.textContent = String(p.number).padStart(2, '0') + '  ' + shortDest(p.title);
      btn.title = p.title + ' · ' + p.ref;
      btn.setAttribute('aria-pressed', String(view === 'site' && site.id === p.id));
      btn.onclick = () => {
        $('dialog').close();
        visit(p.id);
      };
      $('doorLinks').append(btn);
    }
  }
  function visit(id) {
    stopGuide();
    if (!id) {
      selectView('overview');
      return;
    }
    site = sites.get(id);
    const first = site.door
      ? run.orders.filter((o) => o.poi === id && o.arrive != null).sort((a, b) => a.arrive - b.arrive)[0]
      : null;
    if (first) {
      go(first.arrive + 1, first.history.at(-1), 'site');
      switchTab('events');
      playing = false;
    } else selectView('site');
    $('siteInfo').textContent = first
      ? oid(first.id) + '　·　' + code(selected) + '　·　' + clock(first.arrive) + ' 抵达'
      : site.info || '本轮没有抵达记录 · 楼门预览';
    if (site.door) $('siteInfo').textContent += '  ·  ' + site.ref + '（估位）';
    $('side').classList.remove('open');
  }
  const viewpoints = {
    sphere: [-0.64, 0.473],
    library360: [1.203, -0.22],
    lake360: [1.116, 0.034],
    lab360: [-1.241, -0.05],
  };
  let eye = 'sphere';
  function changeEye(name) {
    if (!data.aerial?.[name] || !data.lenses?.[name]) return;
    loadSitePlate(name);
    eye = name;
    zoom = 1;
    [az, pitch] = viewpoints[name];
    qa('[data-eye]').forEach((el) => {
      el.hidden = !data.aerial?.[el.dataset.eye];
      el.classList.toggle('chosen', el.dataset.eye === eye);
      el.setAttribute('aria-pressed', String(el.dataset.eye === eye));
    });
    paintUi = true;
  }
  function selectView(mode) {
    const previous = view;
    view = fallback ? 'top' : mode;
    drag = null;
    if (previous === 'free' && view !== 'free') flight.leave();
    if (view === 'free' && previous !== 'free') flight.enter();
    bare = spinDog = false;
    updateDogTools();
    $('panos').hidden = view !== 'sphere';
    if (view === 'sphere') changeEye(eye);
    $('site').value = view === 'site' ? site.id : '';
    $('siteCard').hidden = view !== 'site' || !!guide;
    $('registration').hidden = true;
    $('registrationToggle').hidden = view !== 'site' || !['northline', 'teachlink'].includes(site.id);
    if (!$('registrationToggle').hidden) {
      $('registrationToggle').textContent = site.id === 'northline' ? '对齐线' : '短廊位置';
      $('registrationToggle').setAttribute('aria-pressed', 'true');
    }
    if (view === 'site') {
      $('siteCard').dataset.site = site.id;
      $('siteTitle').textContent = site.title;
      $('entrances').hidden = !site.door;
      $('siteSources').hidden = !!site.door;
      const library = site.id === 'portico' || site.id.startsWith('library');
      const panoramaId = library ? 'library360' : site.id.startsWith('lab') ? 'lab360' : '';
      const court = $('court360');
      court.hidden = !panoramaId || !data.aerial?.[panoramaId];
      court.dataset.eyeTarget = panoramaId;
      court.textContent = library ? '庭院 360°' : '西院 360°';
      if (!data.lenses?.[site.plate + '_tall']) loadSitePlate(site.plate);
    }
    zoom = 1;
    shiftX = shiftZ = 0;
    az = {
      overview: data.lenses?.overview?.[2] ?? 0.67,
      sphere: viewpoints[eye][0],
      site: site?.az,
      close: 0.67,
      follow: -0.62,
      top: 0,
      free: 0,
    }[view];
    pitch = {
      overview: data.lenses?.overview?.[3] ?? 0.655,
      sphere: viewpoints[eye][1],
      site: site?.pitch,
      close: 0.235,
      follow: 0.47,
      top: 1.569,
      free: 0,
    }[view];
    goalAz = current?.[selected]?.yaw || 0;
    qa('#views button').forEach((b) => b.classList.toggle('chosen', view === b.dataset.view));
    paintUi = true;
  }
  function updateDogTools() {
    $('dogTools').hidden = view !== 'close' || !!guide;
    $('caseToggle').textContent = bare ? '装回货箱' : '查看底盘';
    $('caseToggle').setAttribute('aria-pressed', String(bare));
    $('orbitDog').textContent = spinDog ? '停止' : '环绕';
    $('orbitDog').setAttribute('aria-pressed', String(spinDog));
  }
  function choose(rid, mode = 'follow') {
    selected = rid;
    selectView(mode);
    $('side').classList.remove('open');
  }
  function locateRobot(rid) {
    stopGuide();
    if (view !== 'free') return choose(rid);
    selected = rid;
    flight.robot();
  }
  function zoomBy(f) {
    if (view === 'free') return flight.zoom(f);
    paintUi = true;
    if (view === 'sphere') {
      zoom = clamp(zoom * f, 0.78, 4.2);
      return;
    }
    zoom = clamp(zoom * f, view === 'close' ? 0.55 : 0.24, view === 'close' ? 2.1 : 6);
  }
  function place(el, x, y, ok, stack = true) {
    if (!visible || !ok || x < 2 || x > width - 2 || y < 18 || y > height - 2) {
      el.style.display = 'none';
      return;
    }
    const compact = width < 520;
    const gap = compact ? 24 : 33;
    const w = el.classList.contains('poi')
      ? compact
        ? 78
        : 110
      : el.classList.contains('r')
        ? compact
          ? 45
          : 64
        : 88;
    x = clamp(x, w / 2 + 6, width - w / 2 - 6);
    if (stack)
      for (
        let n = 0;
        n < 9 && labels.some((r) => Math.abs(x - r[0]) < (w + r[2]) / 2 && Math.abs(y - r[1]) < gap - 1);
        n++
      )
        y -= gap;
    if (y < 27) {
      el.style.display = 'none';
      return;
    }
    labels.push([x, y, w]);
    el.style.display = 'flex';
    el.style.transform = 'translate(' + Math.round(x) + 'px,' + Math.round(y) + 'px) translate(-50%,-100%)';
  }
  function project(x, y, h = 0) {
    const v = new T.Vector3(x, h, -y).project(camera);
    return [(v.x + 1) * width * 0.5, (1 - v.y) * height * 0.5, v.z < 1 && v.z > 0];
  }
  // Project the actual edge endpoints from the same campus geometry as
  // the orbit view. Hide them on orbit so they cannot show through walls.
  function drawRegistration(id, plan) {
    const layer = $('registration');
    const key = [id, width, height, zoom, plan].join('/');
    if (layer.dataset.frame === key) {
      layer.hidden = false;
      return;
    }
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    layer.width = Math.round(width * dpr);
    layer.height = Math.round(height * dpr);
    const ctx = layer.getContext('2d');
    ctx.scale(dpr, dpr);
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    const mint = '#96ffdb', ink = '#0c3234';
    function line(pts, dotted = false) {
      ctx.beginPath();
      for (const [x, y] of pts) ctx.lineTo(x, y);
      ctx.setLineDash(dotted ? [6, 6] : []);
      ctx.strokeStyle = '#092c36bb';
      ctx.lineWidth = 4;
      ctx.stroke();
      ctx.strokeStyle = mint;
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.setLineDash([]);
    }
    function tag(x, y, title) {
      ctx.font = '600 ' + (width < 560 ? 11 : 13) + 'px "Microsoft YaHei", sans-serif';
      const w = ctx.measureText(title).width + 22;
      x = Math.max(6 + w / 2, Math.min(width - w / 2 - 6, x));
      ctx.beginPath();
      ctx.roundRect(x - w / 2, y - 13, w, 26, 6);
      ctx.fillStyle = '#092b32ef';
      ctx.fill();
      ctx.textAlign = 'center';
      ctx.fillStyle = '#f2fffc';
      ctx.fillText(title, x, y + 4);
    }
    const part = (key) => campus.buildings.find((b) => b.id === key);
    if (id === 'northline') {
      function north(keys) {
        const pts = keys.flatMap((k) => {
          const b = part(k);
          const v = ([x, y]) => y * Math.cos(.33) - x * Math.sin(.33);
          const top = Math.max(...b.pts.map(v));
          return b.pts.filter((p) => v(p) > top - .003).map(([x, y]) => project(x, y, plan ? site.h : b.h));
        }).sort((a, b) => a[0] - b[0]);
        return [pts[0], pts[pts.length - 1]];
      }
      const west = north(['teach_n', 'teach_e']);
      const east = north(['lab_n', '12463933']);
      line([west[1], east[0]], true);
      for (const [ends, title] of [[west, '公共教学楼'], [east, '教学实验综合楼']]) {
        line(ends);
        for (const [x, y] of ends) {
          ctx.beginPath();
          ctx.arc(x, y, 3.5, 0, 2 * Math.PI);
          ctx.fillStyle = mint;
          ctx.fill();
          ctx.lineWidth = 1.4;
          ctx.strokeStyle = ink;
          ctx.stroke();
        }
        tag((ends[0][0] + ends[1][0]) / 2, ends[0][1] - 23, title);
      }
    } else {
      const b = part('teach_link');
      const pts = b.pts.map(([x, y]) => project(x, y, b.lift + .5));
      line([...pts, pts[0]]);
      ctx.fillStyle = '#65ffd535';
      ctx.fill();
      const [x, y] = pts[2];
      line([[x, y], [x + 23, y - 24], [x + 48, y - 24]]);
      tag(x + 77, y - 24, '内院短廊');
    }
    layer.dataset.frame = key;
    layer.hidden = false;
  }

  function draw2d(c, w, h, mini) {
    const s = Math.min(w / 740, h / 550) * (mini ? 1 : zoom * 0.86),
      ox = w / 2 + (170 - (mini ? 0 : shiftX)) * s,
      oy = h / 2 + (-47 - (mini ? 0 : shiftZ)) * s;
    const pos = (x, y) => [ox + x * s, oy - y * s];
    c.fillStyle = '#e8f1ec';
    c.fillRect(0, 0, w, h);
    if (world)
      c.drawImage(
        world.ground,
        ox - (world.size * s) / 2,
        oy - (world.size * s) / 2,
        world.size * s,
        world.size * s,
      );
    c.lineJoin = c.lineCap = 'round';
    function trace(pts, color, b, solid = false) {
      c.beginPath();
      for (const [x, y] of pts) c.lineTo(...pos(x, y));
      if (solid) {
        c.closePath();
        c.fillStyle = color;
        c.fill();
      } else {
        c.strokeStyle = color;
        c.lineWidth = b;
        c.stroke();
      }
    }
    if (!world) {
      trace(campus.border, '#cde4c9', 0, true);
      for (const a of campus.areas) trace(a.polygon, a.kind === 'water' ? '#82c3cc' : '#77b88d', 0, true);
      for (const r of campus.roads) trace(r.points, '#ffffff', Math.max(3, s * r.width_m));
    }
    for (const b of campus.buildings) trace(b.pts, '#8ba0b0', 0, true);
    if (visible)
      for (const e of campus.edges)
        trace(e.pts, blocked.has(e.id) ? '#e94c28' : e.single ? '#df832e' : '#456bd7', mini ? 2 : 4);
    for (const p of pois) {
      let [x, y] = pos(p.x, p.y);
      if (!mini) place(p.tag, x, y - 8, true);
      c.fillStyle = '#1d2d49';
      c.beginPath();
      c.arc(x, y, mini ? 3 : 5, 0, 2 * pi);
      c.fill();
    }
    for (const b of Object.values(current)) {
      let [x, y] = pos(b.x, b.y);
      if (!mini) place(allBots[b.rid].tag, x, y - 14, true);
      c.beginPath();
      c.arc(x, y, mini ? 7 : 10, 0, 2 * pi);
      c.fillStyle = palette(b.rid);
      c.fill();
      c.lineWidth = mini ? 3 : 4;
      c.strokeStyle = 'white';
      c.stroke();
    }
  }
  // The inset reuses the main scene, active chassis and playback timestamp.
  function liveView(b) {
    const on = visible && !guide && view === 'overview' && width >= 705 && height > 510;
    $('video').hidden = !on;
    if (!on) return;
    const rect = $('camView').getBoundingClientRect(),
      mapRect = stage.getBoundingClientRect();
    const angle = b.yaw + 0.94,
      origFog = world.scene.fog.density;
    const px = rect.left - mapRect.left,
      py = mapRect.bottom - rect.bottom;
    renderer.setViewport(px, py, rect.width, rect.height);
    renderer.setScissor(px, py, rect.width, rect.height);
    renderer.setScissorTest(true);
    for (const r of Object.values(current)) {
      const a = allBots[r.rid];
      a.dog.scale.setScalar(1);
      a.ring.visible = false;
      a.trail.visible = false;
      a.shadow.scale.set(1.15, 0.76, 1);
      a.dog.position.y = 0.008;
      a.shadow.position.set(r.x, 0.007, -r.y);
      a.dog.visible = a.shadow.visible = r.rid === selected || Math.hypot(r.x - b.x, r.y - b.y) > 1.6;
    }
    world.roadState(blocked, false, false);
    world.scene.fog.density = 0.0037;
    pipCam.position.set(b.x + Math.sin(angle) * 1.76, 0.85, -b.y + Math.cos(angle) * 1.76);
    pipCam.lookAt(b.x, 0.35, -b.y);
    world.sky.position.copy(pipCam.position);
    renderer.render(world.scene, pipCam);
    renderer.setScissorTest(false);
    renderer.setViewport(0, 0, width, height);
    world.scene.fog.density = origFog;
    for (const rid of ids) {
      const r = allBots[rid];
      r.dog.visible = r.shadow.visible = true;
    }
  }
  function draw(dt) {
    labels.length = 0;
    if (fallback) {
      $('video').hidden = true;
      draw2d(ctx, width, height, false);
      return;
    }
    const flying = view === 'free';
    if (flying) flight.advance(dt);
    const panorama = view === 'sphere',
      far = view === 'overview' || view === 'top' || panorama,
      focus = view === 'site' ? site : null,
      b = current[selected];
    const portico = focus?.id === 'portico';
    world.scene.userData.winterCourt.value = portico ? 1 : 0;
    camera.fov = portico
      ? Math.max(34, Math.min(73, (2 * Math.atan((0.654 * height) / width) * 180) / Math.PI))
      : 41;
    // Keep both exterior parapets visible in narrow windows. The tall
    // Cycles pass extends the same sensor above and below the landscape crop.
    const portrait = focus?.plate && focus.plate + '_tall';
    const paired = portrait && data.lenses?.[portrait] && data.aerial?.[portrait];
    const tall = paired && width < height * 1.1;
    const plate = tall ? portrait : panorama ? eye : focus?.plate || view;
    if (paired && !warmed.has(plate)) loadSitePlate(plate);
    const atGround = panorama && eye !== 'sphere';
    const lens = (far || focus?.plate) && data.lenses?.[plate];
    const calibrated = lens && !panorama && az === lens[2] && pitch === lens[3] && !shiftX && !shiftZ;
    const tangent = Math.max(
      view === 'top' ? 0.36 : 0.344,
      ((view === 'top' ? 0.482 : 0.487) * height) / width,
    );
    // Leave room below the robot for the location card. A wide display can
    // otherwise crop the wheels in the tighter covered passages.
    // Keep both perforated screens and the name wall in the west gate
    // frame. Courtyard and corner shots also need the building edges visible.
    const wide = ['serviceplan', 'twobridges', 'foodterrace', 'west', 'labwest', 'labcourt', 'librarysteps', 'librarysouth', 'librarydeck'].includes(focus?.id);
    const subjectWidth = focus?.id === 'dininglawn' ? .635 : focus?.id === 'westexit' ? .63
      : focus?.id === 'innerstreet' ? .691 : focus?.id === 'northline' ? 0.794
      : focus?.door ? 0.591 : tall ? 0.577 : wide ? 0.807 : 0.706;
    const aperture =
      (focus?.plate
        ? Math.min(
            (0.83 * height) / width,
            clamp((subjectWidth * height) / width, focus.door ? 0.424 : 0.36, tall ? lens[5] - 0.005 : 0.516),
          )
        : tangent) / zoom;
    // Keep exactly the same camera centre and FOV when a drag starts.
    // Outside the captured sensor, switch to a physical camera dolly.
    const fixedDistance =
      lens && !panorama && aperture <= lens[5] && (aperture * width) / height <= (tall ? 0.56 : 1.6) * lens[5] && zoom <= 2.6;
    const useSensor = calibrated && fixedDistance;
    if (panorama) {
      const half = Math.atan(0.63 / zoom);
      camera.fov = (half * 360) / Math.PI;
      pitch = clamp(pitch, atGround ? -1.565 : half - lens[3] + 0.01, 1.565);
    } else if (fixedDistance) camera.fov = (2 * Math.atan(aperture) * 180) / Math.PI;
    const dist = flying ? flight.extent() : panorama
      ? lens[2]
      : fixedDistance
        ? lens[4]
        : lens
          ? (lens[4] * aperture) / Math.tan((Math.PI * 41) / 360)
          : (focus
              ? focus.dist * Math.max(1, ((portico ? 0.83 : 1.09) * height) / width)
              : far
                ? Math.max(752, (1090 * height) / width)
                : view === 'close'
                  ? (bare ? 1.40 : 1.68) * Math.max(1, (0.85 * height) / width)
                  : 17) / zoom;
    const da = b.yaw - goalAz;
    goalAz += Math.atan2(Math.sin(da), Math.cos(da)) * (1 - Math.exp(-dt * 5));
    const angle = flying ? -flight.pose.heading : az + (far || focus ? 0 : goalAz);
    center.set(
      (focus ? focus.x : far ? (lens?.[0] ?? -108) : b.x) + shiftX,
      focus ? focus.h : far ? 0 : view === 'close' ? (bare ? 0.261 : 0.34) : 1.05,
      (focus ? -focus.y : far ? -(lens?.[1] ?? -22) : -b.y) + shiftZ,
    );
    if (focus) pitch = Math.max(pitch, Math.asin(Math.max(-1, (0.45 - focus.h) / dist)));
    offset.set(Math.sin(angle) * Math.cos(pitch), Math.sin(pitch), Math.cos(angle) * Math.cos(pitch));
    camera.near = far || dist > 110 ? Math.max(0.15, dist / 360) : 0.045;
    camera.far = 6500;
    camera.updateProjectionMatrix();
    camera.position.copy(center).addScaledVector(offset, dist);
    if (panorama) {
      camera.position.set(lens[0], lens[2], -lens[1]);
      center.copy(camera.position).addScaledVector(offset, -dist);
    }
    if (focus && !useSensor && !panorama) {
      const inCourt = (focus.id === 'labcourt' || focus.id === 'teachwalk') && !shiftX && !shiftZ;
      if (inCourt) shaheCourtPivot(camera.position, center, offset, focus);
      shaheClearEye(camera.position, center, offset, campus.buildings, inCourt);
    }
    if (flying) flight.aim(center, offset, dist);
    camera.lookAt(center);
    camera.updateMatrixWorld();
    if (!$('registrationToggle').hidden) {
      if (!calibrated || guide) {
        $('registration').hidden = true;
        $('registrationToggle').setAttribute('aria-pressed', 'false');
      } else if ($('registrationToggle').getAttribute('aria-pressed') === 'true') {
        drawRegistration(focus.id, useSensor && !!photos[plate]);
      }
    }
    world.sky.position.copy(camera.position);
    world.scene.fog.density = flying ? Math.min(.0025, .2 / dist) : focus
      ? Math.min(0.003, 0.19 / dist)
      : far
        ? Math.min(0.00029, 0.21 / dist)
        : 0.0034;
    // From a low orbit a long lens can still pass straight through a
    // nearby crown. Test the actual eye after the building clearance pass.
    const walking = (focus || flying) && !useSensor && camera.position.y < 18;
    world.cutTrees(!far && (dist <= 55 || walking) ? center : null, camera.position, walking);
    $('north').firstElementChild.style.transform = 'rotate(' + (flying ? angle : -angle) + 'rad)';
    if (!far && !focus && !flying) {
      // Cut away a building between the follow camera and the chassis.
      world.towers.forEach((m) => (m.visible = true));
      ray.set(center, offset);
      ray.far = dist;
      for (const hit of ray.intersectObjects(world.towers, false)) hit.object.visible = false;
    } else world.towers.forEach((m) => (m.visible = true));
    world.sunlight(center, panorama ? 1000 : dist, focus?.plate);
    world.roadState(blocked, (far || flying) && dist > 135, visible && !focus && !atGround);
    const aerial = far || (flying && camera.position.y > 30);
    const nearby = (x, y) => flying && Math.hypot(x - camera.position.x, y + camera.position.z) < 50;
    for (const p of pois) {
      let [x, y, on] = project(p.x, p.y, aerial ? 8 : 2);
      place(p.tag, x, y - 6, on && (aerial || nearby(p.x, p.y) || (Math.hypot(p.x - b.x, p.y - b.y) < 30 && view === 'follow')));
    }
    for (const e of closureTags) {
      const [a, z] = e.pts,
        [x, y, on] = project((a[0] + z[0]) / 2, (a[1] + z[1]) / 2, far ? 4 : 2);
      place(e.tag, x, y - 5, !focus && blocked.has(e.id) && on);
    }
    const pending = run.recoveries.find((w) => w.t <= time && (w.end == null || w.end > time));
    if (pending && (far || flying)) {
      let [x, y, on] = project(pending.x, pending.y, 4);
      place(alertTag, x, y - 7, on);
    } else alertTag.style.display = 'none';
    for (const item of Object.values(current)) {
      const { rid, x, y, state, yaw, dist: traveled } = item,
        o = allBots[rid];
      const scale = flying ? clamp(camera.position.y * .033, 1, 24) : atGround
        ? 1
        : far
          ? clamp(
              ((panorama ? Math.hypot(x - lens[0], y - lens[1], lens[2]) * 1.25 : dist) * 0.029) /
                (panorama || fixedDistance ? zoom : 1),
              1,
              31,
            )
          : focus || view === 'close'
            ? 1
            : 2.24;
      o.dog.visible = o.shadow.visible = flying || far || rid === selected || Math.hypot(b.x - x, b.y - y) > 1.45;
      o.dog.position.set(x, far || focus || flying ? 0.058 : 0.008, -y);
      o.dog.rotation.y = yaw;
      o.dog.scale.setScalar(scale);
      o.dog.userData.setCaseVisible(!bare || rid !== selected);
      o.dog.userData.animate(time, item.speed, item.cargo ? (item.partner ? 2 : 1) : 0, state, traveled, item.onlyB);
      o.shadow.position.set(x, far || focus || flying ? 0.05 : 0.007, -y);
      o.shadow.rotation.z = yaw;
      o.shadow.scale.set(1.15 * scale, 0.76 * scale, 1);
      o.ring.visible = !focus && visible && view !== 'close';
      o.ring.position.set(x, flying && !aerial ? .077 : .24, -y);
      o.ring.scale.setScalar(scale * (rid === selected ? 0.76 : 0.66));
      const danger = /FAULT|OFFLINE|RECOVERY/.test(state);
      o.ring.material.color.set(danger ? '#ff382f' : palette(rid));
      const [tx, ty, on] = project(x, y, scale * 0.77);
      o.tag.classList.toggle('sel', rid === selected);
      o.tag.style.setProperty('--c', danger ? '#cb3926' : palette(rid));
      place(
        o.tag,
        tx,
        ty - 5,
        on && !focus && view !== 'close' && (aerial || (flying ? nearby(x, y) : Math.hypot(x - b.x, y - b.y) < 48)),
      );
      o.trail.visible = visible && aerial;
      if (o.trail.visible) {
        const f = run.tracks[rid],
          pos = o.trail.geometry.attributes.position;
        let n = 0;
        for (let j = Math.max(0, item.j - 115); j <= item.j; j++) pos.setXYZ(n++, f[j][1], 0.34, -f[j][2]);
        pos.setXYZ(n++, x, 0.34, -y);
        pos.needsUpdate = true;
        o.trail.geometry.setDrawRange(0, n);
      }
    }
    if (atGround) {
      for (const o of Object.values(allBots)) {
        o.dog.visible = o.shadow.visible = o.ring.visible = o.trail.visible = false;
        o.tag.style.display = 'none';
      }
      for (const p of [...pois, ...closureTags]) p.tag.style.display = 'none';
      alertTag.style.display = 'none';
    }
    world.reflectDoor(focus?.door && !(useSensor && photos[plate]) ? focus.id : null, renderer);
    const composited = (panorama || useSensor) && world.cycles(camera, plate, lens);
    if (!composited) world.orbit(camera, !calibrated && focus && dist < 150 ? focus.id : null);
    const tag = composited ? (panorama && !atGround ? 'Cycles · 145 m' : 'Blender') : '3D';
    if ($('modeTag').textContent !== tag) $('modeTag').textContent = tag;
    const hint = panorama ? '拖动环视 · 滚轮变焦 · 点击全景返回' : '拖动旋转 · 右键平移 · 滚轮缩放';
    if ($('hint').firstElementChild.textContent !== hint) $('hint').firstElementChild.textContent = hint;
    if (flying) flight.hud(current, selected, blocked, visible);
    liveView(b);
  }
  function eventColor(e) {
    return e.lv === 'FAULT' || e.lv === 'ERROR'
      ? '#e64537'
      : e.lv === 'WARN'
        ? '#ed8a14'
        : e.lv === 'SUCCESS'
          ? '#079778'
          : '#4565ee';
  }
  function eventRow(e) {
    const rid = e.msg.match(/robot_\d+/)?.[0] || '';
    return (
      '<button class="event" data-time="' +
      e.t +
      '" data-rid="' +
      rid +
      '"><i class="dot" style="color:' +
      eventColor(e) +
      '"></i><div><b>' +
      esc(categories[e.cat] || '状态更新') +
      '</b><small>' +
      esc(human(e.msg)) +
      '</small></div><time>' +
      clock(e.t) +
      '</time></button>'
    );
  }
  function robotCard(r) {
    const t = orderById[r.oid], next = orderById[r.partner],
      bat = Math.round(r.battery),
      dest = t
        ? (next && t.poi !== next.poi
            ? shortDest(t.dest) + ' → ' + shortDest(next.dest)
            : oid(t.id) + (r.partner ? '+' + oid(r.partner) : '') + ' · ' + shortDest(t.dest))
        : r.state === 'CHARGING'
          ? '西门充电区'
          : /RETURN|CHARGE/.test(r.state)
            ? '西门基地'
            : r.state === 'FAULT'
              ? '等待检修'
              : '西门待命区';
    const bc = bat < 20 ? '#e85729' : bat < 40 ? '#ea8c19' : '#099777';
    return (
      '<button class="bot ' +
      (selected === r.rid ? 'active' : '') +
      '" style="--c:' +
      palette(r.rid) +
      '" data-rid="' +
      r.rid +
      '" title="跟随 ' +
      code(r.rid) +
      '，再次点击进入近景">' +
      (fallback ? icon('cube', 30) : '<img class="thumb" src="' + thumbs[r.rid] + '" alt="">') +
      '<span class="info"><span class="row"><i class="dot" style="color:var(--c)"></i><b>' +
      code(r.rid) +
      '</b><span class="bt"><span class="battery" style="--bat:' +
      bat +
      '%;--bc:' +
      bc +
      '"></span>' +
      bat +
      '%</span></span><span class="row">' +
      pill(r.state) +
      '<small>' +
      esc(dest) +
      '</small></span></span></button>'
    );
  }
  function orderRow(o) {
    const entry = orderAt(o);
    return (
      '<button class="order" data-oid="' +
      o.id +
      '"><b>' +
      oid(o.id) +
      '</b><div>' +
      esc(shortDest(o.dest)) +
      '<small>' +
      code(entry.rid) +
      ' · ' +
      fmt(o.kg) +
      ' kg</small></div>' +
      pill(entry.state) +
      '</button>'
    );
  }
  function decisionDetails(id) {
    // A reassignment has its own candidate pool. Never expose a later decision during a seek.
    const choices = (run.decisions || []).filter((d) => d.oid === id && d.t <= time).reverse();
    if (!choices.length) return '';
    function tentativePair(d) {
      const bid = d.bids.find((b) => b.rid === d.rid);
      if (!bid?.suggested_partner || !Number.isFinite(bid.saving_s)) return '';
      return '<p>派车时建议与 ' + oid(bid.suggested_partner) + ' 合单，预计节省行驶时间 ' +
        fmt(bid.saving_s) + ' 秒。第二舱在取货时复核，以最终装车记录为准。</p>';
    }
    const cost = $('strategy').value !== 'nearest_idle';
    const rule = cost ? '先安排补送，尽量多派车。久候订单优先，其余按行程、等候、窄道冲突和电量联合匹配' : '到取货点的米数 − 0.01 × 电量百分数';
    function row(b, chosen) {
      const state = states[b.state] || b.state;
      // PAIR_LIMIT can retain the solo estimate. It is not a two-order requirement.
      const minimum = b.reason === 'PAIR_LIMIT' ? null : b.min_battery;
      const reason = {
        UNAVAILABLE: b.state === 'IDLE' ? '暂不可派' : state,
        MATCHED: '同批 ' + (b.other ? oid(b.other) : ''),
        PAYLOAD: '超出载重',
        PAIR_LIMIT: '整趟双舱条件不满足',
        ROUTE: '路线不通',
        BATTERY: '电量不足',
        ELIGIBLE: b.score?.toFixed(2) + (b.poolable ? ' · 可顺路' : ''),
      };
      const tip =
        minimum != null
          ? '预计取送 ' + fmt(b.travel_s) + ' 秒，往返含预留至少需 ' + fmt(minimum) + '% 电量'
          : '';
      return (
        '<tr title="' +
        esc(tip) +
        '" class="' +
        (chosen ? 'winner' : '') +
        '"><td>' +
        code(b.rid) +
        (chosen ? ' ✓' : '') +
        '</td><td>' +
        fmt(b.battery) +
        '%</td><td>' +
        (minimum != null ? fmt(minimum) + '%' : '—') +
        '</td><td>' +
        esc(reason[b.reason]) +
        '</td></tr>'
      );
    }
    return (
      '<div class="decisions"><h3>派单依据</h3><p>' +
      rule +
      '。先核对载重、道路和往返电量，再比较可用车辆。</p>' +
      ($('strategy').value === 'coordinated' ? '<p>' + coordinationRule + '</p>' : '') +
      choices
        .map(
          (d) =>
            '<strong>' +
            clock(d.t) +
            '　派给 ' +
            code(d.rid) +
            '</strong>' +
            (d.multi ? '<p>' + policyLabel[$('strategy').value] + ' · ' + fmt(d.kg) + ' kg<br>' +
              oid(d.partner) + ' ' + esc(orderById[d.partner].dest) + ' → ' + oid(d.oid) + ' ' +
              esc(orderById[d.oid].dest) + '<br>装载时预计第二站 ' + clock(d.t + d.eta) +
              ' 抵达。比单独直送' + (d.extra_s < 0 ? '少 ' : '多 ') + fmt(Math.abs(d.extra_s)) + ' 秒，较分两趟往返预计少走 ' + fmt(d.saved_m) + ' 米。</p>'
              : d.partner ? '<p>与 ' + oid(d.partner) + ' 同站同门，第二舱加装后共 ' + fmt(d.kg) + ' kg。</p>'
              : d.priority ? '<p>' + ({aged:'久候优先', recovery:'回收补送', regular:'滚动匹配'}[d.priority]) +
                ' · 待派 ' + d.waiting + ' 单 · 本批派出 ' + d.simultaneous + ' 台<br>已等 ' + clock(d.age) +
                ' · 预计再需 ' + clock(d.eta) + (d.conflict ? ' · 窄道重叠 ' + fmt(d.conflict) + ' 秒' : '') + '</p>' : '') +
            tentativePair(d) +
            '<table><thead><tr><th>车辆</th><th>电量</th><th>最低要求</th><th>得分 / 状态</th></tr></thead><tbody>' +
            d.bids.map((b) => row(b, b.rid === d.rid)).join('') +
            '</tbody></table>',
        )
        .join('') +
      '</div>'
    );
  }
  function orderDetails() {
    if (!detail) return;
    const o = orderById[detail],
      events = (orderHistory[detail] || []).filter((e) => e.t <= time);
    const html =
      '<div class="sectionHead"><h2>订单 ' +
      oid(o.id) +
      '</h2><button class="icon" id="closeOrder" aria-label="关闭订单">' +
      icon('x') +
      '</button></div>' +
      '<p>西门取货点 → ' +
      esc(o.dest) +
      '　' +
      o.kg +
      ' kg</p>' +
      (time < o.start
        ? '<p>此时尚未下单</p>'
        : events
            .map(
              (e) =>
                '<button class="order" data-time="' +
                e.t +
                '" data-rid="' +
                (e.rid || '') +
                '"><time>' +
                clock(e.t) +
                '</time>' +
                code(e.rid) +
                pill(e.state) +
                '</button>',
            )
            .join('')) +
      (orderAt(o).state === 'UNCOMPLETED' ? '<p>' + esc(human(o.reason)) + '</p>' : '') +
      decisionDetails(o.id);
    update('orderDetail', html);
    $('orderDetail').hidden = false;
  }
  const lastHtml = {};
  function update(id, html) {
    if (lastHtml[id] !== html) {
      $(id).innerHTML = html;
      lastHtml[id] = html;
    }
  }
  function renderUi() {
    let done = 0,
      waiting = 0,
      active = 0,
      abnormal = 0;
    const live = run.orders.filter((o) => o.start <= time);
    for (const o of live) {
      let s = orderAt(o).state;
      if (s === 'COMPLETED') done++;
      else if (/NEEDS_RECOVERY|UNCOMPLETED|VERIFICATION/.test(s)) abnormal++;
      else if (/PENDING/.test(s)) waiting++;
      else active++;
    }
    update(
      'metrics',
      [
        [done + '<span> / ' + run.orders.length + '</span>', '已签收'],
        [active, '执行中'],
        [waiting, '待派单'],
        [abnormal, '异常单'],
      ]
        .map(([v, k]) => '<div><small>' + k + '</small><b>' + v + '</b></div>')
        .join(''),
    );
    $('progress').style.setProperty('--pct', (100 * done) / run.orders.length + '%');
    $('status').textContent = time >= end ? '回放结束' : playing ? '仿真中' : '已暂停';
    $('status').classList.toggle('off', !playing);
    $('clock').textContent = clock(time);
    $('seek').value = time;
    $('seek').style.setProperty('--played', (100 * time) / end + '%');
    update('play', icon(playing ? 'pause' : 'play', 19));
    $('play').title = (playing ? '暂停' : '播放') + ' (空格)';
    $('play').setAttribute('aria-label', playing ? '暂停' : '播放');
    $('speed').disabled = !!guide;
    if (guide) {
      const rate = guide.cuts[guide.index].rate;
      $('speedWrap').dataset.rate = rate ? rate + '×' : '结束';
    } else delete $('speedWrap').dataset.rate;
    $('tour').classList.toggle('chosen', !!guide);
    $('spot').classList.toggle('show', !!guide);
    const s = current[selected];
    if (!$('dogTools').hidden) {
      $('dogName').textContent = code(selected) + '  ·  ' + s.speed.toFixed(1) + ' m/s';
      $('dogState').textContent = bare ? '轮足底盘  /  7 英寸轮胎' : (s.cargo ? (s.partner ? '双舱 ' + oid(s.oid) + ' + ' + oid(s.partner) : '载货 ' + oid(s.oid)) : (states[s.state] || '空舱'));
    }
    update(
      'videoTitle',
      '<i class="dot" style="color:' +
        palette(selected) +
        '"></i><b>' +
        code(selected) +
        '　' +
        s.speed.toFixed(1) +
        ' m/s</b>近景 ' +
        icon('full', 13),
    );
    update('fleet', ids.map((r) => robotCard(current[r])).join(''));
    const k = indexAt(run.logs, time);
    const key = tab + ':' + k + ':' + live.length + ':' + done + ':' + active + ':' + abnormal;
    if (key !== lastFeed || paintUi) {
      let html = '';
      if (tab === 'events')
        html = run.logs
          .slice(Math.max(0, k - 54), k + 1)
          .reverse()
          .map(eventRow)
          .join('');
      if (tab === 'orders') html = live.slice().reverse().map(orderRow).join('');
      if (tab === 'highlights') html = highlights.map(eventRow).join('');
      update('feed', html || '<div class="empty">当前暂无记录</div>');
      lastFeed = key;
    }
    orderDetails();
    const inset = !fallback && visible && ['follow', 'close'].includes(view);
    $('inset').style.display = inset ? '' : 'none';
    if (inset) {
      draw2d(minimap, 400, 246, true);
      const b = current[selected];
      update(
        'miniTitle',
        '<i class="dot" style="color:' +
          palette(selected) +
          '"></i>' +
          code(selected) +
          ' ' +
          esc(states[b.state] || '') +
          '<b>' +
          b.speed.toFixed(1) +
          ' m/s</b>',
      );
    }
    $('layers').classList.toggle('chosen', !visible);
    paintUi = false;
  }

  function showDialog(title, html) {
    playing = false;
    paintUi = true;
    $('dlgTitle').textContent = title;
    $('dlgBody').innerHTML = html;
    $('dialog').showModal();
    $('dialog').scrollTop = 0;
  }
  // A snapshot of the dispatcher's knowledge at this point on the timeline.
  // Read event histories only. Final order fields may include future recoveries.
  function operations() {
    stopGuide();
    playing = false;
    frame();
    const open = run.orders.filter((o) => o.start <= time).map((o) => ({o, ...orderAt(o)}));
    const queue = open.filter((o) => ['PENDING', 'PENDING_REDELIVERY'].includes(o.state))
      .sort((a, b) => Number(b.state === 'PENDING_REDELIVERY') - Number(a.state === 'PENDING_REDELIVERY')
        || a.o.start - b.o.start);
    const failed = open.filter((o) => /RECOVERY|VERIFICATION|UNCOMPLETED/.test(o.state));
    const events = run.logs.filter((e) => e.t <= time);
    const count = (kind) => events.reduce((n, e) => n + (e.cat === kind), 0);
    const since = (o) => clock(time - o.start);
    const link = (o) => '<button class="manifestLink" data-order="' + o.id + '">' +
      oid(o.id) + ' ' + esc(o.dest) + '</button>';
    const counters = [
      ['已发车', count('DEPART_DROPOFF') + ' 趟'],
      ['双舱 / 其中双站', count('PAIRED_DEPART') + ' / ' + count('MULTI_STOP')],
      ['等待派车', queue.length + ' 单'],
      ['最长排队', queue.length ? clock(time - Math.min(...queue.map(({o}) => o.start))) : '—'],
    ];
    const renderQueue = ({o, state}) => '<div class="queueLine">' + link(o) + '<span>' + fmt(o.kg) +
      ' kg</span>' + pill(state) + '<time>' + since(o) + '</time></div>';
    const rows = ids.map((rid) => {
      const r = current[rid], a = orderById[r.oid], b = orderById[r.partner];
      const manifest = [a, b].filter(Boolean);
      const kg = manifest.reduce((sum, o) => sum + o.kg, 0);
      const route = manifest.map((o, i) => '<div><span>' + (i || r.onlyB ? 'B' : 'A') +
        '</span>' + link(o) + pill(orderAt(o).state) + '</div>').join('');
      const kind = b ? (a.poi === b.poi ? '同门双舱' : '顺路双站') : r.onlyB ? '仅余 B 舱' : '单舱';
      return '<article class="capacity"><div><button data-vehicle="' + rid + '" style="color:' +
        palette(rid) + '" title="定位机器狗">' + code(rid) + ' ↗</button>' + pill(r.state) +
        '<small>电量 ' + Math.round(r.battery) + '%</small></div>' +
        '<div class="manifest">' + (route || '<small>暂无配送单</small>') + '</div>' +
        '<div><b>' + (a ? kind : '空舱') + '</b><small>' +
        (a ? (r.cargo ? '在车 ' : '计划 ') + fmt(kg) + ' kg' : fmt(r.dist) + ' m') +
        '</small></div></article>';
    }).join('');
    const alert = events.filter((e) => ['NARROW_DIVERT', 'REROUTE', 'ROAD_CLOSED', 'ROAD_REOPEN',
      'OFFLINE', 'RECONNECTED', 'CARGO_RECOVERY', 'RECOVERY_DONE', 'STATION_HOLD'].includes(e.cat)).at(-1);
    const settings = $('scenario').value === 'custom' ? customSettings : null;
    showDialog('调度台', '<section id="opSnapshot"><div class="opsMeta">' +
      '<b>' + clock(time) + '</b><span>' + esc($('scenario').selectedOptions[0].textContent) + ' · ' +
      esc($('strategy').selectedOptions[0].textContent) + '</span><span>已暂停</span></div>' +
      '<div class="opsNumbers">' + counters.map(([label, n]) => '<div><small>' + label + '</small><b>' +
        n + '</b></div>').join('') + '</div><h3>车队与舱位</h3>' + rows +
      (alert ? '<p class="opsAlert">' + clock(alert.t) + '　' + esc(human(alert.msg)) + '</p>' : '') +
      (failed.length ? '<h3>待核对与异常 · ' + failed.length + '</h3>' + failed.map(renderQueue).join('') : '') +
      '<h3>待派队列 · ' + queue.length + '<small>按补送优先、下单先后展示</small></h3>' +
      (queue.length ? '<div class="opsQueue">' + queue.map(renderQueue).join('') + '</div>'
        : '<p>当前没有等待派车的订单。</p>') +
      '<p>点击订单查看当时的候选车辆与派单依据，点击车号可定位。队列右侧为下单至今的时长。</p>' +
      '<div class="opsActions"><button class="primary" id="opsResume">继续回放</button>' +
      (localMode && time < end ? '<button id="opsInject">模拟 ' + code(selected) + ' 故障</button>' : '') +
      '<button id="opsReport">全程策略对比</button></div>' +
      (settings?.incident && time < end ? '<small>再次推演会用新事件替换上次追加的事件。</small>' : '') +
      '</section>');
    $('opSnapshot').onclick = (e) => {
      const el = e.target.closest('button');
      if (!el) return;
      $('dialog').close();
      if (el.dataset.vehicle) locateRobot(el.dataset.vehicle);
      else if (el.dataset.order) {
        switchTab('orders');
        detail = el.dataset.order;
        $('side').classList.add('open');
        orderDetails();
        $('orderDetail').scrollTop = 0;
      } else if (el.id === 'opsResume') play();
      else if (el.id === 'opsInject') custom({kind: 'ROBOT_FAULT', rid: selected});
      else if (el.id === 'opsReport') report();
    };
  }

  async function incidentImpact(suite) {
    const pane = $('incidentImpact'), settings = customSettings;
    const signed = (r) => r.orders.filter((o) => o.state === 'COMPLETED');
    const baseline = data.runs[settings.scene], sample = baseline.pooled;
    const same = settings.seed === data.seed && sample.orders.length === settings.orders &&
      Object.keys(sample.tracks).length === settings.fleet;
    const request = { ...settings, incident: null };
    const key = JSON.stringify(request);
    async function load() {
      if (controlCache?.key === key) return controlCache.runs;
      if (same) return Object.fromEntries(policies.map((k) => [k, {
        metrics: baseline[k].metrics,
        waits: Object.fromEntries(signed(baseline[k]).map((o) => [o.id, o.wait])),
      }]));
      const res = await fetch('/control', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: key,
      });
      const runs = await res.json();
      if (!res.ok || !policies.every((k) => runs[k]?.metrics && runs[k].waits))
        throw Error(runs.error || '对照结果缺少策略数据，请检查本机服务版本');
      controlCache = {key, runs};
      return runs;
    }
    const delta = (d) => (d > .049 ? '+' : '') + fmt(Math.abs(d) < .05 ? 0 : d);
    async function render() {
      pane.innerHTML = '<p>正在计算未追加事件时的配送结果…</p>';
      try {
        const controls = await load();
        if (!pane.isConnected) return;
        const body = policies.map((k, i) => {
          const control = controls[k], before = control.metrics, after = suite[k].metrics;
          // Only compare waiting times for the intersection of signed order IDs.
          const diffs = signed(suite[k]).filter((o) => Number.isFinite(control.waits[o.id]))
            .map((o) => o.wait - control.waits[o.id]);
          const avg = diffs.length ? delta(diffs.reduce((a, b) => a + b, 0) / diffs.length) : '—';
          return '<tr><td>' + policyNames[i] + '</td><td>' + before.completed_orders + ' → ' + after.completed_orders +
            '</td><td>' + diffs.length + '</td><td>' + avg + '</td><td>' +
            delta(after.total_distance_m - before.total_distance_m) + '</td><td>' +
            delta(after.total_reassigns - before.total_reassigns) + '</td></tr>';
        }).join('');
        pane.innerHTML = '<h3>追加事件的影响</h3><div class="impactTable"><table><thead><tr>' +
          '<th>策略</th><th>签收前后</th><th>共同签收</th><th>等待 Δ 秒</th><th>里程 Δ 米</th><th>改派 Δ 次</th>' +
          '</tr></thead><tbody>' + body + '</tbody></table></div>' +
          '<p>与相同种子、车队和基础场景对比。正数表示增加，等待差只计算两次均签收的同一批订单。基础场景自身的故障照常触发。</p>';
      } catch (err) {
        if (!pane.isConnected) return;
        pane.innerHTML = '<p>' + esc(err.message) + '</p><button>重新计算对照组</button>';
        pane.querySelector('button').onclick = render;
      }
    }
    if (same || controlCache?.key === key) await render();
    else pane.querySelector('button').onclick = render;
  }

  // Independent from the selected or custom run. All pairs were checked by
  // order ID at build time. A lower bar means less time or fewer resources.
  function study(group = 'holdout', metric = 0) {
    const groups = {main: '主实验', validation: '复测', holdout: '新种子检验'};
    const metrics = [
      ['平均到门等待', '分钟', 60], ['P95 到门等待', '分钟', 60],
      ['总里程', '公里', 1000], ['发车', '趟', 1], ['回充', '次', 1], ['窄道等待', '秒', 1],
    ];
    const [label, unit, divisor] = metrics[metric];
    const rows = data.study[group];
    const names = {normal: '正常午高峰', fault_demo: '综合异常', resilience: '断联与取件超时',
      blocked_uncompleted: '封路不可达'};
    const deltas = rows.map((r) => r.metrics[metric][1] - r.metrics[metric][0]);
    const less = deltas.filter((d) => d < 0).length, more = deltas.filter((d) => d > 0).length;
    const totals = [0, 1].map((i) => rows.reduce((sum, r) => sum + r.metrics[metric][i], 0)
      / (metric < 2 ? rows.length : 1));
    const display = (n) => (n / divisor).toFixed(divisor === 1 ? 0 : 2);
    const percent = totals[0] ? (totals[1] / totals[0] - 1) * 100 : null;
    const highlight = percent === null ? '' : Math.abs(percent) < .05 ? '基本持平' :
      (percent > 0 ? '增加 ' : '减少 ') + Math.abs(percent).toFixed(1) + '%';
    const bars = totals.map((n, i) => '<div class="' + (i ? 'focusPolicy' : 'baselinePolicy') +
      '"><span>' + (i ? '协同双舱' : '顺路双舱') + '</span><i><b style="width:' +
      100 * n / Math.max(...totals, 1) + '%"></b></i><strong>' + display(n) + '</strong></div>').join('');
    const detail = rows.map((r, i) => {
      const [a, b] = r.metrics[metric], d = deltas[i];
      return '<tr><td>' + names[r.scene] + '</td><td>' + r.seed + '</td><td>' + r.fleet +
        ' 台</td><td>' + r.signed + '/' + r.count + '</td><td>' + display(a) + '</td><td>' +
        display(b) + '</td><td class="' + (d > 0 ? 'slower' : d < 0 ? 'faster' : '') + '">' +
        (d > 0 ? '+' : '') + display(d) + '</td></tr>';
    }).join('');
    showDialog('协同双舱与顺路双舱的 52 组对照',
      '<div class="studyOptions"><select id="studyGroup" aria-label="实验组">' +
      Object.keys(groups).map((k) => '<option value="' + k + '"' + (group === k ? ' selected' : '') +
        '>' + groups[k] + ' · ' + data.study[k].length + ' 组</option>').join('') +
      '</select><select id="studyMetric" aria-label="对比指标">' +
      metrics.map(([title], i) => '<option value="' + i + '"' + (metric === i ? ' selected' : '') +
        '>' + title + '</option>').join('') +
      '</select><button id="backToReport">返回本轮</button></div>' +
      '<section class="policyBars"><h3>' + label + '（' + unit + '）<span>' + highlight + '</span></h3>' +
      bars + '</section><p>协同双舱在 ' + less + ' 组减少，' + (rows.length - less - more) + ' 组持平，' +
      more + ' 组增加。两种策略逐组签收的订单编号相同。</p>' +
      '<div class="resultsScroll"><table class="results studyTable"><thead><tr><th>场景</th><th>种子</th>' +
      '<th>车队</th><th>签收</th><th>顺路</th><th>协同</th><th>变化</th></tr></thead><tbody>' +
      detail + '</tbody></table></div><p>历史仿真，独立于当前回放。变化为协同减顺路。等待与 P95 先按每组已签收订单统计，再对各组等权平均。其余指标取总和。按任务阶段触发的故障可能发生在不同时间。</p>');
    $('studyGroup').onchange = (e) => study(e.target.value, metric);
    $('studyMetric').onchange = (e) => study(group, Number(e.target.value));
    $('backToReport').onclick = report;
  }

  function report() {
    const suite = data.runs[$('scenario').value];
    const selectedPolicy = $('strategy').value;
    const coordinated = selectedPolicy === 'coordinated';
    const baseline = coordinated ? 'pooled' : 'paired';
    const focus = coordinated ? 'coordinated' : 'pooled';
    const stats = policies.map((k) => suite[k].metrics);
    const base = suite[baseline].metrics, actual = suite[focus].metrics;
    const fields = [
      ['签收订单', 'completed_orders', 1],
      ['发车趟数', 'delivery_trips', -1],
      ['双舱趟数', 'paired_trips'],
      ['其中双站', 'multi_stop_trips'],
      ['平均排队 / 秒', 'avg_queue_sec', -1],
      ['平均等待 / 秒', 'avg_wait_to_arrival_sec', -1],
      ['P95 等待 / 秒', 'p95_wait_to_arrival_sec', -1],
      ['最长等待 / 秒', 'max_wait_to_arrival_sec', -1],
      ['仿真时长 / 秒', 'total_sim_time_sec', -1],
      ['车队里程 / 米', 'total_distance_m', -1],
      ['回充次数', 'total_charge_sessions'],
      ['改派次数', 'total_reassigns'],
      ['受阻重规划', 'total_reroutes'],
      ['窄道主动避让', 'traffic_diversions'],
      ['回收工单', 'recovery_work_orders'],
      ['故障至到达 / 秒', 'avg_fault_to_delivery_sec', -1],
      ['窄道等待次数', 'narrow_waits'],
      ['窄道等待 / 秒', 'narrow_wait_sec', -1],
      ['窄道峰值 / 台', 'narrow_peak_occupancy'],
      ['断联次数', 'total_offline_events'],
    ];
    const signed = (r) => r.orders.filter((o) => o.state === 'COMPLETED').map((o) => o.id).sort().join(',');
    const signatures = Object.fromEntries(policies.map((k) => [k, signed(suite[k])]));
    const sameOrders = new Set(Object.values(signatures)).size === 1;
    const rows = fields.map(([label, k, dir]) => {
      const values = stats.map((m) => m[k]);
      const comparable = dir && (k === 'completed_orders' || (sameOrders && base.completed_orders)) && values.every(Number.isFinite) && new Set(values).size > 1;
      const best = dir === 1 ? Math.max(...values) : Math.min(...values);
      const cells = values.map((n) => '<td class="' + (comparable && n === best ? 'best' : '') +
        '">' + fmt(n) + '</td>').join('');
      return '<tr><td>' + label + '</td>' + cells + '</tr>';
    }).join('');
    const peak = Math.max(1, ...stats.map((m) => m.avg_wait_to_arrival_sec));
    const bars = stats.map((m, i) => '<div class="' + (policies[i] === focus ? 'focusPolicy' :
      policies[i] === baseline ? 'baselinePolicy' : '') + '"><span>' + policyNames[i] + '</span><i><b style="width:' +
      100 * m.avg_wait_to_arrival_sec / peak + '%"></b></i><strong>' +
      (m.completed_orders ? (m.avg_wait_to_arrival_sec / 60).toFixed(1) + ' 分' : '无签收') + '</strong></div>').join('');
    const samePair = signatures[focus] === signatures[baseline];
    const comparison = policyLabel[focus] + '与' + policyLabel[baseline];
    const waitDiff = actual.avg_wait_to_arrival_sec - base.avg_wait_to_arrival_sec;
    const waitChange = base.avg_wait_to_arrival_sec > 0
      ? Math.abs(waitDiff / base.avg_wait_to_arrival_sec * 100) : 0;
    const caption = !samePair ? comparison + '签收订单不同，等待不可直接比较'
      : !base.completed_orders ? comparison + '均无签收'
      : !waitDiff ? comparison + '用时相同'
      : policyLabel[focus] + '比' + policyLabel[baseline] + (waitDiff < 0 ? '缩短 ' : '增加 ') +
        (waitChange < .05 ? fmt(Math.abs(waitDiff)) + ' 秒' : waitChange.toFixed(1) + '%');
    const onward = suite[focus].logs.find((e) => e.cat === 'NEXT_STOP');
    const trip = onward || suite[focus].logs.find((e) => e.cat === 'PAIRED_DEPART');
    const intro = $('scenario').value === 'custom' && customSettings.incident
      ? '<p>追加事件 · ' + clock(customSettings.incident.at) + '　' +
        esc(human(customSettings.incident.target)) + '　' +
        ({ROBOT_FAULT:'设备故障', COMM_LOSS:'通信中断', OBSTACLE_BLOCK:'行人阻挡', CLOSE_EDGE:'道路封闭'})[customSettings.incident.type] +
        ' ' + fmt(customSettings.incident.duration) + ' 秒</p>' : '';
    showDialog(
      '调度策略对比',
      '<p>' + esc($('scenario').selectedOptions[0].textContent) + '　' + ids.length + ' 台　' +
        base.total_orders + ' 单　种子 ' + ($('scenario').value === 'custom' ? customSettings.seed : data.seed) +
        '</p>' + intro + '<section class="policyBars"><h3>平均到门等待 <span>' + caption + '</span></h3>' + bars +
        '</section>' + (intro ? '<section id="incidentImpact"><button>与未追加事件的同一批订单对照</button></section>' : '') +
        '<p>' + coordinationRule + '顺路和协同两种策略均可跨楼配送，合计限重 6.5 kg，跨门时要求预计行驶时间至少节省 15%，每单预计额外等候不超过 4 分钟。</p>' +
        '<div class="exports">' + (trip ? '<button class="primary" id="seePair">' +
          (onward ? '回看首站签收与转场' : '回看双舱发车') + '</button>' : '') +
        '<button id="studyOpen">52 组对照</button>' +
        (localMode ? '<a href="/demo3d/dispatch_report.html" target="_blank" rel="noopener">早期策略评测 ↗</a>' : '') +
        '<button id="policyCsv">对比 CSV</button><button id="csv">当前策略订单 CSV</button></div>' +
        '<div class="resultsScroll"><table class="results"><thead><tr><th>全程指标</th>' +
        policies.map((k) => '<th' + (k === selectedPolicy ? ' class="selectedPolicy"' : '') + '>' + policyLabel[k] + '</th>').join('') +
        '</tr></thead><tbody>' + rows + '</tbody></table></div>' +
        '<p>等待按已签收订单从下单计到最终到达楼门。五种策略使用相同的订单和故障规则，实际故障时刻随任务进度变化。箱体、载重和道路参数均为仿真假设。</p>',
    );
    $('studyOpen').onclick = () => study();
    if (intro) incidentImpact(suite);
    if (trip) $('seePair').onclick = () => {
      $('dialog').close();
      $('strategy').value = focus;
      $('strategy').onchange();
      go(trip.t + (onward ? -8 : 1), trip.msg.match(/robot_\d+/)?.[0], 'close');
      playing = true;
    };
    $('policyCsv').onclick = () => {
      const csv = [['指标', ...policyNames], ...fields.map(([title,k]) => [title, ...stats.map((m) => m[k])])];
      const link = document.createElement('a');
      link.href = URL.createObjectURL(new Blob(['\ufeff' + csv.map((r) => r.join(',')).join('\r\n')], {type:'text/csv'}));
      link.download = 'StepReach_' + $('scenario').value + '_policies.csv';
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 2000);
    };
    $('csv').onclick = () => {
      const fields = [
        'id',
        'dest',
        'kg',
        'state',
        'history',
        'start',
        'assign',
        'pickup',
        'arrive',
        'done',
        'wait',
        'recovery',
        'reason',
      ];
      const quote = (t) => '"' + String(t ?? '').replaceAll('"', '""') + '"';
      const csv = [
        '订单号,目的地,载重kg,最终状态,车辆历史,下单秒,首次派车秒,末次取货秒,到达秒,签收秒,等待秒,故障至到达秒,未完成原因',
        ...run.orders.map((o) =>
          fields.map((k) => quote(k === 'history' ? o[k].join(' -> ') : o[k])).join(','),
        ),
      ].join('\r\n');
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob(['\ufeff', csv], { type: 'text/csv;charset=utf-8;' }));
      a.download = 'StepReach_' + $('scenario').value + '_' + $('strategy').value + '.csv';
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    };
  }
  function help() {
    showDialog(
      '沙河校区配送演示',
      '<h3>如何演示</h3><p>点击「自动导览」看关键片段。点地图上的楼门，或从「校园漫游」选择楼门，可暂停到本轮首次抵达。无抵达记录时只预览建筑。通过「门位图」查看九栋楼的接驳路线，点楼号可切换门口。点车队卡片进入跟随视角，再点一次进入近景。全景与俯视使用 Blender Cycles 预渲染环境，车辆与路线实时叠加。拖动旋转镜头，右键或按住 Shift 拖动平移，滚轮缩放。点「360°」可在校园上空、图书馆和湖畔换机位。空中视角显示调度，两个近地机位只展示建筑环境。点「全景」恢复默认机位。点击「调度台」核对当前车次、双舱、异常和排队时间。点击订单查看当时各车的派单评分和订单状态变化。时间轴上方的色标可跳到关键事件。</p><h3>自由视角</h3><p>点击「自由」或按 V 从当前机位出发。W / S 前后移动，A / D 左右平移，Q 下降，E 上升，按住 Shift 加速。拖动转头，右键拖动平移，滚轮沿视线移动，右侧 + / − 调整焦距。双击地面步行，按 G 落地或升空。按 M 放大地图，点地图或在「校园漫游」选楼门可直接前往。点「定位」移至所选机器狗旁，按数字键或点击车标可直接前往对应车辆。手机用左侧摇杆移动、右侧箭头升降，单指转向、双指推进。漫游不会改变派单和回放进度，暂停时也可移动。按 Esc 收起地图或返回全景。</p><h3>快捷键</h3><p>空格 播放或暂停　R 重播　← / → 切换事件　1–5 选车　F 全屏</p><h3>模型与数据</h3><p>当前使用 ' +
        esc(campus.map_id) +
        ' 示意路网。蓝色表示配送道路，橙色表示单车通道，红色表示封闭。校区参照北邮迎新图、OpenStreetMap 和公开实景照片建模。九个交接门参考北邮人手绘详图中的首层入口标记，按所在楼翼估算，雁西园 5 号楼启用情况待核。建筑尺寸、在建楼体与门前通行条件为仿真近似，尚未现场测绘。全景和跟随视角放大车体方便观察，近景按宇树 Go2-W 约 70 × 43 × 50 厘米的站立尺寸建模，可隐藏越达配送箱查看底盘。默认货物限重 6.5 公斤，箱体与支架预留 1.5 公斤，双舱为仿真假设。</p><p>本页回放 Python 仿真结果。' +
        (localMode ? '点击「推演」可在本机调整车队、单量和事件并重新计算。' : '') +
        '速度、电量、维修、回收、装货和取件均按模拟参数计算，不连接实机。关闭页面可结束演示。</p>',
    );
  }
  function go(t, rid, mode) {
    if (guide && view === 'site' && !mode) selectView('overview');
    guide = null;
    time = clamp(t, 0, end);
    frame();
    if (view === 'free' && mode === 'overview') {
      if (ids.includes(rid)) selected = rid;
    } else if (ids.includes(rid)) choose(rid, mode || 'follow');
    else if (mode) selectView(mode);
    if (time >= end) playing = false;
    paintUi = true;
    goalAz = current[selected].yaw;
  }
  function play() {
    if (time >= end && !guide) go(0);
    playing = !playing;
    paintUi = true;
  }
  function switchTab(t) {
    tab = t;
    qa('#tabs button').forEach((b) => b.classList.toggle('active', t === b.dataset.tab));
    $('feed').scrollTop = 0;
    paintUi = true;
    detail = null;
    $('orderDetail').hidden = true;
  }
  function stepEvent(dir) {
    const target = (dir > 0 ? highlights : highlights.slice().reverse()).find(
      (e) => (e.t - time) * dir > 0.5,
    );
    if (!target) {
      go(dir > 0 ? end : 0);
      return;
    }
    go(target.t, target.msg.match(/robot_\d+/)?.[0], 'overview');
    playing = false;
  }
  function stopGuide() {
    if (guide && view === 'site') selectView('overview');
    guide = null;
    updateDogTools();
    paintUi = true;
  }
  function startGuide() {
    if (guide) {
      stopGuide();
      return;
    }
    switchTab('events');
    const cuts = [],
      logs = run.logs;
    const add = (t, rid, mode, title, desc, rate = 2, duration = 7) =>
      cuts.push({ t: clamp(t, 0, end), rid: rid || ids[0], mode, title, desc, rate, duration });
    add(
      0,
      ids[0],
      'overview',
      '西门发车 · ' + ids.length + ' 机 ' + run.orders.length + ' 单',
      '订单分批进入队列，调度检查地形、载重和往返电量，再选择车辆。',
      15,
      6,
    );
    const first = logs.find((e) => e.cat === 'DEPART_DROPOFF');
    if (first)
      add(
        first.t + 38,
        first.msg.match(/robot_\d+/)?.[0],
        'close',
        '轮足配送 · 装货离站',
        '跟随第一辆配送车。车轮滚动由轨迹里程驱动，货箱显示当前装载状态。',
        1,
        8,
      );
    const captions = {
      MULTI_STOP: [policyLabel[$('strategy').value] + ' · 两站配送', '同站装两单，分别抵达两处楼门。首站签收后，另一舱继续保持锁定。', 'follow'],
      NEXT_STOP: ['第一站已签收', '按剩余载重重新规划第二站，检查返程电量。此后若发生故障，只回收尚未交付的包裹。', 'close'],
      NARROW_DIVERT: ['窄道主动避让', '检测实际占用，比较绕路和排队的时间，复核电量后再决定是否改道。', 'overview'],
      PAIRED_DEPART: ['双舱发车 · 一趟两单', '复核取货站点、行程和合计载重。两舱分别锁定，取件和异常按单处理。', 'close'],
      OFFLINE: ['心跳超时 · 暂停派单', '保留最后位置和任务。恢复通信后，先核对任务与货物再继续。', 'follow'],
      OBSTACLE: ['遇障停车', '等待障碍清除，保留原任务。短暂停车不触发重复派单。', 'close'],
      PICKUP_TIMEOUT: ['取件超时', '用户未按时取餐，货物进入待回收流程。', 'follow'],
      CARGO_RECOVERY: [
        '载货故障 · 冻结订单',
        '记录最后位置，创建回收工单。模拟专员确认取回之前，原订单不会重新派出。',
        'follow',
      ],
      RECOVERY_DONE: [
        '确认回收 · 优先补送',
        '回收完成后，原订单进入补送队列，继续沿用同一个订单号。',
        'overview',
      ],
      DIRECT_REASSIGN: ['空载故障 · 直接改派', '故障车尚未取货，订单可以直接转给其他可用车辆。', 'overview'],
      ROAD_CLOSED: ['道路封闭', '红色表示封闭路段。可达性检查会排除该路段，寻找替代路线。', 'overview'],
      REROUTE: ['动态绕行', '原路线受阻后，调度重新计算可通行路径。', 'overview'],
      NARROW_WAIT: [
        '窄道预约 · 入口让行',
        '同一条受控路段只允许一台车通行。后车排队，等前车离开再进入。',
        'follow',
      ],
      ROUTE_BLOCKED: [
        '等待道路恢复',
        '派车前发现目标暂时不可达，保留排队中的订单，路网更新后重新检查。',
        'overview',
      ],
      UNREACHABLE: ['目标不可达', '记录未完成原因，其余可达楼门继续配送。', 'overview'],
      ARRIVED_DROPOFF: ['到达楼门', '到达和签收分开记录。此时订单仍在等待用户取件。', 'site'],
    };
    const shown = new Set();
    for (const e of logs) {
      const c = captions[e.cat];
      if (!c || shown.has(e.cat) || e.t < 80) continue;
      if (e.cat === 'PAIRED_DEPART' && e.msg.includes('→')) continue;
      if (e.cat === 'CARGO_RECOVERY' && logs.some((x) => x.t === e.t && x.cat === 'PICKUP_TIMEOUT')) continue;
      if (e.cat === 'REROUTE' && shown.has('ROAD_CLOSED')) continue;
      if (e.cat === 'OBSTACLE' && /窄道|通行权/.test(e.msg)) continue;
      shown.add(e.cat);
      add(e.t, e.msg.match(/robot_\d+/)?.[0], c[2], c[0], c[1], c[2] === 'overview' ? 6 : 1, 6);
    }
    const m = run.metrics;
    add(
      end,
      ids[0],
      'overview',
      '本轮签收 ' + m.completed_orders + ' / ' + m.total_orders + ' 单',
      '共改派 ' +
        m.total_reassigns +
        ' 次，绕行 ' +
        m.total_reroutes +
        ' 次。打开「策略对比」可核对整轮结果。',
      0,
      7,
    );
    guide = { cuts, index: -1, elapsed: 0 };
    playing = true;
    nextCut();
  }
  function nextCut() {
    if (++guide.index >= guide.cuts.length) {
      stopGuide();
      playing = false;
      return;
    }
    const c = guide.cuts[guide.index];
    guide.elapsed = 0;
    time = c.t;
    frame();
    const arrival =
      c.mode === 'site' && run.orders.find((o) => o.arrive === c.t && o.history.includes(c.rid));
    if (arrival) site = sites.get(arrival.poi);
    choose(c.rid, c.mode === 'site' && (!arrival || !site) ? 'close' : c.mode);
    $('spot').classList.toggle('doorCut', !!arrival);
    $('spotText').innerHTML =
      '<small>自动导览　' +
      (guide.index + 1) +
      ' / ' +
      guide.cuts.length +
      '　·　' +
      (c.rate ? c.rate + '×' : '结束') +
      '</small><strong>' +
      esc(c.title) +
      '</strong>' +
      esc(c.desc);
    paintUi = true;
  }
  const localMode = location.hostname === '127.0.0.1' && location.protocol === 'http:';
  let customSettings = null, controlCache;
  const edgeNames = {
    edge_hongyan_west: '鸿雁路西段',
    edge_hongyan_mid: '鸿雁路中段',
    edge_hongyan_east: '鸿雁路东段',
    edge_yannan_pass: '雁南园过街廊',
    edge_yanbei_entry_4: '雁北园4号楼门前',
    edge_center_south: '学知路南段',
    edge_xuezhi_mid: '学知路中段',
    edge_xuezhi_2: '学知路 · 雁南2号楼',
    edge_xuezhi_4: '学知路 · 雁南4号楼',
    edge_yannan_entry_1: '雁南园1号楼门前',
    edge_yannan_entry_2: '雁南园2号楼门前',
    edge_yannan_entry_4: '雁南园4号楼门前',
    edge_guomaixi_south: '国脉西路南段',
    edge_yannan_narrow_shortcut: '雁南园近道',
    edge_yannan_west_footway: '雁南园西侧路',
    edge_guomaixi_west: '国脉西路南口',
    edge_yanxi_east: '雁西园东路',
    edge_yanxi_court: '雁西园内院',
    edge_yanxi_north_lane: '雁西园北侧路',
    edge_yanxi_entry_1: '雁西园1号楼南门',
    edge_yanxi_entry_2: '雁西园2号楼北门',
    edge_yanxi_entry_3: '雁西园3号楼南门',
    edge_yanxi_entry_4: '雁西园4号楼北门',
    edge_yanxi_west_lane: '雁西园西侧路',
    edge_yanxi_5_lane: '雁西园5号楼通道',
    edge_yanxi_entry_5: '雁西园5号楼门前',
    edge_yanxi_garden: '雁西园花园路',
  };
  function custom(preset = null) {
    const options = [...$('scenario').options].filter((o) => o.value !== 'custom');
    const scene = $('scenario').value === 'custom' ? customSettings.scene : $('scenario').value;
    showDialog(
      '自定义调度推演',
      '<p>使用本机的 Python 调度器重新计算五种策略。可以在指定时刻增加一次事件，结果保留到刷新页面为止。</p>' +
        '<form id="customForm"><label>基础场景<select id="caseType">' +
        options.map((o) => '<option value="' + o.value + '">' + esc(o.text) + '</option>').join('') +
        '</select></label>' +
        '<label>随机种子<input type="number" id="demoSeed" min="0" max="999999" required value="' +
        ($('scenario').value === 'custom' ? customSettings.seed : data.seed) +
        '"></label>' +
        '<label>机器人数量<select id="demoCount">' +
        [2, 3, 4, 5].map((n) => '<option value="' + n + '">' + n + ' 台</option>').join('') +
        '</select></label>' +
        '<label>订单数量（1–100）<input type="number" min="1" max="100" id="demoOrders" required value="' +
        run.orders.length +
        '"></label>' +
        '<label>注入事件<select id="kind"><option value="">仅运行基础场景</option><option value="ROBOT_FAULT">设备故障</option><option value="COMM_LOSS">通信中断</option><option value="OBSTACLE_BLOCK">行人阻挡</option><option value="CLOSE_EDGE">道路封闭</option></select></label>' +
        '<label>目标<select id="victim"></select></label>' +
        '<label>触发时间（仿真秒）<input type="number" min="0" id="at" value="' +
        Math.floor(time) +
        '" required></label>' +
        '<label>持续时间（秒）<input type="number" min="1" id="duration" value="120" required></label>' +
        '<p id="customTip">事件效果取决于注入时的车辆任务与道路占用情况。切换车队或订单规模会改变整个运行过程。</p>' +
        '<button class="primary" type="submit" id="runCustom">计算五种策略</button></form>',
    );
    $('caseType').value = scene;
    $('demoCount').value = ids.length;
    function populate() {
      const k = $('kind').value;
      const targets =
        k === 'CLOSE_EDGE'
          ? Object.entries(edgeNames)
          : pool.slice(0, +$('demoCount').value).map((rid) => [rid, code(rid)]);
      $('victim').innerHTML = targets
        .map(([v, name]) => '<option value="' + v + '">' + name + '</option>')
        .join('');
      if (targets.some(([v]) => v === selected)) $('victim').value = selected;
      for (const key of ['at', 'duration', 'victim']) $(key).disabled = !k;
      $('duration').value =
        { OBSTACLE_BLOCK: 18, COMM_LOSS: 25, CLOSE_EDGE: 480, ROBOT_FAULT: 180 }[k] || 120;
    }
    $('kind').onchange = $('demoCount').onchange = populate;
    if (preset?.kind) {
      $('kind').value = preset.kind;
      $('at').value = Math.floor(time) + 1;
    }
    populate();
    if (preset?.rid) $('victim').value = preset.rid;
    const form = $('customForm'),
      btn = $('runCustom'),
      tip = $('customTip');
    form.onsubmit = async (e) => {
      e.preventDefault();
      if (btn.disabled) return;
      const request = {
        scene: $('caseType').value,
        fleet: +$('demoCount').value,
        orders: +$('demoOrders').value,
        seed: +$('demoSeed').value,
        incident: $('kind').value
          ? {
              type: $('kind').value,
              target: $('victim').value,
              at: +$('at').value,
              duration: +$('duration').value,
            }
          : null,
      };
      btn.disabled = true;
      btn.textContent = '正在计算，请稍候…';
      tip.classList.remove('error');
      try {
        const response = await fetch('/simulate', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(request),
        });
        const suite = await response.json();
        if (!response.ok || !policies.every((k) => suite[k]?.metrics && suite[k].tracks))
          throw Error(suite.error || '推演结果缺少策略数据，请检查本机服务版本');
        if (!$('dialog').open || !form.isConnected) return;
        data.runs.custom = suite;
        customSettings = request;
        if (!$('scenario').querySelector('[value="custom"]'))
          $('scenario').add(new Option('自定义推演', 'custom'));
        $('scenario').value = 'custom';
        $('dialog').close();
        $('scenario').onchange();
        if (request.incident) {
          const { at, target } = request.incident;
          go(Math.min(end, Math.max(0, at - 8)), target, 'overview');
          playing = time < end;
        }
      } catch (error) {
        tip.classList.add('error');
        tip.textContent = '计算未完成。' + error.message;
      } finally {
        btn.disabled = false;
        btn.textContent = '计算五种策略';
      }
    };
  }
  function bindGallery() {
    const frames = [
      ['Library', '图书馆 · 冬日庭院', 'portico'],
      ['Drum', '图书馆 · 弧形阅览区', 'library'],
      ['Gate1', '雁南园 · 1 号楼交接', 'poi_dropoff_yannan'],
      ['Gate6', '雁西园 · 2 号楼北门', 'poi_dropoff_yanxi_2'],
      ['Residence', '雁南园 · 宿舍楼群', 'poi_dropoff_yannan'],
      ['Laboratory', '教学实验综合楼', 'laboratory'],
      ['view_librarydeck', '图书馆 · 南立面', 'librarydeck'],
      ['view_librarywalk', '图书馆 · 梯顶回望', 'librarywalk'],
      ['view_librarysteps', '图书馆 · 礼仪大阶', 'librarysteps'],
      ['view_librarysouth', '图书馆 · 西南直梯', 'librarysouth'],
      ['view_labwest', '实验综合楼 · 西侧双翼', 'labwest'],
      ['view_labcourt', '实验综合楼 · 报告厅西院', 'labcourt'],
      // Reuse full-resolution camera plates without embedding a second copy.
      ['view_northline', '鸿雁路 · 教学区北沿', 'northline'],
      ['view_teachlink', '公共教学楼 · 内院短廊', 'teachlink'],
      ['view_teachwalk', '公共教学楼 · 廊下通道', 'teachwalk'],
      ['view_teaching', '公共教学楼 · 湖侧鸟瞰', 'teaching'],
      ['view_courtyard', '公共教学楼 · 南立面', 'courtyard'],
      ['view_teachcorner', '公共教学楼 · 东南门廊', 'teachcorner'],
      ['view_teachstreet', '公共教学楼 · 东北街角', 'teachstreet'],
      ['Athletics', '田径场与西区体育馆', 'field'],
      ['Lakes', '南北中轴 · 双湖', 'lakes'],
      ['SouthGate', '南大门 · 弧形门廊', 'south'],
      ['Lakeside', '西湖 · 折桥', 'boardwalk'],
      ['Campus', '沙河校区 · 鸟瞰', 'campus'],
    ].filter(([id]) => data.renders?.[id] || data.aerial?.[id]);
    // A landmark opened from the survey should open its own still in the
    // gallery. Reuse the embedded Cycles plate, including close-up cameras.
    const included = new Set(frames.map(([, , id]) => id));
    for (const [id, title] of campus.views) {
      const key = 'view_' + id;
      if (data.aerial?.[key] && !included.has(id)) frames.push([key, title, id]);
    }
    if (!frames.length) {
      $('openGallery').hidden = true;
      return;
    }
    const dialog = $('gallery');
    let index = 0,
      resume = false;
    function show(n) {
      index = (n + frames.length) % frames.length;
      const [key, label] = frames[index];
      $('photo').src = data.renders?.[key] || data.aerial[key];
      $('photo').alt = label + ' · Blender 渲染';
      $('photoTitle').textContent = label;
      $('photoMeta').textContent = index + 1 + ' / ' + frames.length + '　·　Blender Cycles 渲染';
    }
    $('openGallery').onclick = () => {
      resume = playing;
      playing = false;
      paintUi = true;
      show(
        view === 'site'
          ? Math.max(
              0,
              frames.findIndex((f) => f[2] === site.id),
            )
          : 0,
      );
      dialog.showModal();
    };
    $('go3D').hidden = !!fallback;
    $('go3D').onclick = () => {
      resume = false;
      dialog.close();
      visit(frames[index][2]);
    };
    $('photoBefore').onclick = () => show(index - 1);
    $('photoNext').onclick = $('photo').onclick = () => show(index + 1);
    $('exitGallery').onclick = () => dialog.close();
    dialog.onclose = () => {
      if (resume) playing = true;
      paintUi = true;
    };
    dialog.onkeydown = (e) => {
      e.stopPropagation();
      if (e.key === 'ArrowLeft') show(index - 1);
      if (e.key === 'ArrowRight') show(index + 1);
    };
  }
  function bind() {
    bindGallery();
    if (!fallback) {
      flight = shaheFlight(T, campus, stage, camera, () => { paintUi = true; },
        () => current?.[selected], palette, () => selectView('overview'));
    }
    $('custom').hidden = !localMode;
    $('custom').onclick = () => custom();
    $('ops').onclick = operations;
    $('video').onclick = () => {
      stopGuide();
      selectView('close');
    };
    $('report').onclick = report;
    $('help').onclick = help;
    $('caseToggle').onclick = () => { bare = !bare; zoom = 1; paintUi = true; updateDogTools(); };
    $('orbitDog').onclick = () => { spinDog = !spinDog; updateDogTools(); };
    $('close').onclick = () => $('dialog').close();
    $('dialog').onclick = (e) => {
      if (e.target === $('dialog')) {
        const r = e.target.getBoundingClientRect();
        if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)
          e.target.close();
      }
    };
    $('full').onclick = async () => {
      try {
        if (document.fullscreenElement) await document.exitFullscreen();
        else await document.documentElement.requestFullscreen();
      } catch {
        showDialog('全屏演示', '<p>请在桌面浏览器中按 F11 切换全屏。</p>');
      }
    };
    $('play').onclick = play;
    $('next').onclick = () => stepEvent(1);
    $('restart').onclick = () => {
      go(0, null, 'overview');
      playing = true;
    };
    $('speed').value = speed;
    $('speed').onchange = () => {
      stopGuide();
      speed = +$('speed').value;
    };
    for (const id of ['speed', 'scenario', 'strategy'])
      $(id).addEventListener('change', (e) => e.target.blur());
    $('scenario').onchange = $('strategy').onchange = () => {
      prepare();
      switchTab('events');
      go(0, null, 'overview');
      playing = true;
    };
    $('seek').oninput = (e) => {
      go(+e.target.value);
      playing = false;
      paintUi = true;
    };
    $('seek').onpointermove = (e) => {
      let box = $('seek').getBoundingClientRect(),
        x = e.clientX - box.left;
      $('preview').style.cssText = 'display:block;left:' + x + 'px';
      $('preview').textContent = clock((end * x) / box.width);
    };
    $('seek').onpointerleave = () => ($('preview').style.display = 'none');
    $('marks').onclick = (e) => {
      const el = e.target.closest('button');
      if (!el) return;
      const ev = highlights[+el.dataset.index];
      go(ev.t, null, 'overview');
      playing = false;
    };
    $('tour').onclick = startGuide;
    $('stopGuide').onclick = stopGuide;
    qa('#views button').forEach(
      (el) =>
        (el.onclick = () => {
          stopGuide();
          selectView(el.dataset.view);
        }),
    );
    qa('[data-eye]').forEach((el) => (el.onclick = () => changeEye(el.dataset.eye)));
    $('reset').onclick = () => {
      stopGuide();
      if (view === 'free') return flight.home();
      selectView(view);
    };
    $('north').onclick = () => {
      stopGuide();
      if (view === 'free') return flight.north();
      selectView('overview');
      az = 0;
    };
    $('plus').onclick = () => zoomBy(1.28);
    $('minus').onclick = () => zoomBy(0.78);
    $('layers').onclick = () => {
      visible = !visible;
      paintUi = true;
    };
    $('mobileSide').onclick = () => $('side').classList.toggle('open');
    $('fleet').onclick = (e) => {
      const rid = e.target.closest('button')?.dataset.rid;
      if (rid) {
        stopGuide();
        choose(rid, selected === rid && view === 'follow' ? 'close' : 'follow');
      }
    };
    qa('#tabs button').forEach((el) => (el.onclick = () => switchTab(el.dataset.tab)));
    $('side').addEventListener('click', (e) => {
      const el = e.target.closest('button');
      if (!el) return;
      if (el.id === 'closeOrder') {
        detail = null;
        $('orderDetail').hidden = true;
        return;
      }
      if (el.dataset.oid) {
        detail = el.dataset.oid;
        playing = false;
        stopGuide();
        orderDetails();
      }
      if (el.dataset.time) {
        go(+el.dataset.time, el.dataset.rid, el.dataset.rid ? 'follow' : 'overview');
        playing = false;
      }
    });
    stage.oncontextmenu = (e) => e.preventDefault();
    stage.addEventListener(
      'wheel',
      (e) => {
        e.preventDefault();
        if (view === 'free') {
          const unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? height : 1;
          return flight.dolly(-e.deltaY * unit * .01);
        }
        zoomBy(Math.exp(-e.deltaY * 0.0013));
      },
      { passive: false },
    );
    stage.onpointerdown = (e) => {
      if (spinDog) { spinDog = false; updateDogTools(); }
      $('side').classList.remove('open');
      if (view === 'free') return flight.pointerDown(e);
      stage.setPointerCapture(e.pointerId);
      drag = { id: e.pointerId, x: e.clientX, y: e.clientY, pan: e.button === 2 || e.shiftKey || fallback };
    };
    stage.onpointermove = (e) => {
      if (view === 'free') return flight.pointerMove(e);
      if (drag?.id !== e.pointerId) return;
      paintUi = true;
      const dx = e.clientX - drag.x,
        dy = e.clientY - drag.y;
      drag.x = e.clientX;
      drag.y = e.clientY;
      if (view === 'sphere') {
        az += (dx * 0.0036) / zoom;
        pitch -= (dy * 0.0036) / zoom;
      } else if (drag.pan) {
        const d =
            (view === 'close' ? 1.65 : view === 'follow' ? 14 : view === 'site' ? site.dist : 560) /
            height /
            zoom,
          a = az + (view === 'follow' || view === 'close' ? goalAz : 0);
        shiftX = clamp(shiftX - d * (dx * Math.cos(a) + dy * Math.sin(a)), -530, 680);
        shiftZ = clamp(shiftZ - d * (-dx * Math.sin(a) + dy * Math.cos(a)), -430, 610);
      } else {
        az -= dx * 0.006;
        pitch = clamp(
          pitch + dy * 0.005,
          view === 'site'
            ? Math.max(-0.37, Math.asin(clamp(((0.55 - site.h) * zoom) / site.dist, -1, 0.97)))
            : 0.13,
          1.569,
        );
      }
    };
    stage.onpointerup = stage.onpointercancel = stage.onlostpointercapture = (e) => {
      if (view === 'free') flight.pointerUp(e);
      drag = null;
    };
    addEventListener('keydown', (e) => {
      if (
        $('gallery').open ||
        $('dialog').open ||
        e.target.tagName === 'SELECT' ||
        e.ctrlKey ||
        e.metaKey ||
        e.altKey
      )
        return;
      if (e.code === 'KeyV' && !fallback) {
        if (!e.repeat) {
          stopGuide();
          selectView(view === 'free' ? 'overview' : 'free');
        }
        e.preventDefault();
        return;
      }
      if (view === 'free' && flight.keydown(e)) {
        e.preventDefault();
        return;
      }
      if (e.code === 'Space') {
        e.preventDefault();
        play();
      }
      if (e.code === 'KeyR') $('restart').click();
      if (e.code === 'KeyF') $('full').click();
      if (e.code === 'Escape') {
        stopGuide();
        if (view === 'site') visit('');
        else if (view === 'free') selectView('overview');
        $('side').classList.remove('open');
        detail = null;
        $('orderDetail').hidden = true;
      }
      if (e.code === 'ArrowRight' || e.code === 'ArrowLeft') {
        e.preventDefault();
        stepEvent(e.code === 'ArrowRight' ? 1 : -1);
      }
      if (ids[Number(e.key) - 1]) {
        locateRobot(ids[Number(e.key) - 1]);
      }
    });
    const resizeObserver = new ResizeObserver(resize);
    resizeObserver.observe(stage);
  }
  let last = 0;
  function loop(now) {
    const dt = Math.min(0.24, Math.max(0, (now - (last || now)) / 1000));
    last = now;
    if (!playing && !paintUi && !drag && !spinDog && !flight?.moving()) {
      requestAnimationFrame(loop);
      return;
    }
    if (playing) {
      if (guide) {
        const c = guide.cuts[guide.index];
        guide.elapsed += dt;
        time = Math.min(end, c.t + guide.elapsed * c.rate);
        if (c.mode === 'close') az += 0.085 * dt;
        if (guide.elapsed >= c.duration) nextCut();
      } else {
        time = Math.min(end, time + speed * dt);
        if (time >= end) {
          playing = false;
          paintUi = true;
        }
      }
    }
    if (view === 'close' && spinDog && !guide) az += 0.34 * dt;
    frame();
    draw(dt);
    if (paintUi || now - lastUi >= 125) {
      renderUi();
      lastUi = now;
    }
    requestAnimationFrame(loop);
  }
  const photos = {};
  // Decode near-field Cycles images only on approach. Keep two around for
  // quick comparisons without retaining an entire campus of RGBA images.
  const warmed = new Map(), unavailable = new Set();
  async function loadSitePlate(id) {
    if (!id || !data.aerial?.[id] || warmed.has(id) || unavailable.has(id)) return;
    const im = new Image();
    warmed.set(id, im);
    if (warmed.size > 2) {
      const first = warmed.keys().next().value;
      delete photos[first];
      warmed.delete(first);
    }
    im.src = data.aerial[id];
    try {
      await im.decode();
      if (warmed.get(id) === im) {
        photos[id] = im;
        if (view === 'site' || (view === 'sphere' && eye === id)) paintUi = true;
      }
    } catch {
      if (warmed.get(id) === im) {
        warmed.delete(id);
        unavailable.add(id);
      }
      console.warn('保留实时建筑视角', id);
    }
  }
  try {
    await Promise.all(
      Object.entries({ ...data.textures, ...data.aerial }).map(async ([name, url]) => {
        // Decode large panoramas on demand, sharing the two-entry site cache.
        if (data.lenses?.[name]?.length === 7 || Object.hasOwn(viewpoints, name)) return;
        const photo = new Image();
        photo.src = url;
        try {
          await photo.decode();
          photos[name] = photo;
        } catch (error) {
          if (!data.aerial?.[name]) throw error;
          console.warn('无法解码环境图层，保留实时模型', name);
        }
      }),
    );
    prepare();
    createRenderer();
    resize();
    for (const rid of pool) {
      const tag = label(code(rid), 'r');
      tag.onclick = () => locateRobot(rid);
      (allBots[rid] ??= {}).tag = tag;
    }
    buildSites();
    bind();
    switchTab('events');
    // Open on an active delivery, with the start and every event still seekable.
    go(Math.min(308, end * 0.18), ids[0], 'overview');
    function openBookmark() {
      const id = location.hash.slice(1);
      if (id === 'study') study();
      else if (id === 'coordinated') {
        if ($('dialog').open) $('dialog').close();
        $('strategy').value = 'coordinated';
        $('strategy').onchange();
        go(Math.min(308, end * 0.18), ids[0], 'overview');
      } else if (id === 'dog' && !fallback) {
        const trip = run.logs.find((e) => e.cat === 'PAIRED_DEPART') || run.logs.find((e) => e.cat === 'DEPART_DROPOFF');
        go(trip ? trip.t + 65 : 0, trip?.msg.match(/robot_\d+/)?.[0] || ids[0], 'close');
        playing = false;
      } else if (id === 'dispatch' && !$('dialog').open) report();
      else if (id === 'ops' && !$('dialog').open) operations();
      else if (id === 'transfer') {
        const onward = run.logs.find((e) => e.cat === 'NEXT_STOP');
        if (onward) {
          go(onward.t - 8, onward.msg.split(' ')[0], 'close');
          playing = false;
        }
      }
      else if (Object.hasOwn(viewpoints, id) && data.aerial?.[id] && !fallback) {
        eye = id;
        selectView('sphere');
      } else if (id === 'top' || id === 'overview' || id === 'free') selectView(id);
      else if (id === 'gallery' && !$('openGallery').hidden && !$('gallery').open) $('openGallery').click();
      else if (id === 'plan' && !fallback && !$('dialog').open) showPlan();
      else if (sites.has(id)) {
        visit(id);
        playing = false;
      }
    }
    openBookmark();
    addEventListener('hashchange', openBookmark);
    loop(performance.now());
    $('loading').remove();
  } catch (err) {
    $('loading').textContent = '演示加载失败 · ' + err.message;
    console.error(err);
  }
})();
