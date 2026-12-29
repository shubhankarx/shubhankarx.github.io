/* "How a camera showed it in 2007" on the EmoPlay page.
   Sony's Smile Shutter drew a frame round the face and a bar beside it that rose with the smile level; a marker on the bar was the line
   the level had to pass before the shutter fired. Sony's own detector is not public, so this page uses a stand-in: the small model from
   the playground (iml-model.js), taught with the same twelve faces, whose Smile score fills the bar. The faces are drawn (iml-face.js), so
   we know which of them are smiling, and every try can be marked right or wrong.
   The top half is plain logic (it runs under Node for the tests); the bottom half draws it on the page. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.ImlCamera = factory();
}(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const SMILE = 0, ROUNDS = 20;
  // the twelve faces the stand-in is taught with: label 0 Smile, 1 Neutral, 2 Surprise (the same as the playground's sample set)
  const TRAIN = [
    [0, [[.86, .70], [.80, .80], [.90, .64], [.84, .86]]],
    [1, [[.50, .72], [.44, .80], [.56, .78], [.50, .86]]],
    [2, [[.50, .22], [.44, .30], [.56, .18], [.50, .12]]]
  ];
  // the eight faces in front of the camera. x is the mouth (left frown, right smile), y is how wide open (top wide, bottom calm).
  // "smiling" is our call, made when drawing them: the corners of the mouth are clearly up.
  const FACES = [
    { name: 'Big smile', desc: 'corners up, mouth open', x: .92, y: .60, smiling: true },
    { name: 'Laugh', desc: 'corners up, mouth wide', x: .85, y: .35, smiling: true },
    { name: 'Closed-mouth smile', desc: 'corners up, lips together', x: .78, y: .92, smiling: true },
    { name: 'Slight smile', desc: 'corners just up', x: .64, y: .76, smiling: true },
    { name: 'Mid-word', desc: 'mouth open, corners level', x: .54, y: .52, smiling: false },
    { name: 'Neutral', desc: 'corners level, lips together', x: .50, y: .76, smiling: false },
    { name: 'Surprised', desc: 'eyes and mouth wide', x: .50, y: .20, smiling: false },
    { name: 'Frown', desc: 'corners down', x: .12, y: .78, smiling: false }
  ];
  // Sony offered Big, Normal and Slight Smile. It does not publish what level each one means, so these three lines are our own.
  const SETTINGS = [{ name: 'Slight Smile', line: .40 }, { name: 'Normal Smile', line: .60 }, { name: 'Big Smile', line: .85 }];

  // eight real photographs from Darwin's The Expression of the Emotions in Man and Animals (1872). Darwin says what each one shows, so
  // there is a right reading to compare with: "expect" is one of the detector's seven emotions, matched to his words (checked against the
  // book's text). Fig. 6 is a false smile, so it should still look like a smile; Plate VII fig. 2 is terror or horror to twelve of fifteen viewers.
  const REAL = [
    { name: 'Plate III, fig. 1', who: 'Rejlander', says: 'moderate laughter and smiling', expect: 'happy' },
    { name: 'Plate III, fig. 2', who: 'Wallich', says: 'a genuine expression of smiling', expect: 'happy' },
    { name: 'Plate III, fig. 3', who: 'Rejlander', says: 'moderate laughter and smiling', expect: 'happy' },
    { name: 'Plate III, fig. 4', who: 'Duchenne', says: 'an old man in his usual passive condition', expect: 'neutral' },
    { name: 'Plate III, fig. 5', who: 'Duchenne', says: 'the same man, naturally smiling', expect: 'happy' },
    { name: 'Plate III, fig. 6', who: 'Duchenne', says: 'the same man with a false smile, made by galvanization', expect: 'happy' },
    { name: 'Plate VII, fig. 1', who: 'Rejlander', says: 'surprise', expect: 'surprised' },
    { name: 'Plate VII, fig. 2', who: 'Duchenne', says: 'a face made by galvanism; twelve of fifteen viewers said terror or horror', expect: 'fearful' }
  ];
  // one reading of one photograph: the detector's top emotion against what Darwin says it shows. A face it did not find is its own
  // result, not a wrong one, and so is a photograph that could not be read at all.
  const judge = (reading, expect) => {
    if (reading && reading.unread) return { kind: 'unread', top: null };
    if (!reading || !reading.found) return { kind: 'none', top: null };
    const top = Object.entries(reading.ex).sort((a, b) => b[1] - a[1])[0][0];
    return { kind: top === expect ? 'right' : 'wrong', top };
  };
  // the sentence under the photographs, from a list of judge() kinds, one per photograph
  function summarize(kinds) {
    const n = k => kinds.filter(x => x === k).length, parts = ['wrong on ' + n('wrong'), 'no face found in ' + n('none')];
    if (n('unread')) parts.push(n('unread') + ' could not be read');
    return 'Right on ' + n('right') + ' of ' + kinds.length + (kinds.length === 1 ? ' photograph, ' : ' photographs, ') + parts.slice(0, -1).join(', ') + ', and ' + parts[parts.length - 1] + '.';
  }

  function trainedModel(M) {
    const model = M.createModel(3, { seed: 7 }), ex = [];
    for (const [label, pts] of TRAIN) for (const [x, y] of pts) ex.push({ x, y, label });
    for (let r = 0; r < ROUNDS; r++) M.trainRound(model, ex);
    return model;
  }
  // the Smile score the stand-in gives each face, 0 to 1
  const levels = M => { const model = trainedModel(M); return FACES.map(f => M.predict(model, f.x, f.y)[SMILE]); };
  // one try: the camera shoots when the level reaches the line; the shot is right when that matches the face
  function outcome(level, line, smiling) {
    const shot = level >= line;
    return { shot, right: shot === smiling, kind: shot ? (smiling ? 'caught' : 'wrong') : (smiling ? 'missed' : 'ignored') };
  }
  function tally(lv, line) {
    const t = { caught: 0, missed: 0, wrong: 0, ignored: 0, smiles: 0, others: 0 };
    FACES.forEach((f, i) => { t[outcome(lv[i], line, f.smiling).kind]++; if (f.smiling) t.smiles++; else t.others++; });
    return t;
  }
  const pct = v => Math.round(v * 100) + '%';
  const api = { FACES, SETTINGS, TRAIN, REAL, levels, outcome, judge, summarize, tally, pct };
  if (typeof document !== 'undefined' && typeof ImlModel !== 'undefined' && typeof ImlFace !== 'undefined') attach(api);
  return api;

  // ---------------------------------------------------------------- the page
  function attach(C) {
    const section = document.getElementById('smile-shutter');
    if (!section || document.documentElement.classList.contains('lab-preview')) return;
    const M = ImlModel, F = ImlFace;
    const motion = matchMedia('(prefers-reduced-motion: reduce)');
    const $ = s => section.querySelector(s), $$ = s => [...section.querySelectorAll(s)];
    const wrap = $('.cam-view'), canvas = $('.cam-screen'), ctx = canvas.getContext('2d');
    const cards = $$('.cam-card'), thumbs = cards.map(c => c.querySelector('canvas')), tags = cards.map(c => c.querySelector('.cam-tag'));
    const picks = $$('.cam-line button'), sayEl = $('.cam-say'), verdictEl = $('.cam-verdict'), whyEl = $('.cam-why'), tradeEl = $('.cam-trade'), body = $('.cam-table tbody');
    const LV = C.levels(M), N = C.FACES.length;
    const MARK = { caught: '\u2713 Caught', ignored: '\u2713 Ignored', missed: '\u2715 Missed', wrong: '\u2715 Wrong shot' };
    const EXPLAIN = {
      caught: 'The level passed the line, so it shot, and the face is smiling.',
      ignored: 'The level stayed under the line, so no shot, and the face is not smiling.',
      missed: 'The level stayed under the line, so no shot, but the face is smiling.',
      wrong: 'The level passed the line, so it shot, but the face is not smiling.'
    };
    let setting = 1, sel = -1, shown = 0, status = 'READY', flash = 0, results = new Array(N).fill(null), epoch = 0, visible = false, started = false, until = 0, ticking = false;
    let W = 0, H = 0, dpr = 1, css = { ink: '#1a1a18', paper: '#fff', tag: '#eee', muted: '#666' };

    function readColors() {
      const s = getComputedStyle(section);
      css = { ink: s.getPropertyValue('--ink').trim() || '#1a1a18', paper: s.getPropertyValue('--paper').trim() || '#fff', tag: s.getPropertyValue('--tag-bg').trim() || '#eee', muted: s.getPropertyValue('--muted').trim() || '#666' };
    }
    function drawThumbs() {
      const ratio = window.devicePixelRatio || 1, n = 64;
      thumbs.forEach((cv, i) => {
        if (cv.width !== Math.round(n * ratio)) cv.width = cv.height = Math.round(n * ratio);
        const g = cv.getContext('2d'), f = C.FACES[i], p = F.fromGrid(f.x, f.y);
        g.setTransform(ratio, 0, 0, ratio, 0, 0); g.clearRect(0, 0, n, n);
        F.draw(g, n / 2, n / 2, 25, p.s, p.w, { ink: css.ink, paper: css.paper, fill: css.tag, pupils: true, lw: 2.2 });
      });
    }

    // ---- the camera's screen: always dark, like the LCD, whatever the page theme
    function size() {
      const w = Math.max(220, Math.round(wrap.clientWidth)), h = Math.round(w * 0.75), ratio = window.devicePixelRatio || 1;
      if (w === W && h === H && ratio === dpr) return;
      W = w; H = h; dpr = ratio; canvas.width = Math.round(w * ratio); canvas.height = Math.round(h * ratio); canvas.style.height = h + 'px';
    }
    const mono = '500 11px ui-monospace, Menlo, monospace';
    function draw() {
      size();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = '#161616'; ctx.fillRect(0, 0, W, H);
      const line = C.SETTINGS[setting].line, f = sel >= 0 ? C.FACES[sel] : null, fired = f && status.startsWith('SHOT');
      // the face and its frame
      const cx = W * 0.6, cy = H * 0.52, r = H * 0.27, side = r * 2.5;
      if (f) {
        const p = F.fromGrid(f.x, f.y);
        F.draw(ctx, cx, cy, r, p.s, p.w, { ink: '#f4f1ea', paper: '#161616', fill: '#2d2b28', pupils: true, lw: Math.max(2, r * 0.045) });
        ctx.strokeStyle = '#fff'; ctx.lineWidth = fired ? 3.5 : 2; ctx.strokeRect(cx - side / 2, cy - side / 2, side, side);
      } else {
        ctx.fillStyle = '#9a968e'; ctx.font = '500 13px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.fillText('Point it at a face', cx, cy); ctx.textAlign = 'left';
      }
      // the smile level: a bar that rises, and a marker on it at the line
      const bx = W * 0.1, bw = Math.max(16, W * 0.055), top = H * 0.2, bh = H * 0.6, bottom = top + bh;
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.5; ctx.strokeRect(bx, top, bw, bh);
      ctx.fillStyle = '#fff'; const fill = bh * Math.max(0, Math.min(1, shown)); ctx.fillRect(bx + 2, bottom - fill, bw - 4, Math.max(0, fill - 1));
      const my = bottom - bh * line;
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.moveTo(bx + bw + 3, my); ctx.lineTo(bx + bw + 13, my - 6); ctx.lineTo(bx + bw + 13, my + 6); ctx.closePath(); ctx.fill();
      ctx.fillRect(bx - 6, my - 1, bw + 12, 2);
      ctx.font = mono; ctx.fillStyle = '#c9c5bb'; ctx.textAlign = 'left';
      ctx.fillText('SMILE', bx - 2, top - 8); ctx.fillText(C.pct(shown), bx - 2, bottom + 16);
      ctx.fillText((W < 420 ? '' : 'LINE ') + C.pct(line), bx + bw + 17, my + 4);   // the word only where there is room before the frame
      // the screen's own words
      ctx.fillText('SMILE SHUTTER', 10, 16); ctx.textAlign = 'right'; ctx.fillText(C.SETTINGS[setting].name.toUpperCase(), W - 10, 16);
      ctx.fillStyle = fired ? '#fff' : '#c9c5bb'; ctx.font = '600 13px ui-monospace, Menlo, monospace'; ctx.fillText(status, W - 10, H - 12); ctx.textAlign = 'left';
      if (flash > 0.01) { ctx.fillStyle = 'rgba(255,255,255,' + flash.toFixed(3) + ')'; ctx.fillRect(0, 0, W, H); }
    }
    // the screen only redraws while something moves, and once when it changes
    function animate(ms) {
      until = Math.max(until, performance.now() + ms);
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(function tick() { draw(); if (performance.now() < until) requestAnimationFrame(tick); else ticking = false; });
    }

    // ---- one try: the bar rises to the face's level, then the camera decides
    class Cancel extends Error {}
    const sleep = ms => new Promise(r => setTimeout(r, ms));
    async function wait(ms, token) {   // holds still while the section is off screen or the tab is hidden
      await sleep(ms);
      while ((!visible || document.hidden) && token === epoch) await sleep(250);
      if (token !== epoch) throw new Cancel();
    }
    function rise(to, ms, token) {
      return new Promise((resolve, reject) => {
        const from = shown, t0 = performance.now(); animate(ms + 700);
        (function tick(now) {
          if (token !== epoch) return reject(new Cancel());
          const k = Math.min(1, (now - t0) / ms), e = 1 - Math.pow(1 - k, 3);
          shown = from + (to - from) * e;
          if (k < 1) requestAnimationFrame(tick); else resolve();
        })(t0);
      });
    }
    function record(i) {
      const f = C.FACES[i], o = C.outcome(LV[i], C.SETTINGS[setting].line, f.smiling);
      results[i] = o; tags[i].textContent = MARK[o.kind] + ' \u00b7 ' + C.pct(LV[i]); cards[i].dataset.kind = o.kind; return o;
    }
    function explain(i) {
      const o = results[i], f = C.FACES[i], line = C.SETTINGS[setting].line;
      verdictEl.textContent = MARK[o.kind]; verdictEl.dataset.kind = o.kind;
      whyEl.textContent = f.name + ' (' + f.desc + '): level ' + C.pct(LV[i]) + ', line ' + C.pct(line) + '. ' + EXPLAIN[o.kind];
    }
    async function look(i, token, ms) {
      sel = i; shown = 0; status = 'READY'; flash = 0; cards.forEach((c, k) => c.setAttribute('aria-pressed', String(k === i))); animate(300);
      await rise(LV[i], ms, token);
      const o = record(i); status = o.shot ? 'SHOT' : 'NO SHOT';
      if (o.shot) { flash = 0.85; (function fade() { flash *= 0.84; if (flash > 0.01) requestAnimationFrame(fade); else flash = 0; draw(); })(); }
      animate(500); explain(i);
    }
    function summary() {
      const t = C.tally(LV, C.SETTINGS[setting].line);
      verdictEl.textContent = C.SETTINGS[setting].name; verdictEl.dataset.kind = '';
      whyEl.textContent = 'Caught ' + t.caught + ' of ' + t.smiles + ' smiles and missed ' + t.missed + '. Made ' + t.wrong + ' wrong ' + (t.wrong === 1 ? 'shot' : 'shots') + ' on the ' + t.others + ' faces that are not smiling.';
    }
    async function run(token, ms, gap) {
      try {
        for (let i = 0; i < N; i++) { await look(i, token, ms); await wait(gap, token); }
        rest(); summary();
      } catch (e) { if (!(e instanceof Cancel)) throw e; }
    }
    // after the last face, the camera stays on the first one it got wrong, or on the first one if it got none wrong
    function rest() {
      let i = results.findIndex(o => o && !o.right); if (i < 0) i = 0;
      sel = i; shown = LV[i]; status = results[i].shot ? 'SHOT' : 'NO SHOT'; flash = 0;
      cards.forEach((c, k) => c.setAttribute('aria-pressed', String(k === i))); animate(300);
    }
    // the same result without the motion, for reduced motion and for the table
    function settle() {
      epoch++;
      for (let i = 0; i < N; i++) record(i);
      rest(); summary(); draw();
    }
    function choose(k, auto) {
      epoch++; setting = k; results = new Array(N).fill(null); tags.forEach(t => { t.textContent = ''; }); cards.forEach(c => { delete c.dataset.kind; });
      picks.forEach((b, j) => b.setAttribute('aria-checked', String(j === k)));
      [...body.rows].forEach((r, j) => { if (j === k) r.setAttribute('aria-current', 'true'); else r.removeAttribute('aria-current'); });
      sel = -1; shown = 0; status = 'READY'; whyEl.textContent = ''; verdictEl.textContent = C.SETTINGS[k].name; verdictEl.dataset.kind = '';
      if (motion.matches) settle(); else { draw(); if (auto !== false) run(epoch, 480, 520); }
    }

    // ---- real photographs, read by the detector the demo above uses (face-api.js): its frame, its top reading, and a right or wrong tag
    const realBlock = $('.real'), realCards = $$('.real-card'), realSum = $('.real-sum'), realStatus = $('.real-status');
    // an older copy of the page, cached beside this script, has no block: then the block's code stays out of the way of the screen above
    const haveReal = !!(realBlock && realSum && realStatus && realCards.length === C.REAL.length && realCards.every(c => ['img', '.cam-tag', '.real-read', '.real-mark'].every(q => c.querySelector(q))));
    const NAMES7 = { neutral: 'neutral', happy: 'happy', sad: 'sad', angry: 'angry', fearful: 'afraid', disgusted: 'disgusted', surprised: 'surprised' };
    // readState: idle, loading, reading, done or failed. readings[i] is { found, ex, box }, { found: false } or { found: false, unread: true },
    // and stays empty until photograph i has been read.
    let readings = [], readState = 'idle';
    const tick = () => new Promise(r => setTimeout(r, 0));   // lets the page paint and take a touch between two slabs of detector work
    function realRefresh() {
      realCards.forEach((card, i) => {
        const r = readings[i], tag = card.querySelector('.cam-tag');
        if (!r) { tag.textContent = readState === 'reading' ? 'Reading\u2026' : ''; delete card.dataset.kind; return; }
        const j = C.judge(r, C.REAL[i].expect);
        tag.textContent = j.kind === 'unread' ? '\u2715 Could not be read' : j.kind === 'none' ? '\u2715 No face found' : (j.kind === 'right' ? '\u2713 Right' : '\u2715 Wrong') + ' \u00b7 ' + NAMES7[j.top] + ' ' + C.pct(r.ex[j.top]);
        card.dataset.kind = j.kind;
      });
      realSum.textContent = readState === 'done' ? C.summarize(readings.map((r, i) => C.judge(r, C.REAL[i].expect).kind)) : '';
    }
    function readLine(r) {
      if (r.unread) return 'Could not be read.';
      if (!r.found) return 'No face found.';
      const e = Object.entries(r.ex).sort((a, b) => b[1] - a[1]), top = e[0], next = e[1];
      return 'Reads ' + NAMES7[top[0]] + ' ' + C.pct(top[1]) + (next[1] >= 0.1 ? ', then ' + NAMES7[next[0]] + ' ' + C.pct(next[1]) : '') + '.';
    }
    function showCard(i) {
      const r = readings[i], card = realCards[i], fr = card.querySelector('.real-mark');
      card.querySelector('.real-read').textContent = readLine(r);
      if (r.found) { fr.hidden = false; fr.style.left = (r.box[0] * 100) + '%'; fr.style.top = (r.box[1] * 100) + '%'; fr.style.width = (r.box[2] * 100) + '%'; fr.style.height = (r.box[3] * 100) + '%'; }
    }
    async function readPhotos() {
      if (readState !== 'idle') return; readState = 'loading';
      realStatus.textContent = 'Loading the detector (about 1 MB, once). Nothing leaves this tab.';
      realCards.forEach(c => { c.querySelector('img').loading = 'eager'; });   // a lazy picture below the fold would leave decode() waiting for a scroll
      let runtime = null;
      try {
        const root = new URL('face-api', location.href).href;   // face-api.js 0.22.2 and its networks ship with the page, as for the demo above
        // the loading gets 60 s, as in the demo above, and then counts as failed
        const loaded = await Promise.race([(async () => {
          // the same kind of separate same-origin document as the demo's training mode, so its TensorFlow.js does not meet Marcelle's. It gets a
          // document of its own and is waited for, because some engines replace an iframe's first blank document after the script is added.
          runtime = document.createElement('iframe'); runtime.hidden = true; runtime.title = 'Detector runtime';
          await new Promise(resolve => { runtime.onload = resolve; runtime.srcdoc = '<!doctype html><title>Detector runtime</title>'; document.body.append(runtime); });
          const host = runtime.contentDocument;
          await new Promise((resolve, reject) => {
            const lib = host.createElement('script'); lib.src = root + '/face-api.min.js';
            lib.integrity = 'sha384-gzn2n++arkvyhdNLmUf1s6F5NZ8iAbZ7FhIt+Zw7Jlf1n/vNTmZ3+cYr7S4ogyco'; lib.onload = resolve; lib.onerror = reject; host.head.append(lib);
          });
          const api = host.defaultView.faceapi;
          await api.tf.setBackend('cpu');
          await Promise.all([api.nets.tinyFaceDetector, api.nets.faceLandmark68TinyNet, api.nets.faceExpressionNet].map(n => n.loadFromUri(root)));
          return { api, host };
        })(), new Promise((resolve, reject) => setTimeout(() => reject(new Error('the detector took more than 60 s to load')), 60000))]);
        const { api, host } = loaded;
        readState = 'reading'; realStatus.textContent = 'Reading the photographs\u2026'; realRefresh();
        const frame = host.createElement('canvas'), fctx = frame.getContext('2d', { willReadFrequently: true });
        // one photograph on its own: if it fails, only its card says so and the other seven are still read
        const readOne = async card => {
          try {
            const img = card.querySelector('img'); await img.decode();
            frame.width = img.naturalWidth; frame.height = img.naturalHeight; fctx.drawImage(img, 0, 0);
            let best = null;
            for (const size of [320, 512]) {   // the demo's two sizes, in its order
              await tick();
              const all = await api.detectAllFaces(frame, new api.TinyFaceDetectorOptions({ inputSize: size })).withFaceLandmarks(true).withFaceExpressions();
              if (all.length) { best = all.sort((a, b) => b.detection.score - a.detection.score)[0]; break; }
            }
            return best ? { found: true, ex: Object.fromEntries(Object.entries(best.expressions)), box: [best.detection.box.x / frame.width, best.detection.box.y / frame.height, best.detection.box.width / frame.width, best.detection.box.height / frame.height] } : { found: false };
          } catch (e) { return { found: false, unread: true }; }
        };
        for (let i = 0; i < realCards.length; i++) { readings[i] = await readOne(realCards[i]); showCard(i); realRefresh(); }
        readState = 'done'; realStatus.textContent = ''; realRefresh();
      } catch (e) {
        readState = 'failed'; realStatus.textContent = 'The detector could not load in this browser, so these photographs are shown without a reading.'; realRefresh();
      } finally {
        if (runtime) runtime.remove();   // the readings are plain numbers by now: the detector's memory can go
      }
    }
    if (haveReal) {
      if (typeof IntersectionObserver === 'function') new IntersectionObserver((es, ob) => { if (es.some(e => e.isIntersecting)) { ob.disconnect(); readPhotos(); } }, { threshold: 0.1 }).observe(realBlock);
      else readPhotos();
    }

    // ---- the table of all three settings, from the same numbers
    C.SETTINGS.forEach(s => {
      const t = C.tally(LV, s.line), tr = body.insertRow();
      [s.name, C.pct(s.line), t.caught + ' of ' + t.smiles, String(t.missed), t.wrong + ' of ' + t.others].forEach((v, j) => {
        const c = j === 0 ? document.createElement('th') : document.createElement('td');
        c.textContent = v; if (j === 0) c.scope = 'row'; tr.appendChild(c);
      });
    });
    const low = C.tally(LV, C.SETTINGS[0].line), high = C.tally(LV, C.SETTINGS[2].line);
    tradeEl.textContent = 'At ' + C.SETTINGS[0].name + ' it caught ' + low.caught + ' of ' + low.smiles + ' smiles and made ' + low.wrong + ' wrong ' + (low.wrong === 1 ? 'shot' : 'shots') + '. At ' + C.SETTINGS[2].name + ' it made ' + high.wrong + ' wrong ' + (high.wrong === 1 ? 'shot' : 'shots') + ' and caught ' + high.caught + ' of ' + high.smiles + '. The setting decides which kind of mistake you get.';

    // ---- the person: pick a setting (the camera runs through the faces again), or point it at one face
    picks.forEach((b, k) => b.addEventListener('click', () => choose(k)));
    cards.forEach((c, i) => c.addEventListener('click', () => {
      epoch++; const token = epoch;
      if (motion.matches) { sel = i; shown = LV[i]; if (!results[i]) record(i); status = results[i].shot ? 'SHOT' : 'NO SHOT'; cards.forEach((d, k) => d.setAttribute('aria-pressed', String(k === i))); explain(i); draw(); return; }
      look(i, token, 380).catch(e => { if (!(e instanceof Cancel)) throw e; });
    }));
    readColors(); drawThumbs(); size();
    new MutationObserver(() => { readColors(); drawThumbs(); draw(); }).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme', 'class'] });
    if (typeof ResizeObserver === 'function') new ResizeObserver(() => { draw(); }).observe(wrap);
    const begin = () => { if (started) return; started = true; choose(1, true); };
    choose(1, false);   // a first picture before it scrolls into view: the Normal setting, nothing taken yet
    if (typeof IntersectionObserver === 'function') new IntersectionObserver(es => { visible = es.some(e => e.isIntersecting); if (visible) begin(); }, { threshold: 0.3 }).observe($('.cam-board'));
    else { visible = true; begin(); }
    window.__imlCamera = { state: () => ({ setting, sel, shown, status, results: results.map(r => r && r.kind), levels: LV.slice(), verdict: verdictEl.textContent, why: whyEl.textContent, epoch, real: readings.map(r => r && r.found ? { top: Object.entries(r.ex).sort((a, b) => b[1] - a[1])[0][0], happy: r.ex.happy } : null), realState: readState, realSum: haveReal ? realSum.textContent : '', realTags: haveReal ? realCards.map(c => c.querySelector('.cam-tag').textContent) : [] }), choose, look: i => { epoch++; return look(i, epoch, 1); } };
  }
}));
