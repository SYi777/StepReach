/* Run with node tests/test_shahe_flight.cjs. Test camera space independently
 * of the dispatch clock, browser events, WebGL and frame rate. */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const dir = path.join(__dirname, '..', 'demo3d');
const ns = {};
vm.createContext(ns);
vm.runInContext(fs.readFileSync(path.join(dir, 'inner_street.js'), 'utf8'), ns);
vm.runInContext(fs.readFileSync(path.join(dir, 'flight.js'), 'utf8'), ns);
const wall = { pts: [[0, -10], [.12, -10], [.12, 10], [0, 10]], h: 20 };
const space = ns.shaheFlightSpace([wall]);
const eye = { x: -7, y: -4, h: 1.65 };
space.move(eye, 35, 9, 0);
assert.ok(eye.x < -.21 && eye.x > -.6, 'do not tunnel through thin walls at high speed');
assert.ok(Math.abs(eye.y - 5) < 1e-6, 'allow sliding along the facade');
space.move(eye, 0, 0, 25);
space.move(eye, 2, 0, 0);
assert.ok(eye.x > 1, 'allow flying over a roof');
space.move(eye, 0, 0, -45);
assert.equal(eye.h, .45, 'do not drop through ground');
const portrait = { x: -1070, y: 1110, h: 1500 };
space.move(portrait, 1, -1, -1);
assert.ok(Math.abs(portrait.x + 1069) < 1e-5 && Math.abs(portrait.h - 1499) < 1e-5,
  'preserve off-campus portrait camera on entry');
const data = JSON.parse(fs.readFileSync(path.join(dir, 'StepReach-3D.html'), 'utf8')
  .split('<script id="model" type="application/json">')[1].split('</script>')[0]);
const { buildings, views } = data.campus;
const world = ns.shaheFlightSpace(buildings);
const [du, dv] = buildings.find(b => b.id === '685054785').detailOffset;
function courtyard(u, v) {
  const c = Math.cos(.33), s = Math.sin(.33);
  return [(u + du) * c - (v + dv) * s, (u + du) * s + (v + dv) * c];
}
for (const [u, v, top, alongU] of [
  [98, 186.5, 4.585, true], [104, 206.7, 8.815, true],
  [88, 196, 4.585, false], [131.2, 199.4, 4.585, false],
  [94, 164.85, 8.815, true],
]) {
  const [x, y] = courtyard(u, v);
  assert.ok(world.clear(x, y, 1.65), 'walk below bridge');
  assert.ok(world.clear(x, y, top + 1.65), 'stand on bridge');
  assert.ok(!world.clear(x, y, top - .9), 'block bridge underside');
  assert.ok(!world.clear(x, y, top), 'block deck surface');
  assert.equal(world.landing({ x, y, h: 2 }, x, y).h, 1.65, 'walk beneath deck from below');
  const below = { x, y, h: 1.55 }, above = { x, y, h: 30 };
  world.move(below, 0, 0, 35);
  world.move(above, 0, 0, -35);
  assert.ok(below.h < top - .92 && above.h > top, 'cannot tunnel vertically through bridge');
  // An oblique double click hits the slab before reaching the ground.
  const walk = world.landing({ x: x + 8, y, h: top * 2 }, x - 8, y);
  assert.ok(Math.abs(walk.x - x) < 1e-6 && world.onDeck(walk), 'ray lands on deck');
  const [tx, ty] = courtyard(u + (alongU ? 3 : 0), v + (alongU ? 0 : 3));
  world.move(walk, tx - x, ty - y, 0);
  assert.ok(world.onDeck(walk) && Math.hypot(walk.x - tx, walk.y - ty) < 1e-6, 'walk along bridge');
  assert.ok(ns.shaheFlightSpace([]).clear(x, y, top), 'a scene without the courtyard has no bridges');
}
// Both stacked landings can be selected from their respective clear spaces.
{
  const [x, y] = courtyard(83, 164.85);
  const fromBelow = world.landing({ x, y, h: 7 }, x, y);
  const fromAbove = world.landing({ x, y, h: 24 }, x, y);
  assert.equal(fromBelow.h, 4.585 + 1.65);
  assert.equal(fromAbove.h, 8.815 + 1.65);
  const [ex, ey] = courtyard(102.1, 164.85);
  world.move(fromAbove, ex - x, ey - y, 0);
  assert.ok(world.onDeck(fromAbove) && Math.hypot(fromAbove.x - ex, fromAbove.y - ey) < 1e-6,
    'walk from upper dining gallery to the activity-centre landing');
}
const [photoX, photoY] = courtyard(125.78, 199.41);
assert.ok(world.clear(photoX, photoY, 1.55), 'inner street photograph is at walking height');
const red = { x: photoX, y: photoY, h: 1.55 };
const [farX, farY] = courtyard(84, 198.4);
world.move(red, farX - red.x, farY - red.y, 0);
assert.ok(Math.hypot(red.x - farX, red.y - farY) < 1e-6, 'cross the open court and walk below the west span');
const center = b => [0, 1].map(i => b.pts.reduce((sum, p) => sum + p[i], 0) / b.pts.length);
const link = buildings.find(b => b.id === 'teach_link');
const [u, v] = center(link);
assert.ok(world.clear(u, v, 1.65), 'allow walking under the raised public teaching corridor');
assert.equal(world.clear(u, v, (link.lift + link.h) / 2), false, 'do not enter corridor walls');
for (const b of buildings) {
  const [x, y] = center(b);
  const p = world.nearest(x, y, 1.65, .45);
  assert.equal(p.h, 1.65, b.id + ' should have walkable space nearby');
  assert.ok(world.clear(p.x, p.y, p.h), b.id + ' landing intersects another building');
  for (let k = 0; k < 24; k++) {
    world.move(p, Math.sin(k) * 18, Math.cos(k) * 18, k === 10 ? 28 : k === 16 ? -28 : 0);
    assert.ok(world.clear(p.x, p.y, p.h), b.id + ' hit building on move ' + k);
  }
}
for (const [id, , , u, v, h, az, pitch, dist] of views) {
  const d = dist * Math.cos(pitch);
  const x = u * Math.cos(.33) - v * Math.sin(.33) + d * Math.sin(az);
  const y = u * Math.sin(.33) + v * Math.cos(.33) - d * Math.cos(az);
  const p = world.nearest(x, y, h + dist * Math.sin(pitch), -az);
  assert.ok(Number.isFinite(p.h) && p.h >= .45 && world.clear(p.x, p.y, p.h), id + ' has no clear landing');
  if (id === 'innerstreet') assert.ok(p.x === x && p.y === y, 'photo viewpoint must not be displaced');
}
console.log('Free camera: checked ' + buildings.length + ' footprints, ' + views.length +
  ' landmarks, five walkable bridges, raised corridor, wall slide, portrait transfer and floor limit.');
