/* Check the actual library surfaces. No GPU, headless browser or external
 * texture downloads are needed. Run with node tests/test_library_stairs.cjs. */
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const T = require('../demo3d/vendor/three.min.js');
const dir = path.join(__dirname, '..', 'demo3d');
const { campus } = JSON.parse(
  fs
    .readFileSync(path.join(dir, 'StepReach-3D.html'), 'utf8')
    .split('<script id="model" type="application/json">')[1]
    .split('</script>')[0],
);
const scene = new T.Scene();
const ctx = new Proxy(
  { measureText: () => ({ width: 110 }), createLinearGradient: () => ({ addColorStop() {} }) },
  { get: (obj, key) => obj[key] || (() => {}) },
);
const canvas = (width, height) => ({ width, height, getContext: () => ctx });
function frame(x, y, a = 0) {
  const c = Math.cos(a),
    s = Math.sin(a);
  return {
    xyz: (u, h, d) => [x + u * c + d * s, h, -y - u * s + d * c],
    box() {},
    sign() {},
  };
}
const co = Math.cos(0.33),
  si = Math.sin(0.33);
const local = (u, v, a = 0) => frame(co * u - si * v, si * u + co * v, 0.33 + a);
const ns = vm.createContext({});
vm.runInContext(fs.readFileSync(path.join(dir, 'library.js'), 'utf8'), ns);
ns.shaheLibrary(
  T,
  campus,
  scene,
  ctx,
  () => 0.5,
  () => new T.Texture(),
  canvas,
  [],
  [],
  {},
  frame,
  local,
  () => {},
);
scene.updateMatrixWorld();
const surfaces = scene.children.filter((o) => o.isMesh && !o.isInstancedMesh);
for (const name of ['granite stair', 'flamed granite', 'south stair handrails', 'handrails']) {
  const mesh = scene.getObjectByName('Library · ' + name);
  assert.ok(mesh && mesh.geometry.attributes.position.count > 0, name);
  for (const a of Object.values(mesh.geometry.attributes)) assert.ok(a.array.every(Number.isFinite), name);
  if (mesh.isInstancedMesh)
    assert.ok(mesh.count > 0 && mesh.instanceMatrix.array.every(Number.isFinite), name);
}
const down = new T.Vector3(0, -1, 0);
const grade = 0.032,
  top = 4.7;
function surface(u, v, expected) {
  // The first surface below a two-metre clearance must be the landing or a tread.
  const ray = new T.Raycaster(new T.Vector3(...local(u, v).xyz(0, expected + 2, 0)), down, 0, 2.04);
  const hit = ray.intersectObjects(surfaces, false)[0];
  assert.ok(
    hit && Math.abs(hit.point.y - expected) < 0.003,
    'Unexpected floor or blocked landing at ' + [u, v] + ' expected ' + expected + ' found ' + hit?.point.y,
  );
}
function at(r, degrees, h) {
  const a = ((37 + degrees) * Math.PI) / 180;
  surface(283 + r * Math.cos(a), 167 + r * Math.sin(a), h);
}
const rises = [grade, grade + (top - grade) / 3, grade + (2 * (top - grade)) / 3, top];
const starts = [-44.82, -52.92, -61.23],
  ends = [-50.31, -58.56, -66.98];
for (let i = 0; i < 3; i++) {
  for (let j = 0; j < 10; j++) {
    const a = starts[i] + ((ends[i] - starts[i]) * (j + 0.5)) / 10;
    const h = rises[i] + ((j + 1) * (rises[i + 1] - rises[i])) / 10;
    for (const r of [34.65, 36, 38.2]) at(r, a, h);
    if (i > 0) at(31.87, a, h);
  }
}
// Verify the landings connect both runs across the gap in the brick walls.
for (const [angle, h] of [
  [-51.63, rises[1]],
  [-60, rises[2]],
  [-68.52, top],
]) {
  for (let r = 31.6; r < 38.2; r += 0.25) at(r, angle, h);
}
for (const [from, to, lo, hi, n] of [
  [130.25, 135.4, grade, 2.44, 15],
  [136.6, 141, 2.44, top, 14],
]) {
  for (let k = 0; k < n; k++)
    surface(267.8, from + ((k + 0.5) * (to - from)) / n, lo + ((hi - lo) * (k + 1)) / n);
}
for (const v of [135.46, 136, 136.53]) surface(267.8, v, 2.44);
for (const v of [131, 136, 140.8, 141.28, 142.5]) surface(263.46, v, 0.063);
console.log('Library stair treads, connected landings and lower south approach OK');
