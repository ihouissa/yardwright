// The 3D view. It draws only when something moves or changes, and asks for a new model only while the tab is visible.
// World units are metres: x = east, y = up, z = south, origin = the yard's own zero point.
import * as T from './three.module.js';
import {OrbitControls} from './OrbitControls.js';
import {GLTFLoader} from './GLTFLoader.js';
import {placeCopies} from './copies.js';
import {AXIS, HOME} from './site.js';

const POLL_MS = 5000;
export const view = document.getElementById('view');
const {model: FILE = 'yard.glb', changes: CHANGES = 'changes.json', detail: DETAIL} = view.dataset; // a page can show another file
const status = document.getElementById('status');

const renderer = new T.WebGLRenderer({antialias: true, alpha: true, stencil: true}); // the page's own background shows through
renderer.toneMapping = T.NeutralToneMapping;

// Quality steps down by itself when the view turns slowly on this device: [picture sharpness, how far away full detail starts].
const QUALITY = [[1.75, 1], [1.25, .6], [1, 0]];
let quality = 0;
renderer.setPixelRatio(Math.min(devicePixelRatio, QUALITY[0][0]));
renderer.shadowMap.enabled = true;
renderer.shadowMap.autoUpdate = false; // shadows are worked out once for each model, not for each picture
view.prepend(renderer.domElement);
export const canvas = renderer.domElement;
const OUTLINE_VIEW = {value: new T.Vector2(1, 1)};

export const scene = new T.Scene();
export const camera = new T.PerspectiveCamera(40, 1, 3, 3200);
// Light from all sides comes from a painted sky: bright near the sun, blue above, warm from the ground. Glass, paint and water reflect it.
function paintSky() {
  const sky = new T.Mesh(new T.SphereGeometry(50, 32, 16), new T.ShaderMaterial({side: T.BackSide, toneMapped: false,
    vertexShader: 'varying vec3 d; void main() { d = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `varying vec3 d; void main() { vec3 n = normalize(d); float up = n.y;
      vec3 c = up > 0. ? mix(vec3(1.15, 1.2, 1.25), vec3(.36, .56, .86), pow(up, .55)) : mix(vec3(.8, .78, .74), vec3(.34, .33, .31), pow(-up, .4));
      c += vec3(5., 4.4, 3.6) * pow(max(dot(n, normalize(vec3(-.47, .78, -.42))), 0.), 60.);
      gl_FragColor = vec4(c, 1.); }`}));
  const maker = new T.PMREMGenerator(renderer), room = new T.Scene();
  room.add(sky);
  scene.environment = maker.fromScene(room, .02).texture;
  scene.environmentIntensity = .85;
  maker.dispose();
  sky.geometry.dispose();
  sky.material.dispose();
}
paintSky();
const sun = new T.DirectionalLight(0xfff1dc, 3.1);
sun.castShadow = true;
sun.shadow.mapSize.setScalar(view.clientWidth < 700 ? 2048 : 4096); // worked out once for each model
sun.shadow.radius = 2;
sun.shadow.normalBias = .6;
scene.add(sun, sun.target);

export const controls = new OrbitControls(camera, canvas);
Object.assign(controls, {maxPolarAngle: 1.45, minDistance: 25, maxDistance: 1700, screenSpacePanning: false, enableDamping: true, dampingFactor: .12, zoomToCursor: true});

let covered = [0, 0]; // how much of the view the panel covers: left, bottom
const beforeDraw = [];
export const onDraw = f => beforeDraw.push(f);
let queued = false, fly = null;
export function redraw() {
  if (queued) return;
  queued = true;
  requestAnimationFrame(() => {
    queued = false;
    fly?.();
    controls.update(); // the view glides to a stop; a change asks for the next picture
    measure();
    if (portraits.length) paintPortraits();
    if (copies) { copies.update(camera, renderer.shadowMap.needsUpdate, QUALITY[quality][1] * (view.clientWidth < 700 ? .6 : 1)); if (copies.wantsDetail) loadDetail(); }
    renderer.render(scene, camera);
    copies?.afterDraw();
    beforeDraw.forEach(f => f());
  });
}
// How long one picture keeps this device busy: from the start of the drawing to the next free moment. The middle of 10 pictures counts, so one slow picture does nothing.
let costs = [];
export const speed = {ms: null, get quality() { return quality; }, get info() { return renderer.info.render; }};
function measure() {
  if (renderer.shadowMap.needsUpdate) return; // the first picture of a model is always slow
  const start = performance.now();
  requestAnimationFrame(() => {
    costs.push(performance.now() - start);
    if (costs.length < 10) return;
    speed.ms = costs.sort((a, b) => a - b)[5];
    costs = [];
    if (speed.ms > 45 && quality < QUALITY.length - 1) {
      quality++;
      renderer.setPixelRatio(Math.min(devicePixelRatio, QUALITY[quality][0]));
      redraw();
    }
  });
}
controls.addEventListener('change', redraw);
canvas.addEventListener('webglcontextrestored', () => { paintSky(); renderer.shadowMap.needsUpdate = true; redraw(); });

// Move the camera smoothly to a new place. Touching the view stops it.
controls.addEventListener('start', () => { fly = null; });
export function flyTo(target, offset, ms = 900) {
  const from = controls.target.clone(), start = performance.now(), a = new T.Spherical().setFromVector3(camera.position.clone().sub(from)), b = new T.Spherical().setFromVector3(offset);
  b.theta = a.theta + Math.atan2(Math.sin(b.theta - a.theta), Math.cos(b.theta - a.theta)); // the short way round
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) ms = 0;
  fly = () => {
    const t = ms ? Math.min(1, (performance.now() - start) / ms) : 1, e = t < .5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2, mix = (p, q) => p + (q - p) * e;
    controls.target.lerpVectors(from, target, e);
    camera.position.setFromSpherical(new T.Spherical(Math.exp(mix(Math.log(a.radius), Math.log(b.radius))), mix(a.phi, b.phi), mix(a.theta, b.theta))).add(controls.target);
    if (t === 1) fly = null;
    redraw();
  };
  redraw();
}
export function zoom(by) { flyTo(controls.target.clone(), camera.position.clone().sub(controls.target).multiplyScalar(by), 250); }
// Part of the view is under the panel, so put the middle of the picture in the middle of the free part.
export function setCovered(left, bottom) { covered = [left, bottom]; resize(); }

export function look(from, smooth = false) {
  const wide = view.clientWidth - covered[0], high = view.clientHeight - covered[1], far = Math.max(1, 1.38 / (wide / high)) * Math.max(1, view.clientHeight / high * .96);
  const target = new T.Vector3(...HOME.target), offset = from === 'top' ? new T.Vector3(0, HOME.top, 1) : new T.Vector3(...HOME.from);
  offset.multiplyScalar(far);
  if (smooth) return flyTo(target, offset);
  fly = null;
  controls.target.copy(target);
  camera.position.copy(target).add(offset);
  controls.update();
  redraw();
}
function resize() {
  const w = view.clientWidth, h = view.clientHeight;
  if (!w || !h) return;
  renderer.setSize(w, h);
  OUTLINE_VIEW.value.set(w, h);
  camera.aspect = w / h;
  if (covered[0] || covered[1]) camera.setViewOffset(w, h, -covered[0] / 2, covered[1] / 2, w, h); else camera.clearViewOffset();
  camera.updateProjectionMatrix();
  redraw();
}
new ResizeObserver(resize).observe(view);
resize();
look('3d');

// Ground, water, piers and buildings carry blocks. Small things do not. Boats, lifts and machines are in copies.js and never do.
const SMALL = /^(Pile|Slipway_rail|Door|Rib|Window|Clear_window|Skylight|Down_pipe|Roller|Line|Quay_kerb|Lift_pier_rail|Gangway|Office_door|Office_canopy|Gutter|Shed_lamp)/;
let model = null, copies = null, solid = [], boxes = [];
const ray = new T.Raycaster(), DOWN = new T.Vector3(0, -1, 0);
export function heightAt(x, z) {
  ray.set(new T.Vector3(x, 500, z), DOWN);
  const under = solid.filter((_, i) => { const {min, max} = boxes[i]; return x >= min.x && x <= max.x && z >= min.z && z <= max.z; });
  return ray.intersectObjects(under, false)[0]?.point.y ?? null;
}
export function pointAt(clientX, clientY) {
  const b = canvas.getBoundingClientRect();
  ray.setFromCamera(new T.Vector2((clientX - b.left) / b.width * 2 - 1, 1 - (clientY - b.top) / b.height * 2), camera);
  return ray.intersectObjects(solid, false)[0]?.point ?? null;
}

// Block lines on the same surfaces that carry blocks. The graphics card draws them, so they cost nothing to prepare.
const grid = {gridOn: {value: 0}, gridSize: {value: 5}, gridAxis: {value: new T.Vector2(1, 0)}};
export function setGrid(on, {size, angle}) {
  const a = angle * Math.PI / 180;
  grid.gridOn.value = on ? 1 : 0;
  grid.gridSize.value = size;
  grid.gridAxis.value.set(Math.cos(a), Math.sin(a));
  redraw();
}
// Surfaces: joints and stains on concrete, ribs on metal walls and roofs, ripples on water. The graphics card works them out from the place in the yard, so there are no picture files to load.
const SURFACE = {Concrete: 1, Pier: 2, Asphalt: 3, Water: 4, 'White cladding': 5, 'Shed dark': 5, 'Cladding navy': 5, 'Roof light': 5, 'Roof blue grey': 5, Skylight: 5};
const NOISE = `
varying vec3 vPlace, vFace; uniform float gridOn, gridSize; uniform vec2 gridAxis;
float hash(vec2 p) { p = fract(p * vec2(.1234, .3457)); p += dot(p, p + 34.23); return fract(p.x * p.y * 43.17); }
float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
const vec2 YARD = vec2(${AXIS.map(v => v.toFixed(4))}); // direction of the piers and sheds
`;
const PAINT = `
#if SURF == 1 || SURF == 2 || SURF == 3
  vec2 q = vec2(dot(vPlace.xz, YARD), dot(vPlace.xz, vec2(-YARD.y, YARD.x)));
  float px = max(fwidth(q.x), fwidth(q.y));
  if (abs(normalize(vFace).y) > .8) {
    float fine = noise(q * 2.7) * (1. - smoothstep(.1, .5, px)), wide = noise(q * .33) * .6 + noise(q * .09) * .4;
    #if SURF == 3
      diffuseColor.rgb *= .92 + .14 * wide + .12 * (fine - .5);
    #else
      #if SURF == 1
        vec2 slab = vec2(6., 5.);
      #else
        vec2 slab = vec2(3., 400.);
      #endif
      vec2 c = q / slab, d = abs(fract(c - .5) - .5) * slab;
      float joint = 1. - smoothstep(.02, .03 + px * 1.3, min(d.x, d.y));
      float stain = smoothstep(.5, .8, noise(q * .16 + 9.) * .55 + noise(q * .9) * .45);
      diffuseColor.rgb *= 1. + .1 * (hash(floor(c)) - .5) + .16 * (wide - .5) + .1 * (fine - .5) - .2 * stain;
      diffuseColor.rgb *= 1. - .38 * joint * (1. - smoothstep(.12, .7, px));
    #endif
  } else diffuseColor.rgb *= .62 + .3 * noise(vec2((q.x + q.y) * 1.7, vPlace.y * .25)) + .1 * smoothstep(-.6, 1., vPlace.y);
#elif SURF == 4
  diffuseColor.rgb *= .84 + .3 * noise(vPlace.xz * .011) + .1 * noise(vPlace.xz * .06);
#elif SURF == 5
  vec3 n0 = normalize(vFace);
  vec2 along = abs(n0.y) > .9995 ? vec2(-YARD.y, YARD.x) : normalize(vec2(-n0.z, n0.x));
  float u = dot(vPlace.xz, along) / .3, w = fwidth(u);
  diffuseColor.rgb *= 1. - .22 * smoothstep(.28, .5, abs(fract(u) - .5)) * (1. - smoothstep(.25, .8, w));
  diffuseColor.rgb *= .95 + .08 * noise(vec2(u * .06, vPlace.y * .3));
#endif
`;
const RIPPLES = `
#if SURF == 4
  float away = fwidth(vPlace.x) + fwidth(vPlace.z), calm = 1. - smoothstep(.3, 3.5, away);
  vec2 s = vPlace.xz, e = vec2(.35, 0.);
  #define WAVE(p) (noise((p) * .55) * .6 + noise((p).yx * 1.4 + 3.) * .28)
  float h0 = WAVE(s);
  vec3 bend = vec3(h0 - WAVE(s + e.xy), 0., h0 - WAVE(s + e.yx)) * .55 * calm;
  normal = normalize(normal + (viewMatrix * vec4(bend, 0.)).xyz);
#endif
`;
function withGrid(material) {
  const m = material.clone();
  m.defines = {...m.defines, SURF: SURFACE[material.name] ?? 0};
  if (material.name === 'Water') { m.roughness = .13; m.metalness = 0; m.color.set('#17505c'); m.envMapIntensity = .8; }
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, grid);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vPlace, vFace;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvPlace = (modelMatrix * vec4(transformed, 1.)).xyz; vFace = mat3(modelMatrix) * normal;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + NOISE)
      .replace('#include <color_fragment>', '#include <color_fragment>\n' + PAINT)
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n' + RIPPLES)
      .replace('#include <colorspace_fragment>', `if (gridOn > 0. && normalize(vFace).y > .5) {
        vec2 g = vec2(dot(vPlace.xz, gridAxis), dot(vPlace.xz, vec2(-gridAxis.y, gridAxis.x))) / gridSize, d = fwidth(g) + 1e-5;
        vec2 line = 1. - smoothstep(vec2(0.), d * 1.1, abs(fract(g - .5) - .5));
        float dark = step(.18, dot(gl_FragColor.rgb, vec3(.3, .6, .1))), seen = 1. - smoothstep(.15, .5, max(d.x, d.y));
        gl_FragColor.rgb = mix(gl_FragColor.rgb, mix(vec3(1.), vec3(.02, .08, .1), dark), .13 * seen * max(line.x, line.y));
      }
      #include <colorspace_fragment>`);
  };
  return m;
}

// Show or hide named parts of the model: test(name) for the parts, on or off.
export function setVisible(test, on) {
  model?.traverse(o => { if (test(o.name) && !o.userData.asset) o.visible = on; });
  copies?.setVisible(test, on);
  renderer.shadowMap.needsUpdate = true;
  redraw();
}

// Boats, lifts, machines, vehicles and people: {id, kind, name, length, ...}. The app can find, move or hide each one by its id.
export const items = () => [...copies?.items.values() ?? []].map(i => i.info);
export function itemAt(clientX, clientY) {
  const b = canvas.getBoundingClientRect();
  ray.setFromCamera(new T.Vector2((clientX - b.left) / b.width * 2 - 1, 1 - (clientY - b.top) / b.height * 2), camera);
  const hit = copies?.hit(ray);
  return hit && hit.distance < (ray.intersectObjects(solid, false)[0]?.distance ?? Infinity) + .05 ? hit.item.info : null;
}
export const itemSpot = id => { const n = copies?.nodeOf(id); return n ? {x: n.position.x, z: n.position.z, turn: 2 * Math.atan2(n.quaternion.y, n.quaternion.w)} : null; };
export const itemPlace = id => copies?.placeOf(id) ?? null; // {center, size}
// // An outline round one thing. First its shape is marked, then a slightly larger shape is drawn only outside the mark. It shows through things in front, so you can always find it.
const outline = (ref, color, width) => {
  const mark = new T.MeshBasicMaterial({colorWrite: false, depthWrite: false, depthTest: false, transparent: true, side: T.DoubleSide, stencilWrite: true, stencilRef: ref, stencilZPass: T.ReplaceStencilOp});
  const line = new T.ShaderMaterial({transparent: true, depthWrite: false, depthTest: false, side: T.DoubleSide, toneMapped: false, stencilWrite: true, stencilRef: ref, stencilFunc: T.NotEqualStencilFunc,
    uniforms: {color: {value: new T.Color(color)}, width: {value: width}, seen: OUTLINE_VIEW},
    vertexShader: `uniform vec2 seen; uniform float width; void main() { vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.); vec2 n = (projectionMatrix * vec4(mat3(modelViewMatrix) * normal, 0.)).xy * seen; p.xy += (length(n) > 1e-6 ? normalize(n) : vec2(0.)) * width * 2. / seen * p.w; gl_Position = p; }`,
    fragmentShader: 'uniform vec3 color; void main() { gl_FragColor = linearToOutputTexel(vec4(color, 1.)); }'});
  return {mark, line};
};
const LINES = {chosen: outline(1, '#2563eb', 3.5), hover: outline(2, '#18181b', 2)};
function paintLines() { // the colours come from the look, and follow light and dark
  const look = getComputedStyle(document.documentElement);
  for (const [how, name] of [['chosen', '--fam-accent'], ['hover', '--fam-ink']]) { const c = look.getPropertyValue(name).trim(); if (c) LINES[how].line.uniforms.color.value.set(c); }
}
paintLines();
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => { paintLines(); redraw(); });
const glow = {chosen: new T.Group(), hover: new T.Group()}, lit = {chosen: null, hover: null};
scene.add(glow.chosen, glow.hover);
export function lightUp(id, how = 'chosen') {
  lit[how] = id;
  glow[how].clear();
  for (const {geometry, matrix} of id && copies?.shapesOf(id) || []) {
    for (const step of ['mark', 'line']) {
      const m = new T.Mesh(geometry, LINES[how][step]);
      m.renderOrder = (how === 'hover' ? 20 : 10) + (step === 'line');
      m.matrixAutoUpdate = false;
      m.matrix.copy(matrix);
      m.frustumCulled = false;
      glow[how].add(m);
    }
  }
  redraw();
}
// Small side views of things, drawn from the model itself, away from the main picture.
const portraits = [], studio = new T.Scene(), eye = new T.OrthographicCamera(), detailListeners = [];
export const onDetail = f => detailListeners.push(f);
{ const lamp = new T.DirectionalLight(0xfff6e8, 2.6); lamp.position.set(-.4, .8, .7); studio.add(lamp, new T.HemisphereLight(0xffffff, 0xa9b6ba, 1.1)); }
export function portrait(canvas, id, done) { portraits.push({canvas, id, done}); redraw(); }
function paintPortraits() {
  const seat = new T.Group(), curve = v => v <= .0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - .055;
  studio.environment = scene.environment;
  studio.environmentIntensity = .8;
  studio.add(seat);
  for (const {canvas, id, done} of portraits.splice(0, 6)) {
    const node = copies?.nodeOf(id), w = canvas.width, h = canvas.height;
    if (!node || !w || !h) continue;
    const at = node.getWorldPosition(new T.Vector3()), back = new T.Matrix4().compose(at, node.getWorldQuaternion(new T.Quaternion()), new T.Vector3(1, 1, 1)).invert(), box = new T.Box3(), made = [];
    seat.clear();
    for (const {geometry, matrix, material, color} of copies.shapesOf(id)) {
      let m = material;
      if (color) { m = material.clone(); m.color.copy(color); made.push(m); }
      const o = new T.Mesh(geometry, m);
      o.matrixAutoUpdate = false;
      o.matrix.multiplyMatrices(back, matrix);
      if (!geometry.boundingBox) geometry.computeBoundingBox();
      box.union(geometry.boundingBox.clone().applyMatrix4(o.matrix));
      seat.add(o);
    }
    if (box.isEmpty()) continue;
    const size = box.getSize(new T.Vector3()), mid = box.getCenter(new T.Vector3()), tall = Math.max(size.y, size.x * h / w) * 1.04, wide = tall * w / h;
    Object.assign(eye, {left: -wide / 2, right: wide / 2, top: tall - size.y / 2 - tall * .02, bottom: -size.y / 2 - tall * .02, near: .1, far: 400}); // it stands on the lower edge
    eye.position.set(mid.x, mid.y, mid.z + 200);
    eye.updateProjectionMatrix();
    const film = new T.WebGLRenderTarget(w, h, {type: T.HalfFloatType, samples: 4}), raw = new Uint16Array(w * h * 4), photo = new ImageData(w, h);
    renderer.setRenderTarget(film);
    renderer.clear();
    renderer.render(studio, eye);
    renderer.readRenderTargetPixels(film, 0, 0, w, h, raw);
    renderer.setRenderTarget(null);
    film.dispose();
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { // the film is upside down and holds plain light values
      const from = ((h - 1 - y) * w + x) * 4, to = (y * w + x) * 4, alpha = T.DataUtils.fromHalfFloat(raw[from + 3]);
      if (alpha <= 0) continue;
      for (let k = 0; k < 3; k++) photo.data[to + k] = 255 * curve(Math.min(1, T.DataUtils.fromHalfFloat(raw[from + k]) / alpha));
      photo.data[to + 3] = 255 * Math.min(1, alpha);
    }
    canvas.getContext('2d').putImageData(photo, 0, 0);
    made.forEach(m => m.dispose());
    done?.({span: size.x / wide, wide});
  }
  studio.remove(seat);
  if (portraits.length) redraw();
}
const relight = () => { for (const how in lit) if (lit[how]) lightUp(lit[how], how); };
export function changeItem(id, change) { // {x, z, turn, hidden}
  copies.change(id, change);
  relight();
  renderer.shadowMap.needsUpdate = true;
  redraw();
}

// The full detail comes as a second file, only when somebody looks from close by.
let detailAsked = null, version = '';
async function loadDetail() {
  if (!DETAIL || detailAsked === version) return;
  const mine = detailAsked = version, target = copies;
  try {
    const r = await fetch(DETAIL, {cache: 'no-cache'});
    if (!r.ok) throw new Error(DETAIL + ' ' + r.status);
    const gltf = await new GLTFLoader().parseAsync(await r.arrayBuffer(), '');
    if (mine !== version || target !== copies) return;
    copies.addDetail(gltf.scene);
    relight();
    detailListeners.forEach(f => f());
    redraw();
  } catch (e) { console.error(e); setTimeout(() => { if (detailAsked === mine) detailAsked = null; redraw(); }, 10000); }
}

// A soft shadow under the whole model, so it stands on the page. It is painted once from the outline of ground and water.
let under = null;
function floorShadow(meshes) {
  if (under) { scene.remove(under); under.geometry.dispose(); under.material.map.dispose(); under.material.dispose(); under = null; }
  const base = meshes.filter(o => /^(Yard_hardstand|Water)/.test(o.name) || /^(Yard_hardstand|Water)/.test(o.parent?.name ?? ''));
  if (!base.length) return;
  const box = new T.Box3();
  for (const o of base) box.expandByObject(o);
  const pad = 70, size = box.getSize(new T.Vector3()), w = size.x + pad * 2, h = size.z + pad * 2, c = Object.assign(document.createElement('canvas'), {width: 512, height: Math.round(512 * h / w)}), g = c.getContext('2d'), k = 512 / w, p = new T.Vector3();
  g.shadowColor = 'rgba(0,0,0,.5)'; g.shadowBlur = 34; g.shadowOffsetX = 2000 + 5; g.shadowOffsetY = 8; g.fillStyle = '#000';
  g.beginPath();
  for (const o of base) {
    const at = o.geometry.attributes.position, ix = o.geometry.index;
    for (let i = 0; i < ix.count; i += 3) {
      const q = [0, 1, 2].map(n => { p.fromBufferAttribute(at, ix.getX(i + n)).applyMatrix4(o.matrixWorld); return [(p.x - box.min.x + pad) * k, (p.z - box.min.z + pad) * k]; });
      if ((q[1][0] - q[0][0]) * (q[2][1] - q[0][1]) - (q[1][1] - q[0][1]) * (q[2][0] - q[0][0]) < 0) q.reverse();
      q.forEach(([x, y], n) => g[n ? 'lineTo' : 'moveTo'](x - 2000, y));
    }
  }
  g.fill('nonzero');
  under = new T.Mesh(new T.PlaneGeometry(w, h).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({map: new T.CanvasTexture(c), transparent: true, depthWrite: false, toneMapped: false}));
  under.position.set((box.min.x + box.max.x) / 2, box.min.y - .3, (box.min.z + box.max.z) / 2);
  under.renderOrder = -1;
  scene.add(under);
}

const modelListeners = [];
export function onModel(f) { modelListeners.push(f); if (model) f(); }
function show(next) {
  const old = model, oldCopies = copies;
  next.updateMatrixWorld(true);
  copies = placeCopies(next);
  const meshes = [];
  next.traverse(o => { if (o.isMesh && o.visible) { o.castShadow = o.receiveShadow = true; meshes.push(o); } });
  // A mesh with several materials becomes a group of unnamed parts, so look at the parent's name too.
  solid = meshes.filter(o => !SMALL.test(o.name) && !SMALL.test(o.parent?.name ?? ''));
  boxes = solid.map(o => new T.Box3().setFromObject(o));
  const made = new Map();
  for (const o of solid) {
    if (!made.has(o.material)) made.set(o.material, withGrid(o.material));
    o.material = made.get(o.material);
  }
  model = next;
  scene.add(next, copies.group);
  if (old) {
    scene.remove(old, oldCopies.group);
    oldCopies.dispose();
    old.traverse(o => { if (o.isMesh) { o.geometry.dispose(); o.material.dispose(); } });
  }
  for (const o of meshes) if (o.material.name === 'Clear glass') { Object.assign(o.material, {transparent: true, opacity: .38, depthWrite: false}); o.castShadow = false; }
  // Fit the shadows to the model.
  const all = new T.Box3();
  for (const o of meshes) if (!/^Water/.test(o.name)) all.expandByObject(o);
  const mid = all.getCenter(new T.Vector3()), reach = all.getSize(new T.Vector3()).length() / 2;
  sun.target.position.copy(mid);
  sun.position.copy(mid).add(new T.Vector3(-.47, .78, -.42).multiplyScalar(reach * 1.5));
  Object.assign(sun.shadow.camera, {left: -reach, right: reach, top: reach, bottom: -reach, near: 1, far: reach * 3});
  sun.shadow.camera.updateProjectionMatrix();
  renderer.shadowMap.needsUpdate = true;
  floorShadow(meshes);
  relight();
  view.dataset.ready = '';
  modelListeners.forEach(f => f());
  redraw();
}

let loaded = null, change = null, busy = false, timer = 0;
function ago(date) {
  const m = Math.round((Date.now() - date) / 60000);
  const time = date.toLocaleString([], {weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit'});
  return m < 1 ? 'just now' : m < 60 ? `${m} min ago` : time;
}
const loadedListeners = [];
export const onNewVersion = f => loadedListeners.push(f);
function say(text, bad = false) {
  if (status.textContent !== text) status.textContent = text;
  status.classList.toggle('bad', bad);
}
async function check() {
  if (busy || document.hidden) return;
  busy = true;
  try {
    const head = await fetch(FILE, {method: 'HEAD', cache: 'no-store'});
    if (!head.ok) throw new Error(FILE + ' ' + head.status);
    if (head.headers.get('Last-Modified') !== loaded) {
      say(loaded ? 'New version found. Loading it.' : 'Loading the yard.');
      const r = await fetch(FILE, {cache: 'no-cache'});
      if (!r.ok) throw new Error(FILE + ' ' + r.status);
      const gltf = await new GLTFLoader().parseAsync(await r.arrayBuffer(), '');
      version = r.headers.get('Last-Modified');
      show(gltf.scene);
      if (loaded) loadedListeners.forEach(f => f());
      loaded = version;
      change = await fetch(CHANGES, {cache: 'no-cache'}).then(c => c.json()).then(c => c[0]).catch(() => null);
    }
    say(`Last change ${ago(new Date(loaded))}${change ? ': ' + change.what : ''}`);
  } catch (e) {
    console.error(e);
    say(model ? 'Cannot get the newest version. Trying again.' : 'Cannot load the yard. Trying again.', true);
  } finally { busy = false; }
}
function watch() {
  clearInterval(timer);
  if (document.hidden) return;
  check();
  timer = setInterval(check, POLL_MS);
}
document.addEventListener('visibilitychange', watch);
watch();

export function lookAt(target, offset) {
  fly = null;
  controls.target.copy(target);
  camera.position.copy(target).add(offset);
  controls.update();
  redraw();
}
document.getElementById('v3')?.addEventListener('click', () => look('3d', true));
document.getElementById('v2')?.addEventListener('click', () => look('top', true));
