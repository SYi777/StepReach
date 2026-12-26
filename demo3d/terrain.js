/* Landscape cues from BUPT's photo archive and the winter aerial reference.
 * Approximate landcover only. These items never add dispatch graph edges.
 * A separate random stream lets us vary the landscaping without moving windows. */
function shaheLand(g, canvas, boxes) {
  let seed = 12397;
  const R = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  const C = Math.cos(0.33),
    S = Math.sin(0.33);
  const rect = (x, y, w, h, col) => {
    g.fillStyle = col;
    g.fillRect(x, y, w, h);
  };
  const part = (u, v, h, w, t, d, color, yaw = 0, group = '校园边界与道路') =>
    boxes.push([u * C - v * S, h, -u * S - v * C, w, t, d, color, 0.33 + yaw, group]);
  function noise(opacity, length) {
    // Independent octave rasters in metre space, no tiled patches or repeated stamps.
    const n = Math.ceil(1536 / length);
    const tile = canvas(n, n),
      c = tile.getContext('2d'),
      px = c.createImageData(n, n);
    for (let i = 0; i < px.data.length; i += 4) {
      const a = Math.floor(R() * 256);
      px.data[i] = a;
      px.data[i + 1] = a;
      px.data[i + 2] = a;
      px.data[i + 3] = 255;
    }
    c.putImageData(px, 0, 0);
    g.save();
    g.globalCompositeOperation = 'overlay';
    g.globalAlpha = opacity;
    g.drawImage(tile, -768, -768, 1536, 1536);
    g.restore();
  }
  function sites() {
    g.save();
    g.rotate(0.33);
    // Northwest cultivation plots, fallow edge strips and the green buffer.
    rect(-440, 380, 273, 210, '#938359');
    let x = -439;
    for (const w of [29, 62, 65, 39, 72]) {
      rect(x, 382, w - 2, 205, ['#837653', '#848358', '#908252', '#68683c'][Math.floor(4 * R())]);
      for (let j = 0; j < w; j += 1.38) rect(x + j, 383, 0.75, 202, R() > 0.33 ? '#3a381449' : '#f6e7b523');
      for (let j = 0; j < 4; j++) rect(x + j * 0.39 * w, 382, 0.5, 205, '#fff1c43d');
      x += w;
    }
    rect(-438, 446, 265, 1.3, '#b8a986');
    rect(-330, 480, 126, 1.3, '#b4ac90');
    rect(-163, 346, 42, 235, '#525f37');
    // Light-coloured works compounds facing the developed core. Screen mesh,
    // haul tracks and cabins give the construction areas a very different grain.
    for (const [u, v, w, h] of [
      [-111, 323, 128, 249],
      [39, 318, 139, 255],
      [201, 313, 120, 260],
      [351, 302, 105, 271],
    ]) {
      rect(u, v, w, h, '#8d7a5a');
      for (let k = 0; k < 13; k++) {
        const a = u + 3 + R() * (w * 0.58),
          b = v + R() * (h * 0.77),
          l = 20 + R() * 26,
          q = 14 + R() * 38;
        rect(a, b, l, q, ['#5f9382', '#649886', '#567c72', '#468774'][Math.floor(4 * R())]);
        for (let j = 0; j < l; j += 2.3) rect(a + j, b, 0.15, q, '#375c47aa');
      }
      rect(u + 2, v, w - 4, 18, '#a49a7f');
      rect(u, v, 5, h, '#bea481');
      for (let k = 0; k < 2; k++) {
        if (u > 300) continue;
        const ax = u + 17 + k * 37,
          ay = v + 8;
        part(ax, ay, 2.9, 28, 5.8, 7, '#d3d4c9', 0, '北区 · 临建');
        part(ax, ay, 5.81, 28.6, 0.28, 7.4, k ? '#5288ae' : '#c5cfd3', 0, '北区 · 临建');
        for (let a = 0; a < 8; a++)
          for (let j = 0; j < 2; j++)
            part(
              ax - 12 + a * 3.42,
              ay - 3.51,
              j * 2.88 + 1.54,
              1.45,
              1.44,
              0.06,
              '#3f585f',
              0,
              '北区 · 临建',
            );
      }
      part(u + w / 2, v, 1.1, w, 2.22, 0.12, '#c1c5bb');
    }
    // More natural paved setbacks and pocket planting in the living quarter.
    for (const [u, v, w, h] of [
      [-390, -228, 282, 141],
      [-84, -231, 128, 315],
      [-86, 128, 111, 151],
      [40, 129, 134, 122],
      [214, -16, 145, 101],
    ]) {
      rect(u, v, w, h, '#bdb198');
      for (let a = u + 2; a < u + w - 1; a += 3.2) rect(a, v, 0.23, h, '#7a756a78');
      for (let b = v + 2; b < v + h - 1; b += 3.2) rect(u, b, w, 0.23, '#7a756a78');
      for (let a = u + 5; a < u + w - 10; a += 19.6)
        for (let b = v + 5; b < v + h - 10; b += 25.2) {
          rect(a, b, 13.1, 17.7, '#ded0ad');
          rect(a + 0.54, b + 0.54, 12.02, 16.62, R() > 0.4 ? '#67703d' : '#596540');
        }
    }
    // Finer seams on the sections of dust mesh, with borders and suspension
    // cords. Keep the construction lots separate from the open fields.
    for (const [u, v, width, height] of [
      [39, 351, 131, 75],
      [202, 347, 115, 75],
      [354, 316, 85, 49],
    ]) {
      for (let row = 0; row < height; row += 4.6) {
        const dx = 2.5 + R() * 10;
        rect(u + dx, v + row, width - dx, 4.3, row % 2 ? '#528b77bd' : '#619685b9');
        for (let j = 19; j < width; j += 21) rect(u + j, v + row, 0.26, 4.5, '#aeaa86');
      }
    }
    // Parking strips alongside the south edge.
    for (const [u, v, n] of [
      [-46, -250, 26],
      [262, -241, 36],
      [402, -232, 26],
    ]) {
      rect(u - 2, v - 8, n * 2.74 + 4, 17, '#777775');
      for (let i = 0; i < n; i++) {
        const a = u + i * 2.74;
        rect(a, v - 7, 0.15, 5.6, '#ebe8cf');
        rect(a, v - 7, 2.74, 0.16, '#ebe8cf');
        if (R() < 0.33) continue;
        const b = v - 4.2 + R() * 0.42,
          col = ['#dddcd3', '#455358', '#ece8d7', '#9da9ae', '#212730', '#662827'][Math.floor(R() * 6)];
        const car = (z, w, h, d, c, off = 0) => part(a + 1.37, b + off, z, w, h, d, c, 0, '南侧停车区');
        car(0.37, 1.72, 0.6, 4.22, '#262826');
        car(0.74, 1.83, 0.58, 4.5, col);
        car(1.17, 1.69, 0.48, 2.91, '#34444e', 0.2);
        car(1.44, 1.53, 0.13, 2.2, col, 0.22);
        car(0.7, 1.65, 0.17, 0.06, '#8d342e', -2.26);
      }
    }
    g.restore();
    noise(0.16, 32);
    noise(0.19, 8);
    noise(0.17, 2.4);
    noise(0.21, 0.9);
  }
  function perimeter() {
    g.save();
    g.rotate(0.33);
    for (const [x, y, heading, len, lanes] of [
      [-466, -321, Math.PI / 2, 930, 3],
      [-453, -328, 0, 950, 3],
      [514.5, -309, Math.PI / 2, 912, 2],
      [-453, 618, 0, 950, 2],
    ]) {
      g.save();
      g.translate(x, y);
      g.rotate(heading);
      const c = Math.cos(heading),
        s = Math.sin(heading);
      rect(0, -1, len, 2, '#6e734a');
      for (const side of [-1, 1]) {
        rect(0, side * 1, len, 0.28, '#ded3a9');
        rect(0, side * (1 + 3.61 * lanes), len, 0.22, '#ddd9c5');
        for (let k = 1; k < lanes; k++)
          for (let a = 4; a < len; a += 9) rect(a, side * (1 + k * 3.61), 4.15, 0.19, '#e6e0cf');
        for (const f of [11, 434, len - 16])
          for (let b = 0; b < lanes * 6; b++) rect(f, side * (b * 0.62), 4.4, 0.36, '#e7e3d6');
        for (let j = 5; j < len; j += 22 + 48 * R()) {
          const b = side * (2.8 + 3.61 * Math.floor(R() * lanes)),
            u = x + c * j - s * b,
            v = y + s * j + c * b;
          const col = ['#393a3d', '#dbdcd9', '#888a8b', '#e7e4db', '#5d6e84', '#a3513a'][Math.floor(6 * R())];
          if (u < -450 && Math.abs(v - 109) < 44) continue;
          part(u, v, 0.52, 4.5, 0.93, 1.8, col, heading);
          part(u, v, 1.17, 2.9, 0.57, 1.72, '#37444b', heading);
          part(u, v, 1.49, 1.88, 0.12, 1.56, col, heading);
        }
      }
      g.restore();
    }
    for (const [x, y, w] of [
      [198, -274, 13],
      [-93, -271, 10],
      [389, -271, 6],
    ]) {
      rect(x - w / 2 - 1.6, -315, w + 3.2, 315 + y, '#c4b699');
      rect(x - w / 2, -315, w, 315 + y, '#696e72');
      for (let i = -312; i < y - 2; i += 6) rect(x - 0.11, i, 0.22, 2.8, '#d7c28c');
    }
    // Stone fan, raised sill and curb returns in front of the campus gate.
    rect(155, -305, 86, 32, '#acaba2');
    rect(180, -315, 36, 14, '#aca998');
    for (let i = 0; i < 7; i++) rect(155, -305 + i * 4, 86, 0.4, '#706f68');
    for (let i = 0; i < 22; i++) rect(155 + i * 4, -305, 0.23, 31, '#827e73');
    for (const side of [-1, 1]) {
      for (let i = 0; i < 3; i++) {
        const a = 198 + side * (15 + i * 10);
        part(a, -297, 0.225, 8.35, 0.45, 5.6, '#959384');
        part(a, -297, 0.585, 8, 0.47, 5.2, '#435431');
        for (let j = 0; j < 25; j++)
          part(
            a + (R() - 0.5) * 7.71,
            -297 + (R() - 0.5) * 5,
            0.82,
            0.34,
            0.13,
            0.22,
            j % 3 ? '#a73322' : '#d9912f',
          );
      }
    }
    // Brick boundary wall, broken by the gates and service exits.
    for (const [x, y, h, n] of [
      [-444, 150, Math.PI / 2, 425],
      [-443, -160, Math.PI / 2, 245],
      [-422, -290, 0.038, 310],
      [-65, -277, 0.034, 192],
      [269, -264, 0.03, 112],
      [398, -260, 0.03, 81],
      [-427, 588, 0, 865],
    ]) {
      part(x + (Math.cos(h) * n) / 2, y + (Math.sin(h) * n) / 2, 1.03, n, 2.09, 0.32, '#8c5042', h);
      part(x + (Math.cos(h) * n) / 2, y + (Math.sin(h) * n) / 2, 2.13, n, 0.14, 0.49, '#b7aea1', h);
      for (let k = 0; k < n; k += 6)
        part(x + Math.cos(h) * k, y + Math.sin(h) * k, 1.16, 0.49, 2.33, 0.49, '#9c6653', h);
    }
    g.restore();
  }
  function courts() {
    g.save();
    g.rotate(0.33);
    // Central gardens and crosswalks sit below the standard campus paths.
    for (const [x, y, w, h, angle] of [
      [-30, 164.4, 38, 11.2, 0.049],
      [-20, 45, 50, 28, 0.012],
      [-18, -64, 49, 26, 0],
      [-31, 230, 53, 25, 0],
    ]) {
      g.save();
      g.translate(x, y);
      g.rotate(angle);
      rect(-w / 2, -h / 2, w, h, '#668442');
      rect(-w / 2, -1.16, w, 2.32, '#bab6ac');
      for (let i = 0; i < 32; i++) rect(-w / 2 + (i * w) / 32, -h / 2, w / 64, h, '#afbf4420');
      g.restore();
    }
    // Brick court paving and stone returns seen at 11:47 on the 2022 tour.
    for (const [x, y, w, h, color] of [
      [257, 117.5, 21, 13, '#bcaca1'],
      [380, -17, 25, 30, '#b78069'],
      [-399, 157, 131, 50, '#c1b9a7'],
      [-331, 204, 29, 32, '#bdb7a6'],
      [383, 2, 78, 51, '#b3765f'],
      [385, -80, 80, 64, '#b3836b'],
      [399, -180, 68, 48, '#b4755e'],
      [83, -175, 42, 36, '#b9b3a7'],
      [-454, 82, 24, 56, '#b3aa9d'],
    ]) {
      rect(x, y, w, h, color);
      for (let i = 1; i < w; i += 3.76) rect(x + i, y, 0.16, h, '#60514a70');
      for (let j = 1; j < h; j += 3.76) rect(x, y + j, w, 0.16, '#56494178');
      rect(x + 0.5, y + 0.5, w - 1, 0.45, '#827875');
    }
    for (const [u, v, w, d] of [
      [-380, 175, 22, 6],
      [-351, 175, 20, 6],
      [-310, 175, 12, 6],
      [-288, 175, 13, 6],
      [407, 32, 6, 20],
      [439, 32, 6, 20],
      [423, -40, 5, 27],
      [444, -40, 5, 27],
      [414, -160, 8, 17],
      [447, -160, 8, 17],
    ]) {
      rect(u - w / 2, v - d / 2, w, d, '#667648');
      for (const s of [-1, 1]) {
        part(u + (s * w) / 2, v, 0.177, 0.263, 0.35, d + 0.25, '#b2a693');
        part(u, v + (s * d) / 2, 0.177, w, 0.35, 0.263, '#b2a693');
        for (const b of [-0.38, 0.38]) {
          part(u + b * w, v + s * (d / 2 - 0.96), 0.45, w * 0.195, 0.815, 1.15, '#526633');
          part(u + b * w, v + s * (d / 2 - 0.96), 0.835, w * 0.184, 0.14, 1.09, '#6c843d');
        }
      }
    }
    g.restore();
  }
  function clear(u, v) {
    return (
      // Teaching courtyard, stair aprons and the two street-side paths.
      (u > 82 && u < 127 && v > -5 && v < 55) ||
      (u > 136 && u < 190 && v > -40 && v < -5) ||
      (u > 67 && u < 84 && v > -40 && v < -20) ||
      (u > 168 && u < 189 && v > -6 && v < 10) ||
      (u > 142 && u < 168 && v > 65 && v < 99) ||
      (u > 87 && u < 101 && v > 65 && v < 97) ||
      (u > 192 && u < 209 && v > 82 && v < 97) ||
      (u > -455 && u < -428 && v > 80 && v < 140) ||
      (u > 113 && u < 146 && v > -180 && v < -151) ||
      (u > 375 && u < 397 && v > -49 && v < -31) ||
      (u > -400 && u < -267 && v > 155 && v < 216) ||
      (v > 317 && u > -117) ||
      (v > 379 && u < -166) ||
      (u - 196) ** 2 + (v + 246) ** 2 < 47 ** 2 ||
      (Math.abs(u - 196) < 15 && v < -124) ||
      (Math.abs(u - 198) < 55 && v < -234) ||
      (v < -220 && (u > 250 || (u > -50 && u < 33)))
    );
  }
  return { sites, perimeter, clear, noise, courts };
}
