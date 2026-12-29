/* "How the whole thing works" on the EmoPlay page.
   A person gives examples, trains, reads the predictions and adjusts: the loop in the text, run for real on a small model
   (iml-model.js). What you do decides which of the four moves is lit, here and in the picture of the loop below.
   Nothing leaves the tab. */
(function () {
  'use strict';
  const root = document.getElementById('loop');
  if (!root || typeof ImlModel === 'undefined' || document.documentElement.classList.contains('lab-preview')) return;
  const M = ImlModel;
  const LABELS = [{ name: 'Smile', shape: 'circle' }, { name: 'Neutral', shape: 'square' }, { name: 'Surprise', shape: 'triangle' }];
  const MAX = 60, ROUNDS = 20, GW = 64, GH = 40, HIT = 16, RATIO = 0.6;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const $ = s => root.querySelector(s), $$ = s => [...root.querySelectorAll(s)];
  const canvas = $('#iml-canvas'), ctx = canvas.getContext('2d'), stage = $('.iml-stage');
  const loopEl = $('.iml-loop'), cards = ['c1', 'c2', 'c3', 'c4'].map(c => $('.' + c));
  const hint = $('#iml-hint'), chip = $('#iml-chip'), counts = $('#iml-counts'), trainLine = $('#iml-train-line'), probeNote = $('#iml-probe-note');
  const bars = $$('#iml-bars li'), stepItems = $$('.iml-steps li');
  const bTrain = $('#iml-train'), bSample = $('#iml-sample'), bReset = $('#iml-reset'), bLabels = $$('.iml-labels button');
  const offscreen = document.createElement('canvas'); offscreen.width = GW; offscreen.height = GH;

  let examples = [], model = M.createModel(LABELS.length, { seed: 7 }), label = 0, sampleSeed = 3;
  let everTrained = false, dirty = false, probed = false, busy = false, info = null, probe = null, interacted = false;
  let drag = null, cssW = 0, cssH = 0, dpr = 1, colors = [], paper = [250, 250, 247], hasMap = false;

  // ---- colours come from the page's CSS, so the light and dark themes both work
  function rgb(value, fallback) {
    const v = (value || '').trim(); let m;
    if ((m = /^#([0-9a-f]{6})$/i.exec(v))) return [0, 2, 4].map(i => parseInt(m[1].slice(i, i + 2), 16));
    if ((m = /^rgba?\((\d+)[ ,]+(\d+)[ ,]+(\d+)/.exec(v))) return [+m[1], +m[2], +m[3]];
    return fallback;
  }
  function readColors() {
    const s = getComputedStyle(root);
    colors = [0, 1, 2].map(k => rgb(s.getPropertyValue('--iml-c' + k), [120, 120, 120]));
    paper = rgb(getComputedStyle(stage).backgroundColor, [250, 250, 247]);
    css.ink = s.getPropertyValue('--ink').trim() || '#1a1a18'; css.muted = s.getPropertyValue('--muted').trim() || '#6b6b66';
    css.line = s.getPropertyValue('--line').trim() || '#e0ded8'; css.paper = 'rgb(' + paper.join(',') + ')';
    css.accent = s.getPropertyValue('--accent').trim() || '#c8432b';
  }
  const css = {};
  const colorOf = k => 'rgb(' + colors[k].join(',') + ')';

  // ---- the map: each cell mixes the label colours by the model's scores, and fades towards the paper where it is unsure
  function rebuildMap() {
    const img = offscreen.getContext('2d').createImageData(GW, GH), d = img.data, active = model.active.filter(Boolean).length || 1;
    for (let j = 0; j < GH; j++) for (let i = 0; i < GW; i++) {
      const p = M.predict(model, (i + 0.5) / GW, (j + 0.5) / GH);
      let r = 0, g = 0, b = 0, top = 0;
      for (let k = 0; k < p.length; k++) { r += p[k] * colors[k][0]; g += p[k] * colors[k][1]; b += p[k] * colors[k][2]; if (p[k] > top) top = p[k]; }
      const conf = active > 1 ? (top - 1 / active) / (1 - 1 / active) : 1, a = 0.12 + 0.68 * conf, o = (j * GW + i) * 4;
      d[o] = paper[0] * (1 - a) + r * a; d[o + 1] = paper[1] * (1 - a) + g * a; d[o + 2] = paper[2] * (1 - a) + b * a; d[o + 3] = 255;
    }
    offscreen.getContext('2d').putImageData(img, 0, 0);
    hasMap = true;
  }

  // ---- drawing: the canvas is sized in device pixels, then drawn in CSS pixels
  function size() {
    const w = Math.max(220, Math.round(stage.clientWidth)), h = Math.round(w * RATIO), ratio = window.devicePixelRatio || 1;
    if (w === cssW && h === cssH && ratio === dpr) return;
    cssW = w; cssH = h; dpr = ratio;
    canvas.width = Math.round(w * ratio); canvas.height = Math.round(h * ratio);
    canvas.style.height = h + 'px';
  }
  function shape(kind, x, y, r, fill) {
    ctx.beginPath();
    if (kind === 'circle') ctx.arc(x, y, r, 0, Math.PI * 2);
    else if (kind === 'square') ctx.rect(x - r, y - r, r * 2, r * 2);
    else { ctx.moveTo(x, y - r * 1.15); ctx.lineTo(x + r * 1.1, y + r * 0.85); ctx.lineTo(x - r * 1.1, y + r * 0.85); ctx.closePath(); }
    ctx.fillStyle = fill; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = css.ink; ctx.stroke();
  }
  function draw() {
    size();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = css.paper; ctx.fillRect(0, 0, cssW, cssH);
    if (hasMap) { ctx.globalAlpha = dirty && !busy ? 0.55 : 1; ctx.imageSmoothingEnabled = true; ctx.drawImage(offscreen, 0, 0, cssW, cssH); ctx.globalAlpha = 1; }
    ctx.strokeStyle = css.line; ctx.lineWidth = 1; ctx.globalAlpha = 0.6; ctx.beginPath();
    for (let i = 1; i < 8; i++) { const x = Math.round(cssW * i / 8) + 0.5, y = Math.round(cssH * i / 8) + 0.5; ctx.moveTo(x, 0); ctx.lineTo(x, cssH); ctx.moveTo(0, y); ctx.lineTo(cssW, y); }
    ctx.stroke(); ctx.globalAlpha = 1;
    if (!examples.length) {
      ctx.fillStyle = css.muted; ctx.font = '500 15px ' + getComputedStyle(root).fontFamily; ctx.textAlign = 'center';
      ctx.fillText('Click here to add a ' + LABELS[label].name + ' dot', cssW / 2, cssH / 2);
    }
    for (const e of examples) shape(LABELS[e.label].shape, e.x * cssW, e.y * cssH, 8, colorOf(e.label));
    if (probe) {
      const x = probe.x * cssW, y = probe.y * cssH;
      ctx.strokeStyle = css.ink; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(x, y, 13, 0, Math.PI * 2); ctx.moveTo(x - 19, y); ctx.lineTo(x - 7, y); ctx.moveTo(x + 7, y); ctx.lineTo(x + 19, y); ctx.moveTo(x, y - 19); ctx.lineTo(x, y - 7); ctx.moveTo(x, y + 7); ctx.lineTo(x, y + 19); ctx.stroke();
    }
  }

  // ---- what the visitor is told to do next, and which of the four moves that is
  function guide() {
    const kinds = new Set(examples.map(e => e.label)).size;
    if (busy) return [2, 'Training. Round ' + (info ? info.round : 1) + ' of ' + ROUNDS + '. Watch the map settle.'];
    if (!M.canTrain(examples)) return [1, examples.length
      ? 'Add examples for at least two labels. So far: ' + kinds + (kinds === 1 ? ' label.' : ' labels.')
      : 'Pick a label, then click the grid to add examples. Give at least two labels a few each.'];
    if (!everTrained) return [2, 'Press Train. EmoPlay\u2019s classifier learns for ' + ROUNDS + ' rounds at a press, and so does this one.'];
    if (dirty) return [2, 'You changed the examples, so the map is from the last training. Press Train to bring it up to date.'];
    if (!probed) return [3, 'Now read it. Move across the grid, or tap it: the bars show the model\u2019s score for each label at that spot. Pale colour means it is not sure.'];
    return [4, 'Now adjust. Click a dot to remove it, drag one somewhere else, or add new ones. Then Train again and watch the map follow.'];
  }
  function lightCards(n) {
    cards.forEach((c, j) => c.classList.toggle('on', j === n - 1));
    loopEl.setAttribute('data-on', String(n));
  }
  function render() {
    const [n, text] = guide();
    hint.textContent = text;
    stepItems.forEach((li, j) => { if (j === n - 1) li.setAttribute('aria-current', 'step'); else li.removeAttribute('aria-current'); });
    if (interacted) lightCards(n);
    const per = LABELS.map((l, k) => examples.filter(e => e.label === k).length);
    bLabels.forEach((b, k) => { b.setAttribute('aria-checked', String(k === label)); b.querySelector('small').textContent = per[k]; });
    counts.textContent = examples.length ? LABELS.map((l, k) => l.name + ' ' + per[k]).join(' \u00b7 ') : 'No examples yet.';
    bTrain.disabled = busy || !M.canTrain(examples);
    bSample.disabled = busy || examples.length + 15 > MAX;
    bReset.disabled = busy || (!examples.length && !everTrained);
    bLabels.forEach(b => { b.disabled = busy; });
    trainLine.textContent = info ? 'Round ' + info.round + ' of ' + ROUNDS + ' \u00b7 loss ' + info.loss.toFixed(2) + ' \u00b7 ' + Math.round(info.accuracy * 100) + '% of your dots labelled right' : '';
    chip.hidden = !(dirty && everTrained && !busy);
    chip.textContent = 'Examples changed. Press Train to update the map.';
    updateBars();
    draw();
  }
  function updateBars() {
    let p = null;
    if (probe && everTrained) p = M.predict(model, probe.x, probe.y);
    bars.forEach((li, k) => {
      const v = p ? p[k] : 0;
      li.querySelector('progress').value = v;
      li.querySelector('small').textContent = p ? Math.round(v * 100) + '%' : '';
    });
    probeNote.textContent = !everTrained ? 'Train the model first, then move over the grid.' : !probe ? 'Move over the grid, or tap it.' : (dirty ? 'Scores from the last training.' : 'Scores at the marked spot.');
  }

  // ---- actions
  function setProbe(x, y) {
    probe = { x: Math.min(1, Math.max(0, x)), y: Math.min(1, Math.max(0, y)) };
    if (everTrained && !busy && !probed && !dirty) { probed = true; }
  }
  function touched() { interacted = true; }
  function addExample(x, y) {
    if (examples.length >= MAX) return;
    examples.push({ x: Math.min(1, Math.max(0, x)), y: Math.min(1, Math.max(0, y)), label });
    if (everTrained) dirty = true;
  }
  function nearest(x, y, limit) {
    let best = -1, bd = limit;
    examples.forEach((e, i) => { const d = Math.hypot((e.x - x) * cssW, (e.y - y) * cssH); if (d <= bd) { bd = d; best = i; } });
    return best;
  }
  async function train() {
    if (busy || !M.canTrain(examples)) return;
    touched(); busy = true; info = { round: 0, loss: 0, accuracy: 0 }; render();
    for (let r = 1; r <= ROUNDS; r++) {
      const out = M.trainRound(model, examples);
      info = { round: r, loss: out.loss, accuracy: out.accuracy };
      rebuildMap(); everTrained = true; render();
      if (!reduce) await new Promise(done => setTimeout(done, 70));
    }
    busy = false; dirty = false; probed = false; render();
  }
  function sampleSet() {
    touched();
    const r = M.rng(sampleSeed++), centres = [[0.22, 0.3], [0.74, 0.3], [0.48, 0.76]];
    centres.forEach((c, k) => { for (let i = 0; i < 5; i++) { examples.push({ x: Math.min(0.97, Math.max(0.03, c[0] + (r() - 0.5) * 0.34)), y: Math.min(0.97, Math.max(0.03, c[1] + (r() - 0.5) * 0.34)), label: k }); } });
    if (everTrained) dirty = true;
    render();
  }
  function reset() {
    touched(); examples = []; model = M.createModel(LABELS.length, { seed: 7 }); everTrained = dirty = probed = busy = false; info = null; probe = null; hasMap = false; render();
  }

  // ---- pointer: click to add, click a dot to remove it, drag a dot to move it, move over the grid to read the scores
  const at = e => { const r = canvas.getBoundingClientRect(); return { x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height }; };
  canvas.addEventListener('pointerdown', e => {
    if (e.button > 0) return;
    const p = at(e); touched(); setProbe(p.x, p.y);
    if (busy) { render(); return; }
    const hit = nearest(p.x, p.y, HIT);
    if (hit >= 0) { drag = { index: hit, moved: false, sx: e.clientX, sy: e.clientY }; canvas.setPointerCapture(e.pointerId); }
    else { addExample(p.x, p.y); render(); }
  });
  canvas.addEventListener('pointermove', e => {
    const p = at(e);
    if (drag) {
      if (!drag.moved && Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy) > 5) drag.moved = true;
      if (drag.moved) { const ex = examples[drag.index]; ex.x = Math.min(1, Math.max(0, p.x)); ex.y = Math.min(1, Math.max(0, p.y)); if (everTrained) dirty = true; }
    }
    if (e.pointerType !== 'touch' || drag) { setProbe(p.x, p.y); render(); }
  });
  const release = () => {
    if (!drag) return;
    if (!drag.moved) { examples.splice(drag.index, 1); if (everTrained) dirty = true; }
    drag = null; render();
  };
  canvas.addEventListener('pointerup', release);
  canvas.addEventListener('pointercancel', () => { drag = null; render(); });

  // ---- keyboard: arrows move the marked spot, Enter adds a dot there, Delete removes the nearest one
  canvas.addEventListener('keydown', e => {
    const step = e.shiftKey ? 0.1 : 0.03, here = probe || { x: 0.5, y: 0.5 };
    const moves = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] };
    if (moves[e.key]) { e.preventDefault(); touched(); setProbe(here.x + moves[e.key][0], here.y + moves[e.key][1]); render(); }
    else if ((e.key === 'Enter' || e.key === ' ') && !busy) { e.preventDefault(); touched(); setProbe(here.x, here.y); addExample(here.x, here.y); render(); }
    else if ((e.key === 'Delete' || e.key === 'Backspace') && !busy && probe) {
      e.preventDefault(); touched(); const i = nearest(probe.x, probe.y, 40);
      if (i >= 0) { examples.splice(i, 1); if (everTrained) dirty = true; render(); }
    }
  });

  bLabels.forEach((b, k) => b.addEventListener('click', () => { touched(); label = k; render(); }));
  bTrain.addEventListener('click', train);
  bSample.addEventListener('click', sampleSet);
  bReset.addEventListener('click', reset);

  // ---- the picture of the loop: it steps through on its own until the visitor starts, and a click on a card holds it
  let auto = 0, held = 0;
  cards.forEach((c, j) => c.addEventListener('click', () => { interacted = true; held = Date.now() + 12000; lightCards(j + 1); }));
  lightCards(1);
  if (!reduce) setInterval(() => { if (!interacted && Date.now() >= held) { auto = (auto + 1) % 4; lightCards(auto + 1); } }, 3400);

  // ---- keep the canvas sharp when the box or the screen changes, and follow the theme
  readColors();
  if (typeof ResizeObserver === 'function') new ResizeObserver(() => { size(); draw(); }).observe(stage);
  new MutationObserver(() => { readColors(); if (hasMap) rebuildMap(); draw(); }).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme', 'data-cover'] });
  matchMedia('(resolution: 1dppx)').addEventListener?.('change', () => { size(); draw(); });
  render();

  // a seam for checking from outside, like the other drawing code on this site
  window.__imlLoop = {
    state: () => ({ examples: examples.map(e => ({ ...e })), everTrained, dirty, probed, busy, step: +loopEl.getAttribute('data-on'), hint: hint.textContent, hasMap }),
    add: (x, y, k) => { label = k == null ? label : k; touched(); addExample(x, y); render(); },
    train, sampleSet, reset, setProbe: (x, y) => { touched(); setProbe(x, y); render(); },
    scores: () => (probe && everTrained ? M.predict(model, probe.x, probe.y) : null),
    canvasPixel: (x, y) => { const d = ctx.getImageData(Math.round(x * dpr), Math.round(y * dpr), 1, 1).data; return [d[0], d[1], d[2]]; },
    size: () => ({ cssW, cssH, dpr, backingW: canvas.width, backingH: canvas.height })
  };
})();
