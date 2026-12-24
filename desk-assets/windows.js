import * as THREE from './vendor/three.module.min.js';
import { group, plane, surface, serif, sans, wrapped, fitImage, roundedShape, contact } from './surfaces.js';
import { frostPhotograph } from './room.js';

// The window holds every section of the portfolio, in the three parts the rest of the site uses.
export const parts = [
  ['projects', 'Projects', ['hci', 'ml', 'parallel', 'maths', 'business', 'videos', 'papers']],
  ['passion', 'Passion', ['poems', 'voices', 'quotes', 'books', 'mixtapes', 'stories']],
  ['experience', 'Experience', ['photos', 'education', 'jobs', 'skills']]
];
export const names = { about: 'About', hci: 'HCI', ml: 'Machine learning', parallel: 'Parallel computing', maths: 'Maths',
  business: 'Business', videos: 'Live Videos', papers: 'Publications', poems: 'Poetry',
  voices: 'Borrowed Voices', quotes: 'Quote Wall', books: 'Books', mixtapes: 'Mixtapes', stories: 'Short stories',
  photos: 'Photos', education: 'Education', jobs: 'Experience', skills: 'Tech Stack' };
for (const [id, name] of parts) names[id] = name;
export const tabs = Object.keys(names);
// A section in this list shows one item at a time, with arrows to turn to the next.
export const cards = ['hci', 'ml', 'parallel', 'maths', 'business', 'videos', 'poems', 'voices', 'mixtapes', 'stories',
  'education', 'jobs', 'skills'];
const railTabs = ['about', ...parts.map(([id]) => id)];
const partOf = id => parts.find(([part, , ids]) => part === id || ids.includes(id));
export const categories = [
  ['biography', 'Biographies'], ['business', 'Business and entrepreneurship'],
  ['philosophy', 'Philosophy'], ['self', 'Self improvement'], ['fiction', 'Fiction']
];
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

// Draw every contour on a common 24-point grid.
function glyph(ctx, id, x, y, ink) {
  const paths = {
    about: 'M8 7a4 4 0 1 0 8 0a4 4 0 1 0 -8 0 M3 21c0-8 18-8 18 0',
    books: 'M6 3h13v17H6c-4 0-4-4 0-4h13 M4 18V6q0-3 3-3',
    quotes: 'M4 15c0-5 2-8 6-10 M4 15h6v5H4z M14 15c0-5 2-8 6-10 M14 15h6v5h-6z',
    papers: 'M5 2h9l5 5v15H5z M14 2v6h5 M8 12h8 M8 16h6',
    photos: 'M3 4h18v16H3z M4 17l6-6 4 4 3-3 4 4 M14 8h1',
    projects: 'M4 7l8-4 8 4v10l-8 4-8-4z M4 7l8 4 8-4 M12 11v10',
    passion: 'M12 20C5 15 3 12 3 8.5A4.5 4.5 0 0 1 12 6a4.5 4.5 0 0 1 9 2.5C21 12 19 15 12 20z',
    experience: 'M12 21c-5-6-7-9-7-12a7 7 0 0 1 14 0c0 3-2 6-7 12z M10 9a2 2 0 1 0 4 0a2 2 0 1 0 -4 0',
    hci: 'M5 3l14 8-6 2-2 6z',
    ml: 'M5 6a2 2 0 1 0 4 0a2 2 0 1 0 -4 0 M15 12a2 2 0 1 0 4 0a2 2 0 1 0 -4 0 M5 18a2 2 0 1 0 4 0a2 2 0 1 0 -4 0 M9 7l6 4 M9 17l6-4',
    parallel: 'M7 7h10v10H7z M10 3v4 M14 3v4 M10 17v4 M14 17v4 M3 10h4 M3 14h4 M17 10h4 M17 14h4',
    maths: 'M17 5H7l6 7-6 7h10',
    business: 'M4 20h16 M7 20v-6 M12 20V9 M17 20V5',
    videos: 'M3 5h18v14H3z M10 9l5 3-5 3z',
    poems: 'M5 19c8-1 13-6 14-14c-8 1-13 6-14 14z M5 19l7-7',
    voices: 'M3 6h18v12H3z M3 10h18 M7 6l-2 4 M12 6l-2 4 M17 6l-2 4',
    mixtapes: 'M3 6h18v12H3z M6.5 12a1.5 1.5 0 1 0 3 0a1.5 1.5 0 1 0 -3 0 M14.5 12a1.5 1.5 0 1 0 3 0a1.5 1.5 0 1 0 -3 0 M7 18l2-3h6l2 3',
    stories: 'M6 3h12v18l-6-4-6 4z',
    education: 'M2 9l10-5 10 5-10 5z M6 11v5c3 3 9 3 12 0v-5 M22 9v6',
    jobs: 'M3 8h18v12H3z M9 8V5h6v3 M3 13h18',
    skills: 'M8 7l-5 5 5 5 M16 7l5 5-5 5 M13 5l-2 14'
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

// A part opens on its sections, laid out as tiles to pick from.
function drawHome(ctx, app, state, [, title, ids]) {
  const { w, h, phone } = app;
  lines(ctx, title, phone ? w / 2 + 12 : w / 2, 53, w - 80, 32, { weight: 700 });
  // A phone gets one list to read down. A wider window gets a grid.
  const cols = phone ? 1 : ids.length === 4 ? 2 : 3, gap = phone ? 8 : 12, x0 = phone ? 46 : 34, x1 = w - (phone ? 14 : 34);
  const tw = (x1 - x0 - gap * (cols - 1)) / cols, rows = Math.ceil(ids.length / cols);
  const th = Math.min(phone ? 50 : 120, (h - 100 - gap * (rows - 1)) / rows);
  const top = 78 + (h - 100 - rows * th - gap * (rows - 1)) / 2;
  ids.forEach((id, i) => {
    const x = x0 + (i % cols) * (tw + gap), y = top + Math.floor(i / cols) * (th + gap);
    const count = (state.lists[id] || state[id] || (id === 'papers' ? state.pages : null))?.length;
    fillRound(ctx, x, y, tw, th, Math.min(18, th / 2), app.look === 'tab:' + id ? '#ffffff60' : '#ffffff24');
    if (th < 72) {
      // A short tile carries its mark and its name on one line.
      glyph(ctx, id, x + 26, y + th / 2, white);
      lines(ctx, names[id], x + 50, y + th / 2 + 5, tw - 100, 15, { align: 'left', weight: 600 });
      if (count) lines(ctx, String(count), x + tw - 16, y + th / 2 + 5, 40, 14, { align: 'right', color: secondary });
    } else {
      glyph(ctx, id, x + 26, y + 25, white);
      if (count) lines(ctx, String(count), x + tw - 16, y + 31, 60, 15, { align: 'right', color: secondary });
      const size = th < 88 ? 16 : 17;
      font(ctx, size, 600);
      // A name that needs two lines starts a line higher, so it ends on the same baseline.
      const extra = (wrapped(ctx, names[id], tw - 24).length - 1) * size * 1.22;
      lines(ctx, names[id], x + 14, y + th - 15 - extra, tw - 24, size, { align: 'left', weight: 600 });
    }
    region(app.main, 'tab:' + id, x, y, tw, th);
  });
  return title + ': ' + ids.map(id => names[id]).join(', ');
}

// One item of a section at a time: its title, its words, and a quiet line under them.
function drawCard(ctx, app, state) {
  const { w, h, phone, tab } = app;
  const cx = phone ? w / 2 + 12 : w / 2, width = phone ? w - 76 : w - 110;
  const list = state.lists[tab] || [], at = state.at[tab] || 0, item = list[at];
  lines(ctx, names[tab], cx, 53, width, phone ? 26 : 32, { weight: 700 });
  if (!item) return names[tab];
  const face = tab === 'poems' || tab === 'voices' ? serif : sans, head = phone ? 19 : 23;
  const rowsAt = size => {
    font(ctx, size, 400, face);
    return item.body.split('\n').flatMap(line => line.trim() ? wrapped(ctx, line.trim(), width) : []);
  };
  font(ctx, head, 700);
  const headRows = wrapped(ctx, item.title, width).length;
  let size = phone ? 18 : 22;
  const room = h - 158 - headRows * head * 1.22 - (item.note ? 26 : 0);
  while (size > 13 && rowsAt(size).length * size * 1.3 > room) size--;
  const rows = rowsAt(size), block = headRows * head * 1.22 + 10 + rows.length * size * 1.3 + (item.note ? 26 : 0);
  let y = 74 + Math.max(0, (h - 74 - 58 - block) / 2) + head;
  y += lines(ctx, item.title, cx, y, width, head, { weight: 700 }) - head + 10 + size;
  font(ctx, size, 400, face);
  ctx.fillStyle = white;
  rows.forEach((row, i) => ctx.fillText(row, cx, y + i * size * 1.3));
  if (item.note) lines(ctx, item.note, cx, y + rows.length * size * 1.3 + 4, width, 15, { color: secondary });
  lines(ctx, (at + 1) + ' / ' + list.length, cx, h - 38, width, 15, { color: secondary });
  return [names[tab], item.title, item.body, item.note].filter(Boolean).join('. ');
}

function content(ctx, app, state) {
  const { w, h, phone, tab } = app;
  const pad = phone ? 42 : 30;
  const cx = phone ? w / 2 + 12 : w / 2;
  const width = phone ? w - 76 : w - 80;
  const home = partOf(tab);
  if (home?.[0] === tab) return drawHome(ctx, app, state, home);
  if (home) {
    // The way back to the part this section belongs to.
    const text = phone ? '‹' : '‹  ' + home[1];
    font(ctx, 15, 600);
    const cw = ctx.measureText(text).width + 26, x = phone ? 46 : 18;
    fillRound(ctx, x, 16, cw, 30, 15, app.look === 'tab:' + home[0] ? '#ffffff60' : '#ffffff24');
    lines(ctx, text, x + 13, 36, 200, 15, { align: 'left', weight: 600 });
    region(app.main, 'tab:' + home[0], x - 6, 8, cw + 12, 46);
  }
  if (cards.includes(tab)) return drawCard(ctx, app, state);
  if (tab === 'about') {
    lines(ctx, about.role, cx, h / 2 - 51, width + 22, 17, { color: secondary });
    lines(ctx, about.name, cx, h / 2 + 11, width, phone ? 37 : 55, { weight: 700 });
    lines(ctx, about.vision, cx, h / 2 + 59, width, phone ? 19 : 23);
    // The three parts, one tap away from the first thing a visitor sees.
    const size = phone ? 13 : 15, inset = phone ? 10 : 16, gap = phone ? 6 : 10, y = h - (phone ? 56 : 64);
    font(ctx, size, 600);
    const widths = parts.map(([, name]) => ctx.measureText(name).width + inset * 2);
    let x = cx - (widths.reduce((sum, width) => sum + width) + gap * 2) / 2;
    parts.forEach(([id, name], i) => {
      fillRound(ctx, x, y, widths[i], 32, 16, app.look === 'tab:' + id ? '#ffffff60' : '#ffffff24');
      lines(ctx, name, x + inset, y + 21, 200, size, { align: 'left', weight: 600 });
      region(app.main, 'tab:' + id, x - gap / 2, y - 6, widths[i] + gap, 44);
      x += widths[i] + gap;
    });
    return [about.name, about.role, about.vision].join('. ');
  } else if (tab === 'books') return drawLibrary(ctx, app, state, pad);
  else if (tab === 'quotes') {
    const q = state.quotes[state.quoteIndex];
    lines(ctx, names.quotes, cx, 51, width, 30, { weight: 700 });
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
    lines(ctx, names[tab], cx, 53, width, 32, { weight: 700 });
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
  // The earlier desk script, held for a few minutes after a release, sends neither of these.
  state.lists ||= {}; state.at ||= {};
  const { w, h, main, rail, toolbar, bar } = app;
  const wide = app.look === 'tabs' || railTabs.includes(app.look?.replace('tab:', ''));
  app.railGoal = wide ? 156 : 64;
  const rw = app.railWidth;
  const railLeft = -w / 2 + (app.phone ? -24 : -71);
  rail.root.position.set(railLeft + rw / 2, 0, 7);
  const shelfLook = app.look?.startsWith('kind:') ? app.look : '';
  const tabLook = app.look?.startsWith('tab:') ? app.look : '';
  const contentKey = [app.tab, state.tag, state.page, state.quoteIndex, shelfLook, tabLook, state.at[app.tab],
    state.lists[app.tab]?.length].join('/');
  paint(main, w, h, 25, contentKey, ctx => {
    const description = content(ctx, app, state);
    const mirror = document.getElementById('window-text');
    if (mirror.textContent !== description) mirror.textContent = description;
  });
  paint(rail, rw, 256, 32, app.tab + (wide ? app.look : ''), ctx => railTabs.forEach((id, i) => {
    const y = 32 + i * 64, hot = app.look === 'tab:' + id, on = id === app.tab || id === partOf(app.tab)?.[0];
    if (on || hot) fillRound(ctx, 16, y - 16, rw - 32, 32, 16, hot ? '#ffffff63' : '#ffffff35');
    glyph(ctx, id, 32, y, hot || on ? white : tertiary);
    if (rw > 75) lines(ctx, names[id], 58, y + 6, 96, 17, { align: 'left', weight: 600 });
    region(rail, 'tab:' + id, 0, y - 32, rw, 64);
  }));
  const turning = cards.includes(app.tab) && state.lists[app.tab]?.length > 1;
  // Books, quotes and every section with more than one item get arrows to turn with.
  toolbar.root.visible = app.turns = app.tab === 'books' || app.tab === 'quotes' || turning;
  toolbar.root.position.set(0, -h / 2 - 10, 8);
  const toolbarWidth = app.tab === 'books' ? 208 : 144;
  if (toolbar.root.visible) paint(toolbar, toolbarWidth, 64, 32, [app.tab, state.page, app.pages, app.look].join('/'), ctx => {
    const books = app.tab === 'books';
    for (const dir of [-1, 1]) {
      const x = dir < 0 ? 32 : toolbarWidth - 32, id = (books ? 'page:' : turning ? 'item:' : 'quote:') + dir;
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
