/* Run with node tests/test_shahe_flight.cjs. Test camera space independently
 * of the dispatch clock, browser events, WebGL and frame rate. */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const dir = path.join(__dirname, '..', 'demo3d');
const ns = {};
vm.createContext(ns);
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
}
console.log('Free camera: checked ' + buildings.length + ' footprints, ' + views.length +
  ' landmarks, raised corridor, wall slide, portrait transfer and floor limit.');
