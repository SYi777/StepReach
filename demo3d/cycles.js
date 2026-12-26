/* Match the Cycles camera sensor to the playback camera. This draws only
 * the static radiance. The campus mesh still writes depth so a passing robot,
 * its route and road closures can disappear behind a building. */
function shaheCycles(T, scene, renderer, photos, towers) {
  const environment = scene.children.filter((o) => o.isMesh || o.isLine || o.isGroup);
  const depth = new T.MeshBasicMaterial({ colorWrite: false, side: T.DoubleSide });
  const surfaces = new Set(towers);
  const maps = new Map();
  const u = {
    frameImage: { value: null },
    zenith: { value: new T.Texture(photos.sky) },
    orientation: { value: new T.Matrix3() },
    sensor: { value: new T.Vector2() },
    aperture: { value: new T.Vector2() },
    panorama: { value: false },
  };
  u.zenith.value.colorSpace = T.SRGBColorSpace;
  u.zenith.value.wrapS = T.RepeatWrapping;
  u.zenith.value.needsUpdate = true;
  const screen = new T.Mesh(
    new T.PlaneGeometry(2, 2),
    new T.ShaderMaterial({
      depthTest: false,
      depthWrite: false,
      uniforms: u,
      vertexShader: `
      varying vec2 screenXY;
      void main() {
        screenXY=position.xy;
        gl_Position=vec4(position.xy,0.,1.);
      }`,
      fragmentShader: `
      uniform sampler2D frameImage,zenith;
      uniform mat3 orientation;
      uniform vec2 sensor;
      uniform vec2 aperture;
      uniform bool panorama;
      varying vec2 screenXY;
      void main() {
        vec2 ray=screenXY*sensor;
        vec2 uv;
        vec3 d=normalize(orientation*vec3(ray,-1.));
        if(panorama){

          uv.x=.5+atan(d.x,-d.z)/6.283185307;
          uv.y=(asin(clamp(d.y,-1.,1.))+1.570796327)/(1.570796327+aperture.y);
        }else{
          uv=.5+.5*ray/aperture;
        }
        // atan changes by a whole turn across the south meridian. Wrap the
        // derivatives too, so the sampler never fetches an entire coarse mip.
        #if __VERSION__ >= 300
          vec2 dx=dFdx(uv), dy=dFdy(uv);
          dx.x-=floor(dx.x+.5);
          dy.x-=floor(dy.x+.5);
          gl_FragColor=textureGrad(frameImage,uv,.75*dx,.75*dy);
        #else
          gl_FragColor=texture2D(frameImage,uv,-.42);
        #endif
        if(panorama && aperture.y<.4){
          float altitude=asin(clamp(d.y,0.,1.));
          vec2 skyUV=vec2(uv.x+.32,.523+altitude*.31831);
          #if __VERSION__ >= 300
            vec3 sky=textureGrad(zenith,skyUV,dx,dy).rgb;
          #else
            vec3 sky=texture2D(zenith,skyUV).rgb;
          #endif
          gl_FragColor.rgb=mix(gl_FragColor.rgb,sky,smoothstep(.0,.24,altitude)*.79);
        }
        #include <colorspace_fragment>
      }`,
    }),
  );
  screen.frustumCulled = false;
  screen.renderOrder = -100;
  screen.visible = false;
  scene.add(screen);
  const stored = environment.map((o) => ({ o, material: o.material, visible: o.visible }));
  return function draw(camera, mode, lens) {
    if (!mode || !lens || !photos[mode]) return false;
    const pano = lens.length === 4;
    const im = photos[mode];
    const ty = Math.tan((camera.fov * Math.PI) / 360);
    const tx = ty * camera.aspect;
    const sy = lens[pano ? 3 : 5],
      sx = (sy * im.width) / im.height;
    if (!pano && (tx > sx || ty > sy)) return false;
    if (!maps.has(mode)) {
      const t = new T.Texture(im);
      t.colorSpace = T.SRGBColorSpace;
      if (pano) t.wrapS = T.RepeatWrapping;
      t.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
      t.needsUpdate = true;
      // Retain a single panoramic texture on the GPU, particularly on tablets.
      for (const [key, previous] of maps) {
        if (key === 'sphere' || key.endsWith('360') || key.startsWith('door') || key.startsWith('view_')) {
          previous.dispose();
          maps.delete(key);
        }
      }
      maps.set(mode, t);
    }
    u.frameImage.value = maps.get(mode);
    u.sensor.value.set(tx, ty);
    u.aperture.value.set(sx, sy);
    u.orientation.value.setFromMatrix4(camera.matrixWorld);
    u.panorama.value = pano;
    const updateShadows = renderer.shadowMap.needsUpdate;
    renderer.shadowMap.needsUpdate = false;
    screen.visible = true;
    try {
      for (const item of stored) {
        const o = item.o;
        item.visible = o.visible;
        item.material = o.material;
        if (surfaces.has(o)) o.material = depth;
        else o.visible = false;
      }
      renderer.render(scene, camera);
    } finally {
      renderer.shadowMap.needsUpdate = updateShadows;
      screen.visible = false;
      for (const { o, material, visible } of stored) {
        if (material) o.material = material;
        o.visible = visible;
      }
    }
    return true;
  };
}
