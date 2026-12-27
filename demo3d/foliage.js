/**
 * Shahe streetside planting. All twig, leaf and bark textures are painted
 * locally. Each tree is one instance (trunk, boughs AND crown), with a shared
 * atlas and no camera-facing sprites. Map coordinates are east/north in metres.
 */
function plantCampus(T, scene, trees, rand, site = {}) {
  if (!trees.length) return () => {};
  // Do not couple the layout of other campus details to the leaf count.
  let seed = Math.floor(rand() * 4294967296);
  function uniform() {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  const between = (a, b) => a + (b - a) * uniform();
  const tau = Math.PI * 2;
  const { cos, sin, sqrt } = Math;
  const tile = 512,
    page = document.createElement('canvas');
  page.width = tile * 4;
  page.height = tile * 2;
  const pen = page.getContext('2d');
  const startTile = (n) => {
    pen.setTransform(1, 0, 0, 1, (n % 4) * tile, Math.floor(n / 4) * tile);
    pen.save();
    pen.beginPath();
    pen.rect(0, 0, tile, tile);
    pen.clip();
  };
  function stroke(x, y, u, v, width, color) {
    pen.beginPath();
    pen.moveTo(x, y);
    pen.lineTo(u, v);
    pen.lineWidth = width;
    pen.strokeStyle = color;
    pen.stroke();
  }
  // A leafy spray has a woody central rachis, lateral twigs and overlapping
  // bunches of leaves. Keep the lower half darker to suggest self-shadowing.
  function spray(n, needle, palette, stretch) {
    startTile(n);
    const colors = [];
    for (let i = 0; i <= 48; ++i) {
      const section = Math.min(1, Math.floor(i / 24)),
        f = i / 24 - section;
      const rgb = palette[section].map((v, j) => Math.round(v * (1 - f) + palette[section + 1][j] * f));
      colors.push('rgb(' + rgb.join(',') + ')');
    }
    const sample = (v) => colors[Math.min(48, Math.max(0, Math.floor(v * 48)))];
    const balls = [];
    pen.lineCap = 'round';
    for (let k = 0; k < 26; ++k) {
      const a = k * 2.39996;
      const r = sqrt((k + 0.5) / 26) * (1 + 0.105 * sin(3 * a + n * 2));
      const x = 256 + 157 * r * cos(a),
        y = 254 + 158 * r * sin(a);
      const baseX = 256 + between(-10, 10),
        baseY = 420 + between(-22, 22);
      const mx = (x + baseX) * 0.5 + between(-32, 32),
        my = (y + baseY) * 0.5;
      stroke(baseX, baseY, mx, my, between(2, 4), '#564736');
      stroke(mx, my, x, y, between(1, 3), '#65573e');
      const bunch = between(37, 61);
      for (let t = 0; t < 6; t++) {
        const angle = t * 2.39 + a,
          d = bunch * sqrt((t + 0.5) / 6);
        const cx = x + cos(angle) * d,
          cy = y + sin(angle) * d;
        stroke(x, y, cx, cy, 1.6, '#5f593f');
        const light = 0.27 + 0.39 * (1 - cy / tile) + 0.12 * sin(4 * a) + between(-0.13, 0.15);
        balls.push([cx, cy, between(17, 31), light, angle]);
      }
    }
    // Paint from the dimmest bunch to the brightest one.
    balls.sort((a, b) => a[3] - b[3]);
    for (const [cx, cy, r, lum, a] of balls) {
      pen.fillStyle = sample(lum - 0.26);
      pen.beginPath();
      pen.ellipse(cx, cy, r * 0.53, r * 0.42, a, 0, tau);
      pen.fill();
      for (let j = 0; j < 30; j++) {
        const theta = j * 2.4 + a;
        const dist = r * sqrt((j + 0.5) / 30),
          dx = cos(theta) * dist,
          dy = sin(theta) * dist;
        const col = sample(lum - (dy / r) * 0.17 + between(-0.22, 0.2));
        const s = between(3.3, 8.6) * stretch;
        pen.fillStyle = col;
        pen.beginPath();
        pen.ellipse(
          cx + dx,
          cy + dy,
          needle ? 1.65 : s * 0.51,
          needle ? 12 : s,
          theta + between(-0.6, 0.6),
          0,
          tau,
        );
        pen.fill();
        if (!needle && j % 7 === 0) {
          stroke(cx + dx - s * 0.27, cy + dy + 2, cx + dx + s * 0.35, cy + dy - 1, 0.86, sample(lum + 0.3));
        }
      }
    }
    // Soft sunlit shoulder and ambient occlusion at the branch attachment.
    pen.globalCompositeOperation = 'source-atop';
    const glaze = pen.createLinearGradient(105, 18, 254, 478);
    glaze.addColorStop(0, '#faefbd42');
    glaze.addColorStop(0.5, '#d3e59700');
    glaze.addColorStop(1, '#12292165');
    pen.fillStyle = glaze;
    pen.fillRect(0, 0, tile, tile);
    pen.restore();
  }
  spray(
    0,
    false,
    [
      [29, 57, 39],
      [86, 126, 59],
      [184, 192, 99],
    ],
    1.08,
  ); // honey locust
  spray(
    1,
    false,
    [
      [32, 65, 50],
      [72, 122, 76],
      [165, 191, 118],
    ],
    0.94,
  );
  spray(
    2,
    false,
    [
      [41, 64, 32],
      [121, 144, 59],
      [219, 199, 101],
    ],
    1.18,
  );
  spray(
    3,
    true,
    [
      [18, 48, 39],
      [53, 93, 66],
      [138, 169, 118],
    ],
    0.67,
  );
  spray(
    4,
    false,
    [
      [27, 54, 33],
      [74, 107, 51],
      [166, 185, 88],
    ],
    0.8,
  );
  // Two distinct trunk finishes share one page. Limewash is common on
  // Beijing street trees; keep it off the upper branches.
  function bark(n, white) {
    startTile(n);
    pen.fillStyle = '#76614d';
    pen.fillRect(0, 0, tile, tile);
    for (let i = 0; i < 4300; i++) {
      const x = uniform() * tile,
        y = uniform() * tile;
      stroke(
        x,
        y,
        x + between(-6, 6),
        y + between(3, 64),
        between(0.5, 5),
        uniform() > 0.47 ? '#41382c5a' : '#b2a28b47',
      );
    }
    if (white) {
      pen.fillStyle = 'rgba(173,168,149,.53)';
      pen.fillRect(0, 381, tile, tile - 381);
      for (let i = 0; i < 450; i++) {
        const x = uniform() * tile,
          y = between(378, 512);
        stroke(x, y, x + 2, y + between(5, 26), between(0.8, 3), '#695d5030');
      }
    }
    pen.restore();
  }
  bark(5, false);
  bark(6, true);
  // Clipped privet in the last atlas cell, assembled from the same shrub sprays.
  startTile(7);
  pen.fillStyle = '#405534';
  pen.fillRect(0, 0, tile, tile);
  for (let j = 0; j <= 5; j++)
    for (let i = 0; i <= 8; i++) {
      pen.drawImage(
        page,
        0,
        tile,
        tile,
        tile,
        i * 64 - 67 + 14 * sin(9 * i + j),
        j * 103 - 111 + 15 * cos(i + 3 * j),
        134,
        222,
      );
    }
  pen.restore();
  // Fill RGB independently of alpha so transparent texels cannot bleed black
  // into the tiny mip levels used in the overview.
  const pixels = pen.getImageData(0, 0, page.width, page.height).data;
  for (let k = 0; k < pixels.length; k += 4) {
    if (pixels[k + 3]) continue;
    pixels[k] = 78;
    pixels[k + 1] = 112;
    pixels[k + 2] = 55;
  }
  const tex = new T.DataTexture(pixels, page.width, page.height);
  tex.flipY = true;
  tex.magFilter = T.LinearFilter;
  tex.minFilter = T.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.needsUpdate = true;
  tex.colorSpace = T.SRGBColorSpace;
  tex.anisotropy = 2;
  const leaves = new T.MeshLambertMaterial({
    map: tex,
    vertexColors: true,
    alphaTest: 0.375,
    side: T.DoubleSide,
  });
  // A thin crown transmits skylight. Preserve the painted underside and
  // use the geometric normals to pick up directional light and tree shade.
  leaves.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <opaque_fragment>',
      'outgoingLight = outgoingLight*.78+diffuseColor.rgb*vec3(.269,.302,.23);\n#include <opaque_fragment>',
    );
  };
  const V = (x, y, z) => new T.Vector3(x, y, z);
  function makePlant(kind) {
    const pos = [],
      uv = [],
      color = [],
      index = [];
    function corner(p, id, u, v, l) {
      const i = pos.length / 3;
      pos.push(p.x, p.y, p.z);
      const s = id >= 5 ? 0.06 : 0.014;
      uv.push(((id % 4) + s + u * (1 - 2 * s)) / 4, 1 - (Math.floor(id / 4) + s + (1 - v) * (1 - 2 * s)) / 2);
      color.push(l, l, l);
      return i;
    }
    // The wider cards are bent and tilted. Their upper surfaces are also
    // visible from the aerial/orthographic cameras.
    function frond(center, az, tilt, w, h, t, l, curve = 0) {
      const u = V(cos(az), 0, sin(az)).multiplyScalar(w * 0.5);
      const v = V(-sin(az) * sin(tilt), cos(tilt), cos(az) * sin(tilt)).multiplyScalar(h * 0.5);
      const p = (x, y) => center.clone().addScaledVector(u, x).addScaledVector(v, y);
      const i = corner(p(-1, -1), t, 0, 0, l * 0.73);
      corner(p(1, -1), t, 1, 0, l * 0.83);
      corner(p(1, 1), t, 1, 1, l * 1.04);
      corner(p(-1, 1), t, 0, 1, l * 1.16);
      if (curve) {
        const raised = center
          .clone()
          .addScaledVector(V(-sin(az) * cos(tilt), -sin(tilt), cos(az) * cos(tilt)), curve);
        corner(raised, t, 0.5, 0.5, l * 1.06);
        for (let j = 0; j < 4; j++) index.push(i + j, i + ((j + 1) % 4), i + 4);
      } else index.push(i, i + 1, i + 2, i + 2, i + 3, i);
    }
    function limb(a, b, bottom, top, sides, tileId = 5) {
      const delta = b.clone().sub(a).normalize();
      const tangent = V(1, 0, 0).cross(delta).normalize();
      const side = tangent.clone().cross(delta);
      const first = pos.length / 3;
      for (let i = 0; i <= sides; ++i) {
        const an = (i * tau) / sides,
          normal = tangent.clone().multiplyScalar(cos(an)).addScaledVector(side, sin(an));
        const shade = 0.65 + 0.21 * cos(an) + 0.08 * sin(an * 2);
        corner(
          a.clone().addScaledVector(normal, bottom),
          tileId,
          i / sides,
          0,
          shade * (tileId === 6 ? 0.67 : 0.82),
        );
        corner(b.clone().addScaledVector(normal, top), tileId, i / sides, 1, shade * 0.85);
        const j = first + i * 2;
        if (i < sides) index.push(j, j + 1, j + 2, j + 1, j + 2, j + 3);
      }
    }
    if (kind === 6) {
      // Crown a clipped hedge with bevelled shoulders and irregular shoots.
      // Cross-section: lateral distance, height, light level.
      const profile = [
        [-0.48, 0.04, 0.26],
        [-0.54, 0.58, 0.64],
        [-0.43, 0.73, 0.93],
        [0.04, 0.76, 1.14],
        [0.42, 0.73, 1.04],
        [0.54, 0.58, 0.78],
        [0.48, 0.04, 0.34],
      ];
      for (const [z, y, l] of profile) {
        const i = corner(V(-0.5, y, z), 7, 0, y, l);
        corner(V(0.5, y, z), 7, 1, y, l);
        if (i) index.push(i - 2, i - 1, i, i - 1, i + 1, i);
      }
      for (const x of [-0.5, 0.5]) {
        const first = pos.length / 3;
        for (const [z, y, l] of profile) {
          const i = corner(V(x, y, z), 7, 0.5 + z * 0.64, y, l * 0.81);
          if (i >= first + 2) index.push(first, i - 1, i);
        }
      }
      for (const x of [-0.31, 0.02, 0.36]) frond(V(x, 0.74, 0.03), 0, -1.35, 0.41, 0.96, 4, 1.11);
    } else if (kind === 4) {
      for (let i = 0; i < 4; i++) {
        const a = i * 2.4;
        const c = V(0.64 * cos(a), between(0.21, 0.37), 0.63 * sin(a));
        frond(c, a, 0.3, 1.47, 1.01, 4, 0.94, 0.12);
        frond(c, a + 1.4, -0.26, 1.42, 1.05, 4, 0.92);
        frond(c.add(V(0, 0.19, 0)), a + 0.34, 0.92, 1.22, 0.95, 4, 1.28, -0.12);
      }
    } else {
      const needle = kind === 3,
        upright = kind === 1;
      const w = [0.397, 0.27, 0.386, 0.271][kind];
      const joint = V(0.009, 0.365, 0.004);
      limb(V(0, 0, 0), joint, 0.023, 0.014, 6, kind < 2 ? 6 : 5);
      limb(joint, V(-0.012, 0.81, 0), 0.014, 0.005, 4);
      if (needle) {
        // Offset the sprays in a spiral. Horizontal discs on the central
        // axis read as shelves when seen from the lake and the street.
        for (let i = 0; i < 26; ++i) {
          const t = i / 26,
            a = i * 2.39996 + 0.21 * sin(i * 17);
          const radius = w * (1 - 0.78 * t) * (0.88 + 0.12 * sin(i * 57));
          const reach = 0.59 * radius;
          const y = 0.31 + t * 0.62 + 0.02 * cos(i * 23);
          const x = cos(a) * reach,
            z = sin(a) * reach;
          if (i < 17) limb(V(0, y + 0.038, 0), V(x, y, z), 0.005, 0.001, 3);
          frond(
            V(x, y, z),
            a + 1.57,
            -0.63 + 0.32 * sin(i),
            1.47 * radius,
            0.15 + radius * 0.53,
            3,
            0.86 + 0.25 * t,
            0.033,
          );
          frond(
            V(x * 0.71, y + 0.03, z * 0.71),
            a + 0.28,
            0.14 * cos(i),
            1.36 * radius,
            0.18 + radius * 0.47,
            3,
            0.84 + 0.29 * t,
            -0.024,
          );
        }
        for (let j = 0; j < 3; j++) frond(V(0, 0.896, 0), j * 1.047, 0.2, 0.129, 0.218, 3, 1.09, 0.013);
      } else {
        for (let j = 0; j < 5; j++) {
          const a = j * 2.4 + 0.38,
            R = w * between(0.49, 0.63),
            x = cos(a) * R,
            z = sin(a) * R;
          const center = V(x, 0.52 + j * 0.053 + between(-0.043, 0.028), z);
          limb(
            V(joint.x, 0.322 + j * 0.052, joint.z),
            V(x * 0.89, center.y - 0.02, z * 0.89),
            0.009,
            0.003,
            3,
          );
          const d = between(0.86, 1.17) * w;
          // Offset two intersecting sprays around each of the five boughs.
          frond(
            center,
            a + Math.PI / 2,
            between(0.21, 0.61),
            1.29 * d,
            upright ? 0.46 : 0.361,
            kind,
            0.78 + 0.074 * j,
            -0.073,
          );
          frond(
            center.clone().add(V(-x * 0.38, 0.038, -z * 0.38)),
            a + 0.18,
            -0.42,
            d * 1.28,
            0.382,
            kind,
            0.73 + 0.082 * j,
            0.051,
          );
        }
        for (let j = 0; j < 3; j++) {
          frond(V(0, 0.712, 0), (j * Math.PI) / 3, 0.18, 1.48 * w, 0.566, kind, 1.04);
          const a = (j * tau) / 3;
          frond(
            V(0.23 * w * cos(a), 0.846, 0.23 * w * sin(a)),
            a,
            -0.94,
            1.17 * w,
            1.27 * w,
            kind,
            1.12,
            0.06,
          );
        }
      }
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
    g.setAttribute('color', new T.Float32BufferAttribute(color, 3));
    g.setIndex(index);
    g.computeVertexNormals();
    return g;
  }

  // Static, dappled canopy shadows. An alpha-blended, offset patch uses the
  // same sun orientation as the campus, with a smaller contact shadow.
  const shade = document.createElement('canvas');
  shade.width = shade.height = 256;
  const brush = shade.getContext('2d');
  for (let i = 0; i < 65; i++) {
    const a = 2.39996 * i,
      r = sqrt(i / 65) * 88 * (1 + 0.115 * cos(5 * a));
    brush.globalAlpha = 0.21 + uniform() * 0.25;
    brush.drawImage(page, 0, 0, tile, tile, 128 + r * cos(a) - 34, 128 + r * sin(a) - 34, 68, 68);
  }
  brush.strokeStyle = '#182727';
  brush.globalAlpha = 0.66;
  brush.lineWidth = 5;
  brush.beginPath();
  brush.moveTo(205, 174);
  brush.lineTo(128, 128);
  brush.stroke();
  brush.globalCompositeOperation = 'source-in';
  brush.globalAlpha = 1;
  brush.fillStyle = '#182727';
  brush.fillRect(0, 0, 256, 256);
  brush.globalCompositeOperation = 'source-over';
  const contact = brush.createRadialGradient(205, 174, 1, 205, 174, 46);
  contact.addColorStop(0, '#132218ff');
  contact.addColorStop(1, '#14221d00');
  brush.fillStyle = contact;
  brush.fillRect(0, 0, 256, 256);
  const shadowTex = new T.CanvasTexture(shade);
  shadowTex.colorSpace = T.SRGBColorSpace;
  const shadowMaterial = new T.MeshBasicMaterial({
    map: shadowTex,
    transparent: true,
    opacity: 0.395,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
  });
  const shadowGeometry = new T.PlaneGeometry(1, 1);
  shadowGeometry.rotateX(-Math.PI / 2);
  // Small ground shadows in the gaps below the hedge and clustered shrubs.
  const bed = document.createElement('canvas');
  bed.width = bed.height = 64;
  const ctx = bed.getContext('2d');
  const ao = ctx.createRadialGradient(32, 32, 5, 32, 32, 32);
  ao.addColorStop(0, '#12241aff');
  ao.addColorStop(0.54, '#182218ba');
  ao.addColorStop(1, '#1a271c00');
  ctx.fillStyle = ao;
  ctx.fillRect(0, 0, 64, 64);
  const bedMaterial = shadowMaterial.clone();
  bedMaterial.map = new T.CanvasTexture(bed);
  bedMaterial.map.colorSpace = T.SRGBColorSpace;
  bedMaterial.opacity = 0.47;
  const groups = Array.from({ length: 8 }, () => []);
  const east = cos(0.33),
    north = sin(0.33);
  function clear(x, y) {
    if (!site.pixels) return true;
    const i = Math.floor(site.size * 0.5 + x),
      j = Math.floor(site.size * 0.5 - y);
    if (i < 0 || j < 0 || i >= site.size || j >= site.size || site.pixels[(i + j * site.size) * 4] < 225)
      return false;
    // The mask covers paths, doors, footprints, courts and water. Also clear
    // the west gate, library stair apron, arcade and two freestanding clocks.
    const u = east * x + north * y,
      v = east * y - north * x;
    return (
      !(u > 143 && u < 168 && v > 66 && v < 96) &&
      !(u > 86 && u < 100 && v > 66 && v < 96) &&
      !(u < -432 && v > 91 && v < 141) &&
      !(u > 207 && u < 324 && v > 111 && v < 148) &&
      !(u > 294 && v < 193 && (u - 281) ** 2 + (v - 188) ** 2 < 71 ** 2) &&
      (u + 129) ** 2 + (v - 129) ** 2 > 6 ** 2 &&
      (u - 175) ** 2 + (v - 274) ** 2 > 6 ** 2
    );
  }
  function garden(x, y) {
    const u = east * x + north * y,
      v = east * y - north * x;
    return (
      (u > -400 && u < 42 && v > -244 && v < -78) ||
      (u > -115 && u < 45 && v > -90 && v < 291) ||
      (u > -446 && u < 402 && v > 87 && v < 123) ||
      (u - 281) ** 2 + (v - 188) ** 2 < 119 ** 2
    );
  }
  const widths = [];
  for (let i = 0; i < trees.length; ++i) {
    const [x, y, h] = trees[i];
    if (!clear(x, y)) {
      widths.push(0);
      continue;
    }
    const roll = uniform(),
      kind = trees[i][3] ?? (roll < 0.47 ? 0 : roll < 0.76 ? 1 : roll < 0.89 ? 2 : 3);
    const radius = kind === 1 || kind === 3 ? 0.304 : 0.435;
    let width = h * between(0.93, 1.22),
      light = between(0.82, 1.19);
    // Keep the large canopies inside the buffer next to the facades.
    if (
      width * radius > 3.3 &&
      (!clear(x + 2, y) || !clear(x - 2, y) || !clear(x, y + 2) || !clear(x, y - 2))
    )
      width = 3.3 / radius;
    widths.push(Math.max(width * radius, 1.9));
    groups[kind].push([i, x, 0, -y, width, h, width * between(0.86, 1.07), tau * uniform(), light]);
    // Sun is at (+87,+145,+52). Place the painted trunk base exactly on the tree.
    const spread = Math.max(widths[i] * 2.62, h * 1.16);
    groups[5].push([i, x - (spread * 77) / 256, 0.024, -y - (spread * 46) / 256, spread, 1, spread, 0, 1]);
  }
  // A second road may describe the same stretch of pavement in the dispatch
  // graph. Reserve the ground once, regardless of polyline direction.
  const reserved = new Set();
  const cell = (x, y) => Math.floor(x / 1.5) + Math.floor(y / 1.5) * 2048;
  for (const r of site.roads || []) {
    for (let k = 1; k < r.pts.length; k++) {
      const [x, y] = r.pts[k - 1],
        [ex, ey] = r.pts[k];
      const d = Math.hypot(ex - x, ey - y);
      if (d < 11 || !r.hedges) continue;
      const ux = (ex - x) / d,
        uy = (ey - y) / d,
        angle = Math.atan2(uy, ux);
      // One border along narrow paths. Use the same side for reversed graph edges.
      const sides =
        r.small || r.w < 6 ? [Math.abs(ux) > Math.abs(uy) ? Math.sign(ux) : Math.sign(uy)] : [-1, 1];
      for (const side of sides) {
        const off = (r.w * 0.5 + r.walk + 1.4) * side,
          height = between(0.8, 1.03);
        for (let n = 0, l = 4.3; l < d - 3.3; n++, l += 3) {
          if (n % 8 === 7) continue; // pedestrian openings between beds
          const cx = x + ux * l - uy * off,
            cy = y + uy * l + ux * off;
          if (!garden(cx, cy) || !clear(cx, cy) || reserved.has(cell(cx, cy))) continue;
          const free = (s, t) => clear(cx + ux * s - uy * t, cy + uy * s + ux * t);
          if (!free(1.56, 0.68) || !free(1.56, -0.68) || !free(-1.56, 0.68) || !free(-1.56, -0.68)) continue;
          for (const s of [-1, 0, 1])
            for (const t of [-0.6, 0.6]) reserved.add(cell(cx + ux * s - uy * t, cy + uy * s + ux * t));
          groups[6].push([-1, cx, 0, -cy, 3.02, height * between(0.98, 1.02), 1, angle, between(0.87, 1.02)]);
          groups[7].push([-1, cx - 0.16, 0.022, -cy - 0.1, 5.1, 1, 2.3, angle, 1]);
        }
      }
    }
  }
  // The library's south approach has planting against the lettered wall,
  // then a paved break for the lower door and the tall stair cheek.
  for (const [u,v,len,angle] of [[229.77,125.26,13,0],[251,125.26,22.58,0],[272.9,125.26,18.79,0],
      [220.58,148.85,24,Math.PI/2]]) {
    const n=Math.ceil(len/2.78);
    for(let i=0;i<n;i++) {
      const dx=((i+.5)/n-.5)*len;
      const x=(u+dx*cos(angle))*east-(v+dx*sin(angle))*north;
      const y=(u+dx*cos(angle))*north+(v+dx*sin(angle))*east;
      groups[6].push([-1,x,.042,-y,len/n+.03,.64+.062*sin(i+u),1.14,.33+angle,.91+.04*cos(u*i)]);
      groups[7].push([-1,x,.052,-y,len/n+1.74,1,2.42,.33+angle,1]);
    }
  }
  // Rounded groups at staggered heights in the open lawns and courtyards.
  // The lower density outside the residential and library zones keeps long views open.
  for (let i = 0; i < trees.length; i++) {
    const [x, y] = trees[i],
      landscaped = garden(x, y);
    if (!widths[i] || uniform() > (landscaped ? 0.36 : 0.13)) continue;
    const angle = tau * uniform(),
      n = landscaped ? 4 : 3;
    const base = between(0.79, 1.17);
    for (let j = 0; j < n; j++) {
      const a = angle + j * 0.84,
        r = between(1.49, 2.25);
      const cx = x + cos(a) * r,
        cy = y + sin(a) * r;
      if (reserved.has(cell(cx, cy)) || !clear(cx, cy)) continue;
      const w = base * between(0.88, 1.23);
      if (!clear(cx + w, cy) || !clear(cx - w, cy) || !clear(cx, cy + w) || !clear(cx, cy - w)) continue;
      reserved.add(cell(cx, cy));
      groups[4].push([i, cx, 0.014, -cy, w, w * between(0.62, 1.19), w, a, between(0.73, 1.13)]);
      groups[7].push([i, cx - 0.14, 0.022, -cy - 0.08, 3.84 * w, 1, 3.84 * w, a, 1]);
    }
  }
  // The bands in the plan cross the east forecourt, clear of the two
  // stair flights. Share the same tree instances and camera cutaway.
  trees = trees.slice();
  function courtTree(u, v, height, k, base = 0) {
    const x = u * east - v * north, y = u * north + v * east;
    const i = trees.length, w = height * (0.73 + 0.05 * cos(u));
    trees.push([x, y, height]);
    widths.push(w * 0.42);
    groups[k].push([i, x, base, -y, w, height, w * 1.09, u * 0.13, 0.92 + 0.09 * sin(v)]);
    groups[5].push([i, x - 0.32, 0.048, -y - 0.23, w * 1.45, 1, w * 1.45, 0, 1]);
  }
  // The lawn photo (VI 1081) has a clear sight line to the canteen.
  // Plant in broken clumps at the plinth and on either flank of the lawn.
  // Keep the terrace stairs, Xuezhi Road and cycle rack uncovered.
  for (const [u,v,h] of [[95,-181.3,5.8],[89.8,-176,3.9],[119.1,-171.36,3.56],
    [120.6,-162.49,3.01],[118.2,-140.74,3.62],[121.45,-133.7,4.3],
    [133.98,-136.18,5.26],[156,-199.65,6.9],[146.11,-121.24,5.81]]) {
    courtTree(u,v,h,0);
  }
  for (const [u,v,n] of [[117.8,-171.14,6],[120.26,-141.86,7],[90.37,-180.13,5],[133.3,-136.1,7]]) {
    for (let i=0;i<n;i++) {
      const a=u+.77*sin(i*1.663), b=v+i*.71, x=a*east-b*north, y=a*north+b*east;
      const size=1.13+.29*sin(13.73*i);
      groups[4].push([-1,x,.02,-y,size,.94*size,size*.96, i*2.47,.86+.12*cos(b)]);
      groups[7].push([-1,x,.037,-y,3.06*size,1,3.06*size,0,1]);
    }
  }
  // A street row with openings at the western approach and east plaza.
  const street = [224.1, 231.48, 243.3, 250.6, 258.1, 265.54, 272.71, 280.27];
  for (const [i, u] of street.entries()) {
    courtTree(u, 119.4, 5.32 + 0.8 * sin(i), i % 3 === 0 ? 2 : 0);
  }
  for (const r of [43.04, 52.24]) {
    for (const [a, b] of [[-52.3, -38.7], [-32.3, -20.7], [-13.3, -1.7]]) {
      for (let i = 0; i < 4; i++) {
        const t = (a + (i + 0.5) * (b - a) / 4) * Math.PI / 180;
        const u = 281 + r * cos(t), v = 188 + r * sin(t);
        const x = u * east - v * north, y = u * north + v * east;
        groups[6].push([-1, x, 0.302, -y, r * (b - a) * Math.PI / 720 + 0.08,
          0.5 + 0.16 * sin(u), 1.2, t + Math.PI / 2 + 0.33, 1]);
        if (i === 1 || (r > 45 && i === 3)) {
          courtTree(u, v, 7.6 + 1.95 * sin(u), i === 1 ? 0 : 2, 0.3);
        }
      }
    }
  }
  const tr = new T.Object3D(),
    color = new T.Color();
  const lookup = trees.map(() => []);
  for (let k = 0; k < groups.length; k++) {
    const data = groups[k];
    if (!data.length) continue;
    const shadePass = k === 5 || k === 7;
    const material = k === 7 ? bedMaterial : k === 5 ? shadowMaterial : leaves;
    const mesh = new T.InstancedMesh(shadePass ? shadowGeometry : makePlant(k), material, data.length);
    mesh.name =
      'Shahe · ' +
      [
        'street trees',
        'poplars',
        'golden foliage',
        'evergreens',
        'undergrowth',
        'canopy shade',
        'privet hedges',
        'planting bed shade',
      ][k];
    data.forEach(([id, x, y, z, sx, sy, sz, a, l], j) => {
      tr.position.set(x, y, z);
      tr.scale.set(sx, sy, sz);
      tr.rotation.y = a;
      tr.updateMatrix();
      mesh.setMatrixAt(j, tr.matrix);
      if (!shadePass) mesh.setColorAt(j, color.setRGB(l * between(0.93, 1.06), l, l * between(0.93, 1.09)));
      // Shadows stay on the ground during cutaway; they do not obstruct the view.
      if (!shadePass && id >= 0) lookup[id].push([mesh, j, y]);
    });
    mesh.computeBoundingSphere();
    scene.add(mesh);
  }
  const hidden = new Set();
  function toggle(i, off) {
    for (const [mesh, j, h] of lookup[i]) {
      mesh.instanceMatrix.array[16 * j + 13] = off ? -80 : h;
      mesh.instanceMatrix.needsUpdate = true;
    }
    if (off) hidden.add(i);
    else hidden.delete(i);
  }
  return function cutTrees(a, b, walking = false) {
    if (!a || !b) {
      for (const i of hidden) toggle(i, false);
      return;
    }
    const vx = b.x - a.x,
      vz = b.z - a.z,
      den = vx * vx + vz * vz || 1;
    for (let i = 0; i < trees.length; i++) {
      if (!widths[i]) continue;
      const [x, y, h] = trees[i],
        dx = x - a.x,
        dz = -y - a.z;
      const t = Math.max(0, Math.min(1, (dx * vx + dz * vz) / den));
      const rayHeight = a.y + (b.y - a.y) * t;
      // When walking around a facade reserve a small cone near the
      // actual camera. Keep the trees framing the sides and background.
      const near = walking ? Math.max(0, 1 - Math.hypot(x - b.x, y + b.z) / 24) : 0;
      const margin = (hidden.has(i) ? 1.2 : 0.85) + near * 4.5;
      const off = rayHeight < h + 1.23 && (dx - t * vx) ** 2 + (dz - t * vz) ** 2 < (widths[i] + margin) ** 2;
      if (off !== hidden.has(i)) toggle(i, off);
    }
  };
}
