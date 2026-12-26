const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const rng = seed => () => ((seed = Math.imul(seed ^ seed >>> 15, 1 | seed), seed ^= seed + Math.imul(seed ^ seed >>> 7, 61 | seed), (seed ^ seed >>> 14) >>> 0) / 4294967296);
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const smooth = (a, b, v) => { v = clamp((v - a) / (b - a)); return v * v * (3 - 2 * v); };
const seen = (el, run) => { const o = new IntersectionObserver(e => { if (e[0].isIntersecting) { o.disconnect(); run(); } }, { threshold: .35 }); o.observe(el); };

/* The town at night. Everything is drawn from one number: how bright the lamps are. */
const night = document.querySelector('.biz .night');
if (night) {
  const cv = night.querySelector('canvas'), c = cv.getContext('2d'), input = night.querySelector('input'), bar = night.querySelector('.lampbar'), hear = night.querySelector('.hear');
  let W, H, u, ground, street, water, stars, houses, back, lamps, milky, level = 1;
  function plan() {
    const r = cv.getBoundingClientRect(), d = Math.min(2, devicePixelRatio || 1);
    W = r.width; H = r.height; cv.width = W * d; cv.height = H * d; c.setTransform(d, 0, 0, d, 0, 0);
    const phone = W < 700; u = phone ? .74 : clamp(W / 1440, .8, 1.35);
    water = H - (phone ? 262 : 226); street = water - 26 * u; ground = street;
    const R = rng(7);
    stars = Array.from({ length: Math.round(W * street / 1300) + 160 }, () => { const y = Math.pow(R(), 1.15) * street, m = Math.pow(R(), 7); return { x: R() * W, y, r: .5 + m * 1.35, a: .35 + m * .65, t: .02 + .72 * y / street + .16 * (1 - m), hue: R() }; });
    // the Milky Way, drawn once
    milky = document.createElement('canvas'); milky.width = W; milky.height = H; const k = milky.getContext('2d'), Q = rng(21);
    for (let i = 0; i < 520; i++) {
      const s = Q(), g = (Q() + Q() + Q() - 1.5) * 130 * u, x = W * (.42 + s * .72), y = street * (1.02 - s * 1.15) + g, q = (14 + Q() * 60) * u, dust = Q() < .2;
      const f = k.createRadialGradient(x, y, 0, x, y, q); f.addColorStop(0, dust ? 'rgba(12,16,40,.10)' : Q() < .3 ? 'rgba(255,214,190,.050)' : 'rgba(176,196,255,.062)'); f.addColorStop(1, 'rgba(0,0,0,0)');
      k.fillStyle = f; k.fillRect(x - q, y - q, q * 2, q * 2);
    }
    k.fillStyle = '#dfe6ff'; for (let i = 0; i < 1500; i++) { const s = Q(), g = (Q() + Q() + Q() - 1.5) * 110 * u; k.globalAlpha = Q() * .7; k.fillRect(W * (.42 + s * .72), street * (1.02 - s * 1.15) + g, .9, .9); }
    const row = (seed, lo, hi, wl, wh, gap) => { const S = rng(seed), out = []; for (let x = -20; x < W + 20;) { const w = (wl + S() * (wh - wl)) * u; out.push({ x, w, h: (lo + S() * (hi - lo)) * u, roof: S(), tone: S(), lit: S(), seed: S() * 1e6 | 0 }); x += w + (S() < .12 ? 26 : gap) * u; } return out; };
    back = row(11, 74, 150, 44, 84, -4); houses = row(5, 66, 122, 58, 104, 0);
    const step = (phone ? 104 : 168) * u; lamps = []; for (let x = step * .45; x < W + 30; x += step) lamps.push(x);
  }
  const mix = (a, b, t) => `rgb(${a.map((v, i) => Math.round(v + (b[i] - v) * t)).join()})`;
  function house(b, base, near) {
    const S = rng(b.seed + 1), y = base - b.h, wall = near ? [[44, 53, 96], [56, 58, 98], [38, 50, 88], [62, 55, 88]][b.tone * 4 | 0] : [27, 35, 72];
    c.fillStyle = mix(wall, near ? [104, 84, 92] : [58, 50, 78], level * .55); c.fillRect(b.x, y, b.w + .6, b.h);
    c.fillStyle = near ? mix([25, 31, 64], [58, 42, 60], level * .5) : mix([20, 26, 56], [40, 34, 60], level * .5);
    const o = 4 * u; c.beginPath();
    if (b.roof < .62) { c.moveTo(b.x - o, y); c.lineTo(b.x + b.w / 2, y - b.w * (.34 + b.roof * .3)); c.lineTo(b.x + b.w + o, y); }
    else { const q = 24 * u; c.moveTo(b.x - o, y); c.lineTo(b.x + b.w * .16, y - q); c.lineTo(b.x + b.w * .84, y - q); c.lineTo(b.x + b.w + o, y); }
    c.fill(); if (S() < .6) c.fillRect(b.x + b.w * (.2 + S() * .5), y - b.w * .3, 7 * u, b.w * .26);
    const cols = Math.max(2, Math.round(b.w / (24 * u))), ww = 9 * u, wh = 13 * u, gx = b.w / cols;
    for (let f = 0; y + 12 * u + f * 27 * u + wh < base - (near ? 22 * u : 4); f++) for (let i = 0; i < cols; i++) { const on = S() < (near ? .3 : f ? 0 : .22); c.fillStyle = on ? (S() < .5 ? '#ffd07a' : '#ffbe5c') : near ? '#1a2147' : '#161c3e'; c.fillRect(b.x + gx * (i + .5) - ww / 2, y + 12 * u + f * 27 * u, ww, wh); }
    if (near) { c.fillStyle = '#161b3a'; c.fillRect(b.x + b.w * (.2 + S() * .45), base - 19 * u, 12 * u, 19 * u); }
  }
  function church(x) {
    const w = 118 * u, h = 104 * u, y = street - h, tw = 44 * u, th = 208 * u, wall = mix([84, 90, 134], [178, 146, 128], level * .62), roof = mix([58, 70, 122], [112, 84, 100], level * .6);
    c.fillStyle = wall; c.fillRect(x, y, w, h); c.fillRect(x - tw + 4 * u, street - th, tw, th);
    c.fillStyle = roof; c.beginPath(); c.moveTo(x - 4 * u, y); c.lineTo(x + 16 * u, y - 44 * u); c.lineTo(x + w - 10 * u, y - 44 * u); c.lineTo(x + w + 6 * u, y); c.fill();
    c.beginPath(); c.moveTo(x - tw - 1 * u, street - th); c.lineTo(x - tw / 2 + 4 * u, street - th - 92 * u); c.lineTo(x + 9 * u, street - th); c.fill();
    c.fillRect(x - tw / 2 + 3 * u, street - th - 108 * u, 2.4 * u, 20 * u); c.fillRect(x - tw / 2 - 2 * u, street - th - 102 * u, 12 * u, 2.4 * u);
    const arch = (ax, ay, aw, ah, fill) => { c.fillStyle = fill; c.beginPath(); c.moveTo(ax, ay + ah); c.lineTo(ax, ay + aw / 2); c.arc(ax + aw / 2, ay + aw / 2, aw / 2, Math.PI, 0); c.lineTo(ax + aw, ay + ah); c.fill(); };
    for (let i = 0; i < 4; i++) arch(x + (16 + i * 25) * u, y + 26 * u, 12 * u, 42 * u, '#ffc766');
    arch(x - tw + 18 * u, street - th + 18 * u, 16 * u, 34 * u, '#141a3a'); arch(x - tw + 15 * u, street - 40 * u, 22 * u, 40 * u, '#141a3a');
    c.fillStyle = '#f2e9cf'; c.beginPath(); c.arc(x - tw / 2 + 4 * u, street - th + 74 * u, 11 * u, 0, 7); c.fill(); c.strokeStyle = '#141a3a'; c.lineWidth = 1.8 * u; c.beginPath(); c.moveTo(x - tw / 2 + 4 * u, street - th + 66 * u); c.lineTo(x - tw / 2 + 4 * u, street - th + 74 * u); c.lineTo(x - tw / 2 + 10 * u, street - th + 77 * u); c.stroke();
  }
  function draw() {
    const dark = clamp((1 - level) / .8), g = c.createLinearGradient(0, 0, 0, street);
    g.addColorStop(0, mix([7, 10, 30], [15, 19, 44], level)); g.addColorStop(1, mix([24, 36, 82], [46, 42, 78], level)); c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1; c.fillStyle = g; c.fillRect(0, 0, W, H);
    c.globalAlpha = smooth(.25, 1, dark); c.drawImage(milky, 0, 0);
    for (const s of stars) { const a = smooth(s.t * .86, s.t * .86 + .2, dark + .035) * s.a; if (a < .02) continue; c.globalAlpha = a; c.fillStyle = s.hue < .12 ? '#ffd9b0' : s.hue < .3 ? '#bcd0ff' : '#fff'; c.beginPath(); c.arc(s.x, s.y, s.r, 0, 7); c.fill(); if (s.r > 1.45) { c.globalAlpha = a * .5; c.fillRect(s.x - s.r * 3, s.y - .35, s.r * 6, .7); c.fillRect(s.x - .35, s.y - s.r * 3, .7, s.r * 6); } }
    // the light that goes up instead of down
    c.save(); c.translate(W * .5, street); c.scale(W / 900, 1); const dome = c.createRadialGradient(0, 0, 0, 0, 0, 470 * u); dome.addColorStop(0, 'rgba(255,150,64,.80)'); dome.addColorStop(.35, 'rgba(240,120,60,.40)'); dome.addColorStop(1, 'rgba(200,90,70,0)'); c.globalAlpha = Math.pow(level, 1.7) * .9; c.fillStyle = dome; c.fillRect(-600, -520 * u, 1200, 520 * u); c.restore(); c.globalAlpha = 1;
    c.fillStyle = mix([17, 24, 58], [58, 40, 66], level * .6); c.beginPath(); c.moveTo(0, street); c.lineTo(0, street - 120 * u); c.bezierCurveTo(W * .16, street - 210 * u, W * .3, street - 120 * u, W * .46, street - 150 * u); c.bezierCurveTo(W * .66, street - 190 * u, W * .8, street - 260 * u, W, street - 176 * u); c.lineTo(W, street); c.fill();
    for (const b of back) house(b, street - 12 * u, false);
    const cx = W * (W < 700 ? .62 : .66); for (const b of houses) if (b.x + b.w < cx - 46 * u || b.x > cx + 122 * u) house(b, street, true); church(cx);
    c.fillStyle = mix([20, 25, 54], [74, 56, 66], level * .6); c.fillRect(0, street, W, water - street); c.fillStyle = mix([34, 41, 78], [110, 82, 80], level * .6); c.fillRect(0, water - 8 * u, W, 8 * u);
    for (const x of lamps) { const t = street + 8 * u, top = t - 74 * u; c.strokeStyle = '#0a0e24'; c.lineWidth = 3.4 * u; c.beginPath(); c.moveTo(x, t); c.lineTo(x, top + 8 * u); c.quadraticCurveTo(x, top, x + 9 * u, top); c.lineTo(x + 16 * u, top); c.stroke(); c.fillStyle = '#0a0e24'; c.fillRect(x + 9 * u, top - 3 * u, 17 * u, 5 * u); }
    c.globalCompositeOperation = 'lighter';
    for (const x of lamps) {
      const lx = x + 18 * u, ly = street - 64 * u, wide = 210 * u, w = c.createRadialGradient(lx, ly, 0, lx, ly, wide); w.addColorStop(0, 'rgba(255,176,88,.62)'); w.addColorStop(.18, 'rgba(255,150,70,.26)'); w.addColorStop(1, 'rgba(255,120,50,0)'); c.globalAlpha = .12 + level * .8; c.fillStyle = w; c.fillRect(lx - wide, ly - wide, wide * 2, Math.min(wide * 2, water - ly + wide));
      const cone = c.createLinearGradient(0, ly, 0, water); cone.addColorStop(0, 'rgba(255,206,130,.52)'); cone.addColorStop(1, 'rgba(255,170,80,.05)'); c.globalAlpha = level * .8; c.fillStyle = cone; c.beginPath(); c.moveTo(lx - 5 * u, ly); c.lineTo(lx - 44 * u, water - 6 * u); c.lineTo(lx + 44 * u, water - 6 * u); c.lineTo(lx + 5 * u, ly); c.fill();
    }
    c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1; c.fillStyle = mix([150, 130, 120], [255, 240, 205], .3 + level * .7); for (const x of lamps) { c.beginPath(); c.arc(x + 18 * u, street - 63 * u, (3 + level * 2.4) * u, 0, 7); c.fill(); }
    // the river gives it all back upside down
    const d = cv.width / W; c.save(); c.beginPath(); c.rect(0, water, W, H - water); c.clip(); c.fillStyle = '#0a1030'; c.fillRect(0, water, W, H - water); c.globalAlpha = .42; c.translate(0, water * 2); c.scale(1, -1); c.drawImage(cv, 0, (water - (H - water)) * d, cv.width, (H - water) * d, 0, water - (H - water), W, H - water); c.restore();
    const V = rng(3); for (const x of lamps) for (let i = 0; i < 26; i++) { const y = water + 5 + i * 8.4 * (i / 26 + .4), w = (26 - i * .5) * u * (.5 + V()); c.globalAlpha = level * .55 * (1 - i / 27); c.fillStyle = '#ffb765'; c.fillRect(x + 18 * u - w / 2 + (V() - .5) * 13 * u, y, w, 1.8); }
    c.fillStyle = '#0a1030'; for (let i = 0; i < 70; i++) { c.globalAlpha = .5; c.fillRect(V() * W, water + 4 + V() * (H - water), 40 + V() * 190, 1.4); }
    const fade = c.createLinearGradient(0, water + 40, 0, H); fade.addColorStop(0, 'rgba(10,14,40,0)'); fade.addColorStop(.6, 'rgba(10,14,40,.86)'); fade.addColorStop(1, 'rgba(10,14,40,.96)'); c.globalAlpha = 1; c.fillStyle = fade; c.fillRect(0, water, W, H - water);
  }
  let asked = 0; const show = () => { level = input.value / 100; const p = (input.value - 20) / 80; bar.style.setProperty('--at', `calc(17px + (100% - 34px) * ${p})`); input.setAttribute('aria-valuetext', `lamps at ${input.value} percent`); cancelAnimationFrame(asked); asked = requestAnimationFrame(draw); };
  let touched = false; input.addEventListener('input', () => { touched = true; show(); }); input.addEventListener('change', () => { hear.textContent = input.value > 85 ? 'The lamps are bright. Few stars, a full bill.' : `The lamps are down to ${input.value} percent. More stars, a smaller bill. Most of the saving stays with the town.`; });
  input.step = 'any'; let last = 0; new ResizeObserver(() => { const w = cv.clientWidth + cv.clientHeight / 1e4; if (w !== last) { last = w; plan(); draw(); } }).observe(cv); plan(); show();
  if (calm) { input.value = 46; show(); } else seen(bar, () => { const t0 = performance.now(); (function go(t) { if (touched) return; const k = clamp((t - t0 - 500) / 3200); input.value = 100 - 56 * smooth(0, 1, k); show(); if (k < 1) requestAnimationFrame(go); else input.step = 1; })(t0); });
  input.addEventListener('pointerdown', () => { touched = true; input.step = 1; }); input.addEventListener('keydown', () => { touched = true; input.step = 1; });
}

/* Two ways to pay, to one scale each: a column is a year's turnover, the wheel is the whole company. */
const money = document.querySelector('.biz .money');
if (money) {
  const q = s => money.querySelector(s), euro = v => '€' + Math.round(v).toLocaleString('en-GB'), TURN = 6e5, WORTH = 28e5;
  q('.years').innerHTML = [1, 2, 3, 4, 5].map(n => `<div class="year"><i></i><i></i><span>Year ${n}</span></div>`).join('');
  const arc = (a, b, r, dx = 0, dy = 0) => { const p = t => `${(dx + r * Math.sin(t)).toFixed(1)} ${(dy - r * Math.cos(t)).toFixed(1)}`; return `M${dx} ${dy}L${p(a)}A${r} ${r} 0 ${b - a > Math.PI ? 1 : 0} 1 ${p(b)}Z`; };
  const show = () => {
    const loan = +q('.loan').value, rate = q('.rate').value / 100, first = loan / 5 + loan * rate, sold = loan / (WORTH + loan);
    money.querySelectorAll('.year').forEach((y, k) => { const back = loan / 5, interest = rate * (loan - k * back), [a, b] = y.querySelectorAll('i'); a.style.height = back / TURN * 100 + '%'; b.style.height = interest / TURN * 100 + '%'; b.style.bottom = back / TURN * 100 + '%'; });
    const end = Math.PI * 2 * sold, m = end / 2, off = 20; q('.whole').setAttribute('d', arc(end, Math.PI * 2 - .0001, 190)); q('.slice').setAttribute('d', arc(0, end, 190, off * Math.sin(m), -off * Math.cos(m)));
    q('.pay').textContent = euro(first); q('.pct').textContent = Math.round(first / TURN * 100) + '%'; q('.part-sold').textContent = Math.round(sold * 100) + '%'; q('.o-loan').textContent = euro(loan); q('.o-rate').textContent = +(rate * 100).toFixed(1) + '%';
  };
  money.querySelectorAll('input').forEach(i => { i.addEventListener('input', show); i.addEventListener('change', () => { q('.hear').textContent = q('.borrow .tell').textContent + ' ' + q('.sell .tell').textContent; }); }); show();
}

/* 4,146 marks. Ninety columns hang from the line, each one longer than the last. */
const pulse = document.querySelector('.biz .pulse canvas');
if (pulse) {
  const N = 4146, C = 91, c = pulse.getContext('2d'), tall = Array.from({ length: C }, (_, i) => i + 1); let extra = tall.reduce((a, b) => a + b) - N; for (let i = 0; extra > 0; i++, extra--) tall[40 + i]--;
  let done = calm ? 1 : 0;
  const draw = () => { const r = pulse.getBoundingClientRect(), d = Math.min(3, devicePixelRatio || 1); pulse.width = r.width * d; pulse.height = r.height * d; c.setTransform(d, 0, 0, d, 0, 0); const px = r.width / C, py = (r.height - 6) / 92; c.fillStyle = '#f1eee6'; c.fillRect(0, 0, r.width, 2); let n = 0; for (let x = 0; x < C; x++) { const near = clamp(done * (C + 14) - x, 0, 14) / 14; for (let y = 0; y < tall[x]; y++) { if (y > tall[x] * near) break; n++; c.fillStyle = y > tall[x] - 2 ? '#ff8d80' : '#e5402f'; c.fillRect(x * px + px * .14, 6 + y * py, px * .72, Math.max(1, py * .5)); } } pulse.dataset.marks = n; };
  new ResizeObserver(draw).observe(pulse);
  if (!calm) seen(pulse, () => { const t0 = performance.now(); (function go(t) { done = clamp((t - t0) / 2200); draw(); if (done < 1) requestAnimationFrame(go); })(t0); });
}

/* Any original slide, large. */
const box = document.querySelector('.biz .big-slide');
if (box) {
  const all = [...document.querySelectorAll('.biz .slides button')]; let at = 0;
  const put = i => { at = (i + all.length) % all.length; const im = all[at].querySelector('img'); box.querySelector('img').src = im.src; box.querySelector('img').alt = im.alt; box.querySelector('p').textContent = im.alt; };
  all.forEach((b, i) => { b.setAttribute('aria-label', 'Enlarge: ' + b.querySelector('img').alt); b.addEventListener('click', () => { put(i); box.showModal(); }); });
  box.addEventListener('click', e => { const g = e.target.dataset.go; if (g === '0' || e.target === box) box.close(); else if (g) put(at + +g); });
  box.addEventListener('keydown', e => { if (e.key === 'ArrowRight') put(at + 1); if (e.key === 'ArrowLeft') put(at - 1); });
}
