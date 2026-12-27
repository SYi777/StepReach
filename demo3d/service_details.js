/* Site references (visual interpretation only, no source images embedded):
 * dining / activity complex: https://tuijb.lsnu.edu.cn/info/1069/1476.htm §4.3
 * https://commons.wikimedia.org/wiki/File:BUPT_shahe_canteen.jpg
 * https://zsb.bupt.edu.cn/info/1044/1699.htm
 * north dining + housing: https://ggzyfw.beijing.gov.cn/jyxxgcjszbjh/20260303/5440713.html
 * https://ggzyfw.beijing.gov.cn/cmsbj/u/cms/cn.gov.bjggzyfw.www/202506/2260975150125.pdf
 * clinic location: https://math.bupt.edu.cn/__local/3/6A/06/78F7C3DCE18049FC73B15221F63_030DC0C3_774B1.pdf
 * research steelwork: https://news.10jqka.com.cn/20261117/c681909986.shtml
 * gym: https://ggzyfw.beijing.gov.cn/jyxxgcjszbjh/20241010/4690640.html
 * north-east group: https://ggzyfw.beijing.gov.cn/jyxxgcjszbjh/20260303/5440715.html
 * Entries here are architectural details, never delivery destinations. Clinic,
 * workshops, south canteen, and work-site openings use estimated bay layouts.
 * Construction screens illustrate different stages, not a dated survey. */
function shaheServiceDetails(
  T,
  model,
  scene,
  boxes,
  towers,
  photos,
  frame,
  campusFrame,
  rand,
  surface,
  canvas,
) {
  const pi = Math.PI,
    cream = '#e0dacd',
    steel = '#455159',
    metal = '#787975',
    brick = '#99533e',
    silver = '#a7acad',
    rust = '#97542d';
  // Only drawings in local survey coordinates need the per-building
  // offset. Edges derived from b.pts are already in the registered frame.
  let du = 0, dv = 0;
  const F = (u, v, yaw = 0) => campusFrame(u + du, v + dv, yaw);
  const atlas = canvas(1024, 1024),
    ctx = atlas.getContext('2d');
  function fill(x, y, w, h, color) {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w, h);
  }
  // A single atlas with physically separate jambs, mullions and sill plates.
  for (let tile = 0; tile < 16; tile++) {
    ctx.save();
    ctx.translate((tile % 4) * 256, Math.floor(tile / 4) * 256);
    if (tile < 4) {
      const g = ctx.createLinearGradient(0, 0, 42, 256);
      g.addColorStop(0, '#304551');
      g.addColorStop(0.35, ['#79949e', '#637885', '#a0a49e', '#55747c'][tile]);
      g.addColorStop(0.54, '#425762');
      g.addColorStop(1, '#20323b');
      fill(0, 0, 256, 256, g);
      for (let i = 0; i < 3; i++) {
        fill(i * 85, 0, 6, 256, '#24333a');
        fill(i * 85 + 6, 0, 2, 256, '#a5b8b9');
        const h = 18 + Math.floor(rand() * 67);
        if ((tile + i) % 3 === 0) for (let j = 5; j < h; j += 4) fill(i * 85 + 8, j, 77, 3, '#e4d3ad8c');
        fill(i * 85 + 10, 117, 73, 129, '#344a5036');
        fill(i * 85 + 32, 175, 12, 81, '#1e302942');
      }
      fill(0, 0, 256, 5, '#2b3335');
      fill(0, 55, 256, 6, '#28363c');
      fill(0, 249, 256, 7, '#343f42');
      fill(0, 181, 256, 3, '#cddcd969');
    } else if (tile === 4 || tile === 5) {
      ctx.drawImage(photos.red_brick, 0, 0, 256, 256);
      fill(0, 0, 256, 256, tile === 4 ? '#9e462834' : '#4d261f55');
    } else if (tile === 6) {
      fill(0, 0, 256, 256, '#a4a39e');
      for (let j = 1; j < 256; j += 7) {
        fill(0, j, 256, 2, '#6b6d68');
        fill(0, j + 3, 256, 1, '#e4e2d9');
      }
      for (let j = 0; j < 4; j++) fill(8 + j * 63, 98, 48, 21, '#2e3a41');
    } else if (tile === 7 || tile === 8) {
      const dark = tile === 8;
      fill(0, 0, 256, 256, dark ? '#312927' : '#965a41');
      for (let j = 0; j < 6; j++)
        for (let k = 0; k < 4; k++) {
          fill(k * 64 + 1, j * 42.67 + 1, 63, 41.67, dark ? '#584442' : '#c18462');
          fill(k * 64 + 1, j * 42.67 + 1, 63, 41.67, 'rgba(54,33,23,' + rand() * 0.14 + ')');
        }
    } else if (tile === 9) {
      fill(0, 0, 256, 256, '#314d4f');
      for (let i = 0; i < 256; i += 9) {
        fill(0, i, 256, 5, '#758885');
        fill(0, i, 256, 2, '#9baba4');
      }
    } else if (tile === 10) {
      fill(0, 0, 256, 256, '#3a766a');
      for (let i = 0; i < 256; i += 4) {
        fill(0, i, 256, 1, '#ffffff25');
        fill(i, 0, 1, 256, '#05231854');
      }
      for (let i = 0; i < 256; i += 64) fill(i, 0, 2, 256, '#75857b');
    } else if (tile === 12) {
      fill(0, 0, 256, 256, '#696766');
      for (let j = 0; j < 32; j++)
        for (let i = -1; i <= 10; i++) {
          const k = Math.round(133 + rand() * 22);
          fill(25.6 * i + (j % 2) * 12.8, j * 8, 25, 7.35, 'rgb(' + k + ',' + (k - 2) + ',' + (k - 1) + ')');
        }
    } else if (tile === 13) {
      const grad = ctx.createLinearGradient(0, 0, 59, 256);
      grad.addColorStop(0, '#253b49');
      grad.addColorStop(0.36, '#6293a9');
      grad.addColorStop(0.69, '#3b6273');
      grad.addColorStop(1, '#203946');
      fill(0, 0, 256, 256, grad);
      for (let i = 0; i < 5; i++) fill(i * 51, 157 - i * 4, 13, 98, '#20383f42');
      for (let i = 0; i < 3; i++) fill(i * 80 + 6, 53 - i * 5, 45, 2, '#f7ffff80');
      fill(0, 0, 256, 4, steel);
      fill(0, 0, 4, 256, steel);
      fill(0, 67, 256, 5, steel);
      fill(0, 251, 256, 5, steel);
    } else if (tile === 14) {
      fill(0, 0, 256, 256, '#93aeb2');
      for (let k = 0; k < 9; k++) fill(k * 32, 0, 2, 256, '#e3f0ef6a');
      fill(0, 0, 256, 12, '#d0d6d3');
    } else if (tile === 15) {
      fill(0, 0, 256, 256, '#533d37');
      for (let i = 0; i < 256; i += 8) {
        fill(i, 0, 2, 256, '#926854');
        fill(i + 2, 0, 1, 256, '#332c2a');
      }
      for (let j = 0; j < 256; j += 32) fill(0, j, 256, 1, '#230f0c');
    } else {
      fill(0, 0, 256, 256, '#c4944a');
      for (let i = 0; i < 256; i += 16) fill(i, 0, 5, 256, '#453932');
      fill(0, 92, 256, 10, '#e3b263');
      fill(0, 194, 256, 9, '#bf732f');
    }
    ctx.restore();
  }
  // Leaf colours occupy a tiny corner of the green construction screen tile.
  ['#485c33', '#708044', '#92a357'].forEach((color, i) => fill(512 + i * 12, 756, 12, 12, color));
  const shared = new T.MeshLambertMaterial({ map: surface(atlas), side: T.DoubleSide });
  let points = [],
    uv = [];
  // Facades exported in metre coordinates. Direction d>0 is outwards.
  function panel(f, x, y, d, w, h, id, cols = 1, rows = 1) {
    for (let j = 0; j < rows; j++)
      for (let k = 0; k < cols; k++) {
        const n = id < 4 ? (id + 3 * k + j) % 4 : id;
        for (const [s, t] of [
          [0, 0],
          [1, 0],
          [1, 1],
          [0, 0],
          [1, 1],
          [0, 1],
        ]) {
          points.push(...f.xyz(x + w * ((k + s) / cols - 0.5), y + h * ((j + t) / rows - 0.5), d));
          uv.push(((n % 4) * 256 + 2 + s * 252) / 1024, 1 - (Math.floor(n / 4) * 256 + 254 - t * 252) / 1024);
        }
      }
  }
  function face(f, x, y, w, h, d, tile, cols = 1, rows = 1, color = brick) {
    f.box(x, y, d * 0.49, w, h, d, color);
    panel(f, x, y, d + 0.016, w, h, tile, cols, rows);
  }
  function glazed(f, x, y, w, h, n, levels = 1, d = 0.61) {
    face(f, x, y, w, h, d, 0, n, levels, steel);
    for (let j = 0; j <= n; j++) f.box(x + w * (j / n - 0.5), y, d + 0.056, 0.105, h, 0.16, steel);
    for (let j = 0; j <= levels; j++)
      f.box(x, y + h * (j / levels - 0.5), d + 0.064, w + 0.14, 0.17, 0.19, silver);
  }
  function entry(f, x, w, d = 2.98, color = cream, y = 3.74, steps = 0) {
    glazed(f, x, y * 0.49, w, y * 0.98, Math.max(2, Math.round(w / 2.46)), 1, 0.82);
    f.box(x, y, d * 0.5, w + 1.4, 0.33, d, color);
    f.box(x, y - 0.23, d - 0.28, w + 1.24, 0.14, 0.34, steel);
    for (const s of [-1, 1]) {
      f.box(x + s * (w / 2 + 0.25), y / 2, d - 0.43, 0.27, y, 0.32, steel);
      f.box(x + s * 0.27, 1.23, 0.984, 0.043, 0.83, 0.06, cream);
      f.box(x + s * 1.2, 1.28, 0.94, 0.1, 2.56, 0.15, steel);
    }
    f.box(x, 2.61, 0.95, w, 0.1, 0.14, steel);
    for (let i = 0; i < steps; i++) {
      const h = (steps - i) * 0.12;
      f.box(x, h / 2, d + 0.2 + i * 0.42, w + 1.5, h, 0.435, '#a59f93');
    }
    if (steps) f.box(x, 0.06 * steps, (d + 0.8) * 0.5, w + 1.5, 0.12 * steps, d - 0.8, '#a59f93');
  }
  // Braces and tension rods use actual triangular faces, with no line primitive
  // or instance rotation that would be dropped by the Blender exporter.
  function rod(f, a, b, t = 0.085) {
    const A = new T.Vector3(...f.xyz(...a)),
      B = new T.Vector3(...f.xyz(...b));
    const axis = B.clone().sub(A).normalize();
    const side = axis
      .clone()
      .cross(new T.Vector3(0, 0, 1))
      .normalize();
    const across = axis.clone().cross(side).normalize();
    function vertex(p, i) {
      const angle = i * pi * 0.5;
      return p
        .clone()
        .addScaledVector(side, t * Math.cos(angle))
        .addScaledVector(across, t * Math.sin(angle));
    }
    for (let i = 0; i < 4; i++) {
      for (const [p, j] of [
        [A, i],
        [A, i + 1],
        [B, i + 1],
        [A, i],
        [B, i + 1],
        [B, i],
      ]) {
        points.push(...vertex(p, j).toArray());
        uv.push(0.08, 0.98);
      }
    }
  }
  // VI Shahe canteen photograph: three monumental storeys, a grey brick
  // recessed dining loggia, narrow windows and a white canopied entrance.
  function light(f, x, y, z, w, h, n = 1) {
    f.box(x, y, z * 0.49, w + 0.14, h + 0.14, z, '#313b42');
    panel(f, x, y, z + 0.032, w, h, 13, n);
    for (let i = 0; i <= n; i++) f.box(x + w * (i / n - 0.5), y, z + 0.062, 0.085, h + 0.11, 0.12, steel);
    f.box(x, y - h / 2, z + 0.06, w + 0.3, 0.11, 0.35, silver);
  }
  function terrace(f, x, y, z, w) {
    f.box(x, y, z / 2, w, 0.46, z, cream);
    f.box(x, y - 0.24, z - 0.12, w, 0.09, 0.22, metal);
    panel(f, x, y + 0.75, z - 0.08, w, 1.07, 14, Math.ceil(w / 5));
    const n = Math.ceil(w / 1.63);
    for (let k = 0; k <= n; k++) f.box(x + w * (k / n - 0.5), y + 0.77, z - 0.07, 0.057, 1.1, 0.071, silver);
    f.box(x, y + 1.3, z - 0.06, w, 0.06, 0.1, cream);
    for (const k of [-1, 1]) f.box(x + (k * w) / 2, y + 0.79, z / 2, 0.066, 1.04, z, metal);
  }
  function student(b) {
    const pale = '#c4c5c1', mortar = '#929294', edge = '#617077';
    const grey = '#93908b';
    for (let i = 0; i < b.pts.length; i++) {
      const [x, y] = b.pts[i],
        [a, c] = b.pts[(i + 1) % b.pts.length],
        w = Math.hypot(a - x, c - y);
      const f = frame((a + x) / 2, (c + y) / 2, Math.atan2(c - y, a - x));
      const U = ((a + x) / 2) * Math.cos(0.33) + ((c + y) / 2) * Math.sin(0.33);
      if (i === 3 || i === 4) continue; // lower wing and entry, below
      face(f, 0, 7.72, w, 15.44, 0.51, 12, Math.ceil(w / 3.2), 5, grey);
      f.box(0, 15.29, 0.61, w + 0.67, 0.63, 1.72, '#cfcbc4');
      f.box(0, 15.72, 0.67, w + 0.78, 0.18, 1.88, cream);
      if (U > 110) continue;
      if (i === 2) {
        // Tall glazing over the lawn has staggered transoms, not a
        // single enlarged window with one upper vent (works photograph).
        const left = 1.57 - w / 2,
          clear = w - 6.88;
        const bays = [0.17, 0.15, 0.12, 0.12, 0.12, 0.15, 0.17];
        let edge = left;
        for (const [index, ratio] of bays.entries()) {
          const span = clear * ratio,
            cx = edge + span / 2;
          // Full-height sky reflection, with one narrow side light
          // and opaque brick fin splitting the big opening over the lawn.
          windowBay(f,cx,7.75,.688,span,13.68,1,.75);
          if (index === 2) face(f, edge, 7.62, .94, 15.21, 1.41, 12, 1, 6, grey);
          f.box(edge, 7.75, 0.74, 0.089, 13.87, 0.14, steel);
          for (let j = 0; j < 5; j++)
            f.box(cx, 1.77 + j * 2.55 + (index % 2) * 1.04, 0.78, span, 0.077, 0.13, steel);
          edge += span;
        }
        f.box(edge, 7.75, 0.74, 0.089, 13.87, 0.14, steel);
        for (const s of [-1, 1]) f.box(-1.87 + s * (w / 2 - 2.96), 7.75, 0.89, 1.14, 15.22, 1.84, grey);
        continue;
      }
      const n = Math.floor(w / 3.34);
      for (let j = 0; j < n; j++) {
        const dx = ((j + 0.5 - n / 2) * w) / n;
        if (U > 51 || dx < 4) light(f, dx, 2.53, 0.6, 1.32, 3.26);
        light(f, dx, 7.55, 0.59, 1.39, 3.98);
      }
      f.box(0, 10.01, 0.82, w + 0.48, 0.38, 2.05, cream);
      light(f, 0, 12.51, 0.57, w - 1.43, 3.9, Math.ceil(w / 1.5));
      for (let j = 0; j <= n; j += 2) f.box(((j - n / 2) * (w - 0.93)) / n, 12.58, 1.02, 0.84, 4.68, 2, grey);
    }
    // The two concrete bands turn onto the south side, where the top
    // floor is set back. Local east axes are across the facade / out
    // towards the lawn. Old structural model: U=113.85, V=-154.72.
    const east = F(113.85, -154.72, pi / 2 - 0.0148);
    const south = F(99.81, -167.28, -0.0148);
    function ashlar(f, l, r, bottom, top, z) {
      const w = r - l, h = top - bottom;
      face(f, (l + r) / 2, (bottom + top) / 2, w, h, z, 12,
         Math.max(1, Math.round(w / 2.55)), Math.max(1, Math.round(h / 2.48)), mortar);
    }
    // Real reveals: frame and sill remain recessed between the brick piers
    // when seen at a grazing angle. Mixed transom heights on operable panes.
    function windowBay(f, x, y, z, w, h, n, vent = 0.67) {
      panel(f, x, y, z, w, h, 13, n);
      for (let j = 0; j <= n; j++)
        f.box(x + w * (j / n - .5), y, z + .045, .069, h + .072, .111, steel);
      for (const k of [0, vent, 1])
        f.box(x, y + (k - .5) * h, z + .048, w + .066, .065, .116, steel);
      f.box(x, y - h / 2 - .025, z + .119, w + .16, .071, .292, edge);
    }
    function openings(f, a, b, wall, sill, head, top, bays, z) {
      ashlar(f, a, b, wall, sill, z);
      ashlar(f, a, b, head, top, z);
      let last = a;
      bays.forEach(([mid,w], i) => {
        ashlar(f, last, mid - w / 2, sill, head, z);
        windowBay(f, mid, (sill + head) / 2, z - .216, w, head - sill, 1, i % 3 ? .71 : .56);
        if (i % 3 === 1) {
          f.box(mid, head - .42, z - .134, w, .049, .062, silver);
          f.box(mid, head - .84, z - .125, w, .052, .053, steel);
        }
        last = mid + w / 2;
      });
      ashlar(f, last, b, sill, head, z);
    }
    // Seven slender openings across the entrance balcony. The right two
    // high piers flank much darker windows and form the return of the bay.
    const second = [[-10.82,1.16],[-8.02,1.14],[-5.21,1.14],[-3.16,1.12],
      [-.41,1.16],[1.78,1.16],[4.46,1.13]];
    openings(east,-12.81,5.83,4.55,5.21,9.27,10.03,second,1.09);
    openings(east, 2.15,5.83,0,0.46,4.01,4.55,[[3.05,1.03],[4.68,1.11]],1.1);
    for (const h of [0, 4.95, 9.96])
      openings(east,5.83,8.41,h,h+.49,h+4.11,h+5.01,[[7.2,1.07]],1.77);
    ashlar(east,8.41,12.87,0,7.83,1.81);
    // The top-storey window wall is sheltered by a deep overhang.
    windowBay(east,-.44,12.46,.34,11.32,4.15,8);
    for (const x of [-6.06,-.21,5.42]) ashlar(east,x-.4,x+.4,10.15,14.87,2.79);
    ashlar(east,12.12,12.87,7.55,15.1,1.85);
    windowBay(east,10.26,11.43,1.72,3.66,6.73,3,.55);
    east.box(3.05,15.05,1.38,19.83,.89,4.08,pale);
    east.box(3.05,15.54,1.43,20.12,.131,4.31,'#dedfdc');
    for (let i=0;i<=12;i++) {
      east.box(-6.73+i*1.61,15.04,3.425,.016,.88,.021,'#808481');
      if (i % 2) east.box(-6.73+i*1.61,14.571,2.47,.125,.075,.125,'#edf0da');
    }
    // The south wall is fully exposed across the lawn. Two floors of
    // tall narrow windows sit below a continuous balcony. The third floor
    // sits behind this deck, with a long band of dark glass.
    const gaps = [[-12.85,1.31],[-10.87,1.32],[-8.87,1.32],[-5.13,1.3],
      [-3.14,1.28],[.51,1.28],[2.49,1.29],[4.47,1.28],[8.06,1.29],[10.04,1.33],[12.02,1.27]];
    openings(south,-14.21,14.99,0,.34,4.08,4.59,gaps,1.03);
    openings(south,-14.21,14.99,4.59,5.06,9.42,10.06,gaps,1.03);
    east.box(-9.29,10.08,-12.41,7.35,.43,32.57,pale);
    terrace(south,.51,10.01,1.46,29.65);
    const clerestory = F(99.91,-160.68,-.0148);
    windowBay(clerestory,0,12.49,.45,28.32,4.18,15,.58);
    for (const x of [-14,-6.9,.1,7.16,14.34])
      ashlar(clerestory,x-.41,x+.41,10.05,14.93,1.47);
    clerestory.box(.5,15.02,.74,30.62,.85,2.84,pale);
    clerestory.box(.5,15.54,.75,30.76,.17,3.01,cream);
    terrace(east,-3.31,10.01,3.43,20.19);
    terrace(east,10.94,7.82,4.4,6.01);
    east.box(10.94,7.59,4.3,6.08,.17,.28,'#798184');
    // Entry soffit, two door pairs and a short parapet with a real
    // slot at its south end. There is no stair under the right balcony.
    ashlar(east,-13.1,-11.84,0,4.61,4.53);
    windowBay(east,-4.97,2.43,1.56,13.59,3.59,10);
    terrace(east,-5.46,4.57,4.69,15.41);
    for (const [x,h,z,w] of [[-5.46,4.57,4.69,15.41],[-3.31,10.01,3.43,20.19]]) {
      east.box(x,h-.03,z-.08,w,.65,.21,'#cbc9c2');
      east.box(x,h+.3,z,w,.061,.11,'#ebebe6');
      const n=Math.ceil(w/1.55);
      for(let i=1;i<n;i++)east.box(x+(i/n-.5)*w,h-.03,z+.035,.019,.61,.018,'#858887');
    }
    for(const x of [-11.24,-7.71,-4.24,-.78,1.48]){
      east.box(x,4.305,3.44,.224,.041,.224,'#4c5654');
      east.box(x,4.276,3.44,.15,.021,.15,'#fff3d6');
    }

    // Two short bamboo trellises flank the stairs, leaving the approach open.
    // A separate deterministic sequence keeps the rest of the campus unchanged.
    let seed = 1987;
    const next = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (const [cx, width, depth] of [
      [7.97, 8.96, 4.56],
      [-9.76, 2.5, 7.52],
    ]) {
      const bays = Math.ceil(width / 1.9);
      for (let i = 0; i <= bays; i++)
        east.box(cx + (i / bays - 0.5) * width, 1.01, depth + 0.52, 0.073, 2.02, 0.073, '#866741');
      for (const y of [0.63, 1.74]) east.box(cx, y, depth + 0.58, width, 0.062, 0.06, '#ab885e');
      for (let i = 0; i < width * 6; i++) {
        const x = cx + (next() - 0.5) * width,
          d = depth + next() - 0.5,
          top = 2.45 + next() * 2.11;
        east.box(x, top / 2, d, 0.042, top, 0.042, '#767744');
        for (let j = 0; j < 15; j++) {
          const h = top * (1 - j * 0.041),
            angle = j * 2.4 + i;
          const dx = Math.sin(angle),
            dz = Math.cos(angle),
            len = 0.27 + next() * 0.36;
          const shade = (518 + 12 * Math.floor(next() * 3)) / 1024;
          for (const [r, t, y] of [
            [0, 0, h],
            [0.45, -0.069, h + 0.14],
            [1, 0, h + 0.05],
            [0, 0, h],
            [1, 0, h + 0.05],
            [0.45, 0.069, h + 0.1],
          ]) {
            points.push(...east.xyz(x + dx * r * len + dz * t, y, d + dz * r * len - dx * t));
            uv.push(shade, 262 / 1024);
          }
        }
      }
    }
    for (let i = 0; i < 4; i++)
      east.box(-4.15, 0.066 * (4 - i), 4.67 + i * 0.38, 13.98, 0.132 * (4 - i), 0.391, '#a5a299');
    east.box(-4.15, 0.264, 2.99, 13.98, 0.528, 3.07, '#b4b2af');
    // The two glazed doors share a transom within the shaded recess.
    for (const x of [-8.76, -4.27]) {
      for (const dx of [-1.19, 0, 1.19]) east.box(x + dx, 1.89, 1.61, 0.073, 2.71, 0.086, steel);
      east.box(x, 3.26, 1.61, 2.46, 0.099, 0.11, silver);
      for (const side of [-1, 1]) east.box(x + side * 0.19, 1.75, 1.69, 0.041, 0.86, 0.11, cream);
    }
    east.sign(-.32,4.52,4.734,3.64,.57,'学 生 餐 厅','#333233','#cfcdc5').name = '学生餐厅 · 入口题字';
    // The works office completion photo (jjc.bupt.edu.cn, 42858.jpg)
    // shows a solid return wall right up the outside of the terrace, with
    // one tall opening and a second, lower parapet off the opposite end.
    const greyFace = '#85837f';
    const flank = F(116.71, -166.78, -0.0148);
    for (const [x, w] of [
      [-1.93, 2.67],
      [1.99, 2.65],
    ])
      face(flank, x, 2.83, w, 5.57, 0.56, 12, 1, 2, greyFace);
    face(flank, 0, 5.14, 1.32, 0.96, 0.56, 12, 1, 1, greyFace);
    flank.box(0, 5.72, 0.29, 6.78, 0.16, 0.86, silver);
    // The glass railing at the entrance turns towards the wall.
    const returnRail = F(116.29,-167.59,-.0148);
    for (const x of [-1.89,-.77,.35,1.47,2.41])
      returnRail.box(x,5.36,.39,.056,1.06,.067,silver);
    panel(returnRail,.26,5.36,.38,4.32,1.01,14);
    returnRail.box(.26,5.91,.381,4.47,.055,.082,pale);
    // Lawn edging, two short sitting walls and a run of recessed lights.
    for (const [x,w] of [[-16.39,6.52],[14.78,4.68]]) {
      east.box(x,.142,6.93,w,.284,1.15,'#a69e92');
      east.box(x,.31,6.93,w+.023,.078,1.18,'#d3cec4');
      for(let j=0;j<6;j++) east.box(x + w*(.5-(j+.5)/6),.364,6.93,w/6-.015,.037,1.15,pale);
    }
    for (const [x,z] of [[-21.81,12.52],[-9.66,10.67],[9.47,10.54],[20.34,10.82]]) {
      east.box(x,.291,z,.089,.556,.09,'#34393b');
      east.box(x,.54,z,.16,.066,.14,'#d2d5cc');
      east.box(x,.61,z,.19,.067,.163,'#424644');
    }
    // Solid parapet and recessed side on the right-hand terrace.
    east.box(13.56,1.91,3.11,.46,3.82,3.82,mortar);
    for (const x of [9.64,12.77]) east.box(x,1.17,3.37,.55,2.34,2.24,mortar);
    east.box(11.18,2.19,4.35,3.36,.38,.21,edge);
    for(const x of [8.63,10.35,12.1]) east.box(x, 7.5, 3.42, .11,.06,.11,steel);
    // Open parapet screen seen above the west stairwell.
    const rear = F(65, -176);
    for (const x of [-8, 0, 8]) rear.box(x, 16.67, 3, 0.57, 2.35, 0.57, grey);
    // Lintel openings on the east return above the full-height curtain.
    const crown = F(84.17,-174.1,pi/2-.0148);
    for(const x of [-7.81,-.21,7.39]) crown.box(x,16.47,0,.61,2.17,.63,grey);
    crown.box(-.21,17.72,0,15.89,.53,.74,pale);
    for(let j=-4;j<5;j++)crown.box(j*1.7,17.67,.38,.016,.4,.017,edge);
    rear.box(0, 17.99, 3, 16.68, 0.44, 0.73, grey);
  }

  // https://www.bilibili.com/video/BV1G5411Q7oN/?t=433 and ?t=1234.
  // Different levels of the dining walkways open directly onto the
  // bridge decks in academic.js. Leave the bridge throat free of rails.
  function walk(f, x, y, w, d, opening, gap = 0) {
    const left = x - w / 2,
      right = x + w / 2;
    f.box(x, y, d / 2, w, 0.41, d, '#d3cbbc');
    f.box(x, y - 0.09, d, w, 0.64, 0.22, '#aca699');
    f.box(x, y - 0.42, d - 0.15, w, 0.047, 0.31, '#564c46');
    const rails = gap
      ? [
          [left, opening - gap / 2],
          [opening + gap / 2, right],
        ]
      : [[left, right]];
    for (const [a, b] of rails) {
      if (a >= b) continue;
      const n = Math.ceil((b - a) / 1.95);
      for (let j = 0; j <= n; j++)
        f.box(a + ((b - a) * j) / n, y + 0.76, d - 0.1, 0.063, 1.12, 0.078, '#383b3b');
      for (let j = 0; j < 5; j++)
        f.box(
          (a + b) / 2,
          y + 0.42 + j * 0.22,
          d - 0.1,
          b - a,
          j < 4 ? 0.03 : 0.07,
          j < 4 ? 0.035 : 0.09,
          j < 4 ? '#30383b' : '#937250',
        );
    }
  }
  // The paired stairs at the west end of the dining street descend
  // towards Yanbei. Their landings join the low slabs (top 4.585 m).
  // BUPT admissions photo 98B5D76A... shows deep concrete stringers,
  // square posts and four horizontal steel rails with a timber cap.
  function streetStair(u, v) {
    const f = F(u, v), run = 3.6, rise = 4.585 / 2, width = 2.4;
    const wall = '#c3bdae', iron = '#393634';
    // Small swatches alongside the foliage samples in the atlas.
    [wall, '#967950', iron].forEach((color, i) => fill(548 + i * 12, 756, 12, 12, color));
    function slope(x, y, z, w, h, swatch) {
      // Six closed faces per sloping beam. Keep the soffit continuous
      // below the treads and the material identical in both renderers.
      const corners = [];
      for (const k of [0, 1]) {
        for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]])
          corners.push(f.xyz(x + k * run, y + k * rise + b * h / 2, z + a * w / 2));
      }
      for (const [a, b, c, d] of [[0,1,2,3],[7,6,5,4],[0,4,5,1],[1,5,6,2],[2,6,7,3],[3,7,4,0]]) {
        for (const p of [a,b,c,a,c,d]) {
          points.push(...corners[p]);
          uv.push((554 + 12 * swatch) / 1024, 1 - 762 / 1024);
        }
      }
    }
    for (let j = 0; j < 2; j++) {
      const start = j * 4.9, y = j * rise;
      const landing = j ? 0 : 1.3; // Upper slabs are part of the two buildings.
      for (let i = 1; i <= 13; i++) {
        const x = start + (i - 0.5) * run / 13;
        const h = y + i * rise / 13;
        f.box(x, h - 0.19, 0, run / 13 + 0.01, 0.38, width, wall);
        f.box(x, h + 0.014, 0, run / 13, 0.032, width - 0.25, '#938f87');
      }
      const centre = start + run + landing / 2;
      slope(start, y - 0.305, 0, width, 0.49, 0);
      if (landing) f.box(centre, y + rise - 0.27, 0, landing, 0.54, width, wall);
      for (const sign of [-1, 1]) {
        const z = sign * (width / 2 - 0.075);
        // On the top landing the wall-facing side opens to the deck.
        for (let i = 0; i <= 4; i++)
          f.box(start + run * i / 4, y + rise * i / 4 + 0.65, z, 0.062, 1.04, 0.06, iron);
        if (landing) f.box(centre + landing / 2, y + rise + 0.65, z, 0.064, 1.04, 0.06, iron);
        for (const h of [0.36, 0.57, 0.78, 0.99, 1.17]) {
          slope(start, y + h, z, h > 1 ? 0.09 : 0.044, h > 1 ? 0.071 : 0.036, h > 1 ? 1 : 2);
          if (landing)
            f.box(centre, y + rise + h, z, landing, h > 1 ? 0.071 : 0.036, 0.065, h > 1 ? '#967950' : iron);
        }
        slope(start, y - 0.18, z, 0.163, 0.75, 0);
        if (landing) f.box(centre, y + rise - 0.18, z, landing, 0.75, 0.163, wall);
      }
    }
  }
  // A pitched glass cover above the three existing stair flights. The
  // landing and each support align with the 5.4 + 1.2 m concrete runs.
  function coveredStair() {
    const f = F(100.12, 144.31, pi / 2);
    const panes = [],
      trim = [],
      bronze = '#b9934e';
    function strip(arr, a, b, c, d) {
      for (const pt of [a, b, c, a, c, d]) arr.push(...f.xyz(...pt));
    }
    for (let j = 0; j < 3; j++) {
      const x = j * 6.6,
        y = j * 3,
        h = y + 3.17;
      for (const s of [-1, 1]) {
        const edge = s * 2.33;
        for (const t of [0, 0.5, 1]) f.box(x + 5.4 * t, y + 1.65 + t * 3, edge, 0.091, 3.13, 0.091, steel);
        for (const t of [0.35, 0.72]) f.box(x + 5.4 * t, y + 0.59 + 3 * t, edge, 0.049, 1.08, 0.049, bronze);
        strip(
          trim,
          [x, y + 1.16, edge],
          [x + 5.4, y + 4.16, edge],
          [x + 5.4, y + 4.23, edge],
          [x, y + 1.23, edge],
        );
        strip(trim, [x, h, edge], [x + 5.4, h + 3, edge], [x + 5.4, h + 3.12, edge], [x, h + 0.12, edge]);
        f.box(x + 6, y + 4.184, edge, 1.2, 0.065, 0.089, bronze);
        f.box(x + 6, h + 3.05, edge, 1.2, 0.12, 0.128, steel);
      }
      for (let k = 0; k < 6; k++) {
        const a = x + k * 0.9,
          b = h + 0.125 + k * 0.5;
        strip(panes, [a, b, -2.59], [a + 0.9, b + 0.5, -2.59], [a + 0.9, b + 0.5, 2.59], [a, b, 2.59]);
        f.box(a, b - 0.073, 0, 0.071, 0.15, 5.22, steel);
      }
      strip(
        panes,
        [x + 5.4, h + 3.125, -2.59],
        [x + 6.6, h + 3.125, -2.59],
        [x + 6.6, h + 3.125, 2.59],
        [x + 5.4, h + 3.125, 2.59],
      );
      f.box(x + 5.4, h + 3.052, 0, 0.087, 0.15, 5.22, steel);
    }
    f.box(19.8, 12.222, 0, 0.091, 0.15, 5.22, steel);
    for (const [data, color, opacity, label] of [
      [panes, '#7f9d9e', 0.48, '玻璃顶'],
      [trim, bronze, 1, '扶手'],
    ]) {
      const geometry = new T.BufferGeometry();
      geometry.setAttribute('position', new T.Float32BufferAttribute(data, 3));
      geometry.computeVertexNormals();
      // The offline importer reads alpha from the image, not material.opacity.
      let map = null;
      if (opacity < 1) {
        const glass = canvas(32, 128),
          g = glass.getContext('2d'),
          st = [];
        g.fillStyle = 'rgba(255,255,255,' + opacity + ')';
        g.fillRect(0, 0, 32, 128);
        g.fillStyle = '#e2eeef80';
        g.fillRect(0, 0, 1, 128);
        g.fillRect(0, 63, 32, 2);
        for (let i = 0; i < data.length; i += 18) st.push(0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1);
        geometry.setAttribute('uv', new T.Float32BufferAttribute(st, 2));
        map = surface(glass);
      }
      const mesh = new T.Mesh(
        geometry,
        new T.MeshLambertMaterial({
          side: T.DoubleSide,
          color,
          map,
          transparent: opacity < 1,
          depthWrite: opacity === 1,
        }),
      );
      mesh.name = '学生活动中心 · 外梯' + label;
      scene.add(mesh);
      towers.push(mesh);
    }
  }

  // Roof groupings were traced visually from World Imagery at the scale
  // of the existing footprints. Individual equipment types are illustrative.
  function ridge(u, v, angle, h, w, d, rows, glass = false) {
    const f = F(u, v, angle);
    const dz = d / rows,
      pitch = glass ? 0.14 : 0.48;
    const cols = Math.ceil(w / (glass ? 1.73 : 2.25));

    if (glass) f.box(0, h + 0.21, 0, w + 0.5, 0.42, d + 0.52, steel);
    for (let j = 0; j < rows; j++) {
      const z = (j + 0.5) * dz - d / 2;
      f.box(0, h + 0.33, z, w - 0.08, 0.11, dz * 0.79, steel);
      // Tilted glass and panel frames use real triangle surfaces so they
      // survive the offline export, whose instance boxes only support yaw.
      const a = z - dz * 0.48,
        b = z + dz * (glass ? 0.5 : 0.34);
      const high = h + 0.44 + pitch,
        low = h + 0.44;
      f.box(0, high, a, w + 0.18, 0.124, 0.118, silver);
      f.box(0, low, b, w + 0.18, 0.103, 0.106, steel);
      const tile = glass ? 14 : 13;
      for (let k = 0; k < cols; k++) {
        for (const [s, t] of [
          [0, 0],
          [0, 1],
          [1, 0],
          [0, 1],
          [1, 1],
          [1, 0],
        ]) {
          points.push(...f.xyz(w * ((k + s) / cols - 0.5), t ? low : high, t ? b : a));
          uv.push(((tile % 4) * 256 + 2 + s * 252) / 1024, 1 - (3 * 256 + 2 + t * 252) / 1024);
        }
      }
      for (let k = 0; k <= cols; k++) {
        const x = (k / cols - 0.5) * w;
        rod(f, [x, high + 0.07, a], [x, low + 0.07, b], 0.048);
      }
      for (const s of [-1, 1]) f.box(s * (w / 2 - 0.26), h + 0.42, a, 0.16, 0.84, 0.16, metal);
    }
  }
  function curb(u, v, yaw, h, w, d, dy, tint = '#ada79c') {
    const f = F(u, v, yaw);
    f.box(0, h + dy / 2, 0, w, dy, d, tint);
    f.box(0, h + dy, 0, w + 0.14, 0.1, d + 0.14, '#b8b4ab');
    for (const s of [-1, 1]) {
      f.box((s * w) / 2, h + dy + 0.19, 0, 0.18, 0.38, d + 0.18, cream);
      f.box(0, h + dy + 0.19, (s * d) / 2, w + 0.18, 0.38, 0.18, cream);
    }
  }
  function plant(u, v, yaw, h, n) {
    const f = F(u, v, yaw);
    f.box(0, h + 0.2, 0, n * 1.9 + 0.44, 0.4, 2.35, metal);
    for (let i = 0; i < n; i++) {
      const x = (i + 0.5 - n / 2) * 1.9;
      f.box(x, h + 0.94, 0, 1.68, 1.15, 1.85, '#92928b');
      panel(f, x, h + 0.93, 0.936, 1.52, 0.99, 9);
      f.box(x, h + 1.54, 0, 1.33, 0.09, 1.41, steel);
      for (let j = -3; j <= 3; j++) f.box(x + j * 0.2, h + 1.61, 0, 0.055, 0.053, 1.43, silver);
    }
  }
  function campusRoof(b) {
    switch (b.id) {
      case '685054785': {
        // World Imagery z19: west service yard with the short southern
        // return and smaller groups at the sides of the open well.
        const yaw = -0.0194;
        const west = F(55.4, 226.97, yaw);
        west.box(0, b.h + 0.095, 0, 11.76, 0.19, 25.66, '#565553');
        for (const s of [-1, 1]) {
          west.box(s * 5.9, b.h + 0.67, 0, 0.32, 1.34, 25.67, '#8c7167');
          west.box(s * 5.9, b.h + 1.36, 0, 0.4, 0.11, 25.8, cream);
          west.box(0, b.h + 0.71, s * 12.72, 11.67, 1.42, 0.31, '#b5a799');
        }
        for (const [x, v, count] of [[51.71, 230.4, 7], [55.32, 228.83, 6], [58.85, 232.71, 5]])
          plant(x, v, pi / 2 + yaw, b.h + 0.19, count);
        curb(55.38, 216.67, yaw, b.h, 10.81, 3.33, 1.62, '#877266');
        plant(72.6, 239.85, yaw, b.h, 3);
        // The dark opening is not quite rectangular. Short projections
        // interrupt its north edge, and a white step cuts the SW corner.
        const well = F(75.2, 228, yaw);
        for (const [x, z, w, d] of [[-6.22,-5.61,8.4,2.57],[7.65,-5.82,4.87,2.17],[-7.89,5.84,4.52,3.02]]) {
          well.box(x, b.h - 0.38, z, w, 0.71, d, '#afa597');
          well.box(x, b.h - 0.15, z, w + 0.12, 0.44, d + 0.12, '#c6c0b1');
          well.box(x, b.h + 0.14, z - Math.sign(z) * d / 2, w, 0.28, 0.13, silver);
        }
        break;
      }
      case '685054786':
        curb(119.47, 217.8, 0.006, b.h, 16.2, 20.4, 2.13, '#8a503e');
        curb(156.66, 223.87, 0.006, b.h, 8.52, 32.5, 1.04, '#83513d');
        // South return of the office. The higher brick crown with five
        // small openings is visible behind the pale hall in VI 1076.
        curb(151.34, 209.44, 0.007, b.h, 11.8, 5.1, 2.09, '#905849');
        curb(119.92, 237.11, 0.006, b.h, 17.76, 7.15, 1.25);
        ridge(141.7, 237.64, 0.006, b.h, 16.83, 5.5, 2);
        plant(156.55, 233.58, 0.006, 20.04, 3);
        break;
      case '685054787': {
        // The long stepped roof has separated dark strips on its west
        // half and three paler lights. The southern light runs crosswise.
        const yaw = -0.0032;
        ridge(55.32, 188.39, yaw, b.h, 14.21, 8.34, 3);
        ridge(70.77, 185.46, yaw, b.h, 13.58, 12.31, 4);
        ridge(70.59, 165.06, yaw, b.h, 13.31, 5.72, 2);
        ridge(70.9, 173.36, yaw, b.h, 6.04, 9.25, 4, true);
        ridge(70.23, 155.49, yaw, b.h, 8.62, 11.94, 5, true);
        ridge(55.77, 143.61, pi / 2 + yaw, b.h, 7.83, 17.25, 7, true);
        ridge(55.54, 167.18, yaw, b.h, 14.44, 8.83, 3);
        curb(57.44, 177.58, yaw, b.h, 6.72, 9.54, 1.26, '#907764');
        plant(50.96, 180.26, yaw, b.h, 3);
        plant(49.92, 177.31, yaw, b.h, 2);
        curb(52.66, 152.28, yaw, b.h, 7.53, 3.39, 1.18, '#877567');
        // From the street-side aerial, the raised central profile reads
        // as a shaded rectangular screen, not exposed rows of equipment.
        const box = F(55.54, 167.18, yaw);
        for (const s of [-1, 1]) {
          box.box(s * 7.45, b.h + 0.56, 0, 0.19, 1.12, 9.24, '#575753');
          box.box(0, b.h + 0.56, s * 4.58, 14.85, 1.12, 0.19, '#575753');
        }
        break;
      }
      case '685054788':
        curb(125.68, 180.84, -0.006, b.h, 20.31, 21.27, 2.38, '#ad6b50');
        // Extend the tall western copper return to its soffit line.
        curb(110.09, 172.05, -0.006, b.h, 13.9, 10.6, 2.38, '#ad6b50');
        curb(132.01, 144.12, -0.006, b.h, 27.13, 17.43, 2.22, '#c2c2bd');
        curb(158.53, 153.41, -0.006, b.h, 15.84, 25.57, 1.16, '#424145');
        curb(109.87, 149.68, -0.006, b.h, 12.59, 25.9, 0.62, '#463c39');
        // The long skylight is framed by a solid kerb, as in the
        // design section. Cast transverse shadows beneath the mullions.
        ridge(133.3, 161.03, -0.006, b.h, 31.38, 13.43, 8, true);
        for (const v of [154.13, 167.93])
          F(133.3, v, -0.006).box(0, b.h + 0.35, 0, 31.94, 0.7, 0.33, silver);
        // The campus photograph shows two light, solid sloping banks
        // with a louvred interval. Keep both above the charcoal volume.
        for (const v of [146.51, 159.43]) {
          const f = F(158.64, v, -0.006);
          const a = 19.25, h = 20.83;
          f.box(0, a, 0, 10.8, 0.22, 7.26, '#656360');
          f.box(0, (h + a) / 2, -3.48, 10.73, h - a, 0.17, silver);
          for (const end of [-5.31, -2.68, 0, 2.68, 5.31])
            rod(f, [end, h, -3.51], [end, a + 0.12, 3.51], 0.091);
          for (const [x, z] of [[-1,-1],[1,-1],[-1,1],[1,-1],[1,1],[-1,1]]) {
            points.push(...f.xyz(x * 5.33, z < 0 ? h : a + 0.12, z * 3.51));
            uv.push(0.618 + x * 0.112, 0.124 - z * 0.11);
          }
          for (const end of [-5.29, 5.29]) {
            for (const [z, y] of [[-3.5,h],[3.51,a + 0.12],[-3.5,a + 0.12]]) {
              points.push(...f.xyz(end, y, z)); uv.push(0.6, 0.125);
            }
          }
        }
        for (let n = 0; n < 7; n++)
          F(158.64, 152.98, -0.006).box(0, 19.46 + n * 0.135, 0, 9.87, 0.064, 4.88, '#585e61');
        plant(109.56, 146.29, -0.006, 18.62, 2);
        break;
      case '1099681651':
        curb(65.83, -161.77, -0.0148, b.h, 26.27, 32.03, 1.76, '#75736e');
        ridge(87.88, -151.28, -0.0148, b.h, 14.43, 15.58, 6);
        for (const x of [62.4, 71.91]) plant(x, -161.78, pi / 2 - 0.0148, 17.26, 7);
        plant(101.83, -150.42, pi / 2 - 0.0148, b.h, 4);
        break;
      case 'ynInfo':
        // Smooth top and a single dark return by the adjoining dormitory.
        // The overhead shows a narrow darker step at the junction
        // with the Yan'nan wing, leaving the north-west roof clear.
        curb(-52.67, 53.27, 0, b.h, 7.56, 4.28, 0.68, '#817d71');
        F(-50.91, 60.61).box(0, b.h + 0.17, 0, 3.81, 0.34, 10.31, '#a7a295');
        break;
      case 'ynInfo2':
        // The dark patch is confined to the short southern roof bay.
        // The curb delineates its perimeter. No equipment count is known.
        curb(-65.61, 19.47, 0, b.h, 14.75, 13.77, 0.21, '#918e83');
        for (const v of [15.32, 19.42, 23.52])
          plant(-66.34, v, 0, b.h + 0.24, 5);
        break;
      case '919010297': {
        // Nadir view: a narrow split strip at the southern roof edge.
        // Its use is unresolved. Keep it low, clear of the blue fascia.
        for (const x of [116.28, 128.42])
          ridge(x, 280.54 - (x - 123.22) * 0.069, -0.069, b.h, 11.62, 3.15, 1);
        const coping = F(123.52, 283.89, -0.07);
        for (const d of [-6.74, 6.74]) coping.box(0, 9.71, d, 37.85, 0.12, 0.27, '#527890');
        break;
      }
    }
  }

  const built = {
    ynInfo() {
      // The north block and the adjoining west wing share a pale roof
      // edge in the overhead view. Interior bays follow the Yan'nan court;
      // no reliable isolated street elevation is available for either.
      const north = F(-61, 70, pi),
        west = F(-74, 60, -pi / 2);
      for (const [f, w, n] of [
        [north, 26, 6],
        [west, 20, 5],
      ]) {
        face(f, 0, 9.62, w, 18.7, 0.59, 12, n, 6, '#aba396');
        f.box(0, 19.34, 0.34, w + 0.69, 0.33, 1.26, '#c2beaf');
        for (let j = 0; j < n; j++) {
          const x = w * ((j + 0.5) / n - 0.5);
          for (let i = 0; i < 4; i++) {
            light(f, x - 0.4, 5.94 + i * 3.7, 0.68, 2.12, 2.37, 2);
            f.box(x + 1.17, 5.94 + i * 3.7, 0.72, 0.64, 2.73, 0.39, '#92533d');
          }
        }
        glazed(f, 0, 1.96, w - 0.98, 3.51, n * 2, 1, 0.75);
        f.box(0, 3.85, 0.53, w + 0.3, 0.39, 1.55, '#bbb4a5');
      }
    },
    ynInfo2() {
      // Service counter and paired shaded openings fit in the western
      // wall, clear of the dormitory hand-off points on the east.
      const west = F(-74, 30.5, -pi / 2);
      face(west, 0, 7.51, 39, 14.92, 0.59, 12, 12, 5, '#a79f93');
      for (let i = -4; i <= 4; i++) {
        const x = i * 4.24;
        for (let j = 0; j < 3; j++) {
          light(west, x - 0.29, 5.83 + 3.58 * j, 0.7, 2.76, 2.21, 2);
          west.box(x + 1.56, 5.83 + 3.58 * j, 0.71, 0.46, 2.59, 0.32, '#884b38');
        }
        if (i !== -3) light(west, x, 2.09, 0.74, 2.83, 2.15, 2);
      }
      entry(west, -12.72, 3.75, 1.94, steel, 3.41);
      west.box(0, 3.88, 0.43, 39.72, 0.35, 1.51, '#c2b6a5');
      west.box(0, 15.35, 0.36, 39.59, 0.29, 1.25, '#c5bfad');
      const end = F(-65.5, 11, 0);
      face(end, 0, 7.56, 17.39, 14.93, 0.62, 12, 5, 5, '#a79f93');
      for (const x of [-5.36, 0, 5.36]) light(end, x, 7.81, 0.75, 1.42, 11.31);
    },

    919010297() {
      // The campus walk at 07:44 shows tall lower windows and a much
      // shallower upper band, both fitted with a white grille.
      const f = F(123.1, 276.7, -0.069);
      function screened(wall, x, w, upper) {
        const y = upper ? 7.44 : 2.38,
          h = upper ? 1.24 : 3.94;
        glazed(wall, x, y, w, h, Math.round(w / 2.7), 1, 0.58);
        const n = Math.ceil(w / 0.245);
        for (let i = 0; i <= n; i++) wall.box(x + w * (i / n - 0.5), y, 0.79, 0.022, h, 0.03, '#eeeee6');
        for (const t of [-0.49, 0, 0.49]) wall.box(x, y + t * h, 0.8, w, 0.036, 0.046, '#eeeee6');
        wall.box(x, y - h / 2 - 0.11, 0.6, w + 0.35, 0.14, 0.76, cream);
      }
      for (const [x, w] of [
        [-12.34, 11.73],
        [11.46, 13.95],
      ]) {
        face(f, x, 4.74, w, 9.13, 0.44, 4, 4, 3);
        for (const upper of [false, true]) screened(f, x, w - 1.26, upper);
      }
      face(f, -1.06, 6.8, 10.85, 5.07, 0.44, 4, 4, 2);
      screened(f, -1.06, 8.41, true);
      entry(f, -1.06, 7.62, 2.42, '#4c7786', 4.38);
      f.box(-1.06, 4.79, 2.29, 9.03, 0.93, 0.28, '#e1e4d9');
      f.sign(-1.06, 4.82, 2.46, 7.76, 0.89, '◈  沙 河 校 区 医 务 室', '#197775', '#e1e4d9');
      const north = F(123.72, 291.02, pi - 0.076);
      face(north, 0, 4.74, 38.33, 9.13, 0.44, 4, 13, 3);
      for (const wall of [north, f]) {
        wall.box(0, 9.44, 0.3, 38.68, 0.43, 1.39, '#416784');
        wall.box(0, 9.69, 0.3, 38.79, 0.09, 1.49, '#7896ac');
      }
      for (let j = -2; j <= 2; j++) {
        for (const upper of [false, true]) screened(north, j * 7.35, 5.82, upper);
      }
      // Both gable ends and fascia are visible from the north access road.
      // Keep the long window band and dark coping continuous around corners.
      for (const end of [F(103.92, 285.26, -pi / 2 - 0.021), F(142.81, 282.47, pi / 2 - 0.063)]) {
        face(end, 0, 4.73, 14.54, 9.14, 0.54, 4, 5, 3);
        for (const x of [-3.36, 3.36]) {
          screened(end, x, 4.11, false);
          screened(end, x, 5.16, true);
        }
        end.box(0, 9.69, 0.33, 15.25, 0.12, 1.57, '#7896ac');
        end.box(0, 9.42, 0.33, 15.19, 0.42, 1.43, '#416784');
        for (const x of [-6.34, 6.34]) end.box(x, 4.64, 0.74, 0.13, 9.28, 0.15, '#98a4ae');
      }
    },
    685054971() {
      const yard = F(-415.58, 123.05, -0.022);
      for (const x of [-4, 3.7]) {
        face(yard, x, 1.92, 6.06, 3.84, 0.44, 6, 1, 1, steel);
        for (const s of [-1, 1]) yard.box(x + s * 3.13, 2, 0.4, 0.28, 4, 0.67, brick);
        yard.box(x, 4.08, 0.77, 6.76, 0.24, 1.73, metal);
        face(yard, x, 5.26, 5.86, 0.94, 0.4, 9, 3, 1, steel);
      }
      // The narrow street-side return only has room for a shallow
      // entrance. Keep the kerb clear of free-standing canopy posts.
      const vestibule = F(-427.19, 115.02, -0.021);
      glazed(vestibule, 0, 1.49, 4.35, 2.98, 4, 1, 0.12);
      vestibule.box(0, 3.11, 0.51, 5.12, 0.23, 1.04, '#8e8271');
      vestibule.box(0, 2.97, 0.91, 5.09, 0.08, 0.16, steel);
      const rear = F(-424.68, 136.2, pi - 0.023);
      // Three small marks on an otherwise plain roof. Their exact use is
      // unknown. Avoid the previous pair of tall mechanical penthouses.
      for (const [x, d] of [
        [-10.9, 5.4],
        [-9.08, 5.4],
        [11.38, 3.66],
      ]) {
        rear.box(x, 7.02, -d, 1.24, 0.46, 1.09, metal);
        rear.box(x, 7.28, -d, 1.39, 0.12, 1.21, steel);
      }
      const wing = F(-436.59, 124.26, -0.023);
      face(wing, 0, 3.36, 12.12, 6.66, 0.56, 4, 4, 2);
      for (const x of [-3.8, 0, 3.8]) light(wing, x, 4.57, 0.68, 2.56, 2.23, 2);
      const work = F(-424.65, 129.82, -0.023);
      work.box(0, 6.92, 0, 35.17, 0.22, 11.79, '#817f76');
      for (let i = -12; i <= 12; i++) work.box(i * 1.38, 7.04, 0, 0.066, 0.057, 11.76, '#958e84');
      // World Imagery shows a narrow projection at the south edge.
      // Carry the shallow roof across the neck and cap the white lintel.
      const stem = F(-427.23, 120.54, -0.023);
      stem.box(0, 6.89, 0, 6.73, 0.23, 7.54, '#817f76');
      stem.box(0, 6.89, 4.22, 12.18, 0.23, 2.89, '#b1afa2');
      stem.box(0, 6.82, 5.69, 12.32, 0.43, 0.23, '#e1ded4');
      for (const side of [-1, 1]) stem.box(side * 3.28, 7.06, 0, 0.13, 0.16, 7.48, silver);
      rear.box(0, 6.78, 0.33, 33.5, 0.31, 1.29, steel);
      for (let i = -2; i <= 2; i++) {
        glazed(rear, i * 6.7, 4.88, 5.41, 1.55, 2);
        rear.box(i * 6.7, 5.9, 0.51, 5.88, 0.21, 0.88, '#9e9581');
      }
    },
    1099681651: student,
    685054785() {
      // The upper west bays face Yanbei. Pale ledges return around dark
      // masonry end piers; keep the recessed main entrance on the ground.
      const street = F(48.54, 226.94, -pi / 2 - 0.0194);
      for (const h of [4.49, 8.54, 12.59, 16.64]) {
        street.box(0, h, 1.29, 33.14, 0.43, 2.91, '#e0dacf');
        street.box(0, h - 0.26, 2.45, 32.9, 0.084, 0.32, '#736b64');
        for (const s of [-1, 1]) {
          face(street, s * 13.58, h + 2.08, 5.48, 3.78, 1.78, 5, 2, 1, '#753b2b');
          light(street, s * 13.58, h + 2.17, 1.88, 1.32, 2.56);
        }
        light(street, 0, h + 2.04, 1.64, 20.52, 2.74, 13);
        for (let j = -3; j <= 3; j++) street.box(j * 3.32, h + 2.04, 1.83, 0.36, 3.76, 0.43, brick);
      }
      street.box(0, 20.81, 1.15, 33.43, 0.46, 2.68, cream);
      // Shop name and colour treatment are inferred from the street view.
      glazed(street, 10.83, 1.9, 8.84, 3.47, 4, 1, 0.92);
      street.box(10.83, 3.68, 1.27, 9.03, 0.59, 0.75, '#5a3628');
      street.sign(10.83, 3.68, 1.653, 8.61, 0.59, '西 点', '#f5dda0', '#5a3628');
      for (const x of [7.09, 14.55]) street.box(x, 1.97, 1.09, 0.173, 3.61, 0.24, '#b1905c');
      const north = F(79, 246.8, pi - 0.0194);
      glazed(north, 0, 4.13, 31.87, 7.59, 10, 2);
      for (const h of [8.09, 12.25, 16.41]) {
        light(north, 0, h + 2.13, 0.83, 32.56, 3.12, 20);
        north.box(0, h, 1.13, 33.3, 0.48, 2.7, cream);
      }
      for (let i = -4; i <= 4; i++) north.box(i * 4.01, 14.32, 1.36, 0.33, 12.44, 1.14, cream, -0.37);
      for (const x of [-15.61, -7.81, 7.81, 15.61]) north.box(x, 4.02, 1.84, 0.66, 8.04, 0.66, '#8a7668');
      north.box(0, 20.76, 1.12, 33.44, 0.42, 2.73, cream);
      face(north, 0, 6.07, 8.02, 3.58, 1.42, 9, 3, 1, steel);
      entry(north, 0, 7, 2.47, steel, 3.84);
      // The south elevation and the corner beside the bridge are now
      // built together with the shop and staircase in inner_street.js.
      streetStair(59.7, 206.1);
      const corner = F(95.81, 229.1, pi / 2 - 0.0194);
      glazed(corner, -2.65, 6.59, 5.24, 4.04, 3, 1, 1.31);
      corner.box(-2.65, 8.69, 1.02, 5.93, 0.21, 2.33, steel);
      for (const x of [10.17]) {
        face(corner, x, 13.1, 9.44, 14.05, 0.94, 5, 4, 5);
        for (const d of [-2.7, 0, 2.7]) glazed(corner, x + d, 13.08, 1.27, 10.86, 1, 3, 1.06);
      }
    },
    685054786() {
      const west = F(110.65, 224.12, -pi / 2 - 0.003);
      // Leave the north entrance to school_details.js, emphasise the
      // bridge landing and its adjoining brick circulation core.
      face(west, -2.21, 10.72, 7.16, 16.48, 1.02, 5, 3, 5);
      glazed(west, -2.21, 6.53, 4.56, 3.88, 2, 1, 1.17);
      for (let j = -1; j <= 1; j++) light(west, -2.21 + j * 1.35, 13.97, 1.12, 0.61, 8.03);
      west.box(-2.21, 8.64, 1.12, 5.21, 0.29, 2.66, cream);
      for (const x of [-12.51]) {
        west.box(x, 18.82, 0.48, 9.41, 0.29, 1.56, steel);
        for (const y of [5.73, 9.48, 13.23, 16.98]) {
          light(west, x, y, 0.54, 7.64, 2.43, 5);
          west.box(x, y - 1.31, 0.53, 8.01, 0.18, 1.41, '#93786a');
        }
      }
      // The east elevation in the official views is articulated by two
      // projecting brick ends with a recessed centre, not a full-height
      // grille. Keep the doors in academic.js at the setback.
      const east = F(162.01, 224.36, pi / 2 + 0.021);
      glazed(east, 0, 1.98, 34.74, 3.89, 12, 1, 0.61);
      face(east, 0, 11.73, 34.72, 15.82, 0.56, 4, 10, 5);
      for (const s of [-1, 1]) {
        const x = s * 12.73;
        face(east, x, 11.82, 9.17, 15.91, 1.87, 4, 3, 5);
        for (let j = 0; j < 4; j++) {
          const h = 6.03 + j * 3.71;
          light(east, x - 1.95, h, 1.99, 2.28, 2.42, 2);
          light(east, x + 1.95, h, 1.99, 2.28, 2.42, 2);
          if (j !== 3) light(east, 0, h, 0.73, 15.13, 2.41, 10);
        }
        east.box(x, 19.77, 0.89, 9.43, 0.17, 2.16, '#694635');
        east.box(x, 3.91, 0.85, 9.45, 0.25, 2.11, cream);
      }
      light(east, 0, 17.04, 0.76, 15.1, 2.54, 10);
      for (const y of [7.81, 11.52, 15.23]) east.box(0, y, 0.89, 16.28, 0.17, 2.1, cream);
      // The south-east brick wing can be read behind the Student
      // Activity Centre in the campus street photograph and §4.3.
      // Leave the bridge landing west of its first projecting pier.
      const court = F(136.54, 206.72, 0.007);
      glazed(court, 14.63, 2.17, 21.93, 4.3, 9, 1, 1.6);
      court.box(14.64, 4.36, 1.38, 22.46, 0.32, 2.98, cream);
      const slot = (x, y, w, h, n = 1) => {
        const z = 2.51;
        court.box(x, y, z, w + 0.25, h + 0.23, 0.09, '#3b302d');
        panel(court, x, y, z + 0.05, w, h, 13, n);
        for (let j = 0; j <= n; j++)
          court.box(x + w * (j / n - 0.5), y, z + 0.088, 0.053, h, 0.093, '#302c2b');
        for (const s of [-1, 1]) {
          court.box(x + s * (w / 2 + 0.112), y, z + 0.107, 0.16, h + 0.22, 0.29, '#865141');
          court.box(x, y + s * (h / 2 + 0.068), z + 0.106, w + 0.08, 0.118, 0.25, '#ab7663');
        }
      };
      // A recessed vertical strip divides the two brick planes. Dark
      // panels alternate with the lighter edges of the floor slabs.
      glazed(court, 16.49, 11.79, 1.66, 14.4, 1, 3, 1.14);
      for (const y of [8.77, 13.35, 17.74])
        court.box(16.49, y, 1.74, 1.72, 0.93, 1.27, '#cbc1b8');
      face(court, 9.58, 11.78, 12.18, 14.62, 2.48, 4, 5, 5);
      face(court, 21.55, 11.78, 8.46, 14.62, 2.48, 4, 3, 5);
      for (const y of [11.69, 16.09]) {
        for (const x of [4.78, 6.84, 12.56, 14.65, 18.4, 20.43, 22.48, 24.52])
          slot(x, y, 0.62, 2.16);
        slot(9.71, y, 2.96, 2.16, 4);
      }
      slot(9.68, 6.77, 8.91, 2.27, 8);
      slot(20.68, 6.77, 6.03, 2.27, 5);
      face(court, 14.82, 20.1, 11.8, 2.05, 2.49, 4, 4, 1);
      for (let j = -2; j <= 2; j++) slot(14.82 + j * 1.95, 20.09, 0.62, 1.25);
      court.box(14.82, 21.2, 1.15, 11.98, 0.14, 3.07, '#80675b');
      // Continue the masonry into the east return, without infilling
      // the vertical slit or creating a second set of spandrel windows.
      court.box(25.52, 11.78, 0.49, 0.52, 14.6, 3.96, '#925747');
      // Balcony thresholds open onto the existing bridge rather than a
      // blank spandrel. The bridge abuts the wall below these doors.
      glazed(court, -5.34, 6.31, 4.81, 3.47, 2, 1, 1.4);
      court.box(-5.34, 4.48, 0.94, 5.02, 0.25, 1.93, steel);
      walk(court, -5.11, 4.38, 17.1, 2.27, -5.34, 5.12);
      glazed(court, 0.37, 6.4, 5.92, 3.48, 4, 1, 1.67);
      for (const x of [-10.54, 0.83]) {
        const w = x < 0 ? 6.35 : 5.04;
        for (const y of [10.03, 13.79, 17.29]) {
          light(court, x, y, 0.89, w, 2.67, x < 0 ? 4 : 9);
          court.box(x, y - 1.46, 0.71, w + 0.27, 0.2, 1.95, '#ae9e91');
        }
      }
      face(court, -2.74, 13.62, 2.47, 10.86, 1.46, 4, 1, 4);
    },
    685054787() {
      for (const [wall, w] of [
        [F(62.3, 138.46, -0.0032), 33.35],
        [F(45.46, 166.9, -pi / 2 - 0.0032), 55.24],
      ]) {
        for (const h of [4.52, 8.66, 12.73, 16.83]) {
          if (h === 4.52) terrace(wall, 0, h, 2.73, w);
          else wall.box(0, h, 1.12, w, 0.27, 2.68, cream);
          for (const s of [-1, 1]) {
            face(
              wall,
              s * w * 0.438,
              h + 2.03,
              w * 0.121,
              3.74,
              1.643,
              5,
              Math.ceil(w * 0.042),
              1,
              '#724132',
            );
            light(wall, s * w * 0.25, h + 1.88, 1.66, w * 0.29, 2.69, Math.ceil(w * 0.17));
          }
        }
      }
      // East court, shopfronts and the stair to level three belong to
      // inner_street.js. On the north face the low terrace starts above
      // the stair head, leaving the descent and intermediate rest open.
      const court = F(62.56, 195.07, pi - 0.0032);
      face(court, 0, 10.43, 33.96, 20.84, 0.43, 4, 12, 7);
      // Upper brickwork stands on the outer edge of the landing.
      // Leave space for the stair at the west end, behind a glazed lobby.
      face(court, -5.23, 6.44, 23.26, 3.79, 2.69, 4, 9, 1);
      glazed(court, 7.12, 6.39, 1.39, 3.58, 2, 1, 0.7);
      for (const [x, w] of [[-14.6, 2.73], [-10.31, 1.99], [-5.96, 2.11], [-0.47, 2.34], [4.32, 1.72], [9.36, 1.84], [13.96, 3.61]]) {
        const depth = x < 6 ? 2.74 : 0.55;
        light(court, x, 2.22, 0.55, w, 3.72, Math.ceil(w / 1.6));
        light(court, x, 6.38, depth, w, 3.58, Math.ceil(w / 1.6));
        for (const h of [1.52, 3.23, 5.76, 7.23])
          court.box(x, h, (h < 4 ? 0.55 : depth) + 0.085, w, 0.076, 0.112, steel);
      }
      for (const x of [-16.3, -12.37, -8.64, -2.6, 2.08, 6.12]) {
        face(court, x, 2.01, 0.82, 4.02, 0.86, 4, 1, 2);
        face(court, x, 6.44, 0.82, 3.86, 2.835, 4, 1, 2);
      }
      // u = 54.8..79.45; the top landing starts at u = 54.8.
      streetStair(46.3, 196.75);
      court.box(-4.565, 4.33, 1.445, 24.65, 0.51, 2.89, cream);
      court.box(-4.565, 4.19, 2.82, 24.65, 0.79, 0.27, '#c2b9ac');
      for (const x of [-14.3, -9.6, -4.9, -0.2, 4.5])
        court.box(x, 4.055, 1.96, 0.23, 0.054, 0.23, '#d2cbb2');
      // The north facade is glazed at gallery level. A single band of
      // floor-to-ceiling glass across the two lower floors hid the stair.
      walk(court, 0, 8.61, 33.98, 3.22);
      glazed(court, 0, 10.63, 33.61, 3.62, 13, 1, 0.64);
      for (const y of [14.92, 19.01])
        for (const [x, w] of [[-13.43, 3.54], [-7.69, 2.05], [0.38, 3.18], [10.93, 4.6]])
          light(court, x, y, 0.66, w, 3.24, Math.ceil(w / 1.56));
      for (const y of [12.83, 16.89, 20.77]) court.box(0, y, 0.58, 34, 0.42, 1.44, cream);
      // Glazed projecting corner in the upper west bay, wrapped in
      // narrow metal sill panels, as seen from the two dining floors.
      glazed(court, 10.83, 14.88, 11.67, 3.47, 5, 1, 3.85);
      for (const [x, sense] of [[45.89, -1], [57.56, 1]]) {
        const sideBay = F(x, 197.66, (sense * pi) / 2 - 0.0032);
        panel(sideBay, 0, 14.88, 0.032, 2.57, 3.39, 0);
        for (const s of [-1, 0, 1]) sideBay.box(s * 1.25, 14.88, 0.082, 0.091, 3.46, 0.13, steel);
      }
      for (const y of [12.91, 16.79]) court.box(10.83, y, 1.98, 11.97, 0.49, 4, '#b8b0a3');
      for (let i = 0; i < 10; i++) court.box(5.48 + i * 1.19, 13.27, 3.98, 1.17, 0.61, 0.09, '#a09a91');
      face(court, 10.83, 17.52, 11.82, 1.17, 3.84, 4, 4, 1);
      court.box(10.83, 18.15, 1.89, 11.91, 0.13, 3.99, '#765748');
      const side = F(45.46, 166.9, -pi / 2 - 0.0032);
      glazed(side, 0, 2.07, 54.1, 3.95, 17);
      for (const x of [-24.71, -16.41, -8.12, 0, 8.12, 16.41, 24.71])
        side.box(x, 2.13, 1.12, 0.46, 4.26, 0.49, metal);
    },
    685054788() {
      coveredStair();
      // Viewed from the Hongyan / Maizi intersection, the long silver
      // volume sits on the south and a charcoal hall faces east. The red
      // hall in the admissions photograph faces the *interior* crossing.
      const south = F(125.68, 135.22, -0.0061),
        east = F(167.19, 160.87, pi / 2 - 0.0061);
      const west = F(103.03, 163.68, -pi / 2 - 0.0061),
        north = F(124, 191.88, pi - 0.0061);
      const returnEast = F(157.82, 139.78, -0.0061),
        returnNorth = F(156.02, 181.96, pi - 0.0061);
      const alloy = '#b5b7b9',
        charcoal = '#39363a',
        pearl = '#d1d0cb',
        clay = '#b67c66';
      // Separate plate joints make the panel spacing independent of texture
      // sampling. The return and soffit are actual faces at oblique angles.
      function hall(f, x, w, lo, hi, d, tint, slots = 0) {
        const h = hi - lo,
          y = (lo + hi) / 2,
          cols = Math.ceil(w / 2.18),
          rows = Math.ceil(h / 1.57);
        const seam = tint === charcoal ? '#28262b' : tint === alloy || tint === pearl ? '#a6a6a5' : '#8e533e';
        f.box(x, y, (d - 0.02) / 2, w, h, d + 0.02, tint);
        for (let j = 1; j < rows; j++) f.box(x, lo + (j * h) / rows, d + 0.004, w, 0.029, 0.022, seam);
        for (let j = 1; j < cols; j++) f.box(x + w * (j / cols - 0.5), y, d + 0.004, 0.03, h, 0.021, seam);
        f.box(x, hi + 0.036, d / 2, w + 0.12, 0.085, d + 0.17, seam);
        f.box(x, lo - 0.075, d / 2, w + 0.05, 0.15, d + 0.07, '#d1cfc7');
        for (let i = 0; i < slots; i++) {
          // BUPT VI drawing 1040 and the two built photographs in §4.3
          // share a level head. The first slots have higher sills.
          const pitch = tint === alloy ? 2.26 : 1.58;
          const inset = Math.max(0, (w - (slots - 1) * pitch) / 2 - 0.62);
          const pos = x + (i - (slots - 1) / 2) * pitch + (tint === alloy ? 0 : Math.min(inset, 1.21));
          const top = hi - (tint === alloy ? 2.19 : 2.81);
          const height = Math.min(6.72, 2.92 + (tint === clay ? Math.max(0, i - 1) : i) * 0.97),
            cy = top - height / 2;
          const gap = tint === clay ? 0.28 : 0.42;
          f.box(pos, cy, d + 0.04, gap + 0.14, height, 0.12, '#2d343a');
          panel(f, pos, cy, d + 0.109, gap, height - 0.15, 13);
          for (const side of [-1, 1])
            f.box(pos + side * (gap / 2 + 0.081), cy, d + 0.15, 0.084, height + 0.1, 0.33, tint);
          f.box(pos, top - height, d + 0.14, gap + 0.22, 0.105, 0.34, tint);
        }
      }
      // The entrance portal is at local -9.58. Retain its full clear
      // opening. The hanging halls sit on a two-storey glazed base.
      glazed(south, 3.05, 4.24, 39.43, 8.39, 13, 2, 0.82);
      for (const h of [4.38, 8.52]) south.box(0, h, 0.68, 45.76, 0.28, 1.75, steel);
      hall(south, -15.27, 15.03, 8.74, 18.68, 2.39, charcoal);
      // The lettering sits on the left brick pier, below a pair of
      // horizontally separated lights. Keep clear of the portal at -9.58.
      face(south, -19.73, 4.27, 6.09, 8.54, 1.53, 4, 2, 3);
      face(west, 22.54, 4.27, 11.32, 8.54, 1.51, 4, 4, 3);
      south.box(-22.91, 4.26, 0.77, 1.27, 8.52, 1.55, brick);
      south.sign(-19.72, 7.41, 1.595, 5.87, 1.02, '学生活动中心', '#ede6da', 'rgba(0,0,0,0)');
      for (const x of [-19.87, -18.15]) light(south, x, 4.57, 1.64, 0.88, 2.44);
      // The west wall in the wide admissions photograph has three
      // pairs of narrow lights with a short transom and a low end slot.
      for (const x of [17.89, 19.27, 21.58, 22.96, 25.18, 26.56]) {
        light(west, x, 5.32, 1.64, 0.57, 2.02);
        west.box(x, 5.81, 1.73, 0.58, 0.068, 0.11, '#322a26');
      }
      light(west, 17.12, 1.61, 1.63, 0.67, 1.52);
      light(south, -20.21, 12.12, 2.49, 3.09, 0.73, 2);
      light(south, -12.92, 12.12, 2.49, 8.11, 0.73, 5);
      south.box(-23.86, 13.71, 1.21, 2.18, 9.94, 2.38, charcoal);
      south.box(-23.86, 8.66, 1.21, 2.18, 0.16, 2.38, cream);
      for (let i = 0; i < 9; i++) south.box(-23.38 + i * 1.76, 8.57, 1.97, 0.13, 0.047, 0.13, steel);
      hall(south, 6.98, 29.15, 8.8, 20.29, 3.32, alloy, 9);
      // Carry the silver cladding around the jog; otherwise the stock
      // window strip on the end of the old footprint shows through.
      const silverReturn = F(147.17, 135.12, pi / 2 - 0.0061);
      hall(silverReturn, 0.67, 8.02, 8.8, 20.29, 1.41, alloy);
      hall(south, 22.05, 1.08, 8.8, 20.29, 3.32, alloy);
      face(silverReturn, 1.32, 4.14, 6.92, 8.28, 1.24, 4, 2, 2);
      // Stagger the south-east return above a lower brick plinth.
      hall(returnEast, 1.28, 21.14, 8.41, 19.16, 2.36, charcoal);
      hall(east, -8.97, 29.02, 8.41, 19.16, 2.57, charcoal);
      // The dark volume ends at a slim glass joint. Its two ribbon
      // slots and the asymmetric pale wing can be seen in the built
      // street views. Do not extend the black cladding to the corner.
      for (const [x, w] of [[-16.77, 4.64], [-6.39, 9.13]]) {
        east.box(x, 10.97, 2.609, w, 0.54, 0.11, '#1e2529');
        panel(east, x, 10.97, 2.67, w - 0.2, 0.37, 13, Math.ceil(w / 2));
        east.box(x, 10.65, 2.68, w + 0.12, 0.09, 0.2, '#32353a');
      }
      glazed(east, 6.48, 10.24, 1.96, 15.71, 2, 4, 1.15);
      hall(east, 14.23, 13.65, 3.71, 18.05, 1.83, pearl);
      hall(F(158.96, 168.22, -0.0061), 0, 16.44, 3.71, 18.05, 0.96, pearl);
      for (const y of [7.16, 13.37]) {
        for (const [x, off, w, h] of [
          [9.14, 0.52, 1.13, 0.47], [9.93, -0.72, 2.61, 0.45],
          [11.28, 0.38, 0.85, 0.94], [13.56, 0.38, 0.85, 0.94],
          [13.66, -0.72, 1.45, 0.45], [15.48, 0, 0.42, 1.93],
          [18.55, -0.72, 1.47, 0.45], [19.63, 0, 0.43, 1.93],
        ]) {
          east.box(x, y + off, 1.86, w + 0.11, h + 0.1, 0.136, steel);
          panel(east, x, y + off, 1.935, w, h, 13);
        }
      }
      for (const [f, x, w] of [
        [returnEast, 0.81, 20.17],
        [east, -12.51, 17.18],
      ]) {
        face(f, x, 4.23, w, 8.37, 1.67, 4, Math.ceil(w / 3.4), 3);
        f.box(x, 8.36, 0.91, w + 0.12, 0.18, 1.96, '#714b3f');
      }
      // The opposite end is a red return with staggered horizontal
      // lights above a recessed ground floor (VI 1076, 1040).
      for (const [x, h, width] of [
        [-6.8, 5.15, 3.61],
        [-3.0, 6.36, 1.98],
        [-0.97, 5.15, 4.93],
        [3.35, 5.15, 2.26],
        [6.17, 6.36, 2.82],
        [7.11, 5.15, 2.05],
      ])
        light(returnEast, x, h, 1.78, width, 0.51, Math.ceil(width / 1.83));
      glazed(returnEast, -0.34, 1.35, 16.98, 2.58, 7, 1, 1.76);
      returnEast.box(-0.34, 2.82, 1.76, 17.42, 0.19, 0.56, '#653a2d');
      for (const [x, h] of [
        [-18.53, 5.62],
        [-13.19, 4.31],
        [-8.71, 5.62],
      ])
        light(east, x, h, 1.82, 3.53, 0.54, 2);
      glazed(east, 8.71, 4.22, 24.91, 8.17, 9, 2, 1.06);
      hall(returnNorth, 0, 22.48, 8.4, 18.05, 1.8, pearl);
      glazed(returnNorth, 0, 4.05, 22.48, 7.96, 8, 2, 0.7);
      // Align the western wall with the return in inner_street.js.
      // Keep both ends on a single plane above the shopfront glazing.
      const copperWest = F(103.03, 172.175, -pi / 2);
      hall(copperWest, 0, 11.51, 8.93, 20.39, 2.03, clay);
      copperWest.box(0, 20.44, 1.01, 11.55, 0.1, 2.08, '#795447');
      hall(west, 15.29, 25.78, 8.73, 18.61, 2.24, charcoal);
      for (const [x, w] of [
        [5.43, 4.3],
        [11.62, 4.7],
        [22.38, 8.78],
      ])
        light(west, x, 12.17, 2.33, w, 0.67, Math.ceil(w / 2));
      glazed(west, 7.05, 4.39, 19.69, 8.6, 8, 2, 0.73);
      // Clear opening onto the upper footbridge. The westward top
      // landing ends in the glazed joint between copper and graphite.
      glazed(west, -0.23, 13.4, 5.03, 9.14, 4, 2, 0.86);
      glazed(west, -1.17, 10.67, 2.82, 3.46, 2, 1, 0.98);
      west.box(-1.17, 8.82, 0.66, 2.93, 0.19, 1.17, steel);
      for (const x of [-1.31, -1.03])
        west.box(x, 10.15, 1.15, 0.044, 0.71, 0.052, silver);
      // Wrap the north-west hall around its glazed corner and visually
      // connect the two raised bridge doors with the lower shopfronts.
      hall(north, -1.26, 13.03, 8.85, 20.38, 1.96, clay, 7);
      // Projecting two-storey glass bay facing the office across the
      // bridge. Return the glazing along both exposed flanks.
      glazed(north, -8.24, 14.37, 4.12, 8.95, 2, 2, 3.51);
      for (const [u, dir] of [
        [130.18, -1],
        [134.3, 1],
      ]) {
        const jamb = F(u, 194.58, (dir * pi) / 2 - 0.0061);
        panel(jamb, 0, 14.37, 0.034, 1.53, 8.95, 1, 1, 2);
      }
      for (const y of [9.87, 14.34, 18.87]) north.box(-8.24, y, 2.83, 4.34, 0.16, 1.83, steel);
      hall(north, -16.95, 7.92, 8.83, 18.18, 1.42, charcoal);
      glazed(north, -7.97, 4.38, 25.79, 8.61, 10, 2, 0.74);
      for (const [f, w, x] of [
        [F(103.03, 156.33, -pi / 2 - 0.0061), 41.96, 1.03],
        [F(131.82, 191.88, pi - 0.0061), 25.92, 0.62],
      ]) {
        f.box(0, 8.69, 0.65, w, 0.26, 1.42, cream);
        f.box(0, 4.46, 0.61, w, 0.27, 1.37, '#53626b');
        glazed(f, x, 6.4, 4.79, 3.61, 2, 1, 0.94);
        for (const s of [-1, 1]) f.box(x + s * 1.08, 5.93, 1.09, 0.063, 0.89, 0.057, cream);
      }
      // The brick circulation shaft in photo 7_32 rises beside the
      // north bridge. A recessed, dark hinge separates it from the copper
      // cladding. The shaft face must not intrude on the deck.
      const stairCore = F(141.32, 192.06, pi - 0.0061);
      face(stairCore, 0, 10.31, 5.18, 20.62, 2.34, 4, 2, 6);
      stairCore.box(0, 20.76, -2.38, 5.42, 0.29, 9.61, '#9d8674');
      stairCore.box(0, 19.36, -3.65, 5.13, 2.65, 7.4, brick);
      glazed(stairCore, 3.52, 10.28, 1.83, 19.99, 1, 5, 2.03);
      for (const y of [4.58, 8.78]) {
        stairCore.box(0, y, 3.06, 5.71, 0.24, 1.51, '#b3a998');
        stairCore.box(0, y - 0.15, 3.77, 5.84, 0.11, 0.18, steel);
      }
      // The narrow north return between the two roof plates is stepped.
      const elbow = F(144.76, 186.85, pi / 2 - 0.0061);
      hall(elbow, 0, 9.71, 8.85, 18.15, 1.27, charcoal);
      glazed(elbow, 0, 4.37, 9.68, 8.47, 4, 2, 0.66);
    },
  };

  // The published perspective rounds the outside lip at the forecourt
  // and returns it through the gap between the two roofs. Re-use the
  // same outline and depth as roofscape.js to keep the roof watertight.
  function roundEave() {
    const lip = towers.find((m) => m.name === '综合体育馆 · 白色连檐');
    const original = lip?.geometry,
      params = original?.parameters;
    if (!params?.shapes?.getPoints) return;
    const loop = params.shapes.getPoints();
    if (loop[loop.length - 1].equals(loop[0])) loop.pop();
    const start = loop[0].clone().lerp(loop[1], 0.5);
    const curve = new T.Shape();
    curve.moveTo(start.x, start.y);
    for (let j = 1; j <= loop.length; j++) {
      const p = loop[j % loop.length];
      const toward = (q) => {
        const distance = p.distanceTo(q);
        return p.clone().lerp(q, Math.min(0.46, (p.y < 220 ? 4.7 : 2.1) / distance));
      };
      const a = toward(loop[j - 1]),
        b = toward(loop[(j + 1) % loop.length]);
      curve.lineTo(a.x, a.y);
      curve.quadraticCurveTo(p.x, p.y, b.x, b.y);
    }
    curve.closePath();
    lip.geometry = new T.ExtrudeGeometry(curve, { ...params.options, curveSegments: 5 });
    original.dispose();
  }
  function sports(b) {
    if (b.id !== 'arena') {
      const west = b.id === 'arena_west',
        f = F(west ? -366.5 : -295.5, 344);
      entry(f, west ? 7 : -9, 8.5, 2.8, west ? cream : steel, 4);
      for (let i = 0; i < 4; i++) {
        const x = (west ? -19.4 : 5.25) + 5 * i;
        face(f, x, 6.8, 4.72, 8.74, 0.89, west ? 4 : 8, 2, 3);
        glazed(f, x, 7.2, 1.84, 6.68, 1, 2, 1.02);
      }
      // Return the pair of glazing strips below the white slab edges.
      const run = west ? 49 : 55;
      for (const y of [5.97, 10.11]) {
        const x = west ? 10.36 : -13.14;
        light(f, x, y, 1.09, run * 0.46, 2.75, Math.round(run / 4));
        f.box(x, y + 1.41, 1.41, run * 0.47, 0.16, 0.94, '#94958e');
      }
      // Southwest planning view: the two parallel bands turn onto the
      // short ends and the north elevations. Leave their lower bays dark.
      const u = west ? -366.5 : -295.5, v = west ? 355 : 353.5;
      const half = west ? 11 : 9.5;
      for (const [skin, width] of [
        [F(u, v + half, pi), run],
        [F(u - run / 2, v, -pi / 2), half * 2],
        [F(u + run / 2, v, pi / 2), half * 2],
      ]) {
        for (const h of [5.97, 9.97]) {
          light(skin, 0, h, 0.91, width - 1.12, 2.85, Math.round(width / 2.22));
          skin.box(0, h + 1.9, 0.39, width + 1.97, 0.59, 1.85, '#dad8cf');
          skin.box(0, h + 1.54, 1.26, width + 1.86, 0.11, 0.19, steel);
        }
      }
      return;
    }
    roundEave();
    const main = F(-363.5, 199);
    // The competition hall has a deep continuous podium, with glass
    // set back behind bronze fins. The brick end is wider on the west.
    glazed(main, 0, 2.06, 62.43, 3.87, 21, 1, 1.14);
    main.box(0, 4.33, 1.36, 64.97, 0.52, 3.52, '#c5c2ba');
    main.box(0, 4.59, 2.97, 64.95, 0.17, 0.48, '#e4e2dc');
    face(main, -21.26, 11.83, 22.53, 14.53, 1.21, 5, 7, 5);
    face(main, 30.08, 11.83, 4.91, 14.53, 1.21, 5, 2, 5);
    glazed(main, 8.74, 11.87, 37.58, 14.29, 15, 3, 1.08);
    for (let j = 0; j < 39; j++) {
      const x = -10.04 + j * 0.99;
      main.box(x, 11.89, 1.66, 0.21, 14.24, 1.11, '#87513e', 0.12);
      main.box(x - 0.03, 11.89, 2.24, 0.25, 14.24, 0.063, '#a06c50', 0.12);
    }
    for (const x of [-28, -21, -14, -7, 0, 7, 14, 21, 28])
      main.box(x, 2.02, 2.31, 0.51, 4.04, 0.57, '#aca697');
    for (const h of [5.32, 17.84]) main.box(8.74, h, 1.61, 37.99, 0.17, 1.18, '#6d4840');
    // The procession begins in the recessed space between the two halls.
    const passage = F(-318, 217);
    // The procession arrives at the 4.58 m podium, not under the stair.
    for (const x of [-3.57, -1.79, 0, 1.79, 3.57]) passage.box(x, 6.12, 1.46, 0.117, 3.08, 0.22, steel);
    passage.box(0, 7.64, 1.61, 7.51, 0.19, 0.42, cream);
    passage.box(0, 8.17, 2.14, 8.4, 0.35, 2.26, cream);
    glazed(passage, 0, 11.84, 9.87, 14.34, 4, 4, 1.28);
    for (const [u, v, yaw, w] of [
      [-327, 208, Math.atan2(18, 8), 19.68],
      [-308.5, 211, Math.atan2(-12, 9), 15],
    ]) {
      const f = F(u, v, yaw);
      glazed(f, 0, 2.12, w, 4.17, 6, 1, 1.07);
      f.box(0, 4.44, 1.08, w + 0.56, 0.49, 2.55, cream);
    }
    // The podium turns inward at the central notch. Close the gap
    // between the raised entrance and the glazed return of each hall.
    const apron = F(-318.1, 199.03);
    for (const side of [-1, 1]) {
      const x = side * 4.81;
      apron.box(x, 4.38, -13.87, 0.84, 0.4, 7.51, '#b8b2a4');
      for (let j = 0; j <= 5; j++)
        apron.box(x, 5.09, -10.34 - j * 1.37, 0.07, 1.06, 0.08, steel);
      for (const h of [4.83, 5.21, 5.61]) apron.box(x, h, -13.75, 0.071, 0.07, 6.96, steel);
      rod(apron, [side * 5.36, 5.54, 0.23], [side * 5.36, 1.09, 10.91], 0.069);
    }
    const east = F(-286.61, 205);
    // A projecting terrace and side stairs share the central podium.
    // The earlier 21 m-wide frontal staircase obscured this terrace.
    glazed(east, 0, 11.79, 33.18, 14.41, 12, 3, 1.06);
    for (const y of [5.12, 8.94, 13.29, 17.68]) east.box(0, y, 1.17, 35.11, 0.68, 1.73, '#704638');
    for (let j = -14; j <= 14; j++) east.box(j * 1.19, 11.84, 1.47, 0.19, 14.46, 0.89, '#995c41');
    east.box(-2.28, 2.13, 6.36, 30.64, 4.26, 12.74, '#9d9890');
    east.box(-2.28, 4.42, 6.36, 31.11, 0.32, 13.24, '#d0cdc3');
    glazed(east, -2.27, 2.09, 29.37, 3.84, 12, 1, 12.77);
    for (const x of [-12.71, 6.39]) {
      east.box(x, 4.83, 8.15, 4.47, 0.5, 4.65, '#bdb9af');
      east.box(x, 5.13, 8.15, 4.22, 0.21, 4.44, '#717842');
    }
    for (let j = 0; j <= 16; j++) east.box(-17.64 + 1.93 * j, 5.12, 12.61, 0.071, 1.09, 0.071, steel);
    for (const y of [4.84, 5.19, 5.64]) east.box(-2.19, y, 12.61, 30.95, 0.063, 0.083, steel);
    for (let k = 0; k < 26; k++) {
      const h = (4.58 * (26 - k)) / 26;
      east.box(15.44, h / 2, 3.68 + k * 0.35, 4.49, h, 0.36, '#bdb9b1');
      for (const x of [13.28, 17.6])
        if (k % 5 === 0) east.box(x, h + 0.51, 3.68 + k * 0.35, 0.073, 1.08, 0.077, steel);
    }
    east.box(15.44, 2.29, 1.78, 4.49, 4.58, 3.6, '#bdb9b1');
    for (const x of [13.28, 17.6]) rod(east, [x, 5.6, 3.68], [x, 1.03, 12.78], 0.072);
  }
  // Named perspectives and phase-three aerial published by BUPT /
  // Future Science City on 2025-12-23 (see shahe_service_survey.md).
  // Preserve the unfinished steelwork where the future facade is unknown.
  function dormBands(b, f, north) {
    const side = F(18, north ? 550 : 484.5, pi / 2);
    const clay = '#ac5640',
      white = '#d8d6d1';
    const height = b.h;
    // On the east ends a red stair core separates the corner windows
    // from a vertical glazed strip. The south wing is less complete.
    face(side, 0, height / 2, 12.36, height, 1.34, 7, 4, height / 4, clay);
    panel(side, north ? -3.26 : 3.26, height / 2, 1.41, 3.12, height - 0.31, 1, 1, height / 4);
    const court = north ? f : F(-34.5, 497, pi);
    const left = north ? -43.5 : -43.68,
      right = north ? 31.15 : 44.13;
    const span = right - left,
      middle = (left + right) / 2;
    const split = north ? -6.8 : -10.8;
    for (let j = 1; j < height / 4; j++) {
      const y = j * 4 + 0.67;
      if (north) {
        panel(side, 2.42, y + 1.14, 1.43, 5.44, 2.13, 1);
        side.box(2.44, y, 1.59, 5.74, 0.11, 0.83, '#864330');
      }
      // The white fascia changes level across its span, continuing
      // round the short return visible from the common courtyard.
      const shift = j % 3 === 0 ? 0.47 : 0;
      const front = north ? 2.13 : 1.41;
      if (!north) panel(court, middle, y + 1.49, 1.32, span, 3.66, 1, 16);
      else panel(court, 12.79, y + 1.49, 1.09, 36.72, 3.66, 1, 7);
      for (const [a, c, delta] of [
        [left, split, 0],
        [split, right, shift],
      ])
        court.box((a + c) / 2, y + delta, front - 0.26, c - a + 0.03, 1.19, 0.91, white);
      side.box(north ? -9.17 : 9.47, y + shift, 1.01, north ? 6.09 : 6.63, 1.19, 1.62, white);
    }
    // The outer stair core rises through the roof edge. Glazing
    // returns along the end behind the white balcony lips.
    for (let j = 1; j < height / 4; j++) {
      const level = 4 * j + 2.07;
      panel(side, north ? -9.16 : 9.47, level, 1.13, 5.89, 2.63, 1, 3);
      for (const dx of [-1.05, 1.05])
        side.box((north ? -9.16 : 9.47) + dx, level, 1.23, 0.085, 2.66, 0.17, steel);
    }
    side.box(0, height + 0.67, -2.79, 12.4, 1.38, 8.23, clay);
    side.box(0, height + 1.39, -2.77, 12.61, 0.15, 8.51, '#b8b1a8');
    court.box(middle, height - 0.32, 1.31, span, 0.85, 1.47, white);
    court.box(middle, 3.86, 1.74, span + 0.48, 0.52, 2.07, clay);
    for (let j = 0; j <= 11; j++) {
      const x = left + (j * span) / 11;
      if (north && (Math.abs(x) < 4 || Math.abs(x - 17.5) < 2.2)) continue;
      court.box(x, 1.83, 2.17, 0.69, 3.66, 1.17, clay);
    }
  }
  // Phase-three southern aerial + Research A street perspective. The
  // upper frame spans the centreline. The road at u=188 continues
  // underneath, without using the bridge as a delivery edge. Keep the
  // structure legible as a proposal, not an enclosed, occupied floor.
  function researchSpan(b) {
    const a = 177, c = 188 + (188 - a) * 0.85;
    const span = c - a;
    const v = 491 - 0.00276 * (188 - a) ** 2;
    const f = F((a + c) / 2, v);
    const slab = b.h / 7, soffit = 4 * slab;
    for (const k of [4, 5, 6, 7]) {
      f.box(0, k * slab - 0.24, -11, span + 0.15, 0.48, 21.9, '#88837d');
      f.box(0, k * slab - 0.23, 0.85, span + 0.16, 0.67, 2.17, k === 4 || k === 7 ? '#ac563d' : steel);
      f.box(0, k * slab - 0.21, -21.87, span + 0.13, 0.49, 0.61, '#97513f');
    }
    // Keep a perforated soffit. Gaps between the fins and uncovered
    // girders remain visible looking up the axis from either approach.
    for (let i = 0; i < 25; i++) {
      const x = ((i + 0.5) / 25 - 0.5) * span;
      f.box(x, soffit - 0.57, -9.98, 0.19, 0.21, 23.15, '#a1806c');
    }
    for (let i = 0; i <= 7; i++) {
      const x = (i / 7 - 0.5) * span;
      for (const d of [-21.7, -0.15]) {
        f.box(x, (b.h + soffit) / 2, d, 0.38, b.h - soffit, 0.49, '#786057');
      }
      f.box(x, (b.h + soffit) / 2, 1.32, 0.53, b.h - soffit, 1.57, '#a9543d');
    }
    for (const side of [-1, 1]) {
      f.box(side * (span / 2 + 0.11), (soffit + b.h) / 2, -10.4, 0.5, b.h - soffit, 22.67, '#a25b46');
    }
    // Narrow strips visible on both roofs, split at the centre and
    // aligned to the chord of each arc, not a single flat rectangle.
    for (const [left, right] of [[110, 172], [202, 255]]) {
      for (let j = 0; j < 3; j++) {
        const u = left + (j + 0.5) * (right - left) / 3;
        const r = u < 188 ? 1 : 0.85;
        const offset = (188 - u) / r;
        const yaw = Math.atan(0.00552 * offset / r);
        ridge(u, 502 - 0.00276 * offset ** 2, yaw, b.h, (right - left) / 3 - 1.14, 11.8, 4);
      }
    }
  }
  function arc(b) {
    if (b.id === 'research_arc_w') researchSpan(b);
    for (let i = 0; i < b.pts.length; i++) {
      const [x, y] = b.pts[i],
        [u, v] = b.pts[(i + 1) % b.pts.length];
      const p = (x + u) / 2,
        q = (y + v) / 2;
      const axial = p * Math.cos(0.33) + q * Math.sin(0.33),
        a = (u - x) * Math.cos(0.33) + (v - y) * Math.sin(0.33);
      if (a < 4 || a > 14 || Math.abs(188 - axial) < 12 || Math.abs(188 - axial) > 72) continue;
      const f = frame(p, q, Math.atan2(v - y, u - x)),
        w = Math.hypot(x - u, y - v);
      for (const h of [17.49, 21.36, 25.21]) {
        const west = b.id === 'research_arc_w';
        face(f, 0, h, w - 0.08, 3.55, 0.76, west ? 1 : 10, 3, 1, steel);
        f.box(0, h + 1.78, 0.48, w + 0.22, 0.24, 1.56, silver);
        f.box(-w * 0.47, h, 1, 0.28, 3.61, 0.64, steel);
        if (!west) rod(f, [-w * 0.44, h - 1.71, 1.02], [w * 0.44, h + 1.71, 1.02], 0.095);
      }
      for (const h of [11.52, 15.4]) {
        f.box(0, h, 2.1, w + 0.34, 0.36, 4.54, '#8c8c85');
        f.box(0, h - 0.1, 4.27, w + 0.3, 0.7, 0.21, steel);
      }
      if (b.id === 'research_arc_w') glazed(f, 0, 13.48, w, 3.64, 3, 1, 4.03);
      for (const x of [-0.32, 0.32]) {
        f.box(x * w, 13.4, 4.15, 0.23, 4.03, 0.32, steel);
        rod(f, [x * w, 11.3, 4.12], [x * w, 7.76, 4.83]);
      }
      f.box(0, 7.44, 2.64, w + 0.32, 0.36, 5.64, '#acb4b4');
      f.box(0, 7.37, 5.37, w + 0.37, 0.49, 0.22, steel);
      if (b.id === 'research_arc_e') rod(f, [-w * 0.48, 11.7, 4.1], [w * 0.47, 15.24, 4.1], 0.13);
      // Red vertical brick blades and a pale inset spandrel are
      // characteristic of research A, not the computing-school module.
      if (b.id === 'research_arc_w' || axial < 235) {
        const shade = '#a75239';
        for (const x of [-1, 0, 1]) f.box((x * w) / 3, 21.21, 1.88, 0.66, 11.64, 1.03, shade);
        for (const y of [15.72, 26.82]) f.box(0, y, 1.72, w + 0.19, 0.65, 1.27, shade);
        f.box(0, 21.21, 1.01, w + 0.12, 0.7, 0.51, '#d5caba');
        for (const x of [-0.33, 0, 0.33]) f.box(w * x, 11.48, 4.53, 0.65, 7.87, 0.71, shade);
        for (const y of [7.74, 15.36]) f.box(0, y, 4.48, w + 0.23, 0.39, 0.93, shade);
        if (b.id === 'research_arc_w') {
          panel(f, 0, 9.44, 3.91, w, 3.58, 1, 3);
          for (let j = 0; j < 5; j++) f.box((j / 5 - 0.4) * w, 7.09, 2.54, 0.13, 0.17, 5.3, '#876853');
        }
      }
    }
  }
  // The two computer-school courts have DIFFERENT open sides. Start
  // at the courtyard-facing edge, avoiding the temporary outer hoists.
  // The grey banded frames sit above a glazed, lower link in the
  // published view. Do not cover either court with a bounding box.
  function computing(b) {
    const north = b.id === 'cs_north';
    const f = north ? F(386, 417) : F(406.5, 325, pi);
    const pitch = b.h / 7, w = north ? 37.95 : 36.94;
    for (let i = 0; i < 4; i++) {
      const y = (i + 2.44) * pitch;
      panel(f, 0, y, 0.94, w, pitch, 1, 12);
      f.box(0, y - 1.51, 0.97, w, 1.22, 0.22, '#424448');
    }
    for (let i = 0; i <= 12; i++) {
      const x = (i / 12 - 0.5) * w;
      f.box(x, 4 * pitch, 1.29, i % 4 === 0 ? 0.56 : 0.39, 4 * pitch, 1.17, '#d4d0c4');
      if (i % 4 === 0) f.box(x, 6.47 * pitch, 1.29, 0.58, pitch, 1.17, '#d4d0c4');
    }
    for (let j = 0; j < 40; j++)
      f.box((j / 40 - 0.49) * w, b.h - 0.41, -3.71, 0.119, 0.32, 10.89, silver);
    for (const h of [pitch, 2 * pitch, 6 * pitch, b.h])
      f.box(0, h - 0.19, 1.13, w + 0.48, 0.46, 1.96, '#d7d5c9');
    glazed(f, 0, 1.49 * pitch, w - 0.32, pitch - 0.51, 16, 1, 1.04);
    for (let j = -4; j <= 4; j++)
      f.box(j * w / 9, pitch / 2, 1.23, 0.82, pitch, 1.67, '#9f5435');
    const x = north ? 357.5 : 435;
    ridge(x, north ? 396.5 : 345.5, pi / 2, b.h, north ? 63.8 : 58.3, 12.7, 5);
    ridge(north ? 395 : 401, north ? 427.18 : 315.31, 0, b.h, 49.7, 11.9, 5);
  }
  function site(b) {
    if (b.style === 'arena') {
      sports(b);
      return;
    }
    if (b.id.startsWith('research_arc')) {
      arc(b);
      return;
    }
    if (b.id.startsWith('cs_')) computing(b);
    const settings = {
      north_dorm_a: [-17, 538, 0, 17.5, 23],
      north_dorm_b: [-52, 472, 0, -15.4, 14],
      north_dining: [
        -38,
        Math.min(...b.pts.map(([x, y]) => y * Math.cos(0.33) - x * Math.sin(0.33))),
        0,
        0,
        20.1,
      ],
      research_west: [101, 535, 0, 33, 28],
      research_east: [248, 535, 0, -21, 24],
      automation_new: [388, 503, -pi / 4, -16, 10],
      cs_north: [386.5, 437, pi, 20.5, 16],
      cs_south: [407, 306, 0, -21, 15],
    };
    const data = settings[b.id];
    if (!data) return;
    const [u, v, yaw, offset, w] = data,
      f = F(u, v, yaw),
      dy = b.h / Math.round(b.h / 4.05);
    // Localised structural/infill work, avoiding the crane pads and roads.
    const research = b.id.startsWith('research_'),
      dorm = b.id.startsWith('north_dorm');
    const dining = b.id === 'north_dining';
    // Partially fitted bays retain different exposed structural stages.
    if (dining) {
      for (const s of [-1, 1]) {
        face(f, s * 21, 7.32, 14.17, 10.71, 0.91, 12, 4, 3, metal);
        for (const h of [6.82, 10.95]) light(f, s * 21, h, 1.1, 11.4, 2.96, 7);
        f.box(s * 21, 4.39, 1.14, 15.31, 0.42, 2.69, cream);
        face(f, s * 11.83, 8.29, 2.38, 8.98, 1.53, 9, 1, 3, steel);
      }
    } else if (dorm) {
      const north = b.id === 'north_dorm_a';
      dormBands(b, f, north);
      for (let j = 0; j < 9; j++) {
        const x = north ? -38 + j * 3.98 : 1 + j * 5.4;
        for (let k = 0; k < Math.min(Math.round(b.h / dy), (north ? 4 : 5) + (j % 3)); k++) {
          const h = (k + 0.5) * dy;
          face(f, x, h, north ? 3.89 : 5.33, dy - 0.13, 0.84, north ? 12 : 4, 1, 1, cream);
          // Dorm IV design brief pp. 100–101: enclosed balconies
          // and ground-level entrance halls. Only a sample of the bays
          // is fitted out, leaving the construction frame exposed.
          if (k > 0 && j % 3 === 0) {
            const width = north ? 3.56 : 4.72;
            f.box(x, h - 1.37, 1.42, width, 1.19, 1.32, north ? '#a5a19b' : '#985f49');
            f.box(x, h + 1.78, 1.42, width + 0.08, 0.32, 1.37, cream);
            panel(f, x, h + 0.42, 2.064, width - 0.12, 2.42, 13, 3);
            for (const s of [-1, 1]) {
              f.box(x + s * (width / 2 - 0.057), h + 0.42, 1.42, 0.138, 2.42, 1.36, cream);
              f.box(x + (s * width) / 6, h + 0.42, 2.1, 0.078, 2.42, 0.11, steel);
            }
            for (const dh of [-0.77, 0.94, 1.62]) f.box(x, h + dh, 2.1, width, 0.084, 0.14, steel);
          } else light(f, x, h + 0.12, 0.95, north ? 2.52 : 3.46, 2.45, north ? 2 : 3);
        }
      }
    } else if (research) {
      const west = b.id === 'research_west';
      // Higher, set-back north bars and lower outer shoulders are
      // legible separately in the aerial. Use open roof framing.
      const rear = F(west ? 128 : 241, 547);
      const run = west ? 79 : 66;
      for (const d of [-9.26, 9.26]) {
        for (const y of [b.h + 0.42, b.h + 3.21]) rear.box(0, y, d, run, 0.36, 0.57, '#bcb9b1');
        for (let j = 0; j <= 15; j++)
          rear.box(run * (j / 15 - 0.5), b.h + 1.61, d, 0.27, 3.24, 0.4, '#bdbab4');
      }
      for (let j = 0; j <= 15; j++)
        rear.box(run * (j / 15 - 0.5), b.h + 3.23, 0, 0.24, 0.35, 18.91, silver);
      for (let j = 0; j < 8; j++) {
        const x = west ? -50 + j * 5.38 : 17 + j * 5.47;
        for (let k = 1; k <= (west ? 6 : 4); k++) {
          face(f, x, (k + 0.5) * dy, 5.36, dy - 0.1, 0.92, west ? 1 : 15, 2, 1, steel);
          if (!west) light(f, x, (k + 0.5) * dy, 1.02, 4.36, 2.66, 3);
          f.box(x + 2.67, (k + 0.5) * dy, 0.96, 0.24, dy, 0.61, '#a89d88');
        }
      }
    } else {
      const diag = b.id === 'automation_new',
        left = b.id === 'cs_north';
      if (diag) {
        // Continue the upper ribbon over the two angled roofs. Leave
        // the returns as open frame, as construction progress is unknown.
        ridge(390, 517.5, -pi / 4, b.h, 43.1, 9.84, 4);
        for (const [end, width] of [[F(356.1, 524), 19.83], [F(409, 471.5, -pi / 2), 17.86]]) {
          for (const h of [dy * 2, dy * 6]) end.box(0, h, 1.06, width, 0.47, 1.38, '#dad8cc');
          for (let j = -3; j <= 3; j++) end.box(j * width / 6, 4 * dy, 1.12, 0.39, dy * 4, 0.81, '#cecac0');
        }
        // The north-east diagonal bar has closely spaced pale mullions
        // above a dark setback, visible in the overall phase-three view.
        panel(f, 14.24, 16.78, 1.27, 27.47, 18.37, 1, 9, 5);
        for (let j = 0; j <= 10; j++) f.box(0.49 + j * 2.75, 16.78, 1.52, 0.45, 18.82, 0.94, '#d2cfc7');
        for (const y of [7.44, 26.14]) f.box(14.24, y, 1.44, 28.19, 0.43, 1.14, '#d2cfc7');
      }
      for (let i = 0; i < 4; i++) {
        const x = diag ? 7 + i * 5.9 : left ? -30 + i * 6 : 7 + i * 6.4;
        for (let k = 1; k < (diag ? 7 : left ? 6 : 5); k++) {
          const h = (k + 0.5) * dy;
          face(f, x, h, 5.8, dy - 0.31, 0.83, diag ? 9 : left ? 1 : 12, 2, 1, steel);
          if (!diag && !left) light(f, x, h, 0.94, 4.35, 2.58, 3);
          if (diag || k > 3) rod(f, [x - 2.85, h - dy * 0.47, 1.12], [x + 2.85, h + dy * 0.47, 1.12], 0.12);
          f.box(x, h + dy * 0.47, 0.73, 6.2, 0.22, 1.5, metal);
        }
      }
    }
    // The development study shows frames with deep fins, horizontal
    // spandrels and a grate at the crown. Only clad the existing sample
    // bays; the illustration does not identify every finished elevation.
    if (research || b.id.startsWith('cs_')) {
      const west = b.id === 'research_west',
        cs = !research;
      const lo = cs ? 2 : 1,
        hi = cs ? 6 : west ? 7 : 5;
      // Stop the cladding on either side of the temporary hoist.
      const ranges = cs
        ? b.id === 'cs_south'
          ? [
              [-36.12, offset - 2.35],
              [offset + 2.35, -7.82],
            ]
          : [[-4.25, offset - 2.35]]
        : west
          ? [[-52.69, -9.65]]
          : [[14.31, 57.83]];
      for (const [start, end] of ranges) {
        const span = end - start,
          centre = start + span / 2;
        const bays = Math.round(span / 2.92);
        if (cs) {
          for (let k = lo; k < hi; k++) {
            panel(f, centre, (k + 0.48) * dy, 1.13, span, dy - 0.27, 1, bays);
            f.box(centre, (k + 0.16) * dy, 1.2, span, 0.81, 0.19, '#575458');
          }
        }
        for (let j = 0; j <= bays; j++) {
          const x = start + (span * j) / bays;
          const pier = j === 0 || j === bays;
          f.box(x, (dy * (lo + hi)) / 2, 1.45, pier ? 0.79 : 0.31, dy * (hi - lo), 0.91, '#c6c6c0');
          f.box(x, hi * dy - 0.31, 0.56, 0.24, 0.28, 2.92, '#a8acac');
          if (j < bays && !cs) f.box(x + span / bays / 2, hi * dy - 0.39, 0.56, 0.097, 0.21, 2.78, steel);
        }
        for (const h of [lo * dy, hi * dy]) f.box(centre, h, 1.36, span + 0.82, 0.54, 1.36, '#d6d3cb');
      }
    }
    const rows = Math.min(3, Math.round(b.h / 4.05) - 1);
    for (let j = 0; j < rows; j++) {
      if (dorm) panel(f, 0, b.h - dy * (j + 0.5), 0.65, w, dy, 10, Math.ceil(w / 4));
      else if (research || dining) glazed(f, 0, dy * (j + 1.5), w, dy - 0.36, Math.ceil(w / 4), 1, 0.67);
      else face(f, 0, dy * (j + 1.5), w, dy - 0.41, 0.65, j === 0 ? 4 : 10, Math.ceil(w / 3));
    }
    for (const s of [-1, 1]) f.box((s * w) / 2, b.h / 2, 0.51, 0.53, b.h, 0.64, research ? steel : cream);
    if (dining) {
      // Dark parallel roof strips and the horizontal edge around the
      // upper glazing follow the south aerial. Equipment use is unknown.
      // In the southern aerial five north-south ridges are east
      // of the broader west field, not a central east-west array.
      ridge(-32, 411.5, pi / 2, b.h, 19.14, 22.2, 5);
      ridge(-55.2, 411.5, pi / 2, b.h, 18.91, 12.2, 2);
      for (let j = 0; j < 45; j++) {
        const x = -27.63 + j * 1.26;
        f.box(x, 8.59, 1.78, 0.3, 7.67, 0.81, '#a25139');
      }
      f.box(0, 12.58, 1.61, 56.2, 0.45, 1.51, brick);
      for (const y of [4.32, 8.68, 12.85]) f.box(0, y, 1.19, 58.14, 0.44, 1.47, '#d7d4cb');
      for (const s of [-1, 1]) face(f, s * 29, 6.55, 2.76, 12.97, 1.25, 7, 1, 4, brick);
      entry(f, 0, 13, 3.53, steel, 3.76);
      // The public-area finish schedule allows granite, glass and
      // timber slats. Keep the latter recessed under the entrance only.
      for (const s of [-1, 1]) {
        glazed(f, s * 10.34, 1.96, 6.53, 3.72, 3, 1, 0.96);
        f.box(s * 10.34, 0.36, 1.11, 6.67, 0.72, 0.52, '#9d9d9a');
        f.box(s * 10.34, 0.72, 1.16, 6.77, 0.08, 0.59, '#c5c1b8');
        f.box(s * 6.71, 1.75, 1.68, 0.26, 3.5, 1.47, '#9a9893');
        for (let j = 0; j < 9; j++) f.box(s * 6.54, 1.83, 1.03 + j * 0.16, 0.094, 3.26, 0.084, '#9b7453');
      }
      return;
    }
    if (dorm) {
      // Each block has an illustrative unit entrance on the ground
      // floor, clear of temporary hoists and existing infill panels.
      const north = b.id === 'north_dorm_a';
      const cx = north ? 0.47 : -5.36,
        width = north ? 6.71 : 6.38;
      entry(f, cx, width, 2.73, steel, 3.59);
      for (const s of [-1, 1]) {
        const x = cx + s * (width / 2 + 0.24);
        f.box(x, 1.8, 1.4, 0.47, 3.6, 2.41, north ? '#aaa9a4' : '#995e46');
        f.box(x, 0.32, 2.59, 0.51, 0.64, 0.14, '#918c84');
      }
      f.box(cx, 3.37, 1.65, width, 0.082, 1.66, '#d5cfc5');
    }
    // Temporary lift mast, cage and narrow access bridge to a floor slab.
    const y = dy * (b.id === 'research_west' ? 3 : 2);
    for (const s of [-1, 1]) {
      f.box(offset + s * 0.53, b.h / 2, 1.41, 0.14, b.h, 0.14, rust);
      f.box(offset + s * 1.45, 1.9, 1.29, 0.24, 3.8, 2.57, steel);
    }
    for (let k = 0; k < b.h - 1; k += 1.45) {
      f.box(offset, k + 0.13, 1.41, 1.11, 0.1, 0.12, rust);
      rod(f, [offset - 0.53, k, 1.41], [offset + 0.53, k + 1.45, 1.41], 0.063);
    }
    f.box(offset, y + 1.2, 2.27, 3.11, 2.4, 1.42, '#bb7629');
    panel(f, offset, y + 1.17, 3, 2.84, 2.05, 11);
    f.box(offset, y - 0.11, 1.54, 3.31, 0.22, 3.08, steel);
    f.box(offset, 3.83, 1.44, 3.43, 0.26, 2.91, '#bb7629');
  }
  for (const b of model.buildings) {
    const start = boxes.length;
    [du, dv] = b.detailOffset || [0, 0];
    if (b.status === '在建') site(b);
    else if (built[b.id]) {
      built[b.id](b);
      campusRoof(b);
    } else continue;
    for (let i = start; i < boxes.length; i++) boxes[i][8] = b.name + ' · 建筑细部';
    if (!points.length) continue;
    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.Float32BufferAttribute(points, 3));
    geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
    geo.computeVertexNormals();
    const mesh = new T.Mesh(geo, shared);
    mesh.name = b.name + ' · 立面分区';
    towers.push(mesh);
    scene.add(mesh);
    points = [];
    uv = [];
  }
}
