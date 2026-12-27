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
    .readFileSync(process.argv[2] || path.join(dir, 'StepReach-3D.html'), 'utf8')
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
  const a = (degrees * Math.PI) / 180;
  surface(281 + r * Math.cos(a), 188 + r * Math.sin(a), h);
}
// Read the two nosing centres from the mesh, without using the model's
// parametric placement. The design plan is 1024x776, with a 104.10 m
// baseline between x=257 and x=778. Its y axis points down.
const verts = scene.getObjectByName('Library · granite arris').geometry.attributes.position;
const toes = [];
for (let j = 0; j < verts.count; j += 6) {
  const x = (verts.getX(j) + verts.getX(j + 1)) / 2;
  const y = -(verts.getZ(j) + verts.getZ(j + 1)) / 2;
  toes.push([x * co + y * si, y * co - x * si, verts.getY(j + 2)]);
}
function registered([u, v], x, y, tolerance) {
  const scale = (778 - 257) / 104.1;
  const error = Math.hypot(257 + (u - 222) * scale - x, 119 + (240.2 - v) * scale - y);
  assert.ok(error <= tolerance, 'Stair footprint drifted from design by ' + error + ' px');
}
assert.equal(toes.length, 89);
registered(toes[0], 257, 670, 7);
registered(toes[28], 311, 670, 7);
registered(toes[29], 554, 659, 6);
registered(toes[58], 486, 646, 9);
assert.ok(toes[0][0] < toes[28][0] && toes[29][0] > toes[58][0]);
assert.ok(toes.every(([u, v]) => u < 290 && v < 146));
assert.equal(scene.getObjectByName('Library · round columns').count, 15);

const rises = [grade, grade + (top - grade) / 3, grade + (2 * (top - grade)) / 3, top];
const starts = [-90, -95.378, -100.896],
  ends = [-93.645, -99.123, -104.714];
for (let i = 0; i < 3; i++) {
  for (let j = 0; j < 10; j++) {
    const a = starts[i] + ((ends[i] - starts[i]) * (j + 0.5)) / 10;
    const h = rises[i] + ((j + 1) * (rises[i + 1] - rises[i])) / 10;
    for (const r of [53.05, 54.4, 56.6]) at(r, a, h);
    if (i > 0) at(50.27, a, h);
  }
}
for (const [angle, h] of [
  [-94.52, rises[1]],
  [-100, rises[2]],
  [-106, top],
])
  for (let r = 50; r < 56.6; r += 0.25) at(r, angle, h);
for (const [from, to, lo, hi, n] of [
  [222, 227.15, grade, 2.44, 15],
  [228.35, 232.75, 2.44, top, 14],
])
  for (let k = 0; k < n; k++)
    surface(from + ((k + 0.5) * (to - from)) / n, 129.875, lo + ((hi - lo) * (k + 1)) / n);
for (const u of [227.21, 227.75, 228.28]) surface(u, 129.875, 2.44);
for (const u of [222.56, 228, 232.55, 233.41, 234.5]) surface(u, 134.51, 0.063);

// Follow the west stair to the gap in the long wall, continue across the
// upper terrace, and walk back to the top of the east stair and the door.
const pathUV = [
  [232.8, 129.86],
  [237, 129.86],
  [237, 134.8],
  [263.8, 134.8],
  [265.65, 135.03],
  [266.85, 141.7],
];
for (let i = 1; i < pathUV.length; i++) {
  const [x, y] = pathUV[i - 1],
    [u, v] = pathUV[i];
  const n = Math.ceil(Math.hypot(u - x, v - y) / 0.1);
  for (let j = 0; j <= n; j++) surface(x + ((u - x) * j) / n, y + ((v - y) * j) / n, top);
}
console.log('Library plan registration, opposed stair flights, terrace and lower passage OK');
