// Design. A rangoli with one petal for each of the 16 projects, drawn after my own printed ones. Turn it like a wheel:
// the petal that points at the words is the project they name, and its photograph is in the middle.
import { one, all, calm, hold, mix, hex, blend, rgb, pieces, stamp, give, PIECES, PARTS } from './pieces.js';

const ARM = Math.PI / 8, WHOLE = 1.035; // how far the longest petal reaches, in wheel radii
const charcoal = {
  paper: [hex('#262626'), hex('#b5331a')], ink: [hex('#ffffff'), hex('#fff6e6')],
  plain: [hex('#ffffff'), hex('#b2b2b2'), hex('#707070')], colour: [hex('#fff4de'), hex('#ffb248'), hex('#5c1008')]
};
const pearl = {
  paper: [hex('#d6d6d6'), hex('#ead4c0')], ink: [hex('#171717'), hex('#571c1d')],
  plain: [hex('#171717'), hex('#505050'), hex('#858585')], colour: [hex('#811f2a'), hex('#b14a23'), hex('#b68b45')]
};

// One arm: a lotus, then two rows of pointed arches, each row standing between the arches of the other.
// Every piece is [distance from the centre, sideways place in the arm, lean, length, width, shape, tone]. 36 to an arm.
function arm(seed) {
  const H = ARM / 2, out = [], high = .72 + seed(1) * .07, low = high - .03 - seed(2) * .05, slim = .3 + seed(3) * .16, round = seed(4) < .4;
  const arch = (mid, r0, r1, n, tone) => {
    const spot = t => [r0 + (r1 - r0) * (.8 * Math.sin(t * Math.PI / 2) + .2 * t ** 5), H * .93 * Math.cos(t * Math.PI / 2) ** .85];
    for (let k = 0; k < n; k++) {
      const t = (k + .5) / (n + .35), [r, o] = spot(t), [ra, oa] = spot(t + .03), lean = Math.atan2((oa - o) * r, ra - r), long = Math.hypot(r1 - r0, H * r0) / n * 1.08;
      for (const side of [-1, 1]) out.push([r, mid + o * side, lean * side, long, long * .46, 'petal', tone]);
    }
    out.push([r1 + .012, mid, 0, .075, .034, 'petal', tone]);
  };
  for (const o of [-2 / 3, 0, 2 / 3]) out.push([.375, o * H, 0, .024, .024, 'dot', 1]);
  out.push([.475, 0, 0, .165, .165 * slim * 1.15, 'petal', 0], [.445, H, 0, .1, .036, 'petal', 1]);
  arch(0, .56, high, 4, 0);
  out.push([.64, 0, 0, .11, .11 * slim, 'petal', 2]);
  for (const side of [-1, 1]) out.push([.6, side * H * .42, side * .5, .06, .024, round ? 'dot' : 'petal', 1]);
  for (const r of [.6, .655]) out.push([r, H, 0, .022, .022, 'dot', 1]);
  arch(H, low, .965, 5, 1);
  out.push([.845, H, 0, .12, .12 * slim, 'petal', 0]);
  for (const side of [-1, 1]) out.push([.8, H + side * H * .4, side * .5, .055, .022, round ? 'dot' : 'petal', 2]);
  [[.86, .03], [.9, .023], [.933, .017]].forEach(([r, size]) => out.push([r, 0, 0, size, size, 'dot', 0]));
  return out;
}

export default function design(view, {wake}) {
  const set = pieces(), wheel = one('.wheel', view.pane), rotor = one('.petals', wheel), petals = all('a', rotor), eye = all('.eye img', wheel), title = one('.picked a', view.pane), words = one('.picked', view.pane);
  let at = -1, spin = 0, goal = 0, held = null, shown = 0, cx = 0, cy = 0, R = 0, asked = false;

  // The petal in use points up while the window is closed and at the words once it is open.
  const point = () => -Math.PI / 2 * (1 - (view.full ? 0 : view.at));

  function lay() {
    const {w, top, bottom, small} = view, room = bottom - top, seed = n => { const v = Math.sin((at + 1) * 91.7 + n * 37.3) * 43758.5; return v - Math.floor(v); };
    const pad = small ? 10 : 14, end = room - pad, closed = Math.min(w - 2 * pad, room * 1.5), opened = Math.min(view.full ? w - 2 * pad : w * .53 - 14, end), across = mix(closed, opened, view.at);
    // At rest the flower rises from the lower edge, cut just under the photograph in its middle. Open, it is whole.
    R = across / 2 / WHOLE; cx = mix(w / 2, view.full ? w / 2 : 16 + opened / 2, view.at); cy = top + mix(Math.max(closed, end), end, view.at) / 2;
    const {plain, colour} = view.dark ? pearl : charcoal;
    const inks = plain.map((start, i) => blend(start, colour[i], view.tone));
    arm(seed).forEach(([r, o, lean, long, wide, shape, tone], piece) => {
      for (let a = 0; a < 16; a++) set.put(piece * 16 + a, r * R, o + a * ARM, long * R / (shape === 'petal' ? 1.3 : 1), wide * R / (shape === 'petal' ? .8 : 1), lean, shape, inks[tone]);
    });
    words.style.setProperty('--stands', `${Math.round(cy) - view.top}px`);
    words.parentNode.style.setProperty('--from', `${cx + R * WHOLE + 18}px`);
    wheel.style.cssText = `left:${cx - R * WHOLE}px;top:${cy - R * WHOLE - view.top}px;width:${2 * R * WHOLE}px;height:${2 * R * WHOLE}px;--bloom:${hold(view.bloom * 2 - .6)}`;
  }

  function draw(dt) {
    const {now} = set, {ctx, dpr, hand, tone, bloom, w, h, bottom} = view, still = {on: 0};
    lay();
    if (R < 8) return false;
    if (set.fresh) { set.now.set(set.goal); set.fresh = false; }
    const moving = set.travel(dt), before = spin;
    spin += (goal - spin) * (calm.matches ? 1 : held ? .6 : 1 - Math.exp(-dt / 8));
    const turned = spin + point();
    ctx.save(); ctx.beginPath(); ctx.rect(0, 0, w, bottom); ctx.clip();
    // Outer rings first, so each ring overlaps the one outside it like a flower.
    for (let i = PIECES - 1; i >= 0; i--) {
      const k = i * PARTS, turn = now[k + 1] + turned, grow = hold(bloom * 1.8 - now[k] / R * .8), far = now[k] * (1 - (1 - grow) ** 3);
      if (grow <= .01) continue;
      const [x, y, lift] = give(view.at > .5 ? hand : still, cx + Math.cos(turn) * far, cy + Math.sin(turn) * far, 60, 9);
      const away = Math.abs(Math.atan2(Math.sin(turn - point()), Math.cos(turn - point()))), big = grow * (1 + lift * .4);
      stamp(ctx, dpr, x, y, now[k + 2] * big, now[k + 3] * big, turn + now[k + 4], now[k + 5], now[k + 6], now[k + 7], now[k + 8], now[k + 9]);
      ctx.fillStyle = tone > .2 && away < ARM / 2 + .001 ? rgb(view.ink) : rgb([now[k + 10], now[k + 11], now[k + 12]]);
      ctx.fill();
    }
    ctx.restore();
    // In the opening the window's dot becomes the middle of the wheel.
    if (bloom < 1) {
      const t = hold(bloom * 2);
      ctx.fillStyle = rgb(view.ink); ctx.globalAlpha = hold(2.4 - bloom * 3);
      ctx.beginPath(); ctx.arc(mix(w / 2, cx, t), mix(h / 2, cy, t), mix(view.dot, R * .335, t), 0, 7); ctx.fill(); ctx.globalAlpha = 1;
    }
    // The petal points along a line: the project's name stands on it and its question hangs from it, as on the page itself.
    if (view.at > .8 && !view.full) {
      ctx.fillStyle = rgb(view.ink); ctx.globalAlpha = view.at * 5 - 4;
      ctx.fillRect(cx + R * WHOLE + 4, Math.round(cy), w - view.pad - cx - R * WHOLE - 4, 1); ctx.globalAlpha = 1;
    }
    rotor.style.transform = `rotate(${turned}rad)`;
    if (petals.R !== R) { petals.R = R; petals.forEach((petal, i) => { petal.style.transform = `rotate(${i * ARM}rad) translateX(${R * .76}px)`; }); }
    return moving || Math.abs(goal - spin) > .0005 || Math.abs(spin - before) > .0005;
  }

  function pick(n) {
    n = (n % 16 + 16) % 16;
    if (n === at) return;
    at = n;
    const {photo, role, when, ask} = petals[at].dataset;
    shown = 1 - shown;
    eye[shown].src = photo; eye[shown].style.opacity = 1; eye[1 - shown].style.opacity = 0;
    title.textContent = one('.sr', petals[at]).textContent;
    one('.ask', words).textContent = ask;
    one('.when', words).textContent = `${role}\n${when}`;
    title.href = petals[at].href;
    petals.forEach((petal, i) => { petal.tabIndex = i === at ? 0 : -1; });
    wake();
  }
  // Turns the wheel the short way round until that petal points at the words.
  function turnTo(n) {
    const now = Math.round(-goal / ARM), step = ((n - now) % 16 + 24) % 16 - 8;
    goal = -(now + step) * ARM;
    pick(n);
    load();
    wake();
  }
  const angle = event => { const box = wheel.getBoundingClientRect(); return Math.atan2(event.clientY - box.top - box.height / 2, event.clientX - box.left - box.width / 2); };
  const under = event => (Math.round((angle(event) - spin - point()) / ARM) % 16 + 16) % 16;
  wheel.addEventListener('pointerdown', event => {
    if (view.at < .5 || event.button) return;
    held = {last: angle(event), moved: 0};
    try { wheel.setPointerCapture(event.pointerId); } catch {}
  });
  wheel.addEventListener('pointermove', event => {
    if (!held) return;
    const next = angle(event), step = Math.atan2(Math.sin(next - held.last), Math.cos(next - held.last));
    held.last = next; held.moved += Math.abs(step); goal += step;
    pick(Math.round(-goal / ARM));
    wake();
  });
  for (const end of ['pointerup', 'pointercancel']) wheel.addEventListener(end, event => {
    if (!held) return;
    const turned = held.moved > .06;
    held = null;
    goal = Math.round(goal / ARM) * ARM;
    load();
    if (!turned && end === 'pointerup') { const n = under(event); if (n === at) title.click(); else turnTo(n); }
    wake();
  });
  petals.forEach((petal, i) => {
    petal.addEventListener('focus', () => { if (petal.matches(':focus-visible')) turnTo(i); });
    petal.addEventListener('keydown', event => {
      const step = {ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1}[event.key];
      if (step) { event.preventDefault(); petals[(i + step + 16) % 16].focus(); turnTo((i + step + 16) % 16); }
    });
  });
  // The other photographs are fetched once the window has been near.
  function load() { if (!asked) { asked = true; for (const petal of petals) new Image().src = petal.dataset.photo; } }
  for (const type of ['pointerenter', 'focusin']) view.pane.addEventListener(type, load, {once: true});
  pick(1); goal = spin = -ARM; // Rangoli first
  function colours(tone) {
    const {paper, ink} = view.dark ? pearl : charcoal;
    return [blend(paper[0], paper[1], tone), blend(ink[0], ink[1], tone)];
  }
  return {draw, play: () => turnTo(at + 1), colours, test: () => at};
}
