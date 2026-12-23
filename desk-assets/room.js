import * as THREE from './vendor/three.module.min.js';
import { HDRLoader } from './vendor/HDRLoader.js';

export const skyMix = { value: 0 };
export const viewDim = { value: 1 };
let compactRoom = false;
const roomHeading = { value: .664 };

const skyCentre = new THREE.Vector3(0, 1.34, 0);
let skyUniforms;
const skySampling = `
  uniform sampler2D roomPhoto, duskPhoto;
  uniform float mixAmount, dim, roomHeading;
  uniform vec3 skyCentre;
  // Intersect the eye ray with a fixed floor and dome. Both cameras in a
  // stereo pair sample the very same world point, including through glass.
  vec3 landscapeDirection(vec3 eye, vec3 ray) {
    vec3 rel = eye - skyCentre;
    float b = dot(rel, ray);
    float t = -b + sqrt(max(0., b*b + 36. - dot(rel, rel)));
    if (ray.y < -.0001) t = min(t, -eye.y / ray.y);
    return normalize(rel + t * ray);
  }
  vec2 uvFor(vec3 d) {
    return vec2(atan(d.x, -d.z) / 6.2831853, asin(clamp(d.y,-1.,1.)) / 3.14159265 + .5);
  }
  vec3 sampleRoom(vec3 eye, vec3 ray, float frost) {
    // The photographed room has planar walls. Intersect them in the
    // room's own axes so vertical wardrobe doors keep their perspective.
    float angle = (.61 - roomHeading) * 6.2831853;
    mat2 axes = mat2(cos(angle), -sin(angle), sin(angle), cos(angle));
    vec3 p = eye - skyCentre, d = ray;
    p.xz = axes * p.xz;
    d.xz = axes * d.xz;
    vec3 farWall = mix(vec3(-2.23, -skyCentre.y, -3.1), vec3(3.0, 1.48, 3.02), step(vec3(0.), d));
    vec3 t = (farWall - p) / (mix(vec3(-1.), vec3(1.), step(vec3(0.), d)) * max(abs(d), vec3(.000001)));
    vec3 hit = eye + ray * min(t.x,min(t.y,t.z));
    vec3 relativeHit = hit - skyCentre;
    vec3 fromProbe = normalize(relativeHit);
    // Calibrate the carpet footprint to the seated eye. Keep the same
    // azimuth at every height so the printed frames and joinery stay straight.
    float ground = smoothstep(.04, .62, -fromProbe.y);
    fromProbe.y *= 1. + .94 * ground;
    fromProbe = normalize(fromProbe);
    vec2 uv = uvFor(fromProbe) + vec2(roomHeading, -.022 * (1. - fromProbe.y * fromProbe.y));
    vec3 room = textureLod(roomPhoto, uv, 1.45 + frost).rgb;
    // At the stitched pole use a planar sample of the same photographed
    // carpet, feathered into its surroundings instead of stretching one texel.
    if (hit.y < .001) {
      float pole = 1. - smoothstep(.10, .47, length(relativeHit.xz));
      vec2 carpetUV = vec2(.235, .13) + relativeHit.xz * vec2(.10, .095);
      room = mix(room, textureLod(roomPhoto, carpetUV, 1.45 + frost).rgb, pole);
    }
    vec2 hillUV = uvFor(landscapeDirection(eye, ray)) + vec2(.595, 0.);
    vec3 dusk = textureLod(duskPhoto, hillUV, 1.1 + frost).rgb;
    return mix(room, dusk, mixAmount) * dim;
  }
`;

// The transmitted image contains a diffuse lobe and a narrower, forward-scattered lobe.
// The second sample preserves silhouettes of the real window mullions in the frosted glass.
export function frostPhotograph(material) {
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, skyUniforms);
    shader.vertexShader = 'varying vec3 frostWorld;\n' + shader.vertexShader;
    shader.vertexShader = shader.vertexShader.replace('#include <worldpos_vertex>', `
      #include <worldpos_vertex>
      frostWorld = (modelMatrix * vec4(transformed, 1.)).xyz;
    `);
    shader.fragmentShader = 'varying vec3 frostWorld;\n' + skySampling + shader.fragmentShader;
    shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', `
      vec3 ray = normalize(frostWorld - cameraPosition);
      vec3 frostColor = sampleRoom(cameraPosition, ray, 1.35);
      vec3 transmittedRoom = mix(outgoingLight, frostColor, .58);
      outgoingLight = vec3(.045, .050, .056) + .77 * transmittedRoom / (1. + .35 * transmittedRoom);
      #include <opaque_fragment>
    `);
  };
}

// A wide curtained opening softens the directional daylight. Project the same window
// onto every surface, so a book and the oak immediately beside it share one pool of light.
export function filterWindowLight(material) {
  const prior = material.onBeforeCompile.bind(material);
  material.onBeforeCompile = shader => {
    prior(shader);
    shader.uniforms.duskAmount = skyMix;
    shader.vertexShader = 'varying vec3 litWorldPosition;\n' + shader.vertexShader;
    shader.vertexShader = shader.vertexShader.replace('#include <worldpos_vertex>', `
      #include <worldpos_vertex>
      litWorldPosition = (modelMatrix * vec4(transformed, 1.)).xyz;
    `);
    shader.fragmentShader = 'uniform float duskAmount; varying vec3 litWorldPosition;\n' + shader.fragmentShader;
    shader.fragmentShader = shader.fragmentShader.replace('#include <lights_fragment_end>', `
      #include <lights_fragment_end>
      vec2 p = litWorldPosition.xz + vec2(0., .70) + (litWorldPosition.y - .74) * vec2(.52, .73);
      float across = p.x - .42 * (p.y + .8);
      float light = smoothstep(-1.03, -.75, across) * (1. - smoothstep(.22, .54, across));
      float transom = smoothstep(.006, .083, abs(across + .32));
      float sill = smoothstep(.01, .09, abs(p.y + .32 * p.x + .85));
      float daylight = mix(.33, 1.16, light * mix(.48, 1., transom) * mix(.72, 1., sill));
      reflectedLight.directDiffuse *= mix(daylight, 1., duskAmount);
      reflectedLight.directSpecular *= mix(daylight, 1., duskAmount);
    `);
  };
  // The oak has an additional colour-grade hook; keep its program distinct from the page stock.
  material.customProgramCacheKey = () => 'daylit-' + (material.name || material.type);
}

// Pan the HDR pixels before convolution so the reflections face the same way as the visible room.
function alignLighting(texture, centreU) {
  const { data, width, height } = texture.image;
  const channels = data.length / (width * height);
  const stride = width * channels;
  const shift = Math.round((centreU - .25) * width) * channels;
  const scanline = new data.constructor(stride);
  for (let y = 0; y < height; y++) {
    const row = data.subarray(y * stride, (y + 1) * stride);
    scanline.set(row);
    row.set(scanline.subarray(shift));
    row.set(scanline.subarray(0, shift), stride - shift);
  }
  texture.needsUpdate = true;
}

function prepareLightingBlend(renderer, maps) {
  const a = maps[0].texture, b = maps[1].texture;
  const target = new THREE.WebGLRenderTarget(maps[0].width, maps[0].height, {
    type: a.type, format: a.format, colorSpace: a.colorSpace,
    depthBuffer: false, generateMipmaps: false
  });
  target.texture.mapping = THREE.CubeUVReflectionMapping;
  const quadScene = new THREE.Scene();
  const quadCamera = new THREE.Camera();
  const material = new THREE.ShaderMaterial({
    uniforms: { day: { value: a }, dusk: { value: b }, amount: skyMix },
    vertexShader: `
      varying vec2 at;
      void main() { at = uv; gl_Position = vec4(position.xy, 0., 1.); }`,
    fragmentShader: `
      varying vec2 at;
      uniform sampler2D day, dusk;
      uniform float amount;
      void main() { gl_FragColor = mix(texture2D(day, at), texture2D(dusk, at), amount); }`,
    depthTest: false, depthWrite: false, toneMapped: false
  });
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
  quad.frustumCulled = false;
  quadScene.add(quad);
  return t => {
    if (t === 0 || t === 1) return maps[t].texture;
    const previous = renderer.getRenderTarget();
    const xr = renderer.xr.enabled;
    renderer.xr.enabled = false;
    renderer.setRenderTarget(target);
    renderer.render(quadScene, quadCamera);
    renderer.setRenderTarget(previous);
    renderer.xr.enabled = xr;
    return target.texture;
  };
}


export async function buildRoom(scene, renderer, photo) {
  const dir = 'desk-assets/panoramas/';
  const hdr = new HDRLoader();
  const [room, dusk, dayLight, duskLight] = await Promise.all([
    photo(dir + 'room.jpg'), photo(dir + 'landscape.jpg'),
    hdr.loadAsync(dir + 'lythwood_room_1k.hdr'), hdr.loadAsync(dir + 'kiara_9_dusk_1k.hdr')
  ]);
  alignLighting(dayLight, .664);
  alignLighting(duskLight, .595);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const environmentMaps = [dayLight, duskLight].map(texture => {
    const filtered = pmrem.fromEquirectangular(texture);
    texture.dispose();
    return filtered;
  });
  pmrem.dispose();
  const blendLighting = prepareLightingBlend(renderer, environmentMaps);
  // Warm the intermediate radiance pass while the photographs load, before the first dial gesture.
  blendLighting(.5);
  for (const map of [room, dusk]) map.wrapS = THREE.RepeatWrapping;
  skyUniforms = {
    roomPhoto: { value: room }, duskPhoto: { value: dusk }, mixAmount: skyMix,
    dim: viewDim, roomHeading, skyCentre: { value: skyCentre }
  };
  const sky = new THREE.Mesh(new THREE.SphereGeometry(6, 48, 32), new THREE.ShaderMaterial({
    uniforms: skyUniforms,
    vertexShader: `
      varying vec3 direction;
      void main() {
        direction = (modelMatrix * vec4(position, 1.)).xyz;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
      }`,
    fragmentShader: skySampling + `
      varying vec3 direction;
      void main() {
        gl_FragColor = vec4(sampleRoom(cameraPosition, normalize(direction - cameraPosition), 0.), 1.);
        #include <colorspace_fragment>
      }`,
    side: THREE.BackSide, depthWrite: false, toneMapped: false
  }));
  sky.position.set(0, skyCentre.y, .70);
  sky.renderOrder = -100;
  scene.add(sky);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(12, 12),
    new THREE.ShadowMaterial({ color: 0x36291c, opacity: .12, depthWrite: false }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.z = -.84;
  floor.receiveShadow = true;
  scene.add(floor);
  const sun = new THREE.DirectionalLight(0xfff3dc, 2);
  sun.position.set(-1.4, 3.4, -2.7);
  sun.target.position.set(0, .74, -.8);
  sun.castShadow = true;
  Object.assign(sun.shadow.camera, { left: -1.6, right: 1.6, top: 1.6, bottom: -1.6, near: .1, far: 6 });
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.radius = 5.5;
  sun.shadow.blurSamples = 10;
  sun.shadow.normalBias = .0008;
  sun.shadow.bias = -.00015;
  scene.add(sun, sun.target);
  return t => {
    skyMix.value = t;
    scene.environment = blendLighting(t);
    scene.environmentRotation.y = compactRoom ? (.664 - roomHeading.value) * Math.PI * 2 * (1 - t) : 0;
    scene.environmentIntensity = .87 - .18 * t;
    sun.color.set(0xfffaf1).lerp(new THREE.Color(0xc5d6ef), t);
    sun.intensity = 1.9 - 1.28 * t;
  };
}


export function frameRoomForPhone(compact) {
  compactRoom = compact;
  skyCentre.set(0, compact ? 1.58 : 1.34, compact ? .30 : 0);
  roomHeading.value = compact ? .646 : .664;
}
