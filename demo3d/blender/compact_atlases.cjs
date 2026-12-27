// Optional lossless compression of large, generated texture atlases only.
// Usage: node demo3d/blender/compact_atlases.cjs outputs/shahe-stage
const fs = require('node:fs');
const path = require('node:path');
const sharp = require('sharp');

async function compact(stage) {
  const scene = JSON.parse(fs.readFileSync(path.join(stage, 'scene.json'), 'utf8'));
  if (!Array.isArray(scene.objects) || !scene.campus) throw Error('Expected a Shahe export directory');
  const names = fs.readdirSync(stage).filter(name => /^atlas[0-9]+[.]png$/.test(name));
  const pixels = src => sharp(src).toColourspace('srgb').ensureAlpha().raw().toBuffer();
  let saved = 0;
  for (const name of names) {
    const file = path.join(stage, name);
    const stat = fs.lstatSync(file);
    if (!stat.isFile() || stat.size < 2600000) continue;
    const original = await pixels(file);
    let opaque = true;
    for (let i = 3; i < original.length; i += 4) {
      if (original[i] !== 255) {
        opaque = false;
        break;
      }
    }
    const image = sharp(file);
    if (opaque) image.removeAlpha();
    const packed = await image.png({adaptiveFiltering: true, compressionLevel: 7}).toBuffer();
    if (packed.length >= stat.size) continue;
    if (!original.equals(await pixels(packed))) throw Error('Pixel mismatch for ' + name);
    // Install only a completely written, pixel-checked version.
    const tmp = file + '.' + process.pid + '.tmp';
    fs.writeFileSync(tmp, packed, {flag: 'wx'});
    fs.renameSync(tmp, file);
    saved += stat.size - packed.length;
    console.log(name, stat.size, '->', packed.length);
  }
  console.log('PNG bytes saved:', saved);
}

compact(path.resolve(process.argv[2] || 'outputs/shahe-stage')).catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});
