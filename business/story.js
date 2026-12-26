const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

/* The building stands on folded paper. Each side is its own spring, so it leans to where it is pressed. */
const press = document.querySelector('.biz .press');
if (press) {
  const svg = press.querySelector('svg'), X = [150, 520], DEPTH = [74, -44], REST = 118;
  const c = [0, 0], v = [0, 0]; let held = null, running = 0, last = 0;
  const pts = a => a.map(p => p.map(n => n.toFixed(1)).join()).join(' ');
  const poly = (a, fill) => `<polygon points="${pts(a)}" fill="${fill}"/>`;
  const sheet = (yl, yr, top, front, sag) => { const L = 66, R = 604, [dx, dy] = DEPTH, k = (yr - yl) / (X[1] - X[0]), a = yl + (L - X[0]) * k, b = yl + (R - X[0]) * k, m = (L + R) / 2; return `<path d="M${L} ${a.toFixed(1)}Q${m} ${((a + b) / 2 + sag).toFixed(1)} ${R} ${b.toFixed(1)}l${dx} ${dy}Q${m + dx} ${((a + b) / 2 + sag + dy).toFixed(1)} ${L + dx} ${(a + dy).toFixed(1)}z" fill="${top}"/><path d="M${L} ${a.toFixed(1)}Q${m} ${((a + b) / 2 + sag).toFixed(1)} ${R} ${b.toFixed(1)}v11Q${m} ${((a + b) / 2 + sag + 11).toFixed(1)} ${L} ${(a + 11).toFixed(1)}z" fill="${front}"/>`; };
  const leg = (x, y0, y1, s) => { const n = 9, wide = 74, lift = -9, h = (y0 - y1) / n, a = 8 * (1 + s * 1.4), at = i => [x + (i % 2 ? a : -a), y0 - i * h]; let o = ''; for (let i = 0; i < n; i++) { const p = at(i), q = at(i + 1); o += poly([p, q, [q[0] + wide, q[1] + lift], [p[0] + wide, p[1] + lift]], i % 2 ? '#d2be4c' : '#f4ea9c'); } return o; };
  const draw = () => {
    const y = [[], []]; for (const s of [0, 1]) { const h = REST * (1 - c[s]); y[s] = [388, 388 - h, 388 - 2 * h - 4]; }
    svg.innerHTML = `<polygon points="60,404 640,404 706,352 ${(330 + 200 * (1 - (c[0] + c[1]) / 3)).toFixed(0)},352" fill="#d3b98f"/>` +
      sheet(y[0][0], y[1][0], '#5a9c3f', '#2f6b27', 0) + leg(X[0], y[0][0] - 10, y[0][1] + 6, c[0]) + leg(X[1], y[1][0] - 10, y[1][1] + 6, c[1]) +
      sheet(y[0][1], y[1][1], '#69ab49', '#357a2a', 13) + leg(X[0] + 6, y[0][1] - 10, y[0][2] + 6, c[0]) + leg(X[1] - 8, y[1][1] - 10, y[1][2] + 6, c[1]) +
      sheet(y[0][2], y[1][2], '#7dbb55', '#3d7f2e', -5);
  };
  const step = t => { const dt = Math.min(.02, (t - last) / 1000 || .016); last = t; let still = true; for (const s of [0, 1]) { const goal = held ? held[s] : 0, pull = held ? 420 : 210, slow = held ? 30 : 7; v[s] += (-pull * (c[s] - goal) - slow * v[s]) * dt; c[s] = Math.max(-.3, Math.min(.72, c[s] + v[s] * dt)); if (Math.abs(c[s] - goal) > .0015 || Math.abs(v[s]) > .01) still = false; } draw(); if (still && !held) { running = 0; c.fill(0); draw(); } else requestAnimationFrame(step); };
  const go = goal => { held = goal; if (calm) { c.splice(0, 2, ...(goal || [0, 0])); draw(); return; } if (!running) { running = 1; last = performance.now(); requestAnimationFrame(step); } };
  press.addEventListener('pointerdown', e => { const r = svg.getBoundingClientRect(), k = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)); press.setPointerCapture(e.pointerId); go([.62 - .4 * k, .22 + .4 * k]); });
  for (const n of ['pointerup', 'pointercancel']) press.addEventListener(n, () => go(null));
  press.addEventListener('keydown', e => { if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) { e.preventDefault(); go([.5, .5]); if (e.key === 'Enter') setTimeout(() => go(null), 160); } }); press.addEventListener('keyup', e => { if (e.key === ' ') { e.preventDefault(); go(null); } });
  draw();
}

/* Two tables. Choosing one shows both crowds, the chosen side first. */
const sides = [...document.querySelectorAll('.biz .choice .side')];
if (sides.length) {
  sides.forEach(s => { s.classList.add('wait'); const r = s.querySelector('.result'); r.dataset.end = r.textContent; r.textContent = '100 shoppers walk past.'; r.setAttribute('aria-live', 'polite'); });
  const show = s => { s.classList.remove('wait'); const r = s.querySelector('.result'); r.textContent = r.dataset.end; };
  sides.forEach((s, i) => s.querySelector('button').addEventListener('click', () => { show(s); setTimeout(() => show(sides[1 - i]), calm ? 0 : 1300); }));
}
