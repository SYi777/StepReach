/* Bake the same original meshes, UVs, metre transforms and in-memory atlases
 * used in the player. Keep repeated trees as linked mesh instances. */
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const source = path.resolve(process.argv[2] || path.join(__dirname, '..', 'StepReach-3D.html'));
const output = path.resolve(process.argv[3] || 'outputs/shahe-stage');
async function exportScene() {
  const T = window.THREE;
  const data = JSON.parse(document.getElementById('model').textContent);
  const photos = {};
  for (const [key, url] of Object.entries(data.textures)) {
    const img = new Image();
    img.src = url;
    await img.decode();
    photos[key] = img;
    await emitFile(key + '.jpg', url.split(',')[1]);
  }
  const renderer = new T.WebGLRenderer({ antialias: false });
  const world = buildCampus(T, data.campus, renderer, photos, true);
  const scene = world.scene;
  world.roadState(new Set(), false, false);
  const meta = { campus: data.campus, objects: [] };
  const textures = new Map();
  const arr = (v) => Array.from(v, (n) => Math.round(n * 1e6) / 1e6);
  async function texture(map) {
    if (!map || map.isRenderTargetTexture) return null;
    if (textures.has(map.image)) return textures.get(map.image);
    const file = 'atlas' + textures.size + '.png';
    textures.set(map.image, file);
    let c = map.image;
    if (!c.toDataURL) {
      const copy = document.createElement('canvas');
      copy.width = c.width;
      copy.height = c.height;
      if (c.data) {
        const img = copy.getContext('2d').createImageData(c.width, c.height);
        img.data.set(c.data);
        copy.getContext('2d').putImageData(img, 0, 0);
      } else copy.getContext('2d').drawImage(c, 0, 0);
      c = copy;
    }
    await emitFile(file, c.toDataURL('image/png').split(',')[1]);
    return file;
  }
  // Showcase poses are stills taken at model stops. Replay timing belongs to the HTML.
  for (const [i, id] of ['poi_dropoff_yanxi_2', 'poi_dropoff_yanbei', 'poi_dropoff_yannan'].entries()) {
    const p = data.campus.pois.find((x) => x.id === id);
    const dog = createDog(T, ['#3159e8', '#008d72', '#e37518'][i], 'robot_' + (i + 1));
    dog.position.set(p.x, 0.052, -p.y);
    dog.rotation.y = p.yaw;
    dog.userData.animate(0, 0, true, 'WAITING_USER', 100);
    scene.add(dog);
    dog.traverse((m) => {
      m.userData.unit = 'SR-0' + (i + 1);
    });
  }
  scene.updateMatrixWorld(true);
  const meshes = [];
  scene.traverseVisible((m) => {
    if (
      !m.isMesh ||
      m === world.sky ||
      m.material.isShadowMaterial ||
      m.material.isLineBasicMaterial ||
      m.name.includes('shade') ||
      m.material.map?.isRenderTargetTexture
    )
      return;
    meshes.push(m);
  });
  for (const m of meshes) {
    const g = m.geometry,
      a = g.attributes;
    if (!a.position) continue;
    const mat = Array.isArray(m.material) ? m.material[0] : m.material;
    const one = {
      name: m.name || g.type,
      unit: m.userData.unit,
      geom: g.type,
      transform: arr(m.matrixWorld.elements),
      tint: arr(mat.color?.toArray() || [1, 1, 1]),
      texture: await texture(mat.map),
      repeat: mat.map?.repeat.toArray(),
      alpha: mat.opacity,
      cutout: mat.transparent || !!mat.alphaTest,
      double: mat.side === T.DoubleSide,
      metal: mat.metalness || 0,
      roughness: mat.roughness,
      groups: m.userData.groups,
      xyz: arr(a.position.array),
      indices: g.index ? arr(g.index.array) : null,
      uv: a.uv ? arr(a.uv.array) : null,
      colors: a.color ? arr(a.color.array) : null,
    };
    if (m.isInstancedMesh) {
      one.instances = arr(m.instanceMatrix.array.slice(0, m.count * 16));
      if (m.instanceColor) one.tints = arr(m.instanceColor.array.slice(0, m.count * 3));
    }
    const name = 'mesh' + meta.objects.length + '.json';
    await emitFile(name, JSON.stringify(one));
    meta.objects.push(name);
  }
  await emitFile('scene.json', JSON.stringify(meta));
  renderer.dispose();
  return [meta.objects.length, textures.size];
}
(async () => {
  fs.mkdirSync(output, { recursive: true });
  const browser = await chromium.launch({
    channel: process.env.CHROME_CHANNEL || 'chrome',
    headless: true,
    args: ['--enable-unsafe-swiftshader'],
  });
  try {
    const page = await browser.newPage();
    await page.exposeFunction('emitFile', (file, content) => {
      if (!/^[a-z_0-9]+\.(json|png|jpg)$/.test(file)) throw Error('Invalid asset name');
      fs.writeFileSync(path.join(output, file), content, file.endsWith('.json') ? 'utf8' : 'base64');
    });
    const html = fs.readFileSync(source, 'utf8');
    const stop = html.indexOf('/* The UI is a deterministic reader');
    if (stop < 0) throw Error('Missing player section, rebuild the HTML first.');
    const errors = [];
    page.on('pageerror', (error) => errors.push(error));
    await page.setContent(html.slice(0, stop) + '</script></body></html>');
    if (errors.length) throw errors[0];
    const [meshes, images] = await page.evaluate(exportScene);
    console.log('Exported', meshes, 'mesh groups and', images, 'atlases to', output);
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
