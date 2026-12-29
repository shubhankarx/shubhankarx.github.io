// The protein walkthrough in the Labs row: seven steps, one idea each (base rate, accuracy, balanced accuracy,
// stable features, the decision line, leakage between relatives, what a score leaves open). Four of them are drawn
// over one map of 5,623 public proteins (protein-steps-data.js: positions and out-of-fold scores, no sequences);
// the bars and squares use figures from my course report, typed below next to their source. It plays through once
// when it is seen, and any touch hands it to the visitor. It builds its own markup inside #pm-bands; without it the
// page keeps the plain paragraph beside it.
(function () {
  'use strict';
  const root = document.getElementById('pm-bands');
  if (!root) return;
  const Q = new URLSearchParams(location.search), STILL = Q.has('still');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const NE = 511, NO = 5112;
  const fmt = n => n.toLocaleString('en-US');
  const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
  let D = null;

  // What a threshold (whole percent) does to the proteins: effectors found, others wrongly called, balanced accuracy.
  function stats(d, key, t) {
    let f = 0, w = 0; const s = d[key];
    for (let i = 0; i < d.ne; i++) if (s[i] >= t) f++;
    for (let i = d.ne; i < d.n; i++) if (s[i] >= t) w++;
    return {f, w, ba: (f / d.ne + 1 - w / (d.n - d.ne)) / 2};
  }

  // Which effectors are found with relatives allowed but not with families apart, and the reverse.
  function moves(d) {
    let lost = 0, gained = 0;
    for (let i = 0; i < d.ne; i++) { const a = d.p[i] >= 50, b = d.g[i] >= 50; if (a && !b) lost++; else if (!a && b) gained++; }
    return {lost, gained};
  }

  // ---- the seven steps --------------------------------------------------------------------------------------------
  const K = {hit: 'hit:Effector', found: 'hit:Effector found', miss: 'miss:Effector missed', dot: 'dot:Other protein', wrong: 'wrong:Wrong call'};
  const S = {step: -1, thr: 50, mode: 'p', took: false, playing: false, u: 0};
  const dyn = {};
  const STEPS = [
    {id: 'few', tab: 'The few', term: 'Base rate', turn: 5200, view: 'map', key: [K.hit, K.dot],
      head: 'About 1 in 11 proteins on this map is an effector.',
      body: 'Each dot is coloured by its protein’s recorded label. Of 5,623 dots, 511 mark effectors, proteins a germ sends into our cells. Patches of the same colour may partly reflect which organisms the proteins came from.',
      alt: 'A map of 5,623 proteins as small grey dots. The 511 effectors are marked in a bright colour.',
      meters: () => [['Proteins', '5,623', 'in the public set shown'], ['Effectors', '511', 'sent into cells by a germ'], ['Share', '1 in 11', '9.1% of the set']],
      src: 'Public set: IncepT3SE (MIT licence). My course data has the same ratio: 20,002 effectors among 220,022 proteins.'},
    {id: 'trap', tab: 'The 91%', term: 'Accuracy', turn: 5600, view: 'map', key: [K.miss, K.dot],
      head: 'Calling every dot “other” gets 90.9% right while missing every effector.',
      body: 'Each dot counts equally. The 5,112 dots labelled “other” supply every correct answer.',
      alt: 'The same map. All 511 effectors are now hollow rings: every one was missed.',
      meters: () => [['Right overall', '90.9%', '5,112 of 5,623'], ['Effectors found', '0', 'of 511'], ['Balanced accuracy', '0.50', 'what a pure guess scores']],
      src: 'Balanced accuracy is the average of the share found in each group. In my course data the same answer scores 0.909 on accuracy and 0.50 on this.'},
    {id: 'score', tab: 'Score', term: 'Balanced accuracy', turn: 6800, view: 'bars', key: [],
      head: 'A random forest, a model built from many decision trees, scored 0.658 by default and 0.786 after tuning over 24 settings.',
      body: 'Each bar averages the share of effectors found with the share of other proteins correctly cleared. Calling everything “other” earns 0.5; logistic regression, 0.685. Spread across the five folds: ±0.033 and ±0.037.',
      alt: '',
      meters: () => [['Gain', '+12.8', 'points of balanced accuracy'], ['Settings tried', '24', 'trees, depth, split, leaf'], ['Ranking, ROC AUC', '0.91', 'on a 4,400-protein sample']],
      src: 'My course data: a 10% sample, five plain folds, each fifth scored in turn by a forest trained on the other four. Whiskers are one standard deviation across the folds.'},
    {id: 'clues', tab: 'Clues', term: 'Feature stability', turn: 6800, view: 'units', key: [],
      head: 'Two clues were picked in 96 and 91 of 100 redraws, and the second moves with amino-acid proportions.',
      body: 'Each clue is a number describing a protein’s sequence. I redrew the sample 100 times: a Word2Vec-style clue was picked 96 times, a clue from the ESM protein language model 91. The ESM clue’s correlation with amino-acid proportions was 1.00.',
      alt: '',
      meters: () => [['Clues', '2,252', 'in ten groups'], ['Redraws', '100', 'of the sample'], ['Best stability', '0.96', 'picked in about 96']],
      src: 'My course data. Two of the groups, amino-acid proportions and ESM, are perfectly correlated here (1.00), so their importances are not independent clues.'},
    {id: 'line', tab: 'The line', term: 'Decision threshold', turn: 8400, view: 'map', key: [K.found, K.miss, K.wrong, K.dot],
      head: 'Lowering the cutoff from 0.50 to 0.10 raises effectors found from 233 to 477 and wrong calls from 1 to 517.',
      body: 'Each dot’s score stays fixed. The slider flags every dot at or above the line as an effector, and a flagged “other” dot is a wrong call. Where the line belongs depends on what a miss costs against a wasted experiment.',
      alt: '',
      ctl: 'line',
      meters: () => { const s = D ? stats(D, 'p', S.thr) : null; return s ? [['Found', s.f + ' of ' + NE, 'effectors it caught'], ['Wrong calls', fmt(s.w) + ' of ' + fmt(NO), 'others it called effectors'], ['Balanced accuracy', s.ba.toFixed(3), 'average of the two shares']] : [['Found', '…', ''], ['Wrong calls', '…', ''], ['Balanced accuracy', '…', '']]; },
      src: 'Public set; a random forest on amino-acid and amino-acid-pair proportions. Each score comes from a fold that did not train on that protein. Scores rank the dots and are not probabilities (balanced class weights): in the 0.3–0.5 band, 88% of the 110 were effectors.'},
    {id: 'strangers', tab: 'Strangers', term: 'Data leakage', turn: 8800, view: 'map', key: [K.found, K.miss, K.wrong, K.dot],
      head: 'At 0.50, keeping likely relatives in the same fold reduced effectors found from 233 to 159.',
      body: '“Relatives allowed” is the five-fold split used so far. For “Families apart” I grouped proteins sharing a sampled 8-amino-acid stretch, kept each group in one fold, and refitted the forest. Wrong calls went from 1 to 3.',
      alt: '',
      ctl: 'seg',
      meters: () => { const s = D ? stats(D, S.mode, 50) : null, a = D ? stats(D, 'p', 50) : null;
        return s ? [['Found', s.f + ' of ' + NE, S.mode === 'g' ? moves(D).lost + ' lost, ' + moves(D).gained + ' gained' : 'relatives allowed'], ['Wrong calls', s.w + ' of ' + fmt(NO), 'at a line of 0.50'], ['Balanced accuracy', s.ba.toFixed(3), S.mode === 'g' ? 'was ' + a.ba.toFixed(3) : 'before families are apart']] : [['Found', '…', ''], ['Wrong calls', '…', ''], ['Balanced accuracy', '…', '']]; },
      src: '157 effectors were found both ways, 76 only with relatives allowed, 2 only with families apart. Families here are proteins sharing a short stretch of sequence, a rough guide. Part of this set’s score may also be which organism a protein comes from.'},
    {id: 'open', tab: 'Unproven', term: 'Validity', turn: 6500, view: 'limits', key: [],
      head: 'The course study leaves open whether 0.786 holds when likely relatives stay in the same fold.',
      body: 'The 0.786 is one five-fold run on a 10% sample of 220,022 proteins, with plain folds. The report states effector recall of 0.60–0.70 after imbalance handling; the notebook, at the default threshold, shows 0.09–0.14. These are different measurements, not yet reconciled.',
      alt: '',
      meters: () => [['Families apart, course data', 'not run', 'folds were plain'], ['Recall', 'two answers', 'report and notebook differ'], ['Data used', '10%', 'in most runs, of 220,022 proteins']],
      src: 'The full account, with sources, is in <a href="/case/protein.html">the paper</a>.'}
  ];
  const LEFT = ['Accuracy alone hides the few: 90.9% for finding none.', 'Tuning raised balanced accuracy from 0.658 to 0.786, on a sample.', 'The ranking is good: ROC AUC 0.91.'];
  const OPEN = ['That my course model reaches new families. Its folds were plain, so 0.786 may be generous.', 'Which recall is right: 0.60 to 0.70 in the report, 0.09 to 0.14 in the notebook.', 'How it does on all 220,022 proteins. Most runs used a tenth.'];
  // balanced accuracy, my course report (mean, SD over five folds)
  const BARS = [['Default forest', .658, .033], ['Logistic regression', .685, .007], ['Tuned forest', .786, .037]];
  const CLUES = [['0.96', 'Word2Vec-style clue', 'G5_78', 96], ['0.91', 'ESM clue', 'G10_1235', 91]];

  // ---- markup -----------------------------------------------------------------------------------------------------
  const tabs = el('div', 'pm-tabs'); tabs.setAttribute('role', 'group'); tabs.setAttribute('aria-label', 'The seven steps');
  const aside = el('span', 'pm-aside'), status = el('span', 'pm-status', 'watching'); status.setAttribute('aria-hidden', 'true');
  const play = el('button', 'pm-play', 'Play it through'); play.type = 'button'; aside.appendChild(status); aside.appendChild(play);
  const card = el('div', 'pm-card');
  const above = el('div', 'pm-stack'), stage = el('div', 'pm-stage pm-stack'), below = el('div', 'pm-stack');
  const canvas = el('canvas', 'pm-map'); canvas.setAttribute('role', 'img');
  const mapView = el('div', 'pm-view'); mapView.dataset.v = 'map'; mapView.appendChild(canvas);
  const views = {map: mapView};
  const tabEls = [], aboveEls = [], belowEls = [];
  const bold = (v, lo, hi) => ((v - lo) / (hi - lo) * 100).toFixed(2) + '%';

  function barsView() {
    const v = el('div', 'pm-view'), b = el('div', 'pm-bars');
    b.setAttribute('role', 'img');
    b.setAttribute('aria-label', 'Balanced accuracy on my course data, from a pure guess at 0.50: ' + BARS.map(r => r[0] + ' ' + r[1].toFixed(3)).join(', ') + '.');
    BARS.forEach((r, i) => {
      const [name, m, sd] = r, last = i === BARS.length - 1;
      b.appendChild(el('div', 'r' + (last ? ' best' : ''), `<span class="lab">${name}</span><span class="track"><i class="bar" style="--w:${bold(m, .5, .95)};--d:${i * .18}s"></i><i class="sd" style="--l:${bold(m - sd, .5, .95)};--w:${(2 * sd / .45 * 100).toFixed(2)}%"></i><b class="val" style="--e:${bold(m + sd, .5, .95)}">${m.toFixed(3)}</b></span>`));
    });
    b.appendChild(el('div', 'ax', '<span></span><span class="scale">' + [.5, .6, .7, .8, .9].map(t => `<u style="--l:${bold(t, .5, .95)}">${t.toFixed(2)}</u>`).join('') + '<em>0.50 is a pure guess</em></span>'));
    v.appendChild(b); return v;
  }
  function unitsView() {
    const v = el('div', 'pm-view'), w = el('div', 'pm-units');
    w.setAttribute('role', 'img');
    w.setAttribute('aria-label', 'Two clues, each shown as 100 squares, one per redraw of the sample. ' + CLUES.map(c => `${c[1]} ${c[2]}: picked in about ${c[3]} of 100.`).join(' '));
    CLUES.forEach(c => {
      let sq = ''; for (let i = 0; i < 100; i++) sq += `<i class="${i < c[3] ? 'f' : ''}" style="--i:${i}"></i>`;
      w.appendChild(el('div', 'u', `<div class="n">${c[0]}</div><p class="l">${c[1]} <code>${c[2]}</code></p><div class="g">${sq}</div><p class="c">picked in about ${c[3]} of 100 redraws</p>`));
    });
    v.appendChild(w); return v;
  }
  function limitsView() {
    const v = el('div', 'pm-view');
    v.appendChild(el('div', 'pm-limits', '<div><div class="pm-lh">What it shows</div><ul>' + LEFT.map(t => `<li>${t}</li>`).join('') + '</ul></div><div class="no"><div class="pm-lh">What it leaves open</div><ul>' + OPEN.map(t => `<li>${t}</li>`).join('') + '</ul></div>'));
    return v;
  }
  views.bars = barsView(); views.units = unitsView(); views.limits = limitsView();
  Object.keys(views).forEach(k => { views[k].dataset.v = k; stage.appendChild(views[k]); });

  const sym = k => { const [c, t] = k.split(':'); return `<li><span class="pm-sym ${c}" aria-hidden="true"></span>${t}</li>`; };
  STEPS.forEach((st, i) => {
    const t = el('button', 'pm-tab', `<b>${i + 1}</b><span>${st.tab}</span>`);
    t.type = 'button'; t.setAttribute('aria-pressed', 'false'); t.setAttribute('aria-label', `Step ${i + 1}: ${st.tab}`);
    t.addEventListener('click', () => { touch(); go(i); });
    tabs.appendChild(t); tabEls.push(t);
    const a = el('div'); a.appendChild(el('p', 'pm-term', `Step ${i + 1} of ${STEPS.length} · ${st.term}`)); a.appendChild(el('h3', 'pm-head', st.head)); a.appendChild(el('p', 'pm-body', st.body));
    above.appendChild(a); aboveEls.push(a);
    const b = el('div', 'pm-b');
    b.appendChild(el('ul', 'pm-key', st.key.map(sym).join('')));
    if (st.ctl === 'line') {
      const c = el('div', 'pm-ctl pm-line', '<label for="pm-thr">Say “effector” when the score reaches</label><output id="pm-out" for="pm-thr">0.50</output><input id="pm-thr" type="range" min="10" max="90" step="1" value="50">');
      b.appendChild(c); dyn.thr = c.querySelector('input'); dyn.out = c.querySelector('output');
      dyn.thr.addEventListener('input', () => { touch(); S.thr = +dyn.thr.value; refresh(); });
    }
    if (st.ctl === 'seg') {
      const c = el('div', 'pm-ctl'), seg = el('div', 'pm-seg'); seg.setAttribute('role', 'group'); seg.setAttribute('aria-label', 'How the proteins were split');
      [['p', 'Relatives allowed'], ['g', 'Families apart']].forEach(([m, label]) => { const x = el('button', null, label); x.type = 'button'; x.setAttribute('aria-pressed', String(m === 'p')); x.dataset.m = m; x.addEventListener('click', () => { touch(); setMode(m, true); }); seg.appendChild(x); });
      c.appendChild(seg); b.appendChild(c); dyn.seg = seg;
    }
    const mt = el('div', 'pm-meters'); mt.setAttribute('role', 'group'); mt.setAttribute('aria-label', 'What this step measures');
    b.appendChild(mt); st.mt = mt; renderMeters(st);
    b.appendChild(el('p', 'pm-src', 'Notice: ' + st.src));
    below.appendChild(b); belowEls.push(b);
  });
  function renderMeters(st) { st.mt.innerHTML = st.meters().map(m => `<div class="m"><span class="k">${m[0]}</span><b>${m[1]}</b><i>${m[2]}</i></div>`).join(''); }
  tabs.appendChild(aside);
  card.appendChild(above); card.appendChild(stage); card.appendChild(below);
  root.textContent = ''; root.appendChild(tabs); root.appendChild(card);
  root.hidden = false;

  // ---- the dots ---------------------------------------------------------------------------------------------------
  const ctx = canvas.getContext('2d');
  let W = 0, H = 0, dpr = 1, scale = 1, ox = 0, oy = 0, base = null, C = {};
  const fill = new Float32Array(NE), ring = new Float32Array(NE), tf = new Float32Array(NE), tr = new Float32Array(NE), wait = new Float32Array(NE), flash = new Float32Array(NE);
  let wrong = [], wrongA = 0, wrongT = 0, drawing = false, lastT = 0;
  const colours = () => { const cs = getComputedStyle(root); C = {dot: cs.getPropertyValue('--pm-dot').trim() || '#8d897f', hit: cs.getPropertyValue('--pm-hit').trim() || '#6aa8ff', miss: cs.getPropertyValue('--pm-miss').trim() || '#ff8a58', ink: cs.getPropertyValue('--pm-ink').trim() || '#f4f3ee'}; };
  function layout() {
    if (!D) return;
    const r = canvas.getBoundingClientRect(); if (!r.width) return;
    dpr = Math.min(window.devicePixelRatio || 1, 2); W = Math.round(r.width); H = Math.round(r.height);
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    scale = Math.min((W - 28) / D.w, (H - 28) / D.h); ox = (W - D.w * scale) / 2; oy = (H - D.h * scale) / 2;
    colours();
    base = document.createElement('canvas'); base.width = canvas.width; base.height = canvas.height;
    const b = base.getContext('2d'); b.scale(dpr, dpr); b.fillStyle = C.dot; b.globalAlpha = .5;
    const rr = Math.max(1.05, W / 640 * 1.5); b.beginPath();
    for (let i = NE; i < D.n; i++) { const x = ox + D.x[i] * scale, y = oy + D.y[i] * scale; b.moveTo(x + rr, y); b.arc(x, y, rr, 0, 6.2832); }
    b.fill(); draw();
  }
  function draw() {
    if (!D || !base) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H); ctx.globalAlpha = 1; ctx.drawImage(base, 0, 0, W, H);
    const k = W / 640, re = Math.max(2.4, 3.7 * k), lw = Math.max(1.3, 1.7 * k);
    ctx.lineWidth = lw;
    for (let i = 0; i < NE; i++) {
      const x = ox + D.x[i] * scale, y = oy + D.y[i] * scale;
      if (fill[i] > .01) { ctx.globalAlpha = fill[i]; ctx.fillStyle = C.hit; ctx.beginPath(); ctx.arc(x, y, re, 0, 6.2832); ctx.fill(); }
      if (ring[i] > .01) { ctx.globalAlpha = ring[i]; ctx.strokeStyle = C.miss; ctx.beginPath(); ctx.arc(x, y, re, 0, 6.2832); ctx.stroke(); }
      if (flash[i] > .01) { ctx.globalAlpha = flash[i]; ctx.strokeStyle = C.miss; ctx.beginPath(); ctx.arc(x, y, re + (1 - flash[i]) * 16 * k, 0, 6.2832); ctx.stroke(); }
    }
    if (wrongA > .01 && wrong.length) {
      ctx.globalAlpha = wrongA; ctx.strokeStyle = C.ink; ctx.lineWidth = Math.max(1.4, 1.9 * k); const q = Math.max(2.4, 3.4 * k); ctx.beginPath();
      for (let j = 0; j < wrong.length; j++) { const i = wrong[j], x = ox + D.x[i] * scale, y = oy + D.y[i] * scale; ctx.moveTo(x - q, y - q); ctx.lineTo(x + q, y + q); ctx.moveTo(x - q, y + q); ctx.lineTo(x + q, y - q); }
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }
  function frame(now) {
    const dt = Math.min(64, now - lastT); lastT = now; let busy = false;
    const rate = motion.matches || STILL ? 1 : dt / 340;
    for (let i = 0; i < NE; i++) {
      if (wait[i] > 0) { wait[i] -= dt; busy = true; continue; }
      let d = tf[i] - fill[i]; if (d) { fill[i] += Math.abs(d) < .02 ? d : Math.sign(d) * Math.min(Math.abs(d), rate); busy = busy || fill[i] !== tf[i]; }
      d = tr[i] - ring[i]; if (d) { ring[i] += Math.abs(d) < .02 ? d : Math.sign(d) * Math.min(Math.abs(d), rate); busy = busy || ring[i] !== tr[i]; }
      if (flash[i] > 0) { flash[i] = Math.max(0, flash[i] - dt / 900); busy = true; }
    }
    const dw = wrongT - wrongA; if (dw) { wrongA += Math.abs(dw) < .02 ? dw : Math.sign(dw) * Math.min(Math.abs(dw), rate); busy = busy || wrongA !== wrongT; }
    draw(); drawing = busy; if (busy) requestAnimationFrame(frame);
  }
  function kick() { if (!D) return; if (!drawing) { drawing = true; lastT = performance.now(); requestAnimationFrame(frame); } }

  // where each dot should be for the step in front: lit, missed, or found or missed at the line
  function retarget(spread) {
    const id = STEPS[S.step].id, key = id === 'strangers' ? S.mode : 'p', t = id === 'strangers' ? 50 : S.thr, lines = id === 'line' || id === 'strangers';
    for (let i = 0; i < NE; i++) {
      let f = 0, r = 0;
      if (id === 'few') f = 1; else if (id === 'trap') r = 1; else if (lines) { const hit = D ? D[key][i] >= t : false; f = hit ? 1 : 0; r = hit ? 0 : 1; }
      else { f = tf[i]; r = tr[i]; }
      if (f !== tf[i] || r !== tr[i]) wait[i] = spread && !motion.matches && !STILL ? Math.random() * 420 : 0;
      tf[i] = f; tr[i] = r;
    }
    wrong = [];
    if (lines && D) for (let i = NE; i < D.n; i++) if (D[key][i] >= t) wrong.push(i);
    wrongT = lines && wrong.length ? 1 : 0; if (!lines) wrongA = Math.min(wrongA, 1);
    kick();
  }

  // ---- stepping ---------------------------------------------------------------------------------------------------
  function refresh(spread) {
    const st = STEPS[S.step]; if (!st) return;
    if (st.id === 'line') { dyn.out.textContent = (S.thr / 100).toFixed(2); dyn.thr.value = S.thr; }
    if (st.meters && (st.id === 'line' || st.id === 'strangers')) renderMeters(st);
    if (st.id === 'line' || st.id === 'strangers') {
      const s = D && stats(D, st.id === 'line' ? 'p' : S.mode, st.id === 'line' ? S.thr : 50);
      canvas.setAttribute('aria-label', s ? `The map. At a line of ${(st.id === 'line' ? S.thr : 50) / 100} it finds ${s.f} of 511 effectors and makes ${s.w} wrong calls in 5,112.` : 'The map is loading.');
    }
    retarget(!!spread);
  }
  function setMode(m, fromUser) {
    if (S.mode === m) return;
    S.mode = m;
    dyn.seg.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.m === m)));
    if (m === 'g' && D && !motion.matches && !STILL) for (let i = 0; i < NE; i++) if (D.p[i] >= 50 && D.g[i] < 50) flash[i] = 1;
    refresh();
  }
  function go(k) {
    if (k === S.step) return;
    S.step = k; S.u = 0;
    const st = STEPS[k];
    tabEls.forEach((b, i) => { b.setAttribute('aria-pressed', String(i === k)); b.style.setProperty('--p', 0); });
    aboveEls.forEach((e, i) => e.classList.toggle('on', i === k)); belowEls.forEach((e, i) => e.classList.toggle('on', i === k));
    Object.keys(views).forEach(v => views[v].classList.toggle('on', v === st.view));
    canvas.style.opacity = st.view === 'map' ? 1 : 0;
    if (st.id === 'line') { S.thr = 50; }
    if (st.id === 'strangers') { S.mode = 'p'; dyn.seg.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.m === 'p'))); }
    if (st.alt) canvas.setAttribute('aria-label', st.alt);
    refresh(true);
    setStatus();
  }
  function setStatus() { status.hidden = !S.playing; play.hidden = S.playing; play.textContent = S.ended ? 'Play again' : 'Play it through'; }
  function touch() { if (S.playing) S.playing = false; S.took = true; S.ended = false; tabEls.forEach(b => b.style.setProperty('--p', 0)); setStatus(); }

  // ---- the self-playing run: one pass, then it waits ----------------------------------------------------------------
  const lerp = (a, b, t) => a + (b - a) * Math.max(0, Math.min(1, t));
  const anim = {
    line(u) { const t = u < .12 ? 50 : u < .5 ? lerp(50, 20, (u - .12) / .38) : u < .62 ? 20 : u < .92 ? lerp(20, 70, (u - .62) / .3) : lerp(70, 50, (u - .92) / .08); const v = Math.round(t); if (v !== S.thr) { S.thr = v; refresh(); } },
    strangers(u) { if (u > .38 && S.mode === 'p') setMode('g'); }
  };
  let vis = false, rafId = 0, prev = 0;
  function tick(now) {
    rafId = 0;
    if (!S.playing) return;
    const dt = Math.min(100, now - prev); prev = now;
    if (vis && !document.hidden) {
      const st = STEPS[S.step]; S.u += dt / st.turn;
      tabEls[S.step].style.setProperty('--p', Math.min(1, S.u));
      if (anim[st.id]) anim[st.id](Math.min(1, S.u));
      if (S.u >= 1) {
        if (S.step < STEPS.length - 1) go(S.step + 1);
        else { S.playing = false; S.ended = true; tabEls[S.step].style.setProperty('--p', 0); setStatus(); return; }
      }
    }
    rafId = requestAnimationFrame(tick);
  }
  function start(from) { S.took = false; S.ended = false; S.playing = true; S.step = -1; go(from || 0); prev = performance.now(); if (!rafId) rafId = requestAnimationFrame(tick); setStatus(); }
  play.addEventListener('click', () => { if (motion.matches) { S.took = false; } start(0); });

  // ---- wiring: lazy data, visibility, size, colour changes ---------------------------------------------------------
  let loading = false, started = false;
  function ready() {
    D = window.ProteinStepsData; layout(); refresh(true);
    STEPS.forEach(st => { if (st.id === 'line' || st.id === 'strangers') renderMeters(st); });
    begin();
  }
  function begin() {
    if (!D || started || !vis) return; started = true;
    if (motion.matches || STILL) { S.took = true; go(Math.max(0, Math.min(STEPS.length - 1, (+Q.get('pm') || 1) - 1))); setStatus(); }
    else start(0);
  }
  function load() {
    if (loading) return; loading = true;
    const s = document.createElement('script'); s.src = '/protein-steps-data.js';
    s.onload = ready;
    s.onerror = () => { root.hidden = true; const art = root.closest('.live'); if (art) art.classList.remove('live'); };
    document.head.appendChild(s);
  }
  go(Math.max(0, Math.min(STEPS.length - 1, (+Q.get('pm') || 1) - 1))); setStatus();
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([e]) => { if (e.isIntersecting) load(); }, {rootMargin: '900px 0px'}).observe(root);
    new IntersectionObserver(([e]) => { vis = e.isIntersecting; if (vis) begin(); }, {threshold: .35}).observe(card);
  } else { vis = true; load(); }
  if ('ResizeObserver' in window) new ResizeObserver(() => { if (D) { layout(); kick(); } }).observe(canvas);
  new MutationObserver(() => { colours(); draw(); }).observe(document.documentElement, {attributes: true, attributeFilter: ['class', 'data-theme']});
  window.ProteinSteps = {stats, moves, STEPS};
})();
