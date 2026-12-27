// A calibrated shot aims at the facade. Move its pivot back along the
// original optical axis when orbiting in a narrow court. The first
// pixel of a drag retains the original eye and viewing direction.
function shaheCourtPivot(eye, target, dir, site) {
  const distance = eye.distanceTo(target);
  const back = Math.min(14, distance * 0.5);
  const horizontal = back * Math.cos(site.pitch);
  target.x += horizontal * Math.sin(site.az);
  target.y += back * Math.sin(site.pitch);
  target.z += horizontal * Math.cos(site.az);
  eye.copy(target).addScaledVector(dir, distance - back);
  if (eye.y < 1.57) {
    eye.y = 1.57;
    dir.copy(eye).sub(target).normalize();
  }
}

// Move an orbit eye that falls inside masonry to the nearest exterior
// interval along the viewing ray. Keep the azimuth, pitch and look-at
// unchanged. Open courtyards and the space under a skybridge stay usable.
function shaheClearEye(eye, target, dir, buildings, inCourt = false) {
  const distance = eye.distanceTo(target);
  const spans = [];
  let limit = distance;
  const dx = dir.x,
    dy = -dir.z,
    ox = target.x,
    oy = -target.z;
  const flat = dx * dx + dy * dy;
  if (flat < 1e-7) return;
  for (const b of buildings) {
    // The elevation changes when a correction moves the eye along an
    // inclined ray. Intersect the full ray with the vertical slab, even
    // when the original eye is below a bridge or above a lower roof.
    let low = -Infinity, high = Infinity;
    if (!inCourt) {
      const base = (b.lift || 0) - .35, roof = b.h + 1.25;
      if (Math.abs(dir.y) < 1e-8) {
        if (eye.y < base || eye.y > roof) continue;
      } else {
        const t0 = base <= .6 ? (dir.y < 0 ? Infinity : -Infinity) : (base - target.y) / dir.y;
        const t1 = (roof - target.y) / dir.y;
        low = Math.min(t0, t1);
        high = Math.max(t0, t1);
        if (high <= 0) continue;
      }
    }
    const crossings = [];
    let [x, y] = b.pts[b.pts.length - 1];
    for (const [u, v] of b.pts) {
      const a = dx * (y - oy) - dy * (x - ox),
        z = dx * (v - oy) - dy * (u - ox);
      if ((a > 0) !== (z > 0)) {
        const t = a / (a - z);
        crossings.push((dx * (x + (u - x) * t - ox) + dy * (y + (v - y) * t - oy)) / flat);
      }
      x = u;
      y = v;
    }
    crossings.sort((m, n) => m - n);
    for (let j = 1; j < crossings.length; j += 2) {
      // From inside the court stop in front of the first wall, even if
      // the desired camera would emerge beyond the far side of the wing.
      const margin = inCourt && b.id === '919010294' ? 4.52 : 1.32;
      const a = Math.max(low, crossings[j - 1] - margin);
      const end = Math.min(high, crossings[j] + 1.32);
      if (end <= a) continue;
      if (inCourt && a > 0 && a < limit && target.y + a * dir.y <= b.h + 0.52) limit = a;
      if (end > 0) spans.push([a, end]);
    }
  }
  if (inCourt) {
    eye.copy(target).addScaledVector(dir, limit);
    return;
  }
  spans.sort((a, b) => a[0] - b[0]);
  let l = Infinity,
    r = -Infinity;
  for (const [a, b] of spans) {
    if (a > r) {
      if (l <= distance && distance < r) break;
      l = a;
    }
    r = Math.max(r, b);
  }
  if (distance < l || distance >= r) return;
  const safe = l > Math.max(3.6, distance * 0.19) && distance - l < r - distance ? l : r;
  eye.copy(target).addScaledVector(dir, safe);
  eye.y = Math.max(0.6, eye.y);
}

/* Free-orbit lighting. The fixed cameras use the radiance from Cycles.
 * The moving camera needs its own depth buffer, including the vehicle,
 * the back sides of walls and whichever trees survived the cutaway. */
function shaheOrbit(T, renderer, scene, fixtures, sky, stone, localSky) {
  const hardware = renderer.capabilities;
  const render = (camera) => renderer.render(scene, camera);
  if (!hardware.isWebGL2) return render;

  // All physical dimensions in metres. Reconstruct the plane of each
  // instanced wall in world space, so brick courses meet across the piers.
  const plaster = fixtures.material;
  plaster.onBeforeCompile = (shader) => {
    shader.uniforms.skyColour = { value: sky };
    shader.uniforms.roughStone = { value: stone };
    shader.vertexShader =
      'varying vec3 positionM,normalM;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
      #include <begin_vertex>
      positionM=(modelMatrix*instanceMatrix*vec4(position,1.)).xyz;
      normalM=normalize(mat3(modelMatrix*instanceMatrix)*normal);
    `,
      );
    shader.fragmentShader =
      `
    varying vec3 positionM,normalM;
    uniform sampler2D skyColour,roughStone;
    float stain(vec2 p){
      vec3 q=fract(vec3(p.xyx)*vec3(.1031,.103,.0973));
      q+=dot(q,q.yzx+33.33);
      return fract((q.x+q.y)*q.z);
    }
    ` +
      shader.fragmentShader.replace(
        '#include <color_fragment>',
        `
    #include <color_fragment>
    vec3 c = diffuseColor.rgb, N=normalize(normalM);
    vec3 V = normalize(cameraPosition-positionM);
    float vertical=1.-abs(N.y);
    vec2 metres=mix(positionM.xz,vec2(dot(positionM.xz,vec2(N.z,-N.x)),positionM.y),vertical);
    float brick=smoothstep(.023,.096,c.r-1.64*c.g)*vertical;
    vec2 texel=metres/vec2(.248,.073);
    vec2 dd=fwidth(texel);
    texel.x+=.5*mod(floor(texel.y),2.);
    vec2 edge=abs(fract(texel)-.5);
    vec2 seam=smoothstep(vec2(.482,.449)-dd*.49,vec2(.49,.46)+dd*.49,edge);
    float joint=max(seam.x,seam.y);
    float nearDetail=1.-smoothstep(.30,1.25,max(dd.x,dd.y));
    float randomTone=stain(floor(texel));
    vec3 tile=texture2D(roughStone,metres/3.7).rgb;
    float glass=smoothstep(.026,.085,c.b-c.r)*vertical*(1.-smoothstep(.24,.51,c.r));
    float mineral=smoothstep(.082,.24,c.r)*(1.-glass);
    c*=1.+mineral*.26*clamp((tile.r-.275)*2.,-.41,.51);
    // Long rain traces, fine aggregate and coping wear use metre-space
    // coordinates, independent of object bounds or the orbit angle.
    float nearSurface=1.-smoothstep(40.,235.,distance(cameraPosition,positionM));
    vec3 streak=texture2D(roughStone,metres*vec2(.47,.061)).rgb;
    vec3 fleck=texture2D(roughStone,metres*1.13).rgb;
    float runoff=clamp(streak.r*.78+streak.g*.22-.24,-.16,.22);
    float grain=clamp(fleck.r-.24,-.19,.29);
    float patina=mineral*(.36+.64*nearSurface);
    c*=1.+patina*(runoff*vertical*.54+grain*.39);
    c*=1.+brick*nearDetail*(randomTone-.52)*.235;
    c=mix(c,vec3(.39,.301,.248),brick*nearDetail*joint*.62);
    // Neutral wall returns reflect less sky near the pavement.
    c*=mix(1.,.74+.26*smoothstep(.0,1.44,positionM.y),vertical*mineral);
    vec3 ray=reflect(-V,N);
    vec2 uv=vec2(fract(atan(ray.z,ray.x)*.159155+.57),.522+.39*max(0.,ray.y));
    vec3 outside=mix(vec3(.034,.052,.042),texture2D(skyColour,uv).rgb*vec3(.55,.72,.84),smoothstep(-.09,.13,ray.y));
    float fresnel=pow(1.-abs(dot(V,N)),4.);
    diffuseColor.rgb=mix(c,outside,glass*(.13+.48*fresnel+.15*smoothstep(-.01,.26,ray.y)));
    `,
      );
  };
  plaster.customProgramCacheKey = () => 'shahe-masonry';
  const depth = new T.DepthTexture(1, 1, T.UnsignedIntType);
  const target = new T.WebGLRenderTarget(1, 1, {
    depthTexture: depth,
    type: renderer.extensions.has('EXT_color_buffer_float') ? T.HalfFloatType : T.UnsignedByteType,
    samples: Math.min(4, hardware.maxSamples),
  });
  const size = new T.Vector2();
  const uniforms = {
    beauty: { value: target.texture },
    zBuffer: { value: depth },
    pixel: { value: new T.Vector2() },
    slope: { value: new T.Vector2() },
    clipRange: { value: new T.Vector2() },
  };
  const pass = new T.ShaderMaterial({
    uniforms,
    depthWrite: false,
    depthTest: false,
    vertexShader: `
    varying vec2 coord;
    void main(){coord=uv;gl_Position=vec4(position.xy,0.,1.);}
    `,
    fragmentShader: `
    varying vec2 coord;
    uniform sampler2D beauty,zBuffer;
    uniform vec2 pixel,slope,clipRange;
    vec3 xyz(vec2 p){
      float d=texture2D(zBuffer,p).r;
      float z=clipRange.x/(1.-d*(1.-clipRange.x/clipRange.y));
      return vec3(slope*(p*2.-1.),-1.)*z;
    }
    vec3 shorter(vec3 a,vec3 b){return abs(a.z)<abs(b.z)?a:b;}
    float occlusion(vec3 P){
      // Use the closer neighbour on either side of a silhouette.
      vec3 dx=shorter(xyz(coord+vec2(pixel.x,0.))-P,P-xyz(coord-vec2(pixel.x,0.)));
      vec3 dy=shorter(xyz(coord+vec2(0.,pixel.y))-P,P-xyz(coord-vec2(0.,pixel.y)));
      vec3 N=normalize(cross(dx,dy));
      float metre=-2.*P.z*slope.y*pixel.y;
      float radius=clamp(metre*56.,.38,4.2);
      float rpx=min(67.,radius/metre);
      float shade=0.;
      // Interleave four sample phases to stay stable during slow drags.
      float phi=dot(mod(floor(gl_FragCoord.xy),2.),vec2(1.571,3.14159));
      vec2 ray=vec2(cos(phi),sin(phi));
      for(int i=0;i<16;i++){
        float t=(float(i)+.6)/16.;
        vec2 delta=ray*(1.2+rpx*t*t)*pixel;
        vec3 D=xyz(coord+delta)-P;
        float lenD=max(length(D),.0001);
        float above=max(0.,(dot(N,D)-.12*metre)/lenD-.085);
        float inside=1.-smoothstep(radius*.13,radius,lenD);
        shade+=above*inside;
        ray=mat2(-.73737,.67549,-.67549,-.73737)*ray;
      }
      return smoothstep(1.6,9.,rpx)*min(.5,shade*.129);
    }
    void main(){
      vec3 P=xyz(coord);
      vec4 colour=texture2D(beauty,coord);
      if(P.z>-510.){
        float ao=occlusion(P);
        colour.rgb*=vec3(1.)-ao*vec3(1.,.96,.90);
        // Gentle photographic shoulder. Keep the campus signs legible.
        vec3 c=max(colour.rgb,vec3(0.));
        vec3 graded=c*1.12/(.96+.28*c);
        colour.rgb=mix(pow(graded,vec3(1.058)),c,smoothstep(225.,500.,-P.z));
      }
      gl_FragColor=colour;
      #include <colorspace_fragment>
    }`,
  });
  const plane = new T.Mesh(new T.PlaneGeometry(2, 2), pass);
  plane.frustumCulled = false;
  const ortho = new T.Camera();
  // Capture the static surroundings once per landmark on first rotation.
  // Unbind the previous cubemap during capture to avoid framebuffer feedback.
  const probeTarget = new T.WebGLCubeRenderTarget(128, {
    generateMipmaps: true,
    minFilter: T.LinearMipmapLinearFilter,
  });
  const probe = new T.CubeCamera(0.15, 5400, probeTarget);
  let previous = null;
  function reflect(id, camera) {
    if (!id) {
      localSky.value = null;
      return;
    }
    if (id !== previous) {
      const hidden = scene.children.filter((o) => o.visible && o.userData.animate);
      localSky.value = null;
      for (const o of hidden) o.visible = false;
      try {
        probe.position.copy(camera.position);
        probe.update(renderer, scene);
        previous = id;
      } finally {
        for (const o of hidden) o.visible = true;
      }
    }
    localSky.value = probeTarget.texture;
  }
  return (camera, id) => {
    reflect(id, camera);
    renderer.getDrawingBufferSize(size);
    if (!size.x || !size.y || size.x * size.y > 5500000) return render(camera);
    if (size.x !== target.width || size.y !== target.height) target.setSize(size.x, size.y);
    uniforms.pixel.value.set(1 / size.x, 1 / size.y);
    uniforms.clipRange.value.set(camera.near, camera.far);
    uniforms.slope.value.set(1 / camera.projectionMatrix.elements[0], 1 / camera.projectionMatrix.elements[5]);
    const prev = renderer.getRenderTarget();
    try {
      renderer.setRenderTarget(target);
      render(camera);
    } finally {
      renderer.setRenderTarget(prev);
    }
    renderer.render(plane, ortho);
  };
}
