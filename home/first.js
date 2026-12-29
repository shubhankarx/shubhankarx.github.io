// The frame of the page: the crossing where the four windows meet, the headline's line, the birds on it, and going in.
// What is inside each window is in its own file.
import { cover, one, all, calm, hold, mix, ease, rgb } from './pieces.js';
import research from './research.js';
import labs from './labs.js?v=window-ink';
import design from './design.js?v=window-ink';
import mosaic from './mosaic.js';
import opening from './opening.js';

const root = document.documentElement, first = one('.first'), square = one('#square'), mark = one('.mark'), seat = one('.seat'), ball = one('.ball'), below = one('.below'), news = one('#news');
const panes = Object.fromEntries(all('.pane').map(pane => [pane.dataset.pane, pane])), names = Object.keys(panes);
const doors = Object.fromEntries(names.map(name => [name, one('.door', panes[name])]));
const intro = one('.intro'), title = one('h1'), word = one('h1 em'), phone = one('.flip'), hang = one('.hang');
let wide = innerWidth > 1020;

// ——— The crossing. Everything on the page is worked out from where it is: u across, v down, both from 0 to 1. ———
// Pulling it away from a window makes that window larger, as pulling the corner of any window does.
const away = {research: [1, 1], labs: [-1, 1], design: [1, -1], mosaic: [-1, -1]};
const cross = {u: .5, v: .5, du: 0, dv: 0, toU: .5, toV: .5};
const THROUGH = .66; // pulled this far, letting go goes in
let last = 0, running = false, dirty = true, seen = true; // the clock, see below
let W = 0, H = 0, G = 9, open = null, lit = null, held = null, leaving = null, playing = false;
const type = {name: 0, high: 1, most: 1, hang: 0, size: 1};

// How far a window opens. The words on the left set the limit, so the headline and the places always have room.
function reach(name) {
  // On a phone the windows beside it stay wide enough for their names.
  if (!wide) return [hold(.5 - 105 / (W - G), .14, .26), .17];
  // Research needs the most room, for its picture and its table side by side.
  const across = name === 'research' ? hold(466 / (W - G) - .5, .2, .3) : W < 620 ? .24 : .2, room = H - G, down = away[name][1] > 0;
  const limit = down ? (H - G - 7 - type.hang) / room - .5 : .5 - (type.name + 12 + .66 * type.high - G) / room;
  return [across, hold(limit, .05, name === 'research' ? .15 : .12)];
}
const grown = (name, u = cross.u, v = cross.v) => Math.max(0, (u - .5) * away[name][0] + (v - .5) * away[name][1]);
const settled = name => { const [x, y] = reach(name); return x + y; };
const largest = (u, v) => names.reduce((a, b) => grown(b, u, v) > grown(a, u, v) + 1e-6 ? b : a);
// 0 closed, 1 open. Only a pull that goes both across and down belongs to one window, so its neighbours stay as they are.
function openness(name) {
  const [x, y] = reach(name);
  return hold(Math.min((cross.u - .5) * away[name][0] / x, (cross.v - .5) * away[name][1] / y));
}
function rect(name) {
  const w = (W - G) * cross.u, h = (H - G) * cross.v, right = away[name][0] < 0, low = away[name][1] < 0;
  return {x: right ? w + G : 0, y: low ? h + G : 0, w: right ? W - G - w : w, h: low ? H - G - h : h};
}

// ——— One view for each window: its canvas, the room its picture has, and the visitor's hand in it ———
const views = Object.fromEntries(names.map(name => {
  const pane = panes[name], canvas = one('canvas', pane);
  return [name, {name, pane, canvas, ctx: canvas.getContext('2d'), stage: one('.stage', pane), side: one('.side', pane), w: 0, h: 0, top: 0, bottom: 0, at: 0, tone: 0, bloom: 1, dot: 9, full: !wide, small: false, moving: false, busy: true,
    ink: [23, 23, 23], paper: [255, 255, 255], hand: {x: 0, y: 0, on: 0, near: false}}];
}));
const scenes = {};
const red = () => (getComputedStyle(one('.research')).getPropertyValue('--red').trim()).match(/\w\w/g).map(v => parseInt(v, 16));
const makers = {research, labs, design, mosaic};
for (const name of names) scenes[name] = makers[name](views[name], {red, wake: () => wake(name), told: words => { news.textContent = words; }});
const read = colour => colour.match(/[\d.]+/g).slice(0, 3).map(Number);
function inks() {
  for (const name of names) views[name].dark = root.dataset.theme === 'dark';
  for (const name of ['research', 'mosaic']) { const look = getComputedStyle(panes[name]); views[name].ink = read(look.color); views[name].paper = read(look.backgroundColor); }
  wake();
}

function measure() {
  if (root.dataset.square !== 'windows') return;
  wide = innerWidth > 1020;
  W = square.clientWidth; H = square.clientHeight;
  G = parseFloat(getComputedStyle(square).columnGap) || 9;
  first.style.setProperty('--size', 1);
  const tight = wide && (H < 752 || W < 740);
  first.classList.toggle('tight', tight);
  const base = first.getBoundingClientRect(), box = square.getBoundingClientRect(), range = document.createRange();
  range.selectNodeContents(title);
  // How tall the introduction is by itself, without the free room above the places.
  hang.style.bottom = 'auto';
  const tall = hang.offsetHeight;
  hang.style.bottom = '';
  // The phone stands beside the lower lines of the headline, so it takes its share of their width.
  const flip = phone.getBoundingClientRect();
  const widest = Math.max(...[...range.getClientRects()].map(line => line.width + (line.top + line.bottom > flip.top * 2 ? flip.width + 14 : 0)));
  Object.assign(type, {name: wide ? one('.wordmark').offsetTop + one('.wordmark').offsetHeight + one('.role').offsetHeight + 10 : 0, high: title.offsetHeight, most: hold(intro.clientWidth / widest, 1, 1.24), hang: tall});
  Object.assign(home, {x: box.left - base.left, y: box.top - base.top, line: one('.wire').getBoundingClientRect().top - base.top, left: title.getBoundingClientRect().left - base.left, long: word.offsetWidth, end: flip.right - base.left, phone: flip.width, tall: flip.height});
  // The ring round the ball is made of the four windows' own corners.
  const half = G / 2 + 1.5, r = 42, a = Math.sqrt(r * r - half * half);
  one('.seat path').setAttribute('d', [[1, 1], [-1, 1], [-1, -1], [1, -1]].map(([x, y]) => x * y > 0
    ? `M${x * a} ${y * half}A${r} ${r} 0 0 1 ${x * half} ${y * a}` : `M${x * half} ${y * a}A${r} ${r} 0 0 1 ${x * a} ${y * half}`).join(''));
  if (open) { const [x, y] = reach(open); cross.u = cross.toU = .5 + away[open][0] * x; cross.v = cross.toV = .5 + away[open][1] * y; }
  for (const name of names) Object.assign(views[name], {full: !wide, tight});
  place(); wake();
}

function place() {
  const {u, v} = cross, w = Math.round((W - G) * u), h = Math.round((H - G) * v), line = h + G, set = (key, value) => first.style.setProperty(key, value);
  square.style.gridTemplate = `${h}px ${H - G - h}px / ${w}px ${W - G - w}px`;
  mark.style.gridTemplate = `${v}fr ${1 - v}fr / ${u}fr ${1 - u}fr`;
  seat.style.transform = `translate(${w + G / 2}px, ${h + G / 2}px)`;
  set('--wire', `${line}px`);
  // The headline grows into the room the line gives it, and draws in when the line comes up. Pulled higher still, the name steps aside.
  const fit = (line - type.name - 12) / type.high, rest = (H - G) / 2 + G;
  type.size = wide ? hold(Math.min(fit, v > .5 ? 1 + (line - rest) * .6 / type.high : 1), .6, type.most) : 1;
  set('--size', type.size); set('--lift', `${(1 - type.size) * type.high}px`);
  // Pulled very low, the introduction reaches the foot of the page, and its last row gives way.
  set('--fits', wide ? hold(1 + (H - line - type.hang) / 24) : 1);
  set('--name', wide ? hold((fit - .5) * 10) : 1);
  set('--lean', `${hold((u - .5) * -26 - cross.du * 5, -16, 16)}deg`);
  const most = Math.max(...names.map(name => grown(name)));
  set('--here', hold((.8 - most) / .3));
  first.classList.toggle('ready', !!held && most > THROUGH);
  for (const name of names) {
    const at = openness(name), view = views[name], style = panes[name].style;
    view.at = at;
    style.setProperty('--at', at); style.setProperty('--shown', hold((at - .5) * 2));
    panes[name].classList.toggle('showing', at > .5);
  }
}

function show(name, told = true) {
  if (open === 'research' && name !== 'research') scenes.research.close();
  open = name;
  const [x, y] = name ? reach(name) : [0, 0];
  cross.toU = name ? .5 + away[name][0] * x : .5;
  cross.toV = name ? .5 + away[name][1] * y : .5;
  if (calm.matches) { cross.u = cross.toU; cross.v = cross.toV; place(); }
  names.forEach((each, i) => { panes[each].classList.toggle('open', each === name); mark.children[i].classList.toggle('on', each === name); });
  if (name) visit(name);
  const lead = name && one('.lead', panes[name]);
  tellBelow();
  if (told) news.textContent = name ? `${one('h2', panes[name]).textContent} is open. ${lead.textContent.replace(/\s+/g, ' ').trim()} ${name === 'research' ? scenes.research.spoken() : ''}` : 'All four windows are the same size.';
  wake();
}

// On a narrow page the open window's words, controls and links stand under the square, where there is room for them.
function tellBelow() {
  for (const part of all('[data-from]', below)) { const pane = panes[part.dataset.from]; delete part.dataset.from; if (part.matches('.lead')) one('.stage', pane).before(part); else one(part.matches('.side') ? '.stage' : '.in', pane).append(part); }
  below.replaceChildren();
  if (wide) return;
  if (!open) { below.append(Object.assign(document.createElement('p'), {textContent: 'Pull the red ball, or tap a window.'})); return; }
  for (const part of all('.lead, .side, .foot', panes[open])) { part.dataset.from = open; below.append(part); }
}

// ——— Holding it. The crossing stays under the hand, and letting go carries the movement on. ———
square.addEventListener('pointerdown', event => {
  // The picture in an open window belongs to the hand: marks are chosen, the wheel turns, the birds follow.
  if (event.button || leaving || event.target.closest('a, input, label, button:not(.ball), .open .stage')) return;
  held = {id: event.pointerId, x: event.clientX, y: event.clientY, u: cross.u, v: cross.v, ball: event.target.closest('.ball'), from: open, moved: false, past: [[event.clientX, event.clientY, event.timeStamp]]};
});
addEventListener('pointermove', event => {
  if (!held || event.pointerId !== held.id) return;
  const dx = event.clientX - held.x, dy = event.clientY - held.y;
  if (!held.moved) {
    if (Math.hypot(dx, dy) < 5) return;
    // A finger moving up or down over the windows is scrolling. The ball itself can be pulled any way.
    if (event.pointerType === 'touch' && !held.ball && Math.abs(dy) > Math.abs(dx)) { held = null; return; }
    held.moved = true;
    square.classList.add('held');
    try { (held.ball || square).setPointerCapture(held.id); } catch {}
    getSelection()?.removeAllRanges();
  }
  held.past = [...held.past.filter(([, , time]) => event.timeStamp - time < 90), [event.clientX, event.clientY, event.timeStamp]];
  // Near the edge the crossing gives way slowly, so the limit is felt before it is reached.
  const soft = value => value < .1 ? .1 - (.1 - value) * .25 : value > .9 ? .9 + (value - .9) * .25 : value, before = cross.u;
  cross.u = cross.toU = hold(soft(held.u + dx / (W - G)), .02, .98);
  cross.v = cross.toV = hold(soft(held.v + dy / (H - G)), .02, .98);
  cross.du = hold((cross.u - before) * 30, -2, 2); cross.dv = 0;
  const name = largest(cross.u, cross.v), near = grown(name) > .05 ? name : null;
  for (const each of names) panes[each].classList.toggle('lit', each === near);
  lit = near;
  const ready = grown(name) > THROUGH;
  if (ready !== held.ready) { held.ready = ready; one('span', ball).textContent = ready ? 'Open' : 'Pull'; if (ready) navigator.vibrate?.(8); }
  place(); wake();
}, {passive: true});
let pulled = 0;
for (const end of ['pointerup', 'pointercancel']) addEventListener(end, event => {
  if (!held || event.pointerId !== held.id) return;
  const was = held;
  held = null;
  square.classList.remove('held');
  one('span', ball).textContent = 'Pull';
  if (!was.moved) return;
  pulled = performance.now();
  const [x, y, time] = was.past[0], took = Math.max(16, event.timeStamp - time), fast = [(event.clientX - x) / took, (event.clientY - y) / took];
  cross.du = fast[0] * 16 / W; cross.dv = fast[1] * 16 / H;
  const u = hold(cross.u + fast[0] * 130 / W), v = hold(cross.v + fast[1] * 130 / H), name = largest(u, v), far = grown(name, u, v);
  lit = null;
  names.forEach(each => panes[each].classList.remove('lit'));
  if (end === 'pointercancel') return show(was.from);
  if (far > THROUGH) return enter(name);
  show(far < (was.from === name ? settled(name) * .72 : .075) ? null : name);
});

// A press on the ball is a tour: the next window each time. A press on a window opens it; on an open one's picture, it plays.
ball.addEventListener('click', () => {
  if (performance.now() - pulled < 60) return;
  show(names[(names.indexOf(open) + 1) % 4]);
});
ball.addEventListener('keydown', event => {
  const keys = {ArrowLeft: [0, null], ArrowRight: [1, null], ArrowUp: [null, 0], ArrowDown: [null, 1]};
  if (event.key === 'Enter' && open) { event.preventDefault(); enter(open); }
  if (event.key === ' ' && open) { event.preventDefault(); scenes[open].play(); }
  if (!keys[event.key]) return;
  event.preventDefault();
  const [column, row] = keys[event.key], at = names.indexOf(open);
  show(names[(column ?? Math.max(0, at) % 2) + 2 * (row ?? (at > 1 ? 1 : 0))]);
});
for (const name of names) {
  const pane = panes[name], {hand, canvas} = views[name];
  pane.addEventListener('click', event => {
    if (performance.now() - pulled < 60 || event.target.closest('a, button, label')) return;
    if (open !== name) show(name);
    else if (event.target.closest('.stage') && (name === 'labs' || name === 'mosaic')) scenes[name].play(event);
  });
  pane.addEventListener('focusin', () => { if (open !== name && one(':focus-visible', pane)) show(name, false); });
  // With a mouse, a window turns to colour and leans open a little before anything is pressed.
  pane.addEventListener('pointerenter', event => { if (event.pointerType === 'mouse' && !held && !leaving) { lit = name; pane.classList.add('lit'); lean(); wake(name); } });
  pane.addEventListener('pointerleave', () => { hand.near = false; if (!held) { if (lit === name) lit = null; pane.classList.remove('lit'); lean(); } wake(name); });
  pane.addEventListener('pointermove', event => { const box = canvas.getBoundingClientRect(); hand.x = event.clientX - box.left; hand.y = event.clientY - box.top; hand.near = true; wake(name); }, {passive: true});
  for (const end of ['pointerup', 'pointercancel']) pane.addEventListener(end, event => { if (event.pointerType !== 'mouse') { hand.near = false; wake(name); } });
}
function lean() {
  if (open || held || leaving || playing || calm.matches) return;
  cross.toU = .5 + (lit ? away[lit][0] * .012 : 0); cross.toV = .5 + (lit ? away[lit][1] * .008 : 0); wake();
}
mark.addEventListener('click', () => show(null));
addEventListener('keydown', event => {
  if (event.key !== 'Escape' || !open || !seen) return;
  if (panes[open].contains(document.activeElement) || below.contains(document.activeElement)) ball.focus();
  show(null);
});
square.addEventListener('dragstart', event => event.preventDefault());

// ——— Going in. The same window keeps growing until it is the page. ———
function enter(name, href = doors[name].href) {
  if (leaving) return;
  if (calm.matches) { location.href = href; return; }
  leaving = name;
  visit(name);
  const pane = panes[name];
  pane.classList.add('open');
  cross.toU = .5 + away[name][0] * .46; cross.toV = .5 + away[name][1] * .46;
  wake();
  setTimeout(() => {
    const from = pane.getBoundingClientRect();
    Object.assign(pane.style, {left: 0, top: 0, width: '100vw', height: '100dvh'});
    pane.classList.add('whole');
    pane.animate([{left: from.left + 'px', top: from.top + 'px', width: from.width + 'px', height: from.height + 'px'}, {left: 0, top: 0, width: innerWidth + 'px', height: innerHeight + 'px'}],
      {duration: 380, easing: 'cubic-bezier(.5, 0, .1, 1)'}).finished.then(() => { location.href = href; });
  }, 230);
}
cover.addEventListener('click', event => {
  if (root.dataset.square !== 'windows') return;
  const link = event.target.closest('a[data-door]');
  if (!link || event.defaultPrevented || event.metaKey || event.ctrlKey || event.shiftKey || event.button) return;
  event.preventDefault();
  if (performance.now() - pulled > 60) enter(link.dataset.door, link.href);
});
addEventListener('pageshow', event => {
  if (!event.persisted) return;
  leaving = null;
  for (const pane of Object.values(panes)) { pane.classList.remove('whole'); for (const side of ['left', 'top', 'width', 'height']) pane.style[side] = ''; }
  cross.u = cross.v = .5; show(null, false); measure();
});

// ——— Birds on the line. Three go to each window you open, and stay there. A phone's line has room for two. ———
const each = wide ? 3 : 2;
const home = {x: 0, y: 0, line: 0, left: 0, long: 0, end: 0}, NS = 'http://www.w3.org/2000/svg';
let been = [];
try { been = JSON.parse(sessionStorage.getItem('square-been')) || []; } catch {}
const birds = Array.from({length: each * 4}, (_, i) => {
  const svg = document.createElementNS(NS, 'svg'), use = document.createElementNS(NS, 'use');
  svg.classList.add('bird'); svg.append(use); one('.birds').append(svg);
  return {svg, use, i, at: null, from: null, t: 1, hop: 0, size: [.78, .9, .7, .84, .95, .74, .88, .8, .7, .92, .76, .86][i]};
});
been.forEach((name, n) => birds.slice((3 - n) * each, (4 - n) * each).forEach((bird, j) => Object.assign(bird, {at: name, j})));
function visit(name) {
  if (been.includes(name)) { birds.filter(bird => bird.at === name).forEach(bird => { bird.hop = 1 + bird.j * .25; }); return; }
  const going = birds.filter(bird => !bird.at).slice(-each);
  been.push(name);
  try { sessionStorage.setItem('square-been', JSON.stringify(been)); } catch {}
  going.forEach((bird, j) => { bird.from = perch(bird); bird.at = name; bird.j = j; bird.t = calm.matches ? 1 : -j * .12; });
  wake();
}
const endOfWord = () => home.left + home.long * type.size;
// Half of the birds stand on the line, between the headline and the phone, and half on top of the phone.
const edge = () => home.end - home.phone * type.size;
const near = () => Math.min((edge() - endOfWord() - 30) / (each * 2 - .4), (home.phone * type.size - 22) / (each * 2 - .7));
function perch(bird) {
  const line = (wide ? home.y + (H - G) * cross.v + G : home.line) + 1;
  const gap = near(), n = bird.i % (each * 2), up = n < bird.i;
  const slot = [(up ? edge() + 11 : endOfWord() + 18) + n * gap + (n % 3 - 1) * gap * .16, up ? line - home.tall * type.size + 1 : line];
  if (!bird.at) return slot;
  // On a phone the birds of the two upper windows stay on the headline's line, which is just above them.
  const box = rect(bird.at), left = away[bird.at][0] > 0;
  if (!wide && away[bird.at][1] > 0) return slot;
  return [home.x + box.x + (left ? 24 + bird.j * 21 : box.w - 1 - each * 21 + bird.j * 21), home.y + box.y + 1];
}
function drawBirds(ms) {
  let busy = false;
  for (const bird of birds) {
    const to = perch(bird);
    let [x, y] = to, turn = 0, size = bird.at && (wide || away[bird.at][1] < 0) ? bird.size : bird.size * Math.min(1, near() / 17.5), look = bird.at ? bird.at === 'labs' ? 'sit' : bird.at : 'sit', flap = 1;
    if (bird.t < 1) {
      busy = true;
      bird.t += ms / 1150;
      const t = ease(hold(bird.t)), [fx, fy] = bird.from, lift = 60 + Math.abs(to[0] - fx) * .16, way = s => [fx + (to[0] - fx) * s, fy + (to[1] - fy) * s - Math.sin(Math.PI * s) * lift];
      if (bird.t > 0 && t < .985) {
        const [nx, ny] = way(Math.min(1, t + .01));
        [x, y] = way(t); turn = Math.atan2(ny - y, nx - x); look = 'fly'; flap = .62 + .38 * Math.sin(bird.t * 46); y += 10; size = .95;
      } else if (bird.t <= 0) { [x, y] = bird.from; look = 'sit'; }
    } else if (bird.hop > 0) { busy = true; bird.hop -= ms / 330; if (bird.hop < 1) y -= Math.sin(Math.PI * hold(bird.hop)) * 9; }
    const href = '#b-' + look, been = !!bird.at && look !== 'fly' && bird.t > .5, drawnAs = href + been;
    if (bird.look !== drawnAs) { bird.look = drawnAs; bird.use.setAttribute('href', href); bird.svg.classList.toggle('been', been); }
    bird.svg.style.transform = look === 'fly' ? `translate(${x}px, ${y}px) translateY(-12px) rotate(${turn}rad) scale(${size}, ${size * flap}) translateY(12px)` : `translate(${x}px, ${y}px) scale(${(bird.i % 4 === 1 && look === 'sit' ? -1 : 1) * size}, ${size})`;
  }
  return busy;
}

// ——— One clock. It stops when nothing is moving, and a window at rest is left alone. ———
function wake(name) {
  if (name) views[name].busy = true; else { dirty = true; for (const each of names) views[each].busy = true; }
  if (!running && !document.hidden) { running = true; last = performance.now(); requestAnimationFrame(frame); }
}
const sizeOf = ({pane, stage, side}) => ({w: pane.clientWidth, h: pane.clientHeight, top: stage.offsetTop, bottom: stage.offsetTop + stage.offsetHeight, beside: side?.offsetWidth || 0});
function drawView(view, size, ms, moving) {
  const {pane, canvas, ctx, hand, name} = view, {w, h} = size, dt = hold(ms / 16.7, .3, 3), resized = w !== view.w || h !== view.h;
  if (!view.busy && !resized && !moving) return false;
  const dpr = Math.min(view.full && name !== 'labs' ? 3 : 2, devicePixelRatio || 1);
  if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) { canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr); }
  Object.assign(view, size, {dpr, moving, small: w < 330, pad: w > 380 ? 20 : 16});
  // Colour follows the pull or the open window. Hover previews a window while the four are equal.
  const active = leaving || (held?.moved ? lit : open || lit);
  const tone = active === name ? 1 : 0;
  view.tone += (tone - view.tone) * (calm.matches ? 1 : 1 - Math.exp(-dt / 9));
  if (Math.abs(tone - view.tone) < .004) view.tone = tone;
  hand.on += ((hand.near && !calm.matches) - hand.on) * (1 - Math.exp(-dt / 7));
  if (hand.on < .01) hand.on = 0; else if (hand.on > .99) hand.on = 1;
  const colours = scenes[name].colours?.(view.tone);
  if (colours) { [view.paper, view.ink] = colours; pane.style.setProperty('--paper', rgb(colours[0])); pane.style.setProperty('--ink', rgb(colours[1])); }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, w, h);
  if (name === 'mosaic') canvas.style.filter = view.tone < 1 ? `grayscale(${1 - view.tone})` : '';
  if (name === 'design') one('.eye', pane).style.filter = view.tone < 1 ? `grayscale(${1 - view.tone})` : '';
  const drawing = w > 4 && h > 4 && scenes[name].draw(dt);
  return view.busy = drawing || resized || view.tone !== tone || hand.on > 0 && hand.on < 1 || view.bloom < 1;
}
function frame(time) {
  if (root.dataset.square !== 'windows') { running = false; return; }
  const ms = Math.min(48, Math.max(1, time - last));
  last = time;
  let busy = false;
  if (!held) {
    const stiff = leaving ? .03 : .018, slow = leaving ? .3 : .21, steps = ms / 16.7;
    cross.du = (cross.du + (cross.toU - cross.u) * stiff * 2.1 * steps) * (1 - slow) ** steps;
    cross.dv = (cross.dv + (cross.toV - cross.v) * stiff * 2.1 * steps) * (1 - slow) ** steps;
    if (Math.abs(cross.toU - cross.u) + Math.abs(cross.toV - cross.v) + Math.abs(cross.du) + Math.abs(cross.dv) > 2e-4) { cross.u += cross.du * steps; cross.v += cross.dv * steps; busy = true; }
    else { cross.u = cross.toU; cross.v = cross.toV; cross.du = cross.dv = 0; }
  }
  const moving = busy || !!held;
  if (moving || dirty) { dirty = false; place(); }
  let drawing = false;
  // All four are measured before any is drawn, so the browser lays the page out once in a frame.
  if (seen) { const sizes = names.map(name => sizeOf(views[name])); names.forEach((name, i) => { if (drawView(views[name], sizes[i], ms, moving)) drawing = true; }); }
  if (drawBirds(ms)) busy = true;
  if ((busy || drawing || held) && !document.hidden) return requestAnimationFrame(frame);
  running = false;
}
document.addEventListener('visibilitychange', () => { if (!document.hidden) wake(); });
// Nothing is drawn while the square is off screen.
new IntersectionObserver(([entry]) => { seen = entry.isIntersecting; wake(); }).observe(square);

// Do not let an expanded window move another view’s headline or hide the introduction.
addEventListener('squarechange', () => {
  if (root.dataset.square === 'windows') return measure();
  cross.u = cross.v = .5;
  cross.du = cross.dv = 0;
  show(null, false);
  for (const key of ['wire', 'size', 'lift', 'fits', 'name', 'lean', 'here']) first.style.removeProperty('--' + key);
});
show(null, false);
inks();
measure();
new ResizeObserver(() => { const was = wide; measure(); if (was !== wide) tellBelow(); }).observe(square);
document.fonts?.ready.then(measure);
new MutationObserver(inks).observe(root, {attributes: true, attributeFilter: ['class', 'data-theme', 'data-cover']});
// The opening waits for the typefaces, but not for long: they come with the page.
if (root.classList.contains('opening')) {
  playing = true;
  Promise.race([document.fonts?.ready, new Promise(ready => setTimeout(ready, 300))]).then(() => {
    measure();
    opening({first, square, views, wake, wide, W, H, G, wire: home.line + 1.5, rects: Object.fromEntries(names.map(name => [name, rect(name)])),
      // The birds on the line hop as the full stop rolls past them.
      hop: x => { for (const bird of birds) if (!bird.at && !bird.jumped && x < first.getBoundingClientRect().left + perch(bird)[0] + 8) { bird.jumped = true; bird.hop = 1; } },
      done: () => { playing = false; wake(); }});
  });
}
try { sessionStorage.setItem('square-seen', '1'); } catch {}
