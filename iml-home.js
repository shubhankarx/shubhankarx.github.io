// The "four moves" animation on the home page's Interactive machine learning card. A red cursor teaches a small model with
// faces: it places examples, presses Train, reads what the model makes of a few faces, then adds a wrong example, sees the
// cross and takes it out. The model is the real one from case/iml-model.js and the faces are drawn by case/iml-face.js.
// A visitor can pick any of the four moves, or move over the grid once it is trained to read a face themselves.
(function () {
  'use strict';
  const root = document.getElementById('iml-home');
  if (!root || typeof ImlModel === 'undefined' || typeof ImlFace === 'undefined') return;   // without the pieces the card stays as it was
  const M = ImlModel, F = ImlFace;
  const NAMES = ['Smile', 'Neutral', 'Surprise'], SHAPES = ['circle', 'square', 'triangle'];
  const ROUNDS = 20, GW = 64, GH = 40, RATIO = 0.6;
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const STILL = +((/[?&]imlstill=([1-4])/.exec(location.search) || [])[1] || 0);
  const $ = s => root.querySelector(s), $$ = s => [...root.querySelectorAll(s)];
  const canvas = $('.ih-grid'), ctx = canvas.getContext('2d'), faceCv = $('.ih-face'), fctx = faceCv.getContext('2d'), stage = $('.ih-stage');
  const tabs = $$('.ih-tab'), status = $('.ih-status'), trainBtn = $('.ih-train'), playBtn = $('.ih-play');
  const verdictEl = $('.ih-verdict'), subEl = $('.ih-sub'), meters = $$('.ih-meters .m'), countEl = $('.ih-count'), lineEl = $('.ih-line');
  const theoryEl = $('.ih-theory'), citeEl = $('.ih-cite'), oursEl = $('.ih-ours'), srEl = $('.ih-sr');
  const offscreen = document.createElement('canvas'); offscreen.width = GW; offscreen.height = GH;

  // where the red cursor places each label's faces (x: mouth, left frown to right smile; y: eyes and mouth, bottom calm to top wide)
  const PLAN = [[0, [[.86, .70], [.80, .80], [.90, .64], [.84, .86]]], [1, [[.50, .72], [.44, .80], [.56, .78], [.50, .86]]], [2, [[.50, .22], [.44, .30], [.56, .18], [.50, .12]]]];
  const MISTAKE = [.12, .78];
  const PATH = [[.50, .20, 800], [.86, .74, 700], [.62, .74, 1000], [.10, .80, 1300]];   // the faces it reads in step 3: surprised, smiling, in between, a frown it was never taught
  const STEPS = [
    { name: 'Give examples', theory: 'People should be able to produce their data to teach the system', cite: 'Caramiaux 2023, p. 55', ours: 'Hold a button to capture webcam frames. Give each one a label.' },
    { name: 'Train', theory: 'the model gets updated immediately in response to user input', cite: 'Amershi and others 2014', ours: 'Press Train. A small neural network learns for 20 rounds.' },
    { name: 'Read the predictions', theory: 'People should receive immediate feedback about the model\u2019s predictions and uncertainty', cite: 'Caramiaux 2023, p. 55', ours: 'A graph shows the model\u2019s score for each expression label.' },
    { name: 'Adjust the input', theory: 'interactively examine the impact of their actions and adapt subsequent inputs to obtain desired behaviors', cite: 'Amershi and others 2014', ours: 'Add more examples, or reset and start again.' }
  ];

  let faces = [], model = M.createModel(3, { seed: 7 }), trained = false, dirty = false, hasMap = false, info = null, probe = null, label = 0;
  let cur = { x: 0.5, y: 0.5, kind: 'arrow', alpha: 0, press: 0 }, step = 1, cssW = 0, cssH = 0, dpr = 1, mapAlpha = 0, visible = false, started = false, epoch = 0, hold = 0;
  let colors = [[155, 44, 26], [63, 127, 176], [217, 165, 22]], paper = [23, 23, 23], css = { ink: '#f4f3ee', muted: '#b4b1a8', line: '#45433f', red: '#ff825d', paper: 'rgb(23,23,23)', font: 'sans-serif' };

  // ---- colours come from the page, so the dark Labs row and the light themes both work
  const rgb = (v, fallback) => { const s = (v || '').trim(); let m; if ((m = /^#([0-9a-f]{6})$/i.exec(s))) return [0, 2, 4].map(i => parseInt(m[1].slice(i, i + 2), 16)); if ((m = /^#([0-9a-f]{3})$/i.exec(s))) return [0, 1, 2].map(i => parseInt(m[1][i] + m[1][i], 16)); if ((m = /^rgba?\((\d+)[ ,]+(\d+)[ ,]+(\d+)/.exec(s))) return [+m[1], +m[2], +m[3]]; return fallback; };
  function readColors() {
    const cs = getComputedStyle(root);
    paper = rgb(getComputedStyle(canvas).backgroundColor, paper);
    const dark = 0.2126 * paper[0] + 0.7152 * paper[1] + 0.0722 * paper[2] < 110;   // the label colours differ in lightness too, so they read in greyscale
    colors = (dark ? ['#ffb09a', '#5ca3da', '#c9a227'] : ['#9b2c1a', '#3f7fb0', '#d9a516']).map(c => rgb(c));
    css = { ink: cs.color, muted: cs.getPropertyValue('--ih-muted').trim() || '#999', line: cs.getPropertyValue('--ih-rule').trim() || '#555', red: cs.getPropertyValue('--ih-red').trim() || '#d03a1b', paper: 'rgb(' + paper.join(',') + ')', font: cs.fontFamily };
  }
  const colorOf = k => 'rgb(' + colors[k].join(',') + ')';
  const mixc = (c, t) => 'rgb(' + c.map((v, i) => Math.round(paper[i] + (v - paper[i]) * t)).join(',') + ')';
  const argmax = p => p.indexOf(Math.max(...p));
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const faceR = () => clamp(cssW * 0.03, 10, 17);

  // ---- the map: each cell mixes the label colours by the model's scores and fades towards the paper where it is unsure
  function rebuildMap() {
    const g = offscreen.getContext('2d'), img = g.createImageData(GW, GH), d = img.data, active = model.active.filter(Boolean).length || 1;
    for (let j = 0; j < GH; j++) for (let i = 0; i < GW; i++) {
      const p = M.predict(model, (i + 0.5) / GW, (j + 0.5) / GH);
      let r = 0, gg = 0, b = 0, top = 0;
      for (let k = 0; k < p.length; k++) { r += p[k] * colors[k][0]; gg += p[k] * colors[k][1]; b += p[k] * colors[k][2]; if (p[k] > top) top = p[k]; }
      const conf = active > 1 ? (top - 1 / active) / (1 - 1 / active) : 1, a = 0.12 + 0.68 * conf, o = (j * GW + i) * 4;
      d[o] = paper[0] * (1 - a) + r * a; d[o + 1] = paper[1] * (1 - a) + gg * a; d[o + 2] = paper[2] * (1 - a) + b * a; d[o + 3] = 255;
    }
    g.putImageData(img, 0, 0); hasMap = true;
  }

  // ---- drawing, in CSS pixels on a canvas sized in device pixels
  function size() {
    const w = Math.max(240, Math.round(stage.clientWidth)), h = Math.round(w * (w < 460 ? 0.8 : RATIO)), ratio = window.devicePixelRatio || 1;
    if (w === cssW && h === cssH && ratio === dpr) return false;
    cssW = w; cssH = h; dpr = ratio; canvas.width = Math.round(w * ratio); canvas.height = Math.round(h * ratio); canvas.style.height = h + 'px'; return true;
  }
  function shape(g, kind, x, y, r, fill, lw) {
    g.beginPath();
    if (kind === 'circle') g.arc(x, y, r, 0, Math.PI * 2); else if (kind === 'square') g.rect(x - r, y - r, r * 2, r * 2);
    else { g.moveTo(x, y - r * 1.15); g.lineTo(x + r * 1.1, y + r * 0.85); g.lineTo(x - r * 1.1, y + r * 0.85); g.closePath(); }
    g.fillStyle = fill; g.fill(); g.lineWidth = lw; g.strokeStyle = css.ink; g.lineJoin = 'round'; g.stroke();
  }
  function glyph(g, x, y, r, e) {   // a face in a ring of its label's colour, with the label's shape as a badge
    g.beginPath(); g.arc(x, y, r + 2.5, 0, Math.PI * 2); g.lineWidth = 3.5; g.strokeStyle = colorOf(e.label); g.stroke();
    const f = F.fromGrid(e.x, e.y);
    F.draw(g, x, y, r, f.s, f.w, { ink: css.ink, fill: mixc(colors[e.label], 0.4), paper: css.paper });
    shape(g, SHAPES[e.label], x + r * 0.9, y + r * 0.9, 5, colorOf(e.label), 1.5);
  }
  function cross(g, x, y, r) {
    g.save(); g.lineCap = 'round'; g.beginPath(); g.moveTo(x - r, y - r); g.lineTo(x + r, y + r); g.moveTo(x + r, y - r); g.lineTo(x - r, y + r);
    g.lineWidth = 5; g.strokeStyle = css.paper; g.stroke(); g.lineWidth = 2.2; g.strokeStyle = css.ink; g.stroke(); g.restore();
  }
  const wrongOnes = () => { const out = new Set(); if (trained) faces.forEach((e, i) => { if (!e.dying && argmax(M.predict(model, e.x, e.y)) !== e.label) out.add(e); }); return out; };
  function axes() {
    ctx.save(); ctx.globalAlpha = 0.4;
    for (const [fx, fy] of [[0, 0], [1, 0], [0, 1], [1, 1]]) { const f = F.fromGrid(fx, fy); F.draw(ctx, 26 + fx * (cssW - 52), 26 + fy * (cssH - 52), 11, f.s, f.w, { ink: css.muted, lw: 1.2 }); }
    ctx.globalAlpha = 1; ctx.fillStyle = css.muted; ctx.font = '500 11px ' + css.font; ctx.textAlign = 'center';
    ctx.fillText(cssW < 420 ? 'wide open' : 'eyes and mouth wide open', cssW / 2, 16); ctx.fillText('calm', cssW / 2, cssH - 8);
    ctx.textAlign = 'left'; ctx.fillText('frown', 8, cssH / 2 + 4); ctx.textAlign = 'right'; ctx.fillText('smile', cssW - 8, cssH / 2 + 4); ctx.restore();
  }
  function drawCursor() {
    if (cur.alpha <= 0.01) return;
    const x = cur.x * cssW, y = cur.y * cssH, s = 1 - 0.18 * cur.press;
    ctx.save(); ctx.globalAlpha = cur.alpha; ctx.translate(x, y); ctx.scale(s, s);
    if (cur.kind === 'probe') {   // the marked spot, the same as the page's playground
      ctx.strokeStyle = css.red; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, 0, 13, 0, Math.PI * 2); ctx.moveTo(-19, 0); ctx.lineTo(-7, 0); ctx.moveTo(7, 0); ctx.lineTo(19, 0); ctx.moveTo(0, -19); ctx.lineTo(0, -7); ctx.moveTo(0, 7); ctx.lineTo(0, 19); ctx.stroke();
    } else {
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, 20); ctx.lineTo(5.5, 15); ctx.lineTo(9, 23); ctx.lineTo(12.5, 21.5); ctx.lineTo(9, 14); ctx.lineTo(16, 14); ctx.closePath();
      ctx.fillStyle = css.red; ctx.fill(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.6; ctx.lineJoin = 'round'; ctx.stroke();
    }
    ctx.restore();
  }
  function draw(now) {
    size();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.fillStyle = css.paper; ctx.fillRect(0, 0, cssW, cssH);
    if (hasMap) { ctx.globalAlpha = mapAlpha * (dirty ? 0.55 : 1); ctx.imageSmoothingEnabled = true; ctx.drawImage(offscreen, 0, 0, cssW, cssH); ctx.globalAlpha = 1; }
    ctx.strokeStyle = css.line; ctx.lineWidth = 1; ctx.globalAlpha = 0.6; ctx.beginPath();
    for (let i = 1; i < 8; i++) { const x = Math.round(cssW * i / 8) + 0.5, y = Math.round(cssH * i / 8) + 0.5; ctx.moveTo(x, 0); ctx.lineTo(x, cssH); ctx.moveTo(0, y); ctx.lineTo(cssW, y); }
    ctx.stroke(); ctx.globalAlpha = 1;
    axes();
    const wrong = wrongOnes(), fr = faceR();
    faces = faces.filter(e => !(e.dying && now - e.dying > 180));
    for (const e of faces) {
      const t = Math.min(1, (now - e.born) / 200), out = e.dying ? clamp(1 - (now - e.dying) / 180, 0.01, 1) : 1;
      const r = fr * (e.dying ? out : clamp(t, 0.05, 1) * (1 + 0.18 * Math.sin(t * Math.PI)));   // faces pop in and shrink away
      glyph(ctx, e.x * cssW, e.y * cssH, r, e);
      if (wrong.has(e) && !e.dying) cross(ctx, e.x * cssW - fr * 0.85, e.y * cssH - fr * 0.85, 4);
    }
    drawCursor();
    reader();
  }

  // ---- the face at the probe, large, and what the model makes of it
  let shown = '';
  function reader() {
    const n = 84, ratio = window.devicePixelRatio || 1;
    if (faceCv.width !== Math.round(n * ratio)) { faceCv.width = faceCv.height = Math.round(n * ratio); }
    const p = trained && probe ? M.predict(model, probe.x, probe.y) : null, top = p ? argmax(p) : -1, act = Math.max(2, model.active.filter(Boolean).length);
    const sure = p ? (p[top] - 1 / act) / (1 - 1 / act) : 0;
    fctx.setTransform(ratio, 0, 0, ratio, 0, 0); fctx.clearRect(0, 0, n, n);
    if (!probe) { fctx.save(); fctx.setLineDash([4, 5]); fctx.lineWidth = 2; fctx.strokeStyle = css.muted; fctx.beginPath(); fctx.arc(n / 2, n / 2, 33, 0, Math.PI * 2); fctx.stroke(); fctx.restore(); fctx.fillStyle = css.muted; fctx.font = '500 24px ' + css.font; fctx.textAlign = 'center'; fctx.fillText('?', n / 2, n / 2 + 8); }
    else { const f = F.fromGrid(probe.x, probe.y); F.draw(fctx, n / 2, n / 2, 33, f.s, f.w, { ink: css.ink, paper: css.paper, pupils: true, lw: 2.6, fill: p ? mixc(colors[top], 0.18 + 0.5 * Math.max(0, sure)) : 'transparent' }); }
    const text = !probe ? 'Move over the grid' : !p ? 'Not trained yet' : (p[top] < 0.6 ? 'Not sure. Mostly ' : '') + NAMES[top],
      sub = p ? (p[top] < 0.6 ? Math.round(p[top] * 100) + '% ' + NAMES[top] : Math.round(p[top] * 100) + '% sure') : '';
    const key = text + sub + (p ? p.map(v => Math.round(v * 100)).join() : '');
    if (key === shown) return; shown = key;
    verdictEl.textContent = text; subEl.textContent = sub;
    meters.forEach((m, k) => { m.querySelector('b').textContent = p ? Math.round(p[k] * 100) + '%' : '\u2013'; });
    lineEl.textContent = caption(p, top);
  }
  function caption(p, top) {
    if (step === 3 && p) return p[top] < 0.6 ? 'Pale on the map means it is not sure.' : probe.x < 0.2 && p[top] >= 0.8 ? 'It was never taught a frown. It answers anyway.' : 'The face and the scores are the model\u2019s reading of this spot.';
    return lineEl.dataset.say || '';
  }
  const say = t => { lineEl.dataset.say = t; lineEl.textContent = t; shown = ''; };

  // ---- the story: a cursor does each move once; every wait checks that the visitor has not changed the scene
  class Cancel extends Error {}
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  async function wait(ms, token) {   // the story holds still while the band is off screen or the tab is hidden
    await sleep(ms);
    while ((!visible || document.hidden) && token === epoch) await sleep(250);
    if (token !== epoch) throw new Cancel();
  }
  function glide(to, ms, token) {
    return new Promise((resolve, reject) => {
      const from = { x: cur.x, y: cur.y }, t0 = performance.now();
      cur.alpha = 1;
      (function tick(now) {
        if (token !== epoch) return reject(new Cancel());
        const k = ms <= 0 ? 1 : Math.min(1, (now - t0) / ms), e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
        cur.x = from.x + (to[0] - from.x) * e; cur.y = from.y + (to[1] - from.y) * e;
        if (cur.kind === 'probe') probe = { x: cur.x, y: cur.y };
        if (k < 1) requestAnimationFrame(tick); else resolve();
      })(t0);
    });
  }
  const press = async token => { cur.press = 1; await wait(130, token); cur.press = 0; };
  const trainTarget = () => { const b = trainBtn, w = stage.clientWidth, h = stage.clientHeight; return [(b.offsetLeft + b.offsetWidth * 0.45) / (w || 1), (b.offsetTop + b.offsetHeight * 0.55) / (h || 1)]; };
  const counts = () => { countEl.textContent = faces.length + (faces.length === 1 ? ' face' : ' faces') + (faces.length ? ' \u00b7 ' + NAMES.map((n, k) => faces.filter(e => e.label === k && !e.dying).length).join(' / ') : ''); };

  function resetAll() {
    faces = []; model = M.createModel(3, { seed: 7 }); trained = dirty = hasMap = false; info = null; probe = null; mapAlpha = 0; cur.kind = 'arrow'; cur.alpha = 0; label = 0; say(''); counts(); trainBtn.classList.remove('pressed');
  }
  const addFace = (p, k, now) => { faces.push({ x: p[0], y: p[1], label: k, born: now || performance.now() }); if (trained) dirty = true; counts(); };
  const placeAll = () => { for (const [k, pts] of PLAN) for (const p of pts) faces.push({ x: p[0], y: p[1], label: k, born: -1e6 }); counts(); };
  function trainRounds(n) { for (let r = 0; r < n; r++) info = M.trainRound(model, faces.filter(e => !e.dying)); rebuildMap(); trained = true; dirty = false; mapAlpha = 1; }
  async function trainSlowly(n, token) {
    cur.kind = 'arrow'; await glide(trainTarget(), 500, token); trainBtn.classList.add('pressed'); await press(token); trainBtn.classList.remove('pressed');
    for (let r = 1; r <= n; r++) {
      info = M.trainRound(model, faces.filter(e => !e.dying)); rebuildMap(); trained = true; dirty = false; mapAlpha = Math.min(1, r / 4);
      say('Round ' + r + ' of ' + n + ' \u00b7 loss ' + info.loss.toFixed(2)); await wait(125, token);
    }
    const bad = wrongOnes().size, total = faces.filter(e => !e.dying).length;
    say('Round ' + n + ' of ' + n + ' \u00b7 ' + (total - bad) + ' of ' + total + ' faces labelled right');
  }
  // the state a move starts from, set at once
  function prepare(k) {
    resetAll();
    if (k >= 2) placeAll();
    if (k >= 3) { trainRounds(ROUNDS); cur.alpha = 1; cur.kind = 'probe'; cur.x = PATH[0][0]; cur.y = PATH[0][1]; probe = { x: cur.x, y: cur.y }; }
    if (k >= 3) say('Round ' + ROUNDS + ' of ' + ROUNDS + ' \u00b7 ' + faces.length + ' of ' + faces.length + ' faces labelled right');
  }
  function setStep(k, state) {
    step = k;
    tabs.forEach((b, i) => b.setAttribute('aria-pressed', String(i === k - 1)));
    const s = STEPS[k - 1]; theoryEl.textContent = s.theory; citeEl.textContent = s.cite; oursEl.textContent = s.ours;
    status.textContent = state || 'watching'; srEl.textContent = 'Move ' + k + ' of 4: ' + s.name + '.'; shown = '';
  }
  const scenes = {
    async 1(token) {
      cur.kind = 'arrow'; cur.x = 0.5; cur.y = 0.55; cur.alpha = 1;
      for (const [k, pts] of PLAN) {
        label = k; say('Labelling these as ' + NAMES[k]);
        for (const p of pts) { await glide(p, 300, token); await press(token); addFace(p, k); await wait(140, token); }
      }
      say(faces.length + ' faces, each with a label'); await wait(900, token);
    },
    async 2(token) { await trainSlowly(ROUNDS, token); await wait(1100, token); },
    async 3(token) {
      cur.kind = 'probe'; cur.alpha = 1; cur.x = PATH[0][0]; cur.y = PATH[0][1]; probe = { x: cur.x, y: cur.y };   // start on the first face, wherever the last move left the cursor
      for (const [x, y, hold] of PATH) { await glide([x, y], 650, token); await wait(hold, token); }
      cur.alpha = 0; probe = { x: PATH[PATH.length - 1][0], y: PATH[PATH.length - 1][1] };
    },
    async 4(token) {
      cur.kind = 'arrow'; label = 0; say('Add one more: a frown, labelled Smile');
      await glide(MISTAKE, 800, token); await press(token); addFace(MISTAKE, 0); await wait(500, token);
      await trainSlowly(12, token);
      say('A \u2715 marks a face the model still gets wrong. Is the label right?'); probe = { x: MISTAKE[0], y: MISTAKE[1] }; await wait(1700, token);
      cur.kind = 'arrow'; await glide(MISTAKE, 500, token); await press(token);
      const bad = faces.find(e => e.x === MISTAKE[0] && e.y === MISTAKE[1] && !e.dying); if (bad) { bad.dying = performance.now(); } dirty = true; counts(); say('Take it out and train again'); await wait(700, token);
      faces = faces.filter(e => !e.dying); await trainSlowly(14, token); probe = null; say('The \u2715 is gone. The model follows what you teach it.'); await wait(1500, token);
    }
  };
  async function play(from, jumped) {
    const token = ++epoch;
    try {
      for (let k = from; ; k = k % 4 + 1) {
        if (k === from && jumped) prepare(k); else if (k === 1) resetAll(); else if (k === 4 && !trained) prepare(4);
        setStep(k, 'watching'); await scenes[k](token);
        if (k === 4) { cur.alpha = 0; await wait(600, token); }
        jumped = false;
      }
    } catch (e) { if (!(e instanceof Cancel)) throw e; }
  }
  const stand = k => { epoch++; prepare(k); setStep(k, 'paused'); cur.alpha = 0; if (k === 3) probe = { x: PATH[0][0], y: PATH[0][1] }; };   // a still picture of a move, for reduced motion

  // ---- the visitor: pick a move, or move over the trained grid to read a face yourself
  tabs.forEach((b, i) => b.addEventListener('click', () => { hold = 0; if (STILL || motion.matches) stand(i + 1); else play(i + 1, true); }));
  playBtn.addEventListener('click', () => { play(1, true); });
  const at = e => { const r = canvas.getBoundingClientRect(); return { x: clamp((e.clientX - r.left) / r.width, 0, 1), y: clamp((e.clientY - r.top) / r.height, 0, 1) }; };
  canvas.addEventListener('pointermove', e => {
    if (!trained || e.pointerType === 'touch') return;
    epoch++; hold = performance.now(); setStep(3, 'your turn'); cur.kind = 'probe'; cur.alpha = 1; const p = at(e); cur.x = p.x; cur.y = p.y; probe = p;
  });
  canvas.addEventListener('pointerleave', () => { if (hold) { const t = hold; setTimeout(() => { if (hold === t && !STILL && !motion.matches) { hold = 0; play(3, false); } }, 1800); } });

  // ---- start when it comes into view; keep the canvas sharp and follow the theme
  readColors();
  if (typeof ResizeObserver === 'function') new ResizeObserver(() => { size(); }).observe(stage);
  new MutationObserver(() => { readColors(); if (hasMap) rebuildMap(); }).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme', 'class'] });
  let raf = 0;
  const loop = now => { raf = 0; if (!visible || document.hidden) return; draw(now); raf = requestAnimationFrame(loop); };
  const wake = () => { if (!raf && visible && !document.hidden) raf = requestAnimationFrame(loop); };
  document.addEventListener('visibilitychange', wake);
  root.hidden = false; root.closest('.term')?.classList.add('live'); size(); readColors();   // the card takes the Direct manipulation card's layout only once this runs
  const begin = () => {
    if (started) return; started = true;
    if (STILL) { stand(STILL); return; }
    if (motion.matches) { stand(3); playBtn.hidden = false; return; }
    play(1, true);
  };
  if (typeof IntersectionObserver === 'function') new IntersectionObserver(es => { visible = es.some(e => e.isIntersecting); if (visible) { begin(); wake(); } }, { threshold: 0.3 }).observe(root);
  else { visible = true; begin(); wake(); }
  setStep(1, STILL || motion.matches ? 'paused' : 'watching'); counts(); draw(performance.now());

  // a seam for checking from outside, like the other drawing code on this site
  window.__imlHome = {
    state: () => ({ step, faces: faces.filter(e => !e.dying).length, trained, dirty, info, probe, status: status.textContent, wrong: wrongOnes().size, verdict: verdictEl.textContent, line: lineEl.textContent, epoch }),
    stand, play, size: () => ({ cssW, cssH, dpr })
  };
})();
