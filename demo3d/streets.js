/* Street sections are independent of the route centre lines. Units are
 * metres. In the campus frame Hongyan runs west to east at v = 105.3. */
const shaheIntersections = [
  // u, half side-street width, curb radius, crossing on the side street
  [-109, 7, 5.9, true],
  [35, 3.6, 4.1, false],
  [190.15, 7.5, 6, true],
  [356.8, 3.75, 4, false],
];

function paintShaheStreets(g, source) {
  const roads = source.map((r) => ({
    pts: r.points, w: r.width_m, walk: r.walk_m, type: r.section, outline: r.walk_outline,
    small: r.section === 'path',
    hedges: ['spine', 'local'].includes(r.section),
  }));
  function trace(pts, width, color) {
    g.beginPath();
    for (const p of pts) g.lineTo(p[0], p[1]);
    g.strokeStyle = color;
    g.lineWidth = width;
    g.stroke();
  }
  g.save();
  const asphalt = '#757776', granite = '#c0b9ad', paint = '#edeada';
  // First lay out all shoulders, then paths, then continuous asphalt.
  // This prevents seams or extra paving across the middle of junctions.
  for (const r of roads) {
    if (r.outline) {
      g.beginPath();
      for (const [x, y] of r.outline) g.lineTo(x, y);
      g.closePath();
      g.lineWidth = .34;
      g.strokeStyle = '#9d988a';
      g.stroke();
      g.fillStyle = granite;
      g.fill();
      continue;
    }
    trace(r.pts, r.w + 2 * r.walk + .34, '#9d988a');
    if (!r.small) trace(r.pts, r.w + 2 * r.walk, granite);
  }
  for (const r of roads.filter((r) => r.small)) trace(r.pts, r.w, '#b6b1a5');
  for (const r of roads.filter((r) => !r.small)) {
    trace(r.pts, r.w + .58, '#d6cfc0');
    trace(r.pts, r.w, asphalt);
  }
  g.rotate(.33);
  // Paint a quarter-round curb return in each quadrant. Clip the corner
  // against the actual cross street, never fill the whole junction square.
  for (const [u, half, radius] of shaheIntersections) {
    for (const a of [-1, 1]) for (const b of [-1, 1]) {
      g.save();
      g.translate(u + a * half, 105.3 + b * 8);
      g.scale(a, b);
      g.beginPath();
      g.moveTo(-.26, -.3);
      g.lineTo(radius, -.3);
      g.arc(radius, radius, radius, -Math.PI / 2, -Math.PI, true);
      g.lineTo(-.26, radius);
      g.fillStyle = asphalt;
      g.fill();
      g.beginPath();
      g.arc(radius, radius, radius, -Math.PI / 2, -Math.PI, true);
      g.strokeStyle = '#d6cfc0';
      g.lineWidth = .34;
      g.stroke();
      g.restore();
    }
  }
  function zebra(x, y, width, span, side = false) {
    g.save();
    g.translate(x, y);
    if (side) g.rotate(Math.PI / 2);
    const bars = Math.round(span / .91), sep = span / bars;
    g.fillStyle = paint;
    for (let i = 0; i < bars; i++) g.fillRect(-width / 2, (i - bars / 2 + .24) * sep, width, .52 * sep);
    g.restore();
  }
  g.lineCap = 'butt';
  for (const [u, half, radius, side] of shaheIntersections) {
    for (const sign of [-1, 1]) {
      const x = u + sign * (half + radius * .65 + 2.2);
      zebra(x, 105.3, 4.8, 15.6);
      if (side) zebra(u, 105.3 + sign * 13.5, 4, 2 * half - .3, true);
      g.fillStyle = paint;
      g.fillRect(x + sign * 4.44, 105.3 + (sign === -1 ? -7.6 : .4), .45, 7.2);
    }
  }
  // Gaps in the double yellow line and the markings follow the crossings.
  const ribbons = [[-430, -129], [-89, 22], [48, 169.4], [211, 343.4], [370.2, 470]];
  for (const [a, b] of ribbons) {
    for (const side of [-1, 1]) {
      const segment = (y, width, color) => trace([[a, y], [b, y]], width, color);
      segment(105.3 + side * .23, .155, '#d8b566');
      segment(105.3 + side * 7.59, .16, '#dcd7cb');
      g.setLineDash([3.3, 5.8]);
      segment(105.3 + side * 3.89, .19, paint);
      g.setLineDash([]);
    }
  }
  for (const [x0, y0, x1, y1] of [
    [-113.6, 317, -109.4, 122], [-108.7, 88, -108.3, 40],
    [187.9, 254, 189.9, 122], [190.4, 88, 191.9, -33],
    [192.1, -49, 192.8, -116], [193.1, -131, 195.1, -193],
  ]) {
    for (const dx of [-.21, .21])
      trace([[x0 + dx, y0], [x1 + dx, y1]], .17, '#ddc184');
    g.setLineDash([3.4, 5.6]);
    for (const dx of [-3.48, 3.48])
      trace([[x0 + dx, y0], [x1 + dx, y1]], .17, paint);
    g.setLineDash([]);
  }
  for (const [x, y] of [[192, -41], [192.9, -123.5]]) {
    for (const sign of [-1, 1]) {
      zebra(x, y + sign * 7.1, 3.4, 14.5);
      zebra(x + sign * 11.5, y, 3, 6.3, true);
    }
  }
  g.restore();
  return roads;
}

function shaheStreetFurniture(frame) {
  const street = frame(0, 105.3);
  // Low central separation rail in the campus photo of the crossing.
  // Stop well before the transverse pedestrian strips.
  for (const [lo, hi] of [[-414, -282], [-246, -135], [-84, -17], [11, 14],
    [51, 163], [219, 336], [377, 452]]) {
    const n = Math.ceil((hi - lo) / 3);
    for (let i = 0; i <= n; i++) {
      const x = lo + (hi - lo) * i / n;
      street.box(x, .42, 0, .065, .84, .082, '#c7ccd0');
      street.box(x, .062, 0, .39, .124, .29, '#586975');
    }
    for (const h of [.23, .74]) street.box((lo + hi) / 2, h, 0, hi - lo, .044, .048, '#cbd0d0');
    for (let x = lo + .36; x < hi; x += .48)
      street.box(x, .482, 0, .033, .5, .035, '#bfc8c8');
  }
  for (const [a, b] of [[-421, -129], [-89, -16], [10, 18], [50, 77], [107, 134],
    [163, 168], [216, 255], [260, 329], [380, 465]]) {
    for (const sign of [-1, 1]) {
      for (let x = a; x < b; x += 2.6) {
        const w = Math.min(2.6, b - x);
        street.box(x + w / 2, .066, sign * 8.06, w - .017, .144, .27, '#b4afa4');
      }
    }
  }
}
