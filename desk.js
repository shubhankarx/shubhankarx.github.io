import * as THREE from './desk-assets/vendor/three.module.min.js';
import { seatedHead } from './desk-assets/head.js';
import { buildRoom, filterWindowLight, frameRoomForPhone,
  skyMix, viewDim } from './desk-assets/room.js';
import { surface, plane, sans } from './desk-assets/surfaces.js';
import { buildObjects, prepareCover, pianoNotes } from './desk-assets/objects.js';
import { buildApp, redraw, categories, pickApp, tabs } from './desk-assets/windows.js';
import * as windowFile from './desk-assets/windows.js';

let objects, books, quotes, app;
const state = { tag: 'biography', quoteIndex: 0, page: 0, lists: {}, at: {} };
const $ = selector => document.querySelector(selector);
// Inside another page the desk is a picture on that page: it offers no way out of its own, adds no steps
// to that page's history, and rests while it is scrolled out of sight.
const framed = window.top !== window.self;
let outOfSight = false;
document.documentElement.classList.toggle('framed', framed);
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(40, 1, .025, 60);
const vector = (x, y, z) => new THREE.Vector3(x, y, z);
const clamp = THREE.MathUtils.clamp;
const photoLoader = new THREE.TextureLoader();

let renderer;
let lightRoom;

const photosByPath = new Map();
function photo(path) {
  if (!photosByPath.has(path)) photosByPath.set(path, loadPhoto(path));
  return photosByPath.get(path);
}
async function loadPhoto(path) {
  const texture = await photoLoader.loadAsync(path);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  return texture;
}

let dialTransition;

function turnDial(value) {
  dialTransition = { from: skyMix.value, to: clamp(value, 0, 1), start: performance.now() / 1000 };
}

function advanceDial(time) {
  if (!dialTransition) return;
  const { from, to, start } = dialTransition;
  const t = clamp((time - start) / .9, 0, 1);
  applyDial(THREE.MathUtils.lerp(from, to, t * t * (3 - 2 * t)));
  if (t === 1) dialTransition = null;
}

function setDial(value) {
  dialTransition = null;
  applyDial(value);
}

function applyDial(value) {
  const t = clamp(Number(value) || 0, 0, 1);
  if (xrIndicator) xrIndicator.rotation.y = -4.5 * t;
  lightRoom(t);
  $('#access-dial').value = $('#dial').value = Math.round(t * 100);
  $('#place').textContent = t === 0 ? 'Room' : t === 1 ? 'Landscape' : Math.round(t * 100) + '%';
  $('#dial').setAttribute('aria-valuetext', $('#place').textContent);
  $('#knob').style.setProperty('--angle', (-130 + 260 * t) + 'deg');
}

const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const pointer = new THREE.Vector2();
const head = seatedHead(() => renderer?.xr.isPresenting, reducedMotion);
const baseEye = vector(0, 0, 0);
const aim = vector(0, 0, 0);
const desiredEye = vector(0, 0, 0);
const desiredAim = vector(0, 0, 0);
const raycaster = new THREE.Raycaster();
const rootPlaces = new Map();
// A visitor can hold the earlier window file for a few minutes after a release. It has no list of names.
const names = windowFile.names || {};
const focusNames = [...tabs, 'piano'];

let portrait = false;
let focused = '';
let introStart = null;
let previousTime = 0;
let freezeCamera = false;
const activeRoots = [];
let heldLook, hoverLook, keyLook;
let grabTarget = 0, grabOffset = 0;
const footprints = new Map();

function updateLook() {
  const look = heldLook ?? keyLook ?? hoverLook ?? null;
  if (look === app.look) return;
  app.look = look;
  redraw(app, state);
  const note = look?.startsWith('note:') ? Number(look.slice(5)) : null;
  for (const [name, glow] of footprints) glow.visible = look === name || (note !== null && name === 'piano');
  for (const key of objects.piano.children) {
    if (key.userData.note !== undefined) key.material.emissive.setHex(key.userData.note === note ? 0x57544d : 0);
  }
  if (xrDial) xrDial.children[0].material.emissive.setHex(look === 'environment' ? 0x57544d : 0);
}

function holdLook(name) {
  const aliases = { frames: 'photos', sheets: 'papers', bookStack: 'stack', standingBooks: 'row' };
  heldLook = name?.startsWith('object:') ? name.slice(7) :
    aliases[name] || (tabs.includes(name) ? 'tab:' + name : name);
  if (!name) hoverLook = keyLook = null;
  updateLook();
  app.railWidth = app.railGoal;
  redraw(app, state);
}
let slowTime = 0;
let audioContext;
let pressedKey;
let clearKeyAt = 0;

function resize() {
  if (renderer.xr.isPresenting) return;
  camera.aspect = innerWidth / innerHeight;
  renderer.setSize(innerWidth, innerHeight);
  renderer.setPixelRatio(Math.min(devicePixelRatio, camera.aspect < .8 ? 1.5 : 2));
  if (app) {
    arrangeScene();
    updateCamera(0, 1, true);
  }
}

function arrangeScene() {
  renderer.shadowMap.needsUpdate = true;
  portrait = camera.aspect < .8 && !renderer.xr.isPresenting;
  frameRoomForPhone(portrait);
  lightRoom(skyMix.value);
  for (const [root, position] of rootPlaces) root.position.copy(position);
  objects.desk.scale.set(portrait ? .55 : 1, 1, portrait ? 1.60 : 1);
  if (portrait) {
    objects.desk.position.z = -.55;
    // A narrower writing table lets the real-size objects keep their spacing in portrait.
    const places = {
      row: [-.24, -1.17], photos: [.072, -1.29], stack: [.145, -.92],
      notebook: [-.218, -.745], piano: [-.07, -.245], papers: [.19, -.586]
    };
    for (const [name, [x, z]] of Object.entries(places)) {
      objects[name].position.x = x;
      objects[name].position.z = z;
    }
  }
  app.phone = portrait;
  app.w = portrait ? 320 : 640;
  app.h = portrait ? (focused ? 458 : 350) : 360;
  app.unit = portrait ? (focused ? .575 : .548) / 320 : .82 / 640;
  app.points.scale.setScalar(app.unit);
  app.height = portrait ? (focused ? 2.11 : 1.516) :
    focused && !renderer.xr.isPresenting ? 1.48 : 1.29;
  app.root.position.z = portrait ? -.59 : -1.12;
  redraw(app, state);
}

function homeCamera() {
  if (portrait) {
    desiredEye.set(0, 1.58, 1.0);
    desiredAim.set(0, 1.09, -.82);
    return 56;
  }
  desiredEye.set(0, 1.34, .70);
  desiredAim.set(0, 1.04, -.95);
  // Narrow landscape screens need enough horizontal field to include the leading tab bar.
  return Math.max(40, THREE.MathUtils.radToDeg(2 * Math.atan(.568 / camera.aspect)));
}

function focusCamera() {
  const fov = portrait ? 46 : 36;
  const tangent = Math.tan(THREE.MathUtils.degToRad(fov / 2));
  if (focused === 'piano') {
    desiredAim.copy(objects.piano.position);
    desiredEye.copy(desiredAim).addScaledVector(vector(0, .965, .26).normalize(),
      .49 / (2 * tangent * Math.min(1, camera.aspect) * .85));
  } else {
    const distance = Math.max(1, app.h * app.unit / (2 * tangent * .60),
      (app.w + (portrait ? 26 : 116)) * app.unit / (2 * tangent * camera.aspect * .93));
    desiredAim.set(portrait ? 0 : -.025, app.height, portrait ? -.59 : -1.12);
    desiredEye.copy(desiredAim).add(vector(0, 0, distance));
  }
  return fov;
}

function updateCamera(time, weight, instant = false) {
  if (renderer.xr.isPresenting) return;
  let fov = focused ? focusCamera() : homeCamera();
  if (!focused && introStart !== null) {
    const t = clamp((time - introStart) / 12, 0, 1);
    const travel = 1 - t * t * (3 - 2 * t);
    desiredEye.y += .065 * travel;
    desiredEye.z += .12 * travel;
  }
  const k = instant ? 1 : weight;
  const live = introStart === null && !freezeCamera;
  const pose = head.update(time, k, pointer, live);
  // Keep the composed desk view at the front. A wide field outside it
  // includes the furniture and the floor in the same peripheral view.
  if (!focused) fov += (portrait ? 10 : 34) * THREE.MathUtils.smoothstep(Math.abs(pose.yaw), 12, 40);
  if (live && !focused && !reducedMotion.matches) desiredEye.y += Math.sin(time * .32) * .002;
  baseEye.lerp(desiredEye, k);
  aim.lerp(desiredAim, k);
  camera.rotation.order = 'YXZ';
  camera.position.copy(baseEye);
  camera.lookAt(aim);
  camera.rotation.y -= THREE.MathUtils.degToRad(pose.yaw);
  camera.rotation.x += THREE.MathUtils.degToRad(pose.pitch);
  // Room layout coordinates are measured relative to the desk. The
  // display and XR both use the floor beneath the desktop eye as origin.
  camera.position.z -= .70;
  camera.position.x += pose.x;
  camera.position.y += pose.y;
  const nextFov = THREE.MathUtils.lerp(camera.fov, fov, k);
  if (Math.abs(nextFov - camera.fov) > .00001 || instant) {
    camera.fov = nextFov;
    camera.updateProjectionMatrix();
  }
}

function animatePanes(time, weight) {
  const rw = reducedMotion.matches ? app.railGoal :
    Math.round(THREE.MathUtils.lerp(app.railWidth, app.railGoal, 1 - (1 - weight) ** 3));
  if (rw !== app.railWidth) {
    app.railWidth = Math.abs(rw - app.railGoal) < 3 ? app.railGoal : rw;
    redraw(app, state);
  }
  app.root.position.y = THREE.MathUtils.lerp(app.root.position.y, app.height, weight);
  grabOffset = THREE.MathUtils.lerp(grabOffset, grabTarget, weight);
  app.root.position.x = (portrait ? .013 : 0) + Math.sin(grabOffset);
  app.root.rotation.y = -grabOffset;
  app.root.position.z = (portrait ? -.59 : -1.12) + 1 - Math.cos(grabOffset);
  app.shadow.position.x = app.root.position.x;
  const elapsed = introStart === null ? 20 : time - introStart;
  for (const [part, delay] of [[app.main, 2], [app.bar, 2], [app.rail, 4], [app.toolbar, 6]]) {
    const age = elapsed - delay;
    const show = part !== app.toolbar || app.turns;
    part.root.visible = age > 0 && show && focused !== 'piano';
    const fade = clamp(age / .9, 0, 1);
    part.root.scale.setScalar(reducedMotion.matches || age > 2 ? 1 :
      1 - .15 * Math.exp(-4 * Math.max(0, age)) * Math.cos(6 * age));
    part.ink.material.opacity = fade;
    const m = part.base.material;
    m.transparent = fade < 1 || !m.transmission;
    m.opacity = (m.transmission ? 1 : .32) * fade;
  }
  app.reflection.position.set(app.root.position.x, .741, app.root.position.z + .075);
  app.shadow.position.z = app.root.position.z + .045;
  app.reflection.visible = app.shadow.visible = app.main.root.visible;
  viewDim.value = THREE.MathUtils.lerp(viewDim.value, focused ? .8 : 1, weight);
  for (const [material, entry] of objectMaterials) {
    material.color.copy(entry.color).multiplyScalar(focused && !entry.names.has(focused) ? .76 : 1);
  }
}

function skipIntro() {
  introStart = null;
  freezeCamera = true;
  head.centre();
  pointer.set(0, 0);
  sessionStorage.setItem('desk-visited', '1');
  if (app) {
    animatePanes(0, 1);
    updateCamera(0, 1, true);
  }
}

function replay(writeHash = true) {
  focusOn('', true, writeHash);
  freezeCamera = false;
  if (reducedMotion.matches) return;
  introStart = performance.now() / 1000;
  animatePanes(introStart, 1);
  updateCamera(introStart, 1, true);
}

function focusOn(name, instant = false, writeHash = true) {
  if (name && !focusNames.includes(name)) return;
  introStart = null;
  head.clearTurn();
  focused = name;
  app.tab = tabs.includes(name) ? name : 'about';
  hoverLook = null;
  updateLook();
  state.focused = name;
  freezeCamera = instant;
  if (writeHash) {
    const url = new URL(location.href);
    url.hash = name;
    if (url.href !== location.href) history[framed ? 'replaceState' : 'pushState'](null, '', url);
  }
  $('#enter').classList.toggle('xr-entry', location.hash === '#xr');
  $('#back').hidden = !name;
  $('#replay').hidden = !!name;
  arrangeScene();
  for (const b of document.querySelectorAll('[data-kind], [data-look^="page:"], [data-look^="quote:"], [data-look^="item:"]')) {
    const look = b.dataset.look;
    b.parentElement.hidden = look.startsWith('item:') ? !state.lists[app.tab] :
      app.tab !== (look.startsWith('quote:') ? 'quotes' : 'books');
  }
  for (const button of document.querySelectorAll('[data-tab]')) {
    button.setAttribute('aria-pressed', String(button.dataset.tab === app.tab));
  }
  if (reducedMotion.matches && !instant && !renderer.xr.isPresenting) {
    $('#scene').animate([{ opacity: .68 }, { opacity: 1 }], { duration: 240, easing: 'ease-out' });
  }
  if (instant || reducedMotion.matches) {
    updateCamera(0, 1, true);
    animatePanes(0, 1);
  }
  $('#announce').textContent = name ? 'Focused on ' + name : 'Desk overview';
}

function setKind(tag) {
  if (!categories.some(([id]) => id === tag)) return;
  state.tag = tag;
  state.page = 0;
  redraw(app, state);
  $('#announce').textContent = categories.find(([id]) => id === tag)[1] + ', ' +
    books.filter(book => book.tag === tag).length + ' books';
  for (const button of document.querySelectorAll('[data-kind]')) {
    button.setAttribute('aria-pressed', String(button.dataset.kind === tag));
  }
}

function changeQuote(direction) {
  state.quoteIndex = (state.quoteIndex + direction + quotes.length) % quotes.length;
  redraw(app, state);
  const quote = quotes[state.quoteIndex];
  $('#announce').textContent = quote.verse + ' ' + quote.credit;
}

function changeItem(direction) {
  const list = state.lists[app.tab];
  if (!list?.length) return;
  state.at[app.tab] = ((state.at[app.tab] || 0) + direction + list.length) % list.length;
  redraw(app, state);
  const item = list[state.at[app.tab]];
  $('#announce').textContent = [item.title, item.body, item.note].filter(Boolean).join('. ');
}

function changePage(direction) {
  const count = books.filter(book => book.tag === state.tag).length;
  const size = app.perPage;
  state.page = clamp(state.page + direction, 0, Math.ceil(count / size) - 1);
  redraw(app, state);
  $('#announce').textContent = 'Book page ' + (state.page + 1);
}

function playNote(note) {
  const Audio = window.AudioContext || window.webkitAudioContext;
  if (!Audio) return;
  audioContext ||= new Audio();
  if (audioContext.state === 'suspended') audioContext.resume().catch(() => {});
  const now = audioContext.currentTime;
  const tone = audioContext.createOscillator();
  const volume = audioContext.createGain();
  tone.type = 'triangle';
  tone.frequency.value = 261.6256 * 2 ** (note / 12);
  volume.gain.setValueAtTime(.0001, now);
  volume.gain.exponentialRampToValueAtTime(.14, now + .022);
  volume.gain.exponentialRampToValueAtTime(.0001, now + .73);
  tone.connect(volume).connect(audioContext.destination);
  tone.start(now); tone.stop(now + .76);
  tone.onended = () => { tone.disconnect(); volume.disconnect(); };
  if (pressedKey) pressedKey.position.y += .0028;
  pressedKey = objects.piano.children.find(child => child.userData.note === note);
  if (pressedKey) pressedKey.position.y -= .0028;
  clearKeyAt = performance.now() / 1000 + .17;
}

function pick() {
  const control = pickApp(app, raycaster);
  const hits = raycaster.intersectObjects(activeRoots.filter(root => root.visible), true);
  for (const hit of hits) {
    if (control && control.distance < hit.distance) return control;
    let root = hit.object;
    let bookTag;
    while (root && !root.userData.open) {
      bookTag ||= root.userData.bookTag;
      root = root.parent;
    }
    if (!root) continue;
    const name = root.userData.open;
    return { name, object: root.userData.objectName, action: bookTag && 'kind:' + bookTag,
      note: hit.object.userData.note };
  }
  return control;
}

function lookAtHit(hit) {
  if (hit?.note !== undefined) return 'note:' + hit.note;
  return hit?.object || hit?.action || (hit?.name === 'environment' ? 'environment' : null);
}

function activate(hit) {
  if (!hit) { focusOn(''); return; }
  if (hit.name === 'environment') { turnDial((skyMix.value + .25) % 1.25); return; }
  if (hit.action === 'close') { focusOn(''); return; }
  if (hit.action === 'grab' || hit.action === 'tabs') return;
  if (hit.action?.startsWith('tab:')) { focusOn(hit.action.slice(4)); return; }
  if (hit.name !== focused) focusOn(hit.name);
  if (hit.note !== undefined) playNote(hit.note);
  if (!hit.action) return;
  const [type, arg] = hit.action.split(':');
  if (type === 'kind') setKind(arg);
  if (type === 'quote') changeQuote(Number(arg));
  if (type === 'item') changeItem(Number(arg));
  if (type === 'page') changePage(Number(arg));
}

function wirePointer() {
  const canvas = $('#scene');
  function hitAt(e) {
    raycaster.setFromCamera({ x: e.clientX / innerWidth * 2 - 1, y: 1 - e.clientY / innerHeight * 2 }, camera);
    return pick();
  }
  let down;
  canvas.addEventListener('pointerdown', e => {
    down = { x: e.clientX, y: e.clientY, id: e.pointerId, moved: false };
    if (renderer.xr.isPresenting) { down = null; return; }
    down.lastX = down.x; down.lastY = down.y;
    down.grab = hitAt(e)?.action === 'grab';
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener('pointermove', e => {
    if (renderer.xr.isPresenting) return;
    head.resume();
    if (down && down.id === e.pointerId) {
      const dx = e.clientX - down.x, dy = e.clientY - down.y;
      if (Math.hypot(dx, dy) > 6) down.moved = true;
      if (down.grab) {
        grabTarget = clamp(dx / innerWidth * .65, -.16, .16);
        return;
      }
      if (down.moved) {
        head.move((down.lastX - e.clientX) * 210 / innerWidth, (e.clientY - down.lastY) * 105 / innerHeight);
        down.lastX = e.clientX; down.lastY = e.clientY; pointer.set(0, 0);
        return;
      }
    }
    if (e.pointerType === 'mouse') {
      const hit = hitAt(e);
      hoverLook = lookAtHit(hit);
      updateLook();
    }
    if (e.pointerType === 'mouse') pointer.set(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2);
    freezeCamera = false;
  });
  canvas.addEventListener('pointerup', e => {
    if (renderer.xr.isPresenting) return;
    if (down && !down.moved && e.pointerId === down.id) {
      raycaster.setFromCamera({ x: e.clientX / innerWidth * 2 - 1, y: 1 - e.clientY / innerHeight * 2 }, camera);
      activate(pick());
    }
    if (down?.moved && !down.grab) head.release();
    grabTarget = 0;
    down = null;
  });
  canvas.addEventListener('pointercancel', () => { head.release(); grabTarget = 0; down = null; });
  canvas.addEventListener('pointerleave', () => { if (!down) pointer.set(0, 0); hoverLook = null; updateLook(); });
}

function wireDial() {
  const dial = $('#dial');
  let down;
  dial.addEventListener('pointerdown', e => {
    e.preventDefault();
    dial.focus();
    down = { x: e.clientX, y: e.clientY, start: skyMix.value };
    dial.setPointerCapture(e.pointerId);
  });
  dial.addEventListener('pointermove', e => {
    if (down) setDial(down.start + (e.clientX - down.x + down.y - e.clientY) / 135);
  });
  dial.addEventListener('pointerup', e => {
    if (down && Math.hypot(e.clientX - down.x, e.clientY - down.y) < 3) turnDial(skyMix.value < .5 ? 1 : 0);
    down = null;
  });
  dial.addEventListener('pointercancel', () => { down = null; });
  $('.crown').addEventListener('wheel', e => {
    e.preventDefault();
    setDial(skyMix.value - e.deltaY * .0025);
  }, { passive: false });
  dial.addEventListener('input', () => setDial(Number(dial.value) / 100));
  $('#access-dial').oninput = e => setDial(Number(e.target.value) / 100);
}

function accessibleButton(label, action, data) {
  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = label;
  if (data) Object.assign(button.dataset, data);
  button.onclick = action;
  const item = document.createElement('li');
  item.append(button);
  $('#actions').append(item);
  return button;
}

function wireControls() {
  accessibleButton('Look around', head.enable);
  accessibleButton('Recentre', () => { pointer.set(0, 0); head.centre(); });
  $('#back').onclick = () => focusOn('');
  $('#replay').onclick = () => replay();
  for (const tab of tabs) {
    const b = accessibleButton(names[tab] || tab[0].toUpperCase() + tab.slice(1), () => focusOn(tab), { tab, look: 'tab:' + tab });
    b.setAttribute('aria-pressed', String(tab === app.tab));
  }
  for (const [name, root] of Object.entries(objects)) {
    if (root.userData.open) accessibleButton(name, () => focusOn(root.userData.open), { look: name });
  }
  for (const [tag, label] of categories) {
    const button = accessibleButton(label, () => { focusOn('books'); setKind(tag); }, { kind: tag, look: 'kind:' + tag });
    button.setAttribute('aria-pressed', String(tag === state.tag));
  }
  for (const [direction, label] of [[-1, 'Previous'], [1, 'Next']]) {
    accessibleButton(label + ' quote', () => { focusOn('quotes'); changeQuote(direction); }, { look: 'quote:' + direction });
    accessibleButton(label + ' book page', () => { focusOn('books'); changePage(direction); }, { look: 'page:' + direction });
    accessibleButton(label + ' item', () => changeItem(direction), { look: 'item:' + direction });
  }
  pianoNotes.forEach((name, i) => accessibleButton('Play ' + name, () => playNote(i), { look: 'note:' + i }));
  accessibleButton('Return to the desk', () => focusOn(''), { look: 'close' });
  const grip = accessibleButton('Move window. Hold left or right arrow.', () => {}, { look: 'grab' });
  grip.onkeydown = e => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    e.preventDefault();
    grabTarget = e.key === 'ArrowLeft' ? -.12 : .12;
  };
  grip.onkeyup = grip.onblur = () => { grabTarget = 0; };
  $('#access').addEventListener('focusin', e => { keyLook = e.target.dataset.look; updateLook(); });
  $('#access').addEventListener('focusout', e => { keyLook = e.relatedTarget?.dataset.look; updateLook(); });
  addEventListener('keydown', e => {
    if (renderer.xr.isPresenting || e.defaultPrevented) return;
    const arrows = { ArrowLeft: [-8,0], ArrowRight: [8,0], ArrowUp: [0,5], ArrowDown: [0,-5] };
    if (arrows[e.key] && !e.target.matches('input')) {
      e.preventDefault(); head.move(...arrows[e.key]); head.release(); return;
    }
    if (e.key === 'Escape') { focusOn(''); return; }
    if (e.key.length !== 1) return;
    if (e.metaKey || e.altKey || e.ctrlKey || e.repeat || e.target.matches('input')) return;
    const keys = 'awsedftgyhujkolp;';
    const index = keys.indexOf(e.key.toLowerCase());
    if (index >= 0) playNote(index);
  });
  reducedMotion.addEventListener('change', () => {
    if (reducedMotion.matches) skipIntro();
  });
  addEventListener('hashchange', () => focusOn(location.hash === '#xr' ? '' : location.hash.slice(1), false, false));
  wirePointer();
  wireDial();
}

const objectMaterials = new Map();
let xrDial, xrIndicator;

async function setupXR() {
  const button = $('#enter');
  if (!navigator.xr || !await navigator.xr.isSessionSupported('immersive-vr').catch(() => false)) return;
  button.hidden = false;
  button.addEventListener('click', async () => {
    button.disabled = true;
    let session;
    try {
      session = await navigator.xr.requestSession('immersive-vr', { optionalFeatures: ['local-floor'] });
      let floor = true;
      try { await session.requestReferenceSpace('local-floor'); } catch { floor = false; }
      renderer.xr.setReferenceSpaceType(floor ? 'local-floor' : 'local');
      await renderer.xr.setSession(session);
      focusOn('', true);
      // Three composes the eye transforms from the reference space. Desktop camera offsets
      // must not enter that transform. Local-only runtimes need a seated eye-height offset.
      camera.position.set(0, 0, 0);
      camera.quaternion.identity();
      camera.updateMatrixWorld();
      const reference = renderer.xr.getReferenceSpace();
      function findChair(_, frame) {
        const pose = frame.getViewerPose(reference);
        if (!pose) { session.requestAnimationFrame(findChair); return; }
        const { position, orientation } = pose.transform;
        const forward = vector(0, 0, -1).applyQuaternion(orientation);
        const yaw = Math.atan2(-forward.x, -forward.z);
        const origin = { x: position.x, y: floor ? 0 : position.y - 1.25, z: position.z };
        const facing = { x: 0, y: Math.sin(yaw / 2), z: 0, w: Math.cos(yaw / 2) };
        renderer.xr.setReferenceSpace(reference.getOffsetReferenceSpace(new XRRigidTransform(origin, facing)));
      }
      session.requestAnimationFrame(findChair);
      xrDial.visible = true;
      const pinchHits = new WeakMap();
      function xrPick(event) {
        const pose = event.frame.getPose(event.inputSource.targetRaySpace, renderer.xr.getReferenceSpace());
        if (!pose) return null;
        const { position, orientation } = pose.transform;
        raycaster.ray.origin.set(position.x, position.y, position.z);
        raycaster.ray.direction.set(0, 0, -1).applyQuaternion(orientation);
        return pick();
      }
      session.addEventListener('selectstart', e => {
        // A transient ray begins at the gaze target and can travel with the pinching hand.
        if (e.inputSource.targetRayMode === 'transient-pointer') pinchHits.set(e.inputSource, xrPick(e));
      });
      session.addEventListener('select', e => {
        const hit = pinchHits.has(e.inputSource) ? pinchHits.get(e.inputSource) : xrPick(e);
        pinchHits.delete(e.inputSource);
        activate(hit);
      });
      session.addEventListener('end', () => {
        xrDial.visible = false;
        head.resetReading();
        button.disabled = false;
        requestAnimationFrame(() => { focusOn('', true); resize(); });
      }, { once: true });
    } catch {
      if (session) await session.end().catch(() => {});
      button.disabled = false;
      $('#status').textContent = 'Couldn’t enter the immersive view. You can try Enter again.';
      $('#status').hidden = false;
      setTimeout(() => { $('#status').hidden = true; }, 4000);
    }
  });
}

function prepareInteraction() {
  for (const [name, root] of Object.entries(objects)) {
    root.userData.objectName = name;
    rootPlaces.set(root, root.position.clone());
    if (!root.userData.open) continue;
    activeRoots.push(root);
    root.traverse(mesh => {
      if (!mesh.material) return;
      const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      for (const material of materials) {
        if (!material.color) continue;
        if (!objectMaterials.has(material)) {
          objectMaterials.set(material, { color: material.color.clone(), names: new Set() });
        }
        objectMaterials.get(material).names.add(root.userData.open);
      }
    });
  }
  const sizes = { row: [.24,.35], stack: [.24,.30], piano: [.46,.21],
    notebook: [.355,.25], photos: [.43,.10], papers: [.31,.37] };
  for (const [name, [w,h]] of Object.entries(sizes)) {
    const root = objects[name];
    const halo = surface(256, 160, ctx => {
      // Feather the perimeter on both sides so the light falls onto the wood.
      for (let width = 34; width > 0; width--) {
        const alpha = .024 + .068 * (1 - width / 34);
        ctx.strokeStyle = 'rgba(255,244,218,' + alpha + ')';
        ctx.lineWidth = width;
        ctx.beginPath(); ctx.roundRect(16, 18, 224, 124, 13); ctx.stroke();
      }
    });
    const depth = h * (name === 'piano' ? 1.74 : 1.24);
    const glow = plane(root,w * 1.07,depth,new THREE.MeshBasicMaterial({map:halo,transparent:true,depthWrite:false,toneMapped:false}),
      name === 'photos' ? .08 : 0,.743-root.position.y,name === 'piano' ? -.037 : 0);
    glow.rotation.x = -Math.PI / 2;
    glow.visible = false;
    glow.raycast = () => {};
    footprints.set(name,glow);
  }
  xrDial = new THREE.Group();
  xrDial.position.set(.68, .756, -.45);
  xrDial.userData.open = 'environment';
  scene.add(xrDial);
  const knob = new THREE.Mesh(new THREE.CylinderGeometry(.032, .035, .03, 40),
    new THREE.MeshStandardMaterial({ color: 0xbbafa0, metalness: .48, roughness: .38 }));
  xrDial.add(knob);
  const marker = new THREE.Mesh(new THREE.BoxGeometry(.003, .001, .011),
    new THREE.MeshBasicMaterial({ color: 0x443c33 }));
  marker.position.set(0, .0155, -.021);
  xrIndicator = new THREE.Group();
  xrIndicator.add(marker);
  xrDial.add(xrIndicator);
  const label = surface(200, 55, ctx => {
    ctx.fillStyle = '#3c3933'; ctx.fillRect(0, 0, 200, 55);
    ctx.fillStyle = '#fff9e9'; ctx.font = '27px ' + sans; ctx.textAlign = 'center';
    ctx.fillText('Environment', 100, 38);
  });
  const legend = plane(xrDial, .105, .029, new THREE.MeshBasicMaterial({ map: label }), 0, -.014, .055);
  legend.rotation.x = -Math.PI / 2;
  xrDial.visible = false;
  activeRoots.push(xrDial);
  arrangeScene();
  wireControls();
  focusOn('', true, false);
}

function render(timestamp, frame) {
  if (outOfSight && !renderer.xr.isPresenting) { previousTime = 0; return; }
  const time = timestamp / 1000;
  const dt = Math.max(0, time - (previousTime || time));
  previousTime = time;
  advanceDial(time);
  if (frame && renderer.xr.isPresenting) {
    let target;
    for (const input of frame.session.inputSources) {
      const pose = frame.getPose(input.targetRaySpace, renderer.xr.getReferenceSpace());
      if (!pose) continue;
      raycaster.ray.origin.copy(pose.transform.position);
      raycaster.ray.direction.set(0,0,-1).applyQuaternion(pose.transform.orientation);
      const hit = pick();
      if (hit) { target = lookAtHit(hit); break; }
    }
    hoverLook = target;
    updateLook();
  }
  if (!document.hidden) {
    slowTime = dt > .12 ? slowTime + Math.min(dt, .6) : Math.max(0, slowTime - dt);
    if (slowTime > 5 && app.main.base.material.transmission) {
      for (const part of [app.main,app.rail,app.toolbar,app.bar]) {
        const m = part.base.material;
        m.transmission = 0;
        m.transparent = true;
        m.depthWrite = false;
        m.needsUpdate = true;
      }
    }
  }
  const weight = 1 - Math.exp(-5.2 * dt);
  if (introStart !== null && time - introStart >= 12) introStart = null;
  if (time >= clearKeyAt && pressedKey) {
    pressedKey.position.y += .0028;
    pressedKey = null;
  }
  animatePanes(time, weight);
  updateCamera(time, weight);
  renderer.render(scene, camera);
}

async function start() {
  const canvas = $('#scene');
  const context = canvas.getContext('webgl2', { antialias: true, alpha: false, xrCompatible: true });
  if (!context) {
    document.body.classList.add('unavailable');
    $('#status').innerHTML = 'This desk needs WebGL 2. <a href="index.html?view=mosaic" target="_top">Return to the portfolio</a>';
    return;
  }
  renderer = new THREE.WebGLRenderer({ canvas, context, antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, innerWidth < 700 ? 1.5 : 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.VSMShadowMap;
  renderer.transmissionResolutionScale = .65;
  renderer.shadowMap.autoUpdate = false;
  renderer.xr.enabled = true;
  resize();
  addEventListener('resize', resize);
  lightRoom = await buildRoom(scene, renderer, photo);
  setDial(0);
  const [writing] = await Promise.all([
    fetch('writing.json').then(r => r.json()), document.fonts.load('18px Outfit'),
    document.fonts.load('24px "DM Serif Display"'), document.fonts.load('italic 24px "DM Serif Display"')
  ]);
  books = writing.shelves.find(shelf => shelf.id === 'books').items;
  quotes = writing.shelves.find(shelf => shelf.id === 'quotes').items;
  // Everything but the books and the quotes is written once, on the home page. The window reads it from there.
  fetch('index.html').then(r => r.text()).then(html => {
    const page = new DOMParser().parseFromString(html, 'text/html');
    const text = (root, selector) => root.querySelector(selector)?.textContent.replace(/\s+/g, ' ').trim() || '';
    const timeline = id => [...page.querySelectorAll('#' + id + ' .timeline-item')].map(item => ({
      title: text(item, '.timeline-role'), body: text(item, '.timeline-org'), note: text(item, '.timeline-date') }));
    // A verse keeps its line breaks.
    const verse = item => {
      const lines = item.querySelector('.writing-verse')?.cloneNode(true);
      for (const br of lines?.querySelectorAll('br') || []) br.replaceWith('\n');
      return lines?.textContent.trim() || '';
    };
    const shelf = (id, card) => [...page.querySelectorAll('#shelf-' + id + ' .writing-item')].map(item => ({
      title: text(item, 'h4'), ...card(item) }));
    Object.assign(state.lists, {
      poems: shelf('poems', item => ({ body: verse(item), note: text(item, '.pub-year') })),
      voices: shelf('voices', item => ({ body: verse(item) || text(item, '.pub-brief'), note: text(item, '.writing-credit') })),
      mixtapes: shelf('mixtapes', item => ({ note: text(item, '.pub-brief'),
        body: [...item.querySelectorAll('.tape-tracks li')].slice(0, 6).map(song =>
          text(song, '.track-title') + ' — ' + text(song, '.track-artist')).join('\n') })),
      stories: shelf('stories', item => ({ body: text(item, '.pub-brief'), note: text(item, '.writing-credit') || text(item, '.pub-year') })),
      education: timeline('education'), jobs: timeline('cv'),
      skills: [...page.querySelectorAll('#skills .skill-group')].map(group => ({ title: text(group, 'h3'),
        body: [...group.querySelectorAll('.skill-tag')].map(tag => tag.textContent.trim()).join(' · ') })),
      videos: [...page.querySelectorAll('#live-videos .live-row figure')].map(figure => ({
        title: text(figure, 'strong'), body: text(figure, 'figcaption span') })),
      hci: [], ml: [], parallel: [], maths: [], business: []
    });
    // The same subjects as the rows of the page: course work by its rail, projects by their own subject.
    ['parallel', 'ml', 'maths'].forEach((subject, i) => {
      const rail = page.querySelector('#rail-' + i)?.closest('.project-rail');
      for (const card of rail?.querySelectorAll('a.shelf-card') || []) {
        state.lists[subject].push({ title: text(card, 'strong'), body: text(card, '.shelf-description'),
          note: [text(card, 'small'), card.dataset.when].filter(Boolean).join(' · ') });
      }
    });
    const subjects = { 0: 'parallel', 1: 'ml', samsung: 'hci', dream: 'ml', mining: 'ml', gpu: 'parallel', gamma: 'maths' };
    const first = ['tune', 'rangoli', 'naviband', 'cityevents', 'mirrorpt'];
    for (const card of page.querySelectorAll('.projects-grid > .project-card')) {
      const key = card.querySelector('.source-note')?.dataset.project;
      const subject = subjects[key] || subjects[card.dataset.shelf] || card.dataset.shelf;
      state.lists[subject]?.push({ title: text(card, '.project-title'),
        body: text(card, '.study-question') || text(card, '.project-desc'),
        note: [text(card, '.project-org'), text(card, '.project-year')].filter(Boolean).join(' · '),
        rank: first.includes(key) ? first.indexOf(key) : first.length });
    }
    state.lists.hci.sort((a, b) => a.rank - b.rank);
    if (app) redraw(app, state);
  }).catch(() => {});
  await Promise.all(books.map(async book => {
    // IDs already contain the book prefix used by the public manifest.
    const map = book.cover === 'plain' ? null : await photo('images/writing/' + book.id + '.jpg');
    prepareCover(book, map);
  }));
  objects = await buildObjects(scene, books, quotes, photo);
  Object.assign(state, { books, quotes });
  const transmission = renderer.capabilities.maxTextureSize >= 4096 && (navigator.hardwareConcurrency || 4) > 2;
  const [search, sources, graduation, florida] = await Promise.all([
    photo('reader-pages/search/1.jpg'), photo('reader-pages/sources/1.jpg'),
    photo('images/gallery/graduation-01.jpg'), photo('images/gallery/florida-01.jpg')
  ]);
  Object.assign(state, { pages: [search, sources], photos: [graduation, florida] });
  app = buildApp(scene, transmission);
  const litMaterials = new Set();
  for (const root of Object.values(objects)) root.traverse(mesh => {
    const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const m of materials) if (m?.isMeshStandardMaterial) litMaterials.add(m);
  });
  for (const m of litMaterials) filterWindowLight(m);
  prepareInteraction();
  scene.position.z = -.70;
  const initial = location.hash.slice(1);
  if (focusNames.includes(initial)) focusOn(initial, true, false);
  else if (!reducedMotion.matches && !sessionStorage.getItem('desk-visited')) replay(false);
  else skipIntro();
  sessionStorage.setItem('desk-visited', '1');
  $('#status').hidden = true;
  setupXR();
  updateCamera(performance.now() / 1000, 1, true);
  renderer.setAnimationLoop(render);
  if (framed) new IntersectionObserver(([entry]) => { outOfSight = !entry.isIntersecting; }).observe($('#scene'));
}

window.desk = {
  ready: start().catch(error => {
    document.body.classList.add('unavailable');
    $('#status').innerHTML = 'The desk couldn’t load. <a href="index.html?view=mosaic" target="_top">Return to the portfolio</a>';
    $('#status').hidden = false;
    throw error;
  }),
  skipIntro,
  open: name => focusOn(name, true),
  close: () => focusOn('', true),
  dial: setDial,
  head(yaw = 0, pitch = 0, lean = 0) {
    if (renderer.xr.isPresenting) return;
    freezeCamera = true; introStart = null;
    head.set(yaw, pitch, lean);
    updateCamera(0, 1, true);
  },
  look: holdLook,
  kind: setKind
};
