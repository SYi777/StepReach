/* Run with node tests/test_shahe_orbit.cjs after rebuilding the offline page.
 * Sample a complete revolution at the calibrated distance of each orbit lens. */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const T = require('../demo3d/vendor/three.min.js');
const dir = path.join(__dirname, '..', 'demo3d');
const ns = {};
vm.createContext(ns);
vm.runInContext(fs.readFileSync(path.join(dir, 'orbit.js'), 'utf8'), ns);
const data = JSON.parse(
  fs
    .readFileSync(path.join(dir, 'StepReach-3D.html'), 'utf8')
    .split('<script id="model" type="application/json">')[1]
    .split('</script>')[0],
);

function inside(p, b) {
  if (p.y > b.h || p.y < b.lift) return false;
  let hit = false;
  const x = p.x,
    y = -p.z;
  for (let j = b.pts.length - 1, k = 0; k < b.pts.length; j = k++) {
    const [a, c] = b.pts[j],
      [m, n] = b.pts[k];
    if (c > y !== n > y && x < ((m - a) * (y - c)) / (n - c) + a) hit = !hit;
  }
  return hit;
}
let total = 0,
  corrected = 0;
for (const [id, lens] of Object.entries(data.lenses)) {
  if (lens.length !== 7) continue;
  const [x, y, az, el, d, , h] = lens,
    target = new T.Vector3(x, h, -y);
  for (let k = 0; k < 72; k++) {
    const a = az + (k * Math.PI) / 36;
    const dir = new T.Vector3(Math.sin(a) * Math.cos(el), Math.sin(el), Math.cos(a) * Math.cos(el));
    const eye = target.clone().addScaledVector(dir, d);
    if (data.campus.buildings.some((b) => inside(eye, b))) corrected++;
    ns.shaheClearEye(eye, target, dir, data.campus.buildings);
    assert.ok(eye.toArray().every(Number.isFinite));
    const hit = data.campus.buildings.find((b) => inside(eye, b));
    assert.ok(!hit, id + ' at ' + k * 5 + ' degrees entered ' + hit?.id);
    total++;
  }
}
// Include the projection of the west entrance canopy and the nearer
// pivot used by the interactive courtyard, not just the base camera.
const [x, y, az, pitch, distance, , h] = data.lenses.view_labcourt;
for (const el of [pitch, -.16, .025, .25, .87]) {
  for (let k = 0; k < 144; ++k) {
    const a = az + k * Math.PI / 72;
    const dir = new T.Vector3(Math.sin(a) * Math.cos(el), Math.sin(el), Math.cos(a) * Math.cos(el));
    const pivot = new T.Vector3(x, h, -y);
    const original = pivot.clone().addScaledVector(dir, distance);
    const eye = original.clone();
    ns.shaheCourtPivot(eye, pivot, dir, { az, pitch });
    ns.shaheClearEye(eye, pivot, dir, data.campus.buildings, true);
    if (!k && el === pitch) assert.ok(eye.distanceTo(original) < .001, 'court drag moved the initial eye');
    assert.ok(eye.y >= 1.56 && eye.distanceTo(pivot) > 7);
    for (let j = 1; j <= 12; ++j) {
      const sample = pivot.clone().lerp(eye, j / 12);
      const hit = data.campus.buildings.find(b => inside(sample, b));
      assert.ok(!hit, 'court line of sight entered ' + hit?.id);
    }
    total++;
  }
}
// From the public courtyard the preset looks up at the bridge rail.
// A shortened ray must keep the camera out of the slab and the first
// frame of orbit exactly at the calibrated lens.
const [u, v, bearing, slope, span, , level] = data.lenses.view_teachwalk;
for (const el of [slope, -.2, 0, .61, 1.18]) {
  for (let k = 0; k < 144; ++k) {
    const a = bearing + k * Math.PI / 72;
    const dir = new T.Vector3(Math.sin(a) * Math.cos(el), Math.sin(el), Math.cos(a) * Math.cos(el));
    const pivot = new T.Vector3(u, level, -v);
    const original = pivot.clone().addScaledVector(dir, span);
    const eye = original.clone();
    ns.shaheCourtPivot(eye, pivot, dir, { az: bearing, pitch: slope });
    ns.shaheClearEye(eye, pivot, dir, data.campus.buildings, true);
    if (!k && el === slope) assert.ok(eye.distanceTo(original) < .001);
    assert.ok(eye.y >= 1.56 && eye.distanceTo(pivot) > 2);
    for (let j = 1; j <= 12; ++j) {
      const sample = pivot.clone().lerp(eye, j / 12);
      const hit = data.campus.buildings.find(b => inside(sample, b));
      assert.ok(!hit, 'public court sight line entered ' + hit?.id);
    }
    total++;
  }
}
assert.ok(corrected > 0 && total > 0);
console.log('Orbit samples', total, 'originally inside', corrected, 'remaining inside', 0);
