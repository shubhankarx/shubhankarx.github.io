// The opening: four dots, and one line drawn round them as in a rangoli. The line squares off into the four windows and
// its loose end runs on to become the line the headline stands on. It is one path from first to last and is never cut.
// Everything here is worked out from the time alone, so any input can end it at once.
import { one, all, hold, mix } from './pieces.js';

export const LONG = 1750;
const span = (time, from, to) => hold((time - from) / (to - from)), out = t => 1 - (1 - t) ** 3, both = t => t < .5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2;

// The drawing, in units of a hundredth of the distance between two dots, which stand at (±50, ±50).
// Seven strokes that follow on from one another: round one dot, past the next, round the third, and so on.
const drawing = [
  [[-50, 0], [-67, -17, -87, -29, -87, -50], [-87, -71, -71, -87, -50, -87], [-29, -87, -17, -67, 0, -50]],
  [[0, -50], [17, -33, 33, -17, 50, 0]],
  [[50, 0], [67, 17, 87, 29, 87, 50], [87, 71, 71, 87, 50, 87], [29, 87, 13, 71, 13, 50], [13, 29, 33, 17, 50, 0]],
  [[50, 0], [67, -17, 87, -29, 87, -50], [87, -71, 71, -87, 50, -87], [29, -87, 17, -67, 0, -50]],
  [[0, -50], [-17, -33, -33, -17, -50, 0]],
  [[-50, 0], [-67, 17, -87, 29, -87, 50], [-87, 71, -71, 87, -50, 87], [-29, 87, -13, 71, -13, 50], [-13, 29, -33, 17, -50, 0]]
];
const curve = ([start, ...bends]) => {
  const points = [start];
  let [x, y] = start;
  for (const [a, b, c, d, e, f] of bends) {
    for (let i = 1; i < 25; i++) { const t = i / 24, u = 1 - t; points.push([u ** 3 * x + 3 * u * u * t * a + 3 * u * t * t * c + t ** 3 * e, u ** 3 * y + 3 * u * u * t * b + 3 * u * t * t * d + t ** 3 * f]); }
    [x, y] = [e, f];
  }
  return points;
};
// The same number of points, evenly along any line of straight pieces.
function even(points, count) {
  const far = [0];
  for (let i = 1; i < points.length; i++) far.push(far[i - 1] + Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]));
  let k = 1;
  return Array.from({length: count}, (_, i) => {
    const at = i / (count - 1) * far.at(-1);
    while (k < points.length - 1 && far[k] < at) k++;
    const t = hold((at - far[k - 1]) / (far[k] - far[k - 1] || 1));
    return [mix(points[k - 1][0], points[k][0], t), mix(points[k - 1][1], points[k][1], t)];
  });
}
const lengthOf = points => points.reduce((sum, p, i) => i ? sum + Math.hypot(p[0] - points[i - 1][0], p[1] - points[i - 1][1]) : 0, 0);

export default function opening({first, square, views, rects, wire, wide, W, H, G, wake, hop, done}) {
  const canvas = document.createElement('canvas'), ctx = canvas.getContext('2d'), dpr = Math.min(2, devicePixelRatio || 1), box = square.getBoundingClientRect(), page = first.getBoundingClientRect();
  const wideAs = document.documentElement.clientWidth, tallAs = Math.max(page.height, innerHeight), ox = box.left, oy = box.top - page.top;
  canvas.className = 'powder'; canvas.setAttribute('aria-hidden', 'true');
  canvas.width = wideAs * dpr; canvas.height = tallAs * dpr;
  canvas.style.cssText = `left:${-page.left}px;width:${wideAs}px;height:${tallAs}px`;
  first.append(canvas);

  // ——— The one path, in its two shapes: drawn round the dots, and squared off along the borders of the windows. ———
  // On a narrow page the headline's line is above the square, so there the drawing is made the other way up.
  const flip = wide ? 1 : -1, toPage = ([x, y]) => [ox + W / 2 + x / 100 * (W + G) / 2, oy + H / 2 + y * flip / 100 * (H + G) / 2];
  const edge = name => { const {x, y, w, h} = rects[name]; return {left: ox + x + 1.5, right: ox + x + w - 1.5, top: oy + y + 1.5, bottom: oy + y + h - 1.5}; };
  // Round a window from its inner corner: along the middle first, then up or down the far side, and back.
  const round = name => {
    const e = edge(name), leftSide = name === 'research' || name === 'design', upper = name === 'research' || name === 'labs';
    const inX = leftSide ? e.right : e.left, outX = leftSide ? e.left : e.right, inY = upper ? e.bottom : e.top, outY = upper ? e.top : e.bottom;
    return [[inX, inY], [outX, inY], [outX, outY], [inX, outY], [inX, inY]];
  };
  const order = wide ? ['research', 'mosaic', 'labs', 'design'] : ['design', 'labs', 'mosaic', 'research'];
  const loops = order.map(round), inner = loops.map(loop => loop[0]);
  const squared = [loops[0], [inner[0], inner[1]], loops[1], [inner[1], inner[2]].map((p, i) => i ? p : inner[1]), loops[2], [inner[2], inner[3]], loops[3]];
  // Seven strokes against six: the fourth is the turn from the lower window to the upper one, a point in the drawing.
  const drawn = [drawing[0], drawing[1], drawing[2], null, drawing[3], drawing[4], drawing[5]].map(stroke => stroke ? curve(stroke).map(toPage) : [toPage([50, 0]), toPage([50, 0])]);
  const last = drawn.at(-1).at(-1), corner = inner[3], far = -4;
  drawn.push(wide
    ? [last, ...curve([[0, 0], [-26, -26, -60, wire - last[1], -130, wire - last[1]]]).map(([x, y]) => [last[0] + x, last[1] + y]), [far, wire]]
    : [last, [last[0], wire + 30], [last[0] - 30, wire], [far, wire]]);
  squared.push(wide ? [corner, [far, wire]] : [corner, [corner[0], wire], [far, wire]]);
  const from = [], to = [], ends = [];
  drawn.forEach((points, i) => {
    // A loop gets a point on each corner of its window, so that the corners come out square.
    const sides = squared[i].length - 1, each = Math.max(1, Math.round(lengthOf(points) / 5 / sides)), count = each * sides + 1;
    from.push(...even(points, count));
    for (let n = 0; n < count; n++) { const side = Math.min(sides - 1, Math.floor(n / each)), t = n / each - side, [a, b] = [squared[i][side], squared[i][side + 1]]; to.push([mix(a[0], b[0], t), mix(a[1], b[1], t)]); }
    ends.push(from.length);
  });
  const loopsEnd = ends[6], all7 = from.length, now = from.map(point => [...point]);

  // ——— The powder: thousands of grains, thick in the middle of the line and thin at its edges, with a few strays. ———
  const chance = (() => { let seed = 11; return () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296; })();
  const thick = wide ? 6.2 : 4, grains = Array.from({length: Math.min(28000, all7 * 46)}, () => {
    const stray = chance() < .05, off = (chance() + chance() + chance() - 1.5) * 1.35;
    return [chance() * (all7 - 1), off * (stray ? 3.4 : 1), stray ? .8 : .7 + chance() * chance() * 1.5, chance()];
  }).sort((a, b) => a[0] - b[0]);
  const dots = ['research', 'labs', 'design', 'mosaic'].map(name => { const {x, y, w, h} = rects[name]; return [ox + x + w / 2, oy + y + h / 2]; });
  const heap = Array.from({length: 520}, () => { const angle = chance() * 7, r = chance() ** .62 * (chance() < .08 ? 1.6 : 1.08); return [Math.cos(angle) * r, Math.sin(angle) * r, .8 + chance() * 1.1]; });
  const ink = getComputedStyle(first).color, red = getComputedStyle(first).getPropertyValue('--red');

  // ——— What the page does meanwhile. These are ordinary animations, held still and set to the same time. ———
  const parts = [];
  const bring = (what, frames, delay, duration, easing = 'cubic-bezier(.2, .8, .2, 1)') => { for (const part of [what].flat()) { const move = part.animate(frames, {delay, duration, easing, fill: 'both'}); move.pause(); parts.push(move); } };
  const appear = [{opacity: 0}, {opacity: 1}], settle = [{opacity: 0, translate: '0 10px'}, {opacity: 1, translate: '0 0'}];
  bring(one('.stand', first), [{clipPath: 'inset(-60px -60vw -3px -60vw)'}, {clipPath: 'inset(-60px -60vw -3px -60vw)'}], 0, LONG);
  bring(one('h1', first), [{translate: '0 104%'}, {translate: '0 0'}], 1040, 380);
  bring(one('.wire', first), appear, 1180, 60);
  bring([one('.role', first), one('.contents', first), one('.birds', first)], appear, 1150, 260);
  bring([one('.about', first), one('.places', first), one('.strip', first), one('.below', first)], settle, 1200, 320);
  bring(all('.pane', first), appear, 1160, 130, 'linear');
  bring([one('.seat svg', first), one('.ball', first)], [{scale: 0}, {scale: 1.12, offset: .65}, {scale: 1}], 1150, 330);
  const stop = one('h1 b', first);
  bring(stop, [{opacity: 0}, {opacity: 1}], LONG - 30, 10);
  document.documentElement.classList.remove('opening');

  // The full stop: it leaves the ball, rolls along the channel between the windows and then along the line, and ends the sentence.
  const measured = stop.getBoundingClientRect(), small = parseFloat(getComputedStyle(one('h1', first)).fontSize) * .076, scale = measured.width / stop.offsetWidth;
  const home = [measured.left + measured.width * .48, wire - 1.5 - small * scale], ball = [ox + rects.research.w + G / 2, oy + rects.research.h + G / 2];
  const way = wide ? [ball, [ball[0] - 40, wire - 1.5 - 4.5], home] : [ball, [ball[0], wire + 6], home];

  const began = performance.now();
  let finished = false;
  function draw(time) {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, wideAs, tallAs);
    ctx.fillStyle = ctx.strokeStyle = ink;
    const squaring = both(span(time, 860, 1190)), head = both(span(time, 110, 900) * .92 + .04) * loopsEnd * span(time, 110, 150) + out(span(time, 900, 1180)) * (all7 - loopsEnd);
    for (let i = 0; i < all7; i++) { now[i][0] = mix(from[i][0], to[i][0], squaring); now[i][1] = mix(from[i][1], to[i][1], squaring); }
    const powder = 1 - span(squaring, .75, 1), fade = 1 - span(time, 1230, 1300);
    if (powder > 0) {
      ctx.globalAlpha = powder;
      const wideness = thick * mix(1, .34, squaring);
      for (const [at, off, size, turn] of grains) {
        const age = head - at;
        if (age < 0) break;
        const i = at | 0, t = at - i, a = now[i], b = now[i + 1], dx = b[0] - a[0], dy = b[1] - a[1], far = Math.hypot(dx, dy);
        if (far < .02) continue;
        // A grain lands a little wide of the line and settles into it.
        const o = off * wideness * (1 + 1.6 * Math.exp(-age / 7)), along = (turn - .5) * 3;
        ctx.fillRect(a[0] + dx * t - dy / far * o + dx / far * along - size / 2, a[1] + dy * t + dx / far * o + dy / far * along - size / 2, size, size);
      }
    }
    if (squaring > .3 && fade) {
      ctx.globalAlpha = span(squaring, .3, .95) * fade; ctx.lineWidth = 3; ctx.lineJoin = 'miter';
      ctx.beginPath();
      for (let i = 0; i <= Math.min(all7 - 1, head); i++) i ? ctx.lineTo(...now[i]) : ctx.moveTo(...now[i]);
      ctx.stroke();
    }
    const gone = 1 - span(time, 1180, 1270);
    if (gone) dots.forEach(([x, y], n) => {
      const grown = out(span(time, n * 34, 170 + n * 34)), r = 13;
      ctx.globalAlpha = gone;
      ctx.beginPath(); ctx.arc(x, y, r * .72 * grown, 0, 7); ctx.fill();
      const loose = 1 - squaring * .5;
      for (const [hx, hy, size] of heap) ctx.fillRect(x + hx * r * grown * loose - size / 2, y + hy * r * grown * loose - size / 2, size, size);
    });
    const rolling = span(time, 1330, LONG - 25);
    if (rolling > 0 && rolling < 1) {
      const t = both(rolling * .5 + .5) * 2 - 1, first = .14, [a, b] = t < first ? [way[0], way[1]] : [way[1], way[2]], u = t < first ? t / first : (t - first) / (1 - first), r = mix(4.4, small * scale, t);
      const x = mix(a[0], b[0], u), y = mix(a[1], b[1], u);
      ctx.globalAlpha = 1; ctx.fillStyle = red; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
      hop(x);
    }
    ctx.globalAlpha = 1;
  }
  function step() {
    if (finished) return;
    const time = performance.now() - began;
    if (time >= LONG) return finish();
    for (const part of parts) part.currentTime = time;
    draw(time);
    // Each picture grows from its window's own dot.
    for (const view of Object.values(views)) { view.bloom = span(time, 1230, 1660); view.dot = 9; }
    if (time > 1100) wake();
    requestAnimationFrame(step);
  }
  function finish() {
    if (finished) return;
    finished = true;
    for (const part of parts) part.cancel();
    for (const view of Object.values(views)) view.bloom = 1;
    canvas.remove();
    for (const type of inputs) removeEventListener(type, finish, true);
    document.removeEventListener('visibilitychange', finish);
    done();
  }
  const inputs = ['pointerdown', 'keydown', 'wheel', 'touchstart', 'scroll', 'resize'];
  for (const type of inputs) addEventListener(type, finish, {capture: true, passive: true});
  document.addEventListener('visibilitychange', finish);
  step();
}
