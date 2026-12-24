import * as THREE from './vendor/three.module.min.js';
import { group, plane, surface, serif, sans, wrapped, fitImage, roundedShape, contact } from './surfaces.js';
import { frostPhotograph } from './room.js';

export const tabs = ['about', 'books', 'quotes', 'papers', 'photos'];
export const categories = [
  ['biography', 'Biographies'], ['business', 'Business and entrepreneurship'],
  ['philosophy', 'Philosophy'], ['self', 'Self improvement'], ['fiction', 'Fiction']
];
const labels = ['About', 'Books', 'Quotes', 'Papers', 'Photos'];
const about = { name: 'Shubhankar', role: 'Research Scientist · Paris, France',
  vision: 'I build AI tools to accelerate invention.' };
const paperTitles = ['Which References Survive a New Search? Reading Lists from Titles and Abstracts',
  'Asking for What Is Already There — A Paired Test of Source Use in a Writing Assistant'];
const white = '#fff', secondary = 'rgba(255,255,255,.85)', tertiary = 'rgba(255,255,255,.65)';

function font(ctx, size, weight = 500, face = sans) {
  ctx.font = weight + ' ' + size + 'px ' + face;
}

function lines(ctx, value, x, y, width, size, options = {}) {
  font(ctx, size, options.weight, options.face);
  const rows = wrapped(ctx, value, width);
  const step = options.step || size * 1.22;
  ctx.textAlign = options.align || 'center';
  ctx.fillStyle = options.color || white;
  rows.forEach((line, i) => ctx.fillText(line, x, y + i * step));
  return rows.length * step;
}

function fillRound(ctx, x, y, w, h, r, color) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fillStyle = color;
  ctx.fill();
}

// Draw the five contours on a common 24-point grid.
function glyph(ctx, id, x, y, ink) {
  const paths = {
    about: 'M8 7a4 4 0 1 0 8 0a4 4 0 1 0 -8 0 M3 21c0-8 18-8 18 0',
    books: 'M6 3h13v17H6c-4 0-4-4 0-4h13 M4 18V6q0-3 3-3',
    quotes: 'M4 15c0-5 2-8 6-10 M4 15h6v5H4z M14 15c0-5 2-8 6-10 M14 15h6v5h-6z',
    papers: 'M5 2h9l5 5v15H5z M14 2v6h5 M8 12h8 M8 16h6',
    photos: 'M3 4h18v16H3z M4 17l6-6 4 4 3-3 4 4 M14 8h1'
  };
  ctx.save();
  ctx.translate(x - 12, y - 12);
  ctx.strokeStyle = ink;
  ctx.lineWidth = 1.8;
  ctx.lineJoin = ctx.lineCap = 'round';
  ctx.stroke(new Path2D(paths[id]));
  ctx.restore();
}

function region(part, id, x, y, w, h) {
  part.zones.push({ id, x, y, w, h });
}

function layer(parent, order, transmission) {
  const root = group(parent, 0, 0, 0);
  const glass = new THREE.MeshPhysicalMaterial({
    color: 0xdce2e4, roughness: .48, transmission: transmission ? .96 : 0,
    transparent: !transmission, opacity: transmission ? 1 : .32, thickness: .006, ior: 1.36
  });
  frostPhotograph(glass);
  const base = new THREE.Mesh(new THREE.BufferGeometry(), glass);
  root.add(base);
  const ink = plane(root, 1, 1, new THREE.MeshBasicMaterial({
    transparent: true, depthWrite: false, toneMapped: false
  }), 0, 0, 1);
  ink.renderOrder = order;
  return { root, base, ink, zones: [] };
}

function paint(part, w, h, r, key, draw) {
  if (part.w === w && part.h === h && part.key === key) return;
  part.key = key;
  if (part.w !== w || part.h !== h) {
    part.base.geometry.dispose();
    part.base.geometry = new THREE.ShapeGeometry(roundedShape(w, h, r), 16);
    part.ink.scale.set(w, h, 1);
    Object.assign(part, { w, h });
  }
  part.zones = [];
  const map = surface(w, h, ctx => {
    const path = new Path2D();
    path.roundRect(.7, .7, w - 1.4, h - 1.4, r);
    ctx.clip(path);
    ctx.fillStyle = 'rgba(49,57,64,.46)';
    ctx.fillRect(0, 0, w, h);
    const edge = ctx.createLinearGradient(0, 0, 0, h);
    edge.addColorStop(0, 'rgba(255,255,255,.91)');
    edge.addColorStop(.18, 'rgba(255,255,255,.32)');
    edge.addColorStop(1, 'rgba(255,255,255,.22)');
    ctx.strokeStyle = edge;
    ctx.lineWidth = 2;
    ctx.stroke(path);
    draw(ctx);
  });
  part.ink.material.map?.dispose();
  part.ink.material.map = map;
  part.ink.material.needsUpdate = true;
}

function drawLibrary(ctx, app, state, pad) {
  const { w, h, main, phone } = app;
  const side = phone ? 170 : 178;
  const grid = pad + side + (phone ? 3 : 14);
  const items = state.books.filter(b => b.tag === state.tag);
  const columns = phone ? 1 : 3;
  app.perPage = columns * 2;
  app.pages = Math.ceil(items.length / app.perPage);
  state.page = Math.min(state.page, app.pages - 1);
  const cx = phone ? w / 2 + 12 : w / 2;
  font(ctx, 30, 700);
  const titleW = ctx.measureText('Books').width;
  font(ctx, 17);
  const count = items.length + ' books';
  const countW = ctx.measureText(count).width;
  const start = cx - (titleW + 13 + countW) / 2;
  lines(ctx, 'Books', start, 43, 180, 30, { align: 'left', weight: 700 });
  lines(ctx, count, start + titleW + 13, 42, 100, 17, { align: 'left', color: secondary });
  // Give adjacent items their own 16-point margin, including two-line category names.
  const heights = categories.map(([id]) => id === 'business' || (phone && id === 'self') ? 46 : 28);
  let edge = (h - heights.reduce((sum, height) => sum + height, 128)) / 2;
  categories.forEach(([id, label], i) => {
    const cy = edge + heights[i] / 2;
    edge += heights[i] + 32;
    const itemH = heights[i];
    const selected = id === state.tag, hot = app.look === 'kind:' + id;
    if (selected || hot) fillRound(ctx, pad, cy - itemH / 2, side, itemH, itemH / 2, hot ? '#ffffff50' : '#ffffff30');
    font(ctx, 17, selected ? 650 : 500);
    const words = wrapped(ctx, label, side - 24);
    lines(ctx, label, pad + 12, cy + 6 - (words.length - 1) * 9, side - 24, 17,
      { align: 'left', weight: selected ? 650 : 500, step: 18, color: selected ? white : secondary });
    region(main, 'kind:' + id, pad, cy - 30, side, 60);
  });
  const cellW = (w - grid - 18) / columns;
  const top = phone ? 74 : 65, cellH = (h - top - 26) / 2;
  const visible = items.slice(state.page * app.perPage, (state.page + 1) * app.perPage);
  visible.forEach((book, i) => {
    const x = grid + i % columns * cellW, y = top + Math.floor(i / columns) * cellH;
    font(ctx, 14, 600);
    const caption = wrapped(ctx, book.title, cellW - 6).length * 16;
    const artH = cellH - Math.max(phone ? 48 : 32, caption) - 19;
    fitImage(ctx, book.map.image, x + 3, y, cellW - 6, artH);
    lines(ctx, book.title, x + cellW / 2, y + artH + 17, cellW - 6, 14, { weight: 600, step: 16 });
  });
  const kind = categories.find(([id]) => id === state.tag)[1];
  return [kind, count, ...visible.map(book => book.title)].join('. ');
}

function content(ctx, app, state) {
  const { w, h, phone, tab } = app;
  const pad = phone ? 42 : 30;
  const cx = phone ? w / 2 + 12 : w / 2;
  const width = phone ? w - 76 : w - 80;
  if (tab === 'about') {
    lines(ctx, about.role, cx, h / 2 - 51, width + 22, 17, { color: secondary });
    lines(ctx, about.name, cx, h / 2 + 11, width, phone ? 37 : 55, { weight: 700 });
    lines(ctx, about.vision, cx, h / 2 + 59, width, phone ? 19 : 23);
    return [about.name, about.role, about.vision].join('. ');
  } else if (tab === 'books') return drawLibrary(ctx, app, state, pad);
  else if (tab === 'quotes') {
    const q = state.quotes[state.quoteIndex];
    lines(ctx, 'Quotes', cx, 51, width, 30, { weight: 700 });
    let size = phone ? 25 : 33;
    font(ctx, size, 400, serif);
    while (size > 17 && wrapped(ctx, q.verse, width).length * size * 1.22 > h - 180) {
      font(ctx, --size, 400, serif);
    }
    const count = wrapped(ctx, q.verse, width).length;
    const y = h / 2 - (count - 1) * size * .61;
    const used = lines(ctx, q.verse, cx, y, width, size, { face: serif, weight: 400 });
    lines(ctx, q.credit.replace(', as collected on the blog', ''), cx, y + used + 9, width, 17,
      { color: secondary });
    lines(ctx, (state.quoteIndex + 1) + ' / ' + state.quotes.length, cx, h - 30, width, 15, { color: secondary });
    return q.verse + ' ' + q.credit;
  } else {
    const papers = tab === 'papers', images = papers ? state.pages : state.photos;
    lines(ctx, papers ? 'Papers' : 'Photos', cx, 53, width, 32, { weight: 700 });
    const cell = width / 2;
    images.forEach((map, i) => {
      const x = cx - width / 2 + cell * i;
      const artH = papers ? (phone ? 153 : 172) : h - 134;
      fitImage(ctx, map.image, x + 5, papers ? 74 : 66, cell - 10, artH);
      if (papers) lines(ctx, paperTitles[i], x + cell / 2, 93 + artH, cell - 8, phone ? 14 : 17,
        { weight: 600, step: phone ? 16 : 20 });
    });
    return papers ? paperTitles.join('. ') :
      'Shubhankar at his graduation at Université Paris-Saclay. Shubhankar on the University of Florida campus.';
  }
}

export function redraw(app, state) {
  const { w, h, main, rail, toolbar, bar } = app;
  const wide = app.look === 'tabs' || app.look?.startsWith('tab:');
  app.railGoal = wide ? 156 : 64;
  const rw = app.railWidth;
  const railLeft = -w / 2 + (app.phone ? -24 : -71);
  rail.root.position.set(railLeft + rw / 2, 0, 7);
  const shelfLook = app.look?.startsWith('kind:') ? app.look : '';
  const contentKey = [app.tab, state.tag, state.page, state.quoteIndex, shelfLook].join('/');
  paint(main, w, h, 25, contentKey, ctx => {
    const description = content(ctx, app, state);
    const mirror = document.getElementById('window-text');
    if (mirror.textContent !== description) mirror.textContent = description;
  });
  paint(rail, rw, 320, 32, app.tab + (wide ? app.look : ''), ctx => tabs.forEach((id, i) => {
    const y = 32 + i * 64, hot = app.look === 'tab:' + id;
    if (id === app.tab || hot) fillRound(ctx, 16, y - 16, rw - 32, 32, 16, hot ? '#ffffff63' : '#ffffff35');
    glyph(ctx, id, 32, y, hot || id === app.tab ? white : tertiary);
    if (rw > 75) lines(ctx, labels[i], 58, y + 6, 90, 17, { align: 'left', weight: 600 });
    region(rail, 'tab:' + id, 0, y - 32, rw, 64);
  }));
  toolbar.root.visible = app.tab === 'books' || app.tab === 'quotes';
  toolbar.root.position.set(0, -h / 2 - 10, 8);
  const toolbarWidth = app.tab === 'books' ? 208 : 144;
  if (toolbar.root.visible) paint(toolbar, toolbarWidth, 64, 32, [app.tab, state.page, app.pages, app.look].join('/'), ctx => {
    const books = app.tab === 'books';
    for (const dir of [-1, 1]) {
      const x = dir < 0 ? 32 : toolbarWidth - 32, id = (books ? 'page:' : 'quote:') + dir;
      const disabled = books && (dir < 0 ? !state.page : state.page + 1 >= app.pages);
      fillRound(ctx, x - 16, 16, 32, 32, 16, app.look === id ? '#ffffff60' : '#ffffff24');
      ctx.strokeStyle = disabled ? tertiary : white;
      ctx.lineWidth = 2.4; ctx.lineCap = ctx.lineJoin = 'round';
      ctx.beginPath(); ctx.moveTo(x - dir * 3, 25); ctx.lineTo(x + dir * 4, 32);
      ctx.lineTo(x - dir * 3, 39); ctx.stroke();
      region(toolbar, id, x - 28, 0, 56, 64);
    }
    if (books) lines(ctx, (state.page + 1) + ' / ' + app.pages, 104, 38, 86, 17);
  });
  bar.root.position.set(0, -h / 2 - (toolbar.root.visible ? 59 : 23), 6);
  paint(bar, 130, 20, 10, app.look === 'close' || app.look === 'grab' ? app.look : '', ctx => {
    if (app.look === 'grab') fillRound(ctx, 44, 1, 80, 18, 9, '#ffffff55');
    if (app.look === 'close') fillRound(ctx, 1, 0, 20, 20, 10, '#ffffff55');
    fillRound(ctx, 5, 4, 12, 12, 6, app.look === 'close' ? white : secondary);
    fillRound(ctx, 52, 7, 64, 6, 3, app.look === 'grab' ? white : secondary);
    region(bar, 'close', 0, 0, 32, 20);
    region(bar, 'grab', 33, 0, 97, 20);
  });
}

export function buildApp(scene, transmission) {
  const root = group(scene, 0, 1.29, -1.12);
  const points = group(root, 0, 0, 0);
  const main = layer(points, 3, transmission), rail = layer(points, 6, transmission);
  const toolbar = layer(points, 5, transmission), bar = layer(points, 5, transmission);
  // The little visible grip and close dot share a taller touch surface.
  bar.hit = plane(bar.root, 154, 56, new THREE.MeshBasicMaterial({ visible: false }), 0, 0, 1);
  const shadow = contact(scene, .91, .31, 0, -1.07, .38);
  const lightMap = surface(64, 64, ctx => {
    const gradient = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
    gradient.addColorStop(0, '#ffe4b52b');
    gradient.addColorStop(1, '#ffe4b500');
    ctx.fillStyle = gradient; ctx.fillRect(0, 0, 64, 64);
  });
  const reflection = plane(scene, .82, .27, new THREE.MeshBasicMaterial({
    map: lightMap, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending
  }), 0, .741, -1.04);
  reflection.rotation.x = -Math.PI / 2;
  return { root, points, main, rail, toolbar, bar, shadow, reflection,
    tab: 'about', look: null, railWidth: 64, railGoal: 64 };
}

export function pickApp(app, raycaster) {
  for (const part of [app.rail, app.toolbar, app.bar, app.main]) {
    if (!part.root.visible || !app.root.visible) continue;
    const hit = raycaster.intersectObject(part.hit || part.ink)[0];
    if (!hit) continue;
    const x = hit.uv.x * part.w, y = (1 - hit.uv.y) * part.h;
    if (part === app.bar) {
      const barX = hit.uv.x * 154 - 12;
      return { name: app.tab, action: barX < 44 ? 'close' : 'grab', distance: hit.distance };
    }
    const zone = part.zones.find(v => x >= v.x && x <= v.x + v.w && y >= v.y && y <= v.y + v.h);
    return { name: app.tab, distance: hit.distance, action: zone?.id || (part === app.rail ? 'tabs' : 'window') };
  }
  return null;
}
