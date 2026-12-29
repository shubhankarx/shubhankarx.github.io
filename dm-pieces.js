// The logic behind the two "three ways" bands on the birds page: the triangle and the flock.
// The flock law is adapted from flock.js, which adapts the course's Life of Boids (Apache 2.0, see
// boids-license.txt): same radii, limits and seed. dm-pieces.test.mjs pins it against flock.js.
// Pure functions only, so Node can run it against a recording canvas.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.DMPieces = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const W = 360, H = 250;                       // stage units; every stroke is drawn in these
  const NAMES = ['alignment', 'separation', 'cohesion'];
  const RANGE = {                               // the real page's slider ranges
    alignment: {max: 0.6, step: 0.01, dp: 2},
    separation: {max: 10, step: 0.1, dp: 1},
    cohesion: {max: 0.06, step: 0.001, dp: 3}
  };
  const TARGET = {alignment: 0.18, separation: 2.5, cohesion: 0.012};  // the real page's starting values
  const INK = '#243f49', RED = '#d03a1b';
  const GUEST_SCALE = 2.3;
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const sm = (t, a, b) => { const x = clamp((t - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
  const quantise = (key, v) => +(Math.round(clamp(v, 0, RANGE[key].max) / RANGE[key].step) * RANGE[key].step).toFixed(RANGE[key].dp);
  const wrap = (d, size) => d - Math.round(d / size) * size;

  // ---- the flock ---------------------------------------------------------
  function createSim({count = 44, seed = 2025} = {}) {
    const weights = {alignment: 0, separation: 0, cohesion: 0};
    let birds = [], steps = 0;
    function reset() {
      let s = seed;
      const rnd = () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
      birds = Array.from({length: count}, () => {
        const h = rnd() * 2 * Math.PI;
        return {x: rnd() * W, y: rnd() * H, vx: 2 * Math.cos(h), vy: 2 * Math.sin(h), phase: rnd() * 2 * Math.PI, guest: false, driven: false};
      });
      steps = 0;
    }
    function advance() {
      for (const b of birds) {
        if (b.driven) continue;
        let n = 0, ax = 0, ay = 0, sx = 0, sy = 0, cx = 0, cy = 0;
        for (const o of birds) {
          if (o === b) continue;
          const dx = wrap(o.x - b.x, W), dy = wrap(o.y - b.y, H), d2 = dx * dx + dy * dy;
          if (d2 > 2500) continue;
          n++; ax += o.vx; ay += o.vy;
          if (d2 > 0) { sx -= dx / d2; sy -= dy / d2; }
          if (d2 > 900) { cx += dx; cy += dy; }
        }
        const div = n || 1;
        let fx = (weights.alignment * ax + weights.cohesion * cx) / div + weights.separation * sx;
        let fy = (weights.alignment * ay + weights.cohesion * cy) / div + weights.separation * sy;
        const f = Math.hypot(fx, fy);
        if (f > 5) { fx /= f; fy /= f; }
        let nx = b.vx + fx, ny = b.vy + fy;
        const k = Math.max(1, Math.hypot(nx, ny) / 5);
        b.nx = nx / k; b.ny = ny / k;
      }
      for (const b of birds) {
        if (b.driven) continue;
        b.vx = b.nx; b.vy = b.ny;
        b.x = (b.x + b.vx + W) % W; b.y = (b.y + b.vy + H) % H;
      }
      steps++;
    }
    const guest = () => birds.find(b => b.guest);
    function removeGuest() { birds = birds.filter(b => !b.guest); }
    function addGuest(x, y, heading = 0) {
      removeGuest();
      birds.push({x, y, vx: 2 * Math.cos(heading), vy: 2 * Math.sin(heading), phase: 0, guest: true, driven: false});
    }
    // The visitor's pointer is the red bird: others see it as a neighbour, it is not steered.
    function drive(x, y) {
      const g = guest(); if (!g) return;
      const dx = wrap(x - g.x, W), dy = wrap(y - g.y, H), d = Math.hypot(dx, dy);
      if (d > 0.4) { const k = Math.min(5, d) / d; g.vx = 0.5 * g.vx + 0.5 * dx * k; g.vy = 0.5 * g.vy + 0.5 * dy * k; }
      g.x = x; g.y = y; g.driven = true;
    }
    function release() { const g = guest(); if (g) g.driven = false; }
    // Three numbers read off the flock itself, one for each rule.
    //   agree:   how far the birds point one way (0 = every way, 1 = one way)
    //   crowded: share of birds with a neighbour closer than one body length (8 units)
    //   biggest: share of birds in the largest chain of birds each within 40 units of the next
    function measure() {
      const b = birds.filter(o => !o.guest), n = b.length, par = b.map((_, i) => i);
      const root = i => par[i] === i ? i : (par[i] = root(par[i]));
      let sx = 0, sy = 0, crowded = 0;
      for (const p of b) { const s = Math.hypot(p.vx, p.vy) || 1; sx += p.vx / s; sy += p.vy / s; }
      for (let i = 0; i < n; i++) {
        let tight = false;
        for (let j = 0; j < n; j++) {
          if (i === j) continue;
          const dx = wrap(b[j].x - b[i].x, W), dy = wrap(b[j].y - b[i].y, H), d2 = dx * dx + dy * dy;
          if (d2 < 64) tight = true;
          if (j > i && d2 <= 1600) par[root(i)] = root(j);
        }
        if (tight) crowded++;
      }
      const size = {}; let biggest = 0;
      for (let i = 0; i < n; i++) { const r = root(i); size[r] = (size[r] || 0) + 1; biggest = Math.max(biggest, size[r]); }
      return {agree: Math.hypot(sx, sy) / n, crowded: crowded / n, biggest: biggest / n};
    }
    reset();
    return {weights, reset, advance, guest, addGuest, removeGuest, drive, release, measure,
      get birds() { return birds; }, get steps() { return steps; }};
  }

  // ---- the typed way -----------------------------------------------------
  function parseCommand(text) {
    const words = text.toLowerCase().replace(/[=:,]/g, ' ').split(/\s+/).filter(Boolean);
    if (words[0] === 'set') words.shift();
    if (!words.length) return {ok: false, error: 'type a rule name and a number'};
    const set = {}; const notes = [];
    for (let i = 0; i < words.length; i += 2) {
      const name = words[i], raw = words[i + 1];
      if (!NAMES.includes(name)) return {ok: false, error: `“${words[i]}” is not a rule. Try ${NAMES.join(', ')}`};
      const v = Number(raw);
      if (raw === undefined || !Number.isFinite(v) || v < 0) return {ok: false, error: `${name} needs a number, 0 or more`};
      set[name] = quantise(name, v);
      if (v > RANGE[name].max) notes.push(`${name} stops at ${RANGE[name].max}`);
    }
    return {ok: true, set, notes};
  }

  // ---- the dragged way: one bird, three pulls ---------------------------
  const LENS = {cx: 122, cy: 126, R: 66, rMin: 21, rMax: 55, handleR: 8.5};
  const PULLS = [
    {key: 'separation', ang: Math.PI},
    {key: 'cohesion', ang: -Math.PI / 3},
    {key: 'alignment', ang: Math.PI / 3}
  ];
  const pull = key => PULLS.find(p => p.key === key);
  function handlePos(key, w) {
    // arrow length grows with the square root of the weight: the real defaults sit low in each range, and this keeps them from being a tiny drag
    const p = pull(key), r = LENS.rMin + (LENS.rMax - LENS.rMin) * Math.sqrt(clamp(w / RANGE[key].max, 0, 1));
    return {x: LENS.cx + r * Math.cos(p.ang), y: LENS.cy + r * Math.sin(p.ang), r};
  }
  function weightFromPoint(key, x, y) {
    const p = pull(key), r = (x - LENS.cx) * Math.cos(p.ang) + (y - LENS.cy) * Math.sin(p.ang);
    const f = clamp((r - LENS.rMin) / (LENS.rMax - LENS.rMin), 0, 1);
    return quantise(key, f * f * RANGE[key].max);
  }
  function nearestHandle(weights, x, y, reach) {
    let best = null, bd = reach;
    for (const k of NAMES) { const h = handlePos(k, weights[k]), d = Math.hypot(x - h.x, y - h.y); if (d < bd) { bd = d; best = k; } }
    return best;
  }

  // ---- drawing (stage units; the caller sets the dpr * scale transform) --
  function paintBird(ctx, wing, scale, fill, edge) {
    ctx.beginPath();
    ctx.moveTo(4, 0);
    ctx.quadraticCurveTo(1.6, -1.3, -2.8, -wing);
    ctx.quadraticCurveTo(-2.5, -2.4, -0.8, -0.6);
    ctx.lineTo(-3.6, 0); ctx.lineTo(-0.8, 0.6);
    ctx.quadraticCurveTo(-2.5, 2.4, -2.8, wing);
    ctx.quadraticCurveTo(1.6, 1.3, 4, 0);
    ctx.fillStyle = fill; ctx.fill();
    if (edge) { ctx.strokeStyle = edge; ctx.lineWidth = 0.9 / scale; ctx.lineJoin = 'round'; ctx.stroke(); }
  }
  function drawSky(ctx, v) {            // v: {sim, lens: bool, hot: key|null}
    ctx.clearRect(0, 0, W, H);
    const sim = v.sim;
    for (const b of sim.birds) {
      if (b.guest) continue;
      ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(Math.atan2(b.vy, b.vx));
      paintBird(ctx, 4.8 + 1.4 * Math.sin(sim.steps * 0.26 + b.phase), 1, INK, null);
      ctx.restore();
    }
    if (v.lens) drawLens(ctx, sim, v.hot);
    const g = sim.guest();            // the red bird is always on top, even over the lens
    if (g) {
      ctx.save(); ctx.translate(g.x, g.y); ctx.rotate(Math.atan2(g.vy, g.vx)); ctx.scale(GUEST_SCALE, GUEST_SCALE);
      paintBird(ctx, 4.8 + 1.4 * Math.sin(sim.steps * 0.26), GUEST_SCALE, RED, '#fff');
      ctx.restore();
    }
  }
  function drawLens(ctx, sim, hot) {
    const {cx, cy, R} = LENS;
    ctx.save();
    ctx.beginPath(); ctx.arc(cx, cy, R, 0, 2 * Math.PI);
    ctx.fillStyle = 'rgba(251,250,246,0.86)'; ctx.fill();
    ctx.strokeStyle = 'rgba(20,20,20,0.28)'; ctx.lineWidth = 1.2; ctx.stroke();
    // the one bird the three pulls act on; it breathes so the lens is never a still picture
    ctx.save(); ctx.translate(cx, cy); ctx.scale(2.6, 2.6);
    paintBird(ctx, 4.8 + 1.4 * Math.sin(sim.steps * 0.26), 2.6, INK, null);
    ctx.restore();
    ctx.font = '500 12px Outfit, system-ui, sans-serif'; ctx.lineJoin = 'round';
    for (const p of PULLS) {
      const w = sim.weights[p.key], h = handlePos(p.key, w);
      const x0 = cx + 12 * Math.cos(p.ang), y0 = cy + 12 * Math.sin(p.ang);
      ctx.strokeStyle = '#141414'; ctx.lineWidth = 2.8; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(h.x, h.y); ctx.stroke();
      // arrow head, pointing outward
      const a = p.ang, hx = h.x + 4 * Math.cos(a), hy = h.y + 4 * Math.sin(a);
      ctx.beginPath(); ctx.moveTo(hx, hy);
      ctx.lineTo(hx - 7 * Math.cos(a - 0.45), hy - 7 * Math.sin(a - 0.45));
      ctx.lineTo(hx - 7 * Math.cos(a + 0.45), hy - 7 * Math.sin(a + 0.45)); ctx.closePath();
      ctx.fillStyle = '#141414'; ctx.fill();
      ctx.beginPath(); ctx.arc(h.x, h.y, LENS.handleR, 0, 2 * Math.PI);
      ctx.fillStyle = '#fff'; ctx.fill();
      ctx.strokeStyle = RED; ctx.lineWidth = hot === p.key ? 4 : 3; ctx.stroke();
      // label: name over value, set outward from the handle
      const name = p.key[0].toUpperCase() + p.key.slice(1), val = w.toFixed(RANGE[p.key].dp);
      const left = Math.cos(p.ang) < -0.5;                 // the west pull is labelled to the left of its handle
      const lx = left ? h.x - 14 : h.x + 14, ny = h.y - 2;
      ctx.textAlign = left ? 'right' : 'left';
      ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(251,250,246,0.95)';
      ctx.fillStyle = '#141414'; ctx.strokeText(name, lx, ny); ctx.fillText(name, lx, ny);
      ctx.fillStyle = '#5d5a52'; ctx.strokeText(val, lx, ny + 12.5); ctx.fillText(val, lx, ny + 12.5);
    }
    ctx.restore();
  }

  // ---- the ghost: what plays for each way, in seconds, 10 s a turn -------
  const CMD = 'alignment 0.18 separation 2.5 cohesion 0.012';
  // The flock needs about four seconds to form after a typed command, so that turn is longer.
  const TIMING = {
    A: {turn: 11.5, type: [1, 3.8], send: 4.2, toSky: [7.6, 8.4], morph: [8.4, 9.0]},
    B: {turn: 10, toSky: [6.0, 6.8], morph: [6.8, 7.4]},
    C: {turn: 10, toSky: [6.0, 6.8], morph: [6.8, 7.4]}
  };
  const SKY_SPOT = {A: {x: 262, y: 92}, B: {x: 262, y: 92}, C: {x: 268, y: 70}};
  const GLYPH = {A: 'beam', B: 'arrow', C: 'ring'};
  function ghostWeights(card, t) {
    if (card === 'A') return t >= TIMING.A.send ? {...TARGET} : {alignment: 0, separation: 0, cohesion: 0};
    return {alignment: TARGET.alignment * sm(t, 1, 2.2), separation: TARGET.separation * sm(t, 2.6, 3.8), cohesion: TARGET.cohesion * sm(t, 4.2, 5.4)};
  }
  const typedChars = t => Math.round(clamp((t - TIMING.A.type[0]) / (TIMING.A.type[1] - TIMING.A.type[0]), 0, 1) * CMD.length);
  const WAYPOINTS = {
    A: [{t: 0, at: 'edge'}, {t: 1, at: 'input'}, {t: 7.6, at: 'input'}, {t: 8.4, at: 'sky'}],
    B: [{t: 0, at: 'edge'}, {t: 1, at: 'thumb', k: 'alignment', w: 0}, {t: 2.2, at: 'thumb', k: 'alignment', w: TARGET.alignment},
      {t: 2.6, at: 'thumb', k: 'separation', w: 0}, {t: 3.8, at: 'thumb', k: 'separation', w: TARGET.separation},
      {t: 4.2, at: 'thumb', k: 'cohesion', w: 0}, {t: 5.4, at: 'thumb', k: 'cohesion', w: TARGET.cohesion},
      {t: 6.0, at: 'thumb', k: 'cohesion', w: TARGET.cohesion}, {t: 6.8, at: 'sky'}],
    C: [{t: 0, at: 'edge'}, {t: 1, at: 'handle', k: 'alignment', w: 0}, {t: 2.2, at: 'handle', k: 'alignment', w: TARGET.alignment},
      {t: 2.6, at: 'handle', k: 'separation', w: 0}, {t: 3.8, at: 'handle', k: 'separation', w: TARGET.separation},
      {t: 4.2, at: 'handle', k: 'cohesion', w: 0}, {t: 5.4, at: 'handle', k: 'cohesion', w: TARGET.cohesion},
      {t: 6.0, at: 'handle', k: 'cohesion', w: TARGET.cohesion}, {t: 6.8, at: 'sky'}]
  };
  // which two waypoints the cursor is between, and how far along
  function segment(card, t) {
    const wp = WAYPOINTS[card];
    if (t >= wp[wp.length - 1].t) return {a: wp[wp.length - 1], b: wp[wp.length - 1], p: 1};
    let i = 0; while (i < wp.length - 2 && t >= wp[i + 1].t) i++;
    return {a: wp[i], b: wp[i + 1], p: sm(t, wp[i].t, wp[i + 1].t)};
  }

  // ---- cursor to bird: a ring grows into the bird's outline -------------
  function birdOutline() {
    const q = (p0, p1, p2, t) => [(1 - t) * (1 - t) * p0[0] + 2 * (1 - t) * t * p1[0] + t * t * p2[0], (1 - t) * (1 - t) * p0[1] + 2 * (1 - t) * t * p1[1] + t * t * p2[1]];
    const wing = 5.5, pts = [];
    for (const t of [0, 0.5]) pts.push(q([4, 0], [1.6, -1.3], [-2.8, -wing], t));
    pts.push([-2.8, -wing]);
    pts.push(q([-2.8, -wing], [-2.5, -2.4], [-0.8, -0.6], 0.5));
    pts.push([-0.8, -0.6], [-3.6, 0], [-0.8, 0.6]);
    pts.push(q([-0.8, 0.6], [-2.5, 2.4], [-2.8, wing], 0.5));
    pts.push([-2.8, wing]);
    pts.push(q([-2.8, wing], [1.6, 1.3], [4, 0], 0.5));
    return pts;
  }
  // m = 0: a small circle; m = 1: the bird's outline, scaled and pointing east
  function morphPoints(m, scale = GUEST_SCALE, r = 5) {
    const bird = birdOutline(), n = bird.length;
    const cxm = bird.reduce((s, p) => s + p[0], 0) / n, cym = bird.reduce((s, p) => s + p[1], 0) / n;
    return bird.map(p => {
      const th = Math.atan2(p[1] - cym, p[0] - cxm);
      return [(1 - m) * (cxm * scale + r * Math.cos(th)) + m * p[0] * scale, (1 - m) * (cym * scale + r * Math.sin(th)) + m * p[1] * scale];
    });
  }

  // ---- the triangle band: one angle, turned three ways -------------------
  const TRI = {cx: 180, cy: 122, R: 74, max: 90, path: 'M38 0 L-23 -22 L-23 22 Z'};   // SVG viewBox 360 x 250
  function parseTurn(text) {
    const m = /^\s*turn\s+(left|right)\s+(\d+(?:\.\d+)?)\s*°?\s*$/i.exec(text);
    if (!m) return {ok: false, error: 'not understood: try  turn left 30'};
    const n = Number(m[2]);
    return {ok: true, deg: (m[1].toLowerCase() === 'left' ? -1 : 1) * Math.min(TRI.max, n), note: n > TRI.max ? 'stops at ' + TRI.max : ''};
  }
  const TRI_TURN = 8;
  const TRI_CMD = 'turn left 30';
  const TRI_SEND = 3.4;
  function triAngle(card, t) {                   // degrees, negative = left (SVG rotates clockwise); + 0 turns -0 into 0
    if (card === 'A') return -30 * sm(t, TRI_SEND, TRI_SEND + 0.2) + 0;
    if (card === 'B') return -(30 * sm(t, 1, 3.4) - 30 * sm(t, 5, 6.6)) + 0;
    return -30 * sm(t, 1.2, 3.2) + 30 * sm(t, 4.8, 6.2) + 0;
  }
  const triTyped = t => Math.round(clamp((t - 1) / 1.6, 0, 1) * TRI_CMD.length);
  const TRI_WAYPOINTS = {
    A: [{t: 0, at: 'edge'}, {t: 1, at: 'input'}, {t: 7.2, at: 'input'}],
    B: [{t: 0, at: 'edge'}, {t: 1, at: 'thumb', w: 0}, {t: 3.4, at: 'thumb', w: 30}, {t: 5, at: 'thumb', w: 30}, {t: 6.6, at: 'thumb', w: 0}, {t: 7.4, at: 'thumb', w: 0}],
    C: [{t: 0, at: 'edge'}, {t: 1.2, at: 'handle', a: 0}, {t: 3.2, at: 'handle', a: -30}, {t: 4.8, at: 'handle', a: -30}, {t: 6.2, at: 'handle', a: 0}, {t: 6.8, at: 'handle', a: 0}]
  };
  function segmentOf(wp, t) {
    if (t >= wp[wp.length - 1].t) return {a: wp[wp.length - 1], b: wp[wp.length - 1], p: 1};
    let i = 0; while (i < wp.length - 2 && t >= wp[i + 1].t) i++;
    return {a: wp[i], b: wp[i + 1], p: sm(t, wp[i].t, wp[i + 1].t)};
  }
  const triSegment = (card, t) => segmentOf(TRI_WAYPOINTS[card], t);
  const handleOnArc = deg => ({x: TRI.cx + TRI.R * Math.cos(deg * Math.PI / 180), y: TRI.cy + TRI.R * Math.sin(deg * Math.PI / 180)});
  const angleFromPoint = (x, y) => Math.atan2(y - TRI.cy, x - TRI.cx) * 180 / Math.PI;

  return {W, H, NAMES, RANGE, TARGET, INK, RED, GUEST_SCALE, LENS, PULLS, CMD, TIMING, SKY_SPOT, GLYPH, WAYPOINTS,
    TRI, TRI_TURN, TRI_CMD, TRI_SEND, parseTurn, triAngle, triTyped, TRI_WAYPOINTS, triSegment, handleOnArc, angleFromPoint,
    clamp, sm, quantise, createSim, parseCommand, handlePos, weightFromPoint, nearestHandle,
    drawSky, ghostWeights, typedChars, segment, birdOutline, morphPoints};
});
