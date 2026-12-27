// Labs. A dense flock crosses one plain disc. The three steering rules and their weights are the ones on my flock page.
import { one, calm, hold, mix, hex, blend, rgb } from './pieces.js';

const REACH = 26, ALIGN = .18, GATHER = .012;
// In dark mode this is one of the two pale windows. Keep the flock legible on both sides of the disc.
const night = {paper: hex('#171717'), ink: hex('#ffffff'), disc: hex('#f1f1f1'), sky: hex('#10303b'), birds: hex('#fff4de'), sun: hex('#ffab45')};
const day = {paper: hex('#d6d6d6'), ink: hex('#171717'), disc: hex('#141414'), sky: hex('#c2d8d8'), birds: hex('#10303b'), sun: hex('#10303b')};
const gold = hex('#ffb651');

export default function labs(view, {wake}) {
  const many = view.full ? 260 : 576;
  const birds = Array.from({length: many}, (_, i) => {
    const angle = i * 2.39996, far = Math.sqrt(i / many);
    return {x: .5 + Math.cos(angle) * far * .34, y: .6 + Math.sin(angle) * far * .2, vx: 3, vy: Math.sin(angle), beat: i * 1.7, fx: 0, fy: 0};
  });
  let separation = 2.5, flying = !calm.matches, clock = -60, unit = 0, was = null, odd = 0;

  const sun = () => {
    const {w, top, bottom, at} = view, room = bottom - top, r = Math.min(w * mix(.33, .27, at), room * .455);
    return {x: w * mix(.58, .36, view.full ? 0 : at), y: top + room * .5, r};
  };

  function fly(dt) {
    const {w, top, bottom, hand} = view, wide = w / unit, y0 = top / unit, y1 = bottom / unit, disc = sun(), t = (clock += dt) * .011;
    const cells = new Map(), key = (x, y) => Math.floor(x / REACH) * 4096 + Math.floor(y / REACH);
    for (const bird of birds) { const at = key(bird.x, bird.y), list = cells.get(at); if (list) list.push(bird); else cells.set(at, [bird]); }
    // The flock circles the disc, and comes to the hand when there is one. More room between birds means a wider flock.
    let gx = (disc.x + Math.cos(t) * w * .15) / unit, gy = (disc.y + Math.sin(t * 2) * (bottom - top) * .16) / unit, pull = .3;
    if (hand.near && view.at > .5 && hand.y > top) { gx = hand.x / unit; gy = hand.y / unit; pull = .4; }
    const loose = 140 * Math.sqrt(many / 576) * (.62 + separation * .15);
    // Each bird looks at its neighbours in every second frame and keeps its course in between. That halves the work.
    odd = 1 - odd;
    for (let n = odd; n < many; n += 2) {
      const bird = birds[n];
      let near = 0, ax = 0, ay = 0, sx = 0, sy = 0, cx = 0, cy = 0;
      for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) {
        const list = cells.get(key(bird.x + i * REACH, bird.y + j * REACH));
        if (list) for (const other of list) {
          if (other === bird) continue;
          const dx = other.x - bird.x, dy = other.y - bird.y, d = dx * dx + dy * dy;
          if (d > REACH * REACH) continue;
          near++; ax += other.vx; ay += other.vy;
          if (d > .01) { sx -= dx / d; sy -= dy / d; }
          if (d > 200) { cx += dx; cy += dy; }
        }
      }
      near ||= 1;
      let fx = (ALIGN * ax + GATHER * cx) / near + separation * sx, fy = (ALIGN * ay + GATHER * cy) / near + separation * sy;
      const force = Math.hypot(fx, fy);
      if (force > 2.4) { fx *= 2.4 / force; fy *= 2.4 / force; }
      // Only strays are called back, so the flock keeps its own loose shape. Soft walls keep it inside the window.
      const dx = gx - bird.x, dy = gy - bird.y, far = Math.hypot(dx, dy) || 1, k = pull * hold((far - loose) / 60, 0, 3), wall = (gap, room) => Math.max(0, room - gap) * .035;
      bird.fx = fx + dx / far * k * 2 + wall(bird.x, 40) - wall(wide - bird.x, 40);
      bird.fy = fy + dy / far * k + wall(bird.y - y0, 46) - wall(y1 - bird.y, 40);
    }
    for (const bird of birds) {
      bird.vx += bird.fx * dt * .5; bird.vy += bird.fy * dt * .5;
      const speed = Math.hypot(bird.vx, bird.vy) || 1, keep = hold(speed, 2.2, 5) / speed;
      bird.vx *= keep; bird.vy *= keep;
      bird.x += bird.vx * dt * .5; bird.y += bird.vy * dt * .5; bird.beat += dt * (.2 + bird.beat % 1 * .02);
      if (bird.x < -8) bird.x += wide + 16; else if (bird.x > wide + 8) bird.x -= wide + 16;
      if (bird.y < y0 - 8) bird.y += y1 - y0 + 16; else if (bird.y > y1 + 8) bird.y -= y1 - y0 + 16;
    }
  }

  function draw(dt) {
    const {ctx, w, top, bottom, tone, bloom} = view, room = bottom - top;
    if (w < 40 || room < 30) return flying;
    const next = Math.sqrt(w * room) / (view.full ? 430 : 560);
    // The flock keeps its place in the window while the window changes size.
    if (!was) for (const bird of birds) { bird.x *= w / next; bird.y = (top + bird.y * room) / next; }
    else if (was.w !== w || was.room !== room || was.top !== top) for (const bird of birds) { bird.x *= w / was.w * unit / next; bird.y = (top + (bird.y * unit - was.top) * room / was.room) / next; }
    unit = next;
    if (!was) for (let i = 0; i < 260; i++) fly(1);
    was = {w, room, top};
    if (flying) fly(dt);
    const size = Math.max(2.5, unit * 5.4) * hold(bloom * 2 - .8), flock = new Path2D();
    if (size > .1) for (const bird of birds) {
      // Two swept wings as one shape: from one tip in to the tail, out to the other tip, and back round the nose.
      const x = bird.x * unit, y = bird.y * unit, turn = Math.atan2(bird.vy, bird.vx), cos = Math.cos(turn) * size, sin = Math.sin(turn) * size, span = .95 + .3 * Math.sin(bird.beat);
      const tx = x - 1.22 * cos, ty = y - 1.22 * sin, cx = x - .38 * cos, cy = y - .38 * sin, ox = span * sin, oy = span * cos;
      flock.moveTo(tx - ox, ty + oy);
      flock.lineTo(x - .42 * cos, y - .42 * sin);
      flock.lineTo(tx + ox, ty - oy);
      flock.quadraticCurveTo(cx + ox, cy - oy, x + .42 * cos, y + .42 * sin);
      flock.quadraticCurveTo(cx - ox, cy + oy, tx - ox, ty + oy);
    }
    const disc = sun(), grown = 1 - (1 - hold(bloom * 1.3)) ** 3;
    ctx.save(); ctx.beginPath(); ctx.rect(0, top - 6, w, room + 6); ctx.clip();
    ctx.fillStyle = rgb(view.ink); ctx.fill(flock);
    ctx.restore();
    // Reverse the birds as they cross the disc.
    const palette = view.dark ? day : night;
    ctx.save();
    ctx.beginPath(); ctx.arc(mix(w / 2, disc.x, grown), mix(view.h / 2, disc.y, grown), mix(view.dot, disc.r, grown), 0, 7); ctx.clip();
    ctx.fillStyle = rgb(blend(palette.disc, palette.sun, tone)); ctx.fillRect(0, 0, w, view.h);
    ctx.fillStyle = rgb(view.dark ? blend(day.paper, gold, tone) : view.paper); ctx.fill(flock);
    ctx.restore();
    return flying;
  }

  // A press scatters the birds from that point.
  function play(event) {
    if (!unit) return;
    const box = view.canvas.getBoundingClientRect(), disc = sun(), x = event ? (event.clientX - box.left) / unit : disc.x / unit, y = event ? (event.clientY - box.top) / unit : disc.y / unit;
    for (const bird of birds) { const dx = bird.x - x, dy = bird.y - y, far = Math.hypot(dx, dy) || 1, f = 1.6 * hold(1.8 - far / 130); bird.vx += dx / far * 6 * f; bird.vy += dy / far * 6 * f; bird.x += dx / far * 26 * f; bird.y += dy / far * 26 * f; }
    if (!calm.matches) setFlying(true);
    wake();
  }
  one('.code input').addEventListener('input', event => {
    separation = +event.target.value;
    one('.code output').textContent = separation.toFixed(1);
    // With the birds still, the change is shown at once instead of flown.
    if (!flying) for (let i = 0; i < 40; i++) fly(1);
    wake();
  });
  function setFlying(value) {
    flying = value;
    one('#still').setAttribute('aria-pressed', String(value));
    one('#still span').textContent = value ? 'on' : 'still';
    wake();
  }
  one('#still').addEventListener('click', () => setFlying(!flying));
  if (!flying) setFlying(false);
  function colours(tone) {
    const {paper, ink, sky, birds} = view.dark ? day : night;
    return [blend(paper, sky, tone), blend(ink, birds, tone)];
  }
  return {draw, play, colours, test: () => ({flying, separation})};
}
