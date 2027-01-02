/* A small classifier for the "teach it with dots" part of the EmoPlay page.
   It has the same shape as EmoPlay's: two hidden layers of 64 and 32 units, batches of 8.
   Each example is a point (x, y) with a label. Where EmoPlay turns a picture into a long list of numbers
   with MobileNet, here the "picture" is just two numbers, so the whole loop fits on a screen.
   Plain functions with no page code, so the same file runs in the browser and under Node for the tests. */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.ImlModel = api;
})(typeof self !== 'undefined' ? self : this, function () {
  const BATCH = 8;
  const LAYERS = [64, 32];

  // A small seeded random generator, so a demo run and a test run are the same run.
  function rng(seed) {
    let s = (seed >>> 0) || 1;
    return function () { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
  }
  function gauss(r) { return Math.sqrt(-2 * Math.log(r() || 1e-9)) * Math.cos(2 * Math.PI * r()); }

  function createModel(labelCount, options) {
    options = options || {};
    const dims = [options.inputs || 2].concat(options.layers || LAYERS, [labelCount]);
    const random = rng(options.seed || 7);
    const model = { dims, labelCount, random, step: 0, active: new Array(labelCount).fill(true), W: [], b: [], mW: [], vW: [], mb: [], vb: [] };
    for (let l = 0; l < dims.length - 1; l++) {
      const nin = dims[l], nout = dims[l + 1];
      const scale = (l === 0 ? 2.2 : 1) * Math.sqrt(1 / nin);
      const w = new Float64Array(nin * nout);
      for (let i = 0; i < w.length; i++) w[i] = gauss(random) * scale;
      model.W.push(w); model.b.push(new Float64Array(nout));
      model.mW.push(new Float64Array(w.length)); model.vW.push(new Float64Array(w.length));
      model.mb.push(new Float64Array(nout)); model.vb.push(new Float64Array(nout));
    }
    return model;
  }

  // x and y are in 0..1 on the canvas; the network sees them as -1..1.
  function forward(model, x, y) {
    // Photos use a vector of detector scores. The playground keeps its two coordinates.
    const acts = [Array.isArray(x) ? x.map(v => 2 * v - 1) : [2 * x - 1, 2 * y - 1]];
    const last = model.dims.length - 2;
    for (let l = 0; l <= last; l++) {
      const nin = model.dims[l], nout = model.dims[l + 1], w = model.W[l], b = model.b[l], a = acts[l], out = new Array(nout);
      for (let j = 0; j < nout; j++) {
        let s = b[j];
        for (let i = 0; i < nin; i++) s += w[j * nin + i] * a[i];
        out[j] = l === last ? s : Math.tanh(s);
      }
      acts.push(out);
    }
    // Labels that had no examples when the model was last trained are switched off.
    const logits = acts[acts.length - 1];
    let max = -Infinity;
    for (let k = 0; k < logits.length; k++) if (model.active[k] && logits[k] > max) max = logits[k];
    const probs = new Array(logits.length);
    let sum = 0;
    for (let k = 0; k < logits.length; k++) { probs[k] = model.active[k] ? Math.exp(logits[k] - max) : 0; sum += probs[k]; }
    for (let k = 0; k < probs.length; k++) probs[k] /= sum;
    acts[acts.length - 1] = probs;
    return acts;
  }

  function predict(model, x, y) {
    const acts = forward(model, x, y);
    return acts[acts.length - 1];
  }

  // Training needs at least two labels, each with at least one example (EmoPlay asks for the same).
  function canTrain(examples) {
    return new Set(examples.map(e => e.label)).size >= 2;
  }

  function evaluate(model, examples) {
    let loss = 0, hits = 0;
    for (const e of examples) {
      const p = predict(model, e.features || e.x, e.y);
      loss -= Math.log(Math.max(p[e.label], 1e-9));
      let best = 0;
      for (let k = 1; k < p.length; k++) if (p[k] > p[best]) best = k;
      if (best === e.label) hits++;
    }
    return { loss: loss / examples.length, accuracy: hits / examples.length };
  }

  // One round (what Keras and Marcelle call an epoch): every example is seen once, in batches of 8.
  // Adam keeps its running averages inside the model, so pressing Train again carries on from where it stopped.
  function trainRound(model, examples, options) {
    options = options || {};
    const lr = options.lr || 0.0015, batch = options.batch || BATCH;
    if (!canTrain(examples)) throw new Error('Add examples for at least two labels.');
    for (let k = 0; k < model.labelCount; k++) model.active[k] = examples.some(e => e.label === k);
    const order = examples.map((_, i) => i);
    for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(model.random() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
    const layers = model.dims.length - 1;
    for (let at = 0; at < order.length; at += batch) {
      const group = order.slice(at, at + batch);
      const gW = model.W.map(w => new Float64Array(w.length)), gb = model.b.map(b => new Float64Array(b.length));
      for (const index of group) {
        const e = examples[index], acts = forward(model, e.features || e.x, e.y);
        let delta = acts[layers].slice();
        delta[e.label] -= 1;
        for (let l = layers - 1; l >= 0; l--) {
          const nin = model.dims[l], nout = model.dims[l + 1], a = acts[l], w = model.W[l];
          const next = new Array(nin).fill(0);
          for (let j = 0; j < nout; j++) {
            gb[l][j] += delta[j];
            for (let i = 0; i < nin; i++) { gW[l][j * nin + i] += delta[j] * a[i]; next[i] += w[j * nin + i] * delta[j]; }
          }
          if (l > 0) for (let i = 0; i < nin; i++) next[i] *= 1 - a[i] * a[i];
          delta = next;
        }
      }
      model.step++;
      const b1 = 0.9, b2 = 0.999, c1 = 1 - Math.pow(b1, model.step), c2 = 1 - Math.pow(b2, model.step), n = group.length;
      for (let l = 0; l < layers; l++) {
        for (const [p, g, m, v] of [[model.W[l], gW[l], model.mW[l], model.vW[l]], [model.b[l], gb[l], model.mb[l], model.vb[l]]]) {
          for (let i = 0; i < p.length; i++) {
            const grad = g[i] / n;
            m[i] = b1 * m[i] + (1 - b1) * grad; v[i] = b2 * v[i] + (1 - b2) * grad * grad;
            p[i] -= lr * (m[i] / c1) / (Math.sqrt(v[i] / c2) + 1e-8);
          }
        }
      }
    }
    return evaluate(model, examples);
  }

  return { createModel, predict, trainRound, evaluate, canTrain, BATCH, LAYERS, rng };
});

;
/* A drawn face for the "teach it with faces" part of the EmoPlay page.
   A real face reaches EmoPlay as a long list of numbers (MobileNet). Here a face is only two:
     s  how much the mouth curves, -1 (frown) to +1 (smile)
     w  how wide the eyes and mouth are open, 0 (calm) to 1 (wide)
   The grid on the page is the space of those two numbers, so every spot on it is a face, and the model reads the same two numbers.
   geometry() is plain arithmetic in units of the face's radius (canvas y points down); draw() spends it on a canvas.
   No page code, so the same file runs in the browser and under Node for the tests. */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.ImlFace = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const lerp = (a, b, t) => a + (b - a) * t;
  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

  // a spot on the grid (x, y in 0..1, y down) is a face: right is a smile, up is wider open
  function fromGrid(x, y) { return { s: clamp(x, 0, 1) * 2 - 1, w: 1 - clamp(y, 0, 1) }; }

  function geometry(s, w) {
    s = clamp(s, -1, 1); w = clamp(w, 0, 1);
    const smile = Math.max(s, 0), frown = Math.max(-s, 0);
    // eyes narrow a little in a smile and open wide in surprise
    const ry = lerp(0.075, 0.2, w) * (1 - 0.35 * smile);
    const eye = { x: 0.36, y: -0.2, rx: 0.1, ry, pupil: 0.055 };
    // brows rise and arch with surprise; in a frown the inner ends drop
    const by = eye.y - ry - lerp(0.1, 0.26, w);
    const brow = { ox: 0.56, oy: by, ix: 0.16, iy: by + 0.1 * frown, cy: by + 0.05 * frown - 0.05 - 0.07 * w };
    // the mouth is a curve between two corners; surprise narrows it and opens it into an O
    const k = 1 - 0.5 * w, base = 0.4;
    const hw = lerp(0.4, 0.17, w) * (1 + 0.2 * smile);
    const cornerY = base - 0.16 * s * k, ctrlY = base + 0.5 * s * k;
    const mouth = { hw, cornerY, ctrlY, h: lerp(0, 0.32, w), sag: 0.5 * (ctrlY - cornerY) };
    return { s, w, eye, brow, mouth };
  }

  /* draw one face centred at (cx, cy) with radius r (pixels)
     style: ink (line colour), fill (face colour), lw (line width; defaults to a share of r), pupils (draw eye whites, for big faces) */
  function draw(ctx, cx, cy, r, s, w, style) {
    const g = geometry(s, w), st = style || {}, ink = st.ink || '#1a1a18';
    const lw = st.lw || Math.max(1.25, r * 0.085);
    const X = u => cx + u * r, Y = u => cy + u * r;
    ctx.save();
    ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.strokeStyle = ink; ctx.lineWidth = lw;
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2);
    if (st.fill) { ctx.fillStyle = st.fill; ctx.fill(); }
    ctx.stroke();
    // eyes
    for (const side of [-1, 1]) {
      const ex = X(side * g.eye.x), ey = Y(g.eye.y);
      ctx.beginPath(); ctx.ellipse(ex, ey, g.eye.rx * r, g.eye.ry * r, 0, 0, Math.PI * 2);
      if (st.pupils) { ctx.fillStyle = st.paper || '#fff'; ctx.fill(); ctx.stroke(); ctx.beginPath(); ctx.arc(ex, ey, g.eye.pupil * r, 0, Math.PI * 2); }
      ctx.fillStyle = ink; ctx.fill();
      // brow
      ctx.beginPath(); ctx.moveTo(X(side * g.brow.ox), Y(g.brow.oy)); ctx.quadraticCurveTo(X(side * (g.brow.ox + g.brow.ix) / 2), Y(g.brow.cy), X(side * g.brow.ix), Y(g.brow.iy)); ctx.stroke();
    }
    // mouth
    const m = g.mouth, open = m.h > 0.01, xc = m.hw * (0.34 + 0.5 * g.w);
    const q = (y0, yq) => y0 + (2 / 3) * (yq - y0);        // quadratic control turned into the matching cubic's control height
    ctx.beginPath(); ctx.moveTo(X(-m.hw), Y(m.cornerY));
    // the lips part about the middle of the curve: the top one moves up by half the opening, the bottom one down by half
    const up = open ? m.ctrlY - m.h : m.ctrlY;
    ctx.bezierCurveTo(X(-xc), Y(q(m.cornerY, up)), X(xc), Y(q(m.cornerY, up)), X(m.hw), Y(m.cornerY));
    if (open) {
      ctx.bezierCurveTo(X(xc), Y(q(m.cornerY, m.ctrlY + m.h)), X(-xc), Y(q(m.cornerY, m.ctrlY + m.h)), X(-m.hw), Y(m.cornerY));
      ctx.closePath(); ctx.globalAlpha = clamp((m.h - 0.05) / 0.12, 0, 0.85); ctx.fillStyle = ink; ctx.fill(); ctx.globalAlpha = 1;   // the lips part smoothly: a thin lens first, a dark O when wide
    }
    ctx.stroke();
    ctx.restore();
  }

  return { fromGrid, geometry, draw };
});

;
// Label and prediction have separate colours. A matching name and a check mark
// keep the same information available in the portfolio's black-and-white mode.
window.ImlPhotos = (() => {
  // Use the same face drawing as the Smile Shutter on the case page.
  const poses = new Map([
    ['smile', [1, .25]], ['happy', [1, .25]], ['neutral', [0, 0]],
    ['surprise', [0, 1]], ['surprised', [0, 1]], ['angry', [-1, .08]], ['anger', [-1, .08]],
    ['sad', [-.8, 0]], ['fearful', [-.65, .92]], ['disgusted', [-.9, .44]]
  ]);
  function badge(node, name) {
    const key = name.trim().toLowerCase();
    tag(node, key);
    let canvas = node.querySelector('.iml-badge');
    if (!poses.has(key) || !window.ImlFace) { canvas?.remove(); return; }
    if (canvas?.dataset.face === key) return;
    if (!canvas) {
      canvas = document.createElement('canvas');
      canvas.width = canvas.height = 96;
      canvas.className = 'iml-badge';
      canvas.setAttribute('aria-hidden', 'true');
      node.append(canvas);
    }
    canvas.dataset.face = key;
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, 96, 96);
    ImlFace.draw(ctx, 48, 48, 45, ...poses.get(key), { ink: '#151515', pupils: true, lw: 5 });
  }
  function tile() {
    const card = document.createElement('div');
    card.className = 'iml-tile';
    const image = new Image(), label = document.createElement('span'), result = document.createElement('div');
    image.alt = '';
    label.className = 'iml-given';
    result.className = 'iml-guess';
    result.hidden = true;
    card.append(image, label, result);
    return card;
  }
  function tag(node, name) {
    node.dataset.expression = name.trim().toLowerCase();
  }
  function assign(card, name) {
    const label = card.querySelector('.iml-given');
    label.textContent = name;
    tag(label, name);
    badge(card, name);
  }
  function predict(card, name, score) {
    const result = card.querySelector('.iml-guess');
    result.hidden = !name;
    if (!name) return;
    const given = card.querySelector('.iml-given').textContent;
    const match = !given ? '' : given === name ? '✓' : '×';
    tag(result, name);
    const meter = document.createElement('span');
    meter.textContent = match + ' ' + Math.round(score * 100) + '%';
    result.replaceChildren(name, meter);
    result.style.setProperty('--strength', score * 100 + '%');
  }
  return { tile, tag, badge, assign, predict };
})();

;
// The homepage trains a small classifier on saved photo features. Only the
// examples in the training strip are ever passed to trainRound.
(function () {
  'use strict';
  const STEPS = [
    { name: 'Give examples', theory: 'People should be able to produce their data to teach the system', cite: 'Caramiaux 2023, p. 55', ours: 'Start with two expressions. Each photo supplies seven detector scores and one label for training.' },
    { name: 'Train', theory: 'the model gets updated immediately in response to user input', cite: 'Amershi and others 2014', ours: 'A round uses every training photo once. Lower loss means the scores fit those labels better. Watch how many new photos match.' },
    { name: 'Read the predictions', theory: 'People should receive immediate feedback about the model\u2019s predictions and uncertainty', cite: 'Caramiaux 2023, p. 55', ours: 'Compare the detector and the model. What happens when the detector’s top label has no training examples?' },
    { name: 'Adjust the input', theory: 'interactively examine the impact of their actions and adapt subsequent inputs to obtain desired behaviors', cite: 'Amershi and others 2014', ours: 'Find the expression with the most misses. Add a different example and check the same photos again.' }
  ];

  const inputs = ['neutral', 'happy', 'sad', 'angry', 'fearful', 'disgusted', 'surprised'];
  const labels = ['Happy', 'Neutral', 'Surprised', 'Angry', 'Sad', 'Fearful', 'Disgusted'];
  const positions = [[.74,.82], [.50,.50], [.74,.18], [.26,.18], [.26,.82], [.85,.50], [.15,.50]];
  const distance2 = (x, y, [px, py]) => (x - px) ** 2 + ((y - py) * .75) ** 2;
  const src = row => '/home/data/emoplay/' + row.id + '.jpg';
  const features = row => inputs.map(key => row.reading.ex[key]);
  const best = scores => scores.indexOf(Math.max(...scores));
  const percent = n => Math.round(n * 100) + '%';
  const rounds = 20;

  function lesson(rows, M) {
    const byId = id => rows.find(row => row.id === id);
    const one = [0, 27, 'new-p373', 40].map(byId);
    const anchors = one.concat([41, 43, 'new-10'].map(byId));
    const sets = {
      initial: one.slice(0, 3),
      one,
      skew: one.concat(['new-1', 'new-8', 'new-6', 'new-0'].map(byId)),
      even: one.concat(['new-1', 'new-4', 'new-16', 'new-7'].map(byId))
    };
    const challenge = byId(39);
    const labelOf = row => labels.findIndex(name => name.toLowerCase() === row.label);
    // Lock the comparison across every preset, including other photos of a training subject.
    const people = new Set([...Object.values(sets).flat(), ...anchors].map(row => row.who));
    const check = rows.filter(row => !people.has(row.who) && row.reading.found && labelOf(row) >= 0 && labelOf(row) < one.length);
    const tests = ['new-2', 'new-12', 37].map(byId);
    // Include the three expressions outside the fixed four-label benchmark
    // on the first pass, before the second look at the challenge photo.
    const extras = anchors.slice(one.length);
    const remaining = rows.filter(row => row !== challenge && !one.includes(row) && !tests.includes(row));

    // At a pin, use its exact detector scores. Elsewhere weight nearby photos
    // more strongly. Blends are only for probing, never training or scoring.
    const vectors = anchors.map(features);
    function blend(x, y) {
      const sums = inputs.map(() => 0);
      let total = 0;
      for (let i = 0; i < positions.length; i++) {
        const d = distance2(x, y, positions[i]);
        if (!d) return vectors[i];
        const weight = 1 / (d * d);
        total += weight;
        for (let j = 0; j < inputs.length; j++) sums[j] += weight * vectors[i][j];
      }
      return sums.map(v => v / total);
    }
    function run(key) {
      const model = M.createModel(labels.length, { inputs: inputs.length });
      const group = Array.isArray(key) ? key : sets[key];
      const data = group.map(row => ({ features: features(row), label: labelOf(row) }));
      const scores = row => row.reading.found ? M.predict(model, features(row)) : null;
      const losses = [];
      function train(n) {
        let info;
        for (let r = 0; r < n; r++) {
          info = M.trainRound(model, data);
          losses.push(info.loss);
        }
        const groups = one.map(() => ({ hits: 0, total: 0 }));
        let hits = 0;
        for (const row of check) {
          const index = labelOf(row);
          groups[index].total++;
          if (best(scores(row)) === index) { hits++; groups[index].hits++; }
        }
        return { fit: Math.round(info.accuracy * data.length), size: data.length, loss: info.loss,
          hits, total: check.length, groups, losses: losses.slice() };
      }
      return { train, scores, at: (x, y) => M.predict(model, blend(x, y)) };
    }
    return { sets, anchors, positions, extras, check, challenge, tests, remaining, run };
  }

  if (typeof module === 'object' && module.exports) {
    module.exports = lesson;
    return;
  }
  const root = document.getElementById('iml-home');
  if (!root || !window.ImlModel) return;
  const M = window.ImlModel;
  const $ = selector => root.querySelector(selector);
  const tabs = [...root.querySelectorAll('.ih-tab')];
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const still = Number(new URLSearchParams(location.search).get('imlstill'));

  function start(rows) {
    const { sets, anchors, extras, check, challenge, tests, remaining, run } = lesson(rows, M);
    const training = sets.one;
    const photos = window.ImlPhotos;
    const viewButtons = [...root.querySelectorAll('[data-layout]')];
    let layout = 'auto', learning = [], sample = [], hasScores = false;
    function tiles(selector, n) {
      return Array.from({ length: n }, () => {
        const card = photos.tile();
        $(selector).append(card);
        return card;
      });
    }
    const slots = tiles('.ih-examples', sets.even.length + anchors.length - training.length);
    const testSlots = tiles('.ih-tests', 4);
    for (const row of rows) {
      const item = document.createElement('li'), link = document.createElement('a');
      link.href = row.page;
      link.textContent = row.who + ' · ' + row.licence;
      item.append(link, ' · ' + row.author);
      $('details ol').append(item);
    }

    const photo = $('.ih-photo img'), box = $('.ih-photo span');
    let current;
    function frame() {
      box.hidden = true;
      photo.style.visibility = photo.complete ? '' : 'hidden';
      if (!photo.complete) return;
      if (!current?.reading.found || !photo.naturalWidth) return;
      // Account for the letterbox around a landscape photo in the portrait slot.
      const scale = Math.min(photo.width / photo.naturalWidth, photo.height / photo.naturalHeight);
      const w = photo.naturalWidth * scale, h = photo.naturalHeight * scale;
      const [x,y,bw,bh] = current.reading.box;
      Object.assign(box.style, {
        left: ((photo.width - w) / 2 + x * w) + 'px', top: ((photo.height - h) / 2 + y * h) + 'px',
        width: bw * w + 'px', height: bh * h + 'px'
      });
      box.hidden = false;
    }
    photo.onload = frame;
    new ResizeObserver(frame).observe(photo);
    function show(row, role, caption, story) {
      if (current !== row) {
        current = row;
        box.hidden = true;
        photo.alt = row.who;
        photo.src = src(row);
      }
      $('.ih-report .ih-lbl').textContent = role;
      $('.ih-verdict').textContent = row.who;
      $('.ih-sub').textContent = caption;
      photos.badge($('.ih-sub'), row.label || '');
      $('.ih-story').textContent = story;
    }

    let model, before, cycle = 0;
    let custom = false, testPhoto = challenge, pool = anchors;
    let mix = 'one', duration = rounds, comparing = false;
    const mixButtons = [...root.querySelectorAll('[data-set]')];
    const roundButtons = [...root.querySelectorAll('[data-rounds]')];
    function metrics(info) {
      hasScores = !!info;
      mapDirty = true;
      $('.ih-fit').textContent = info ? info.fit + ' / ' + info.size : '—';
      $('.ih-test').textContent = (info ? info.hits : '—') + ' / ' + check.length;
      $('.ih-loss').textContent = info ? info.loss.toFixed(2) : '—';
      const losses = info?.losses || [];
      const initial = losses[0] || 1;
      $('.ih-curve').setAttribute('points', losses.map((loss, i) =>
        (i * 60 / Math.max(1, losses.length - 1)) + ',' + (20 - 18 * loss / initial)).join(' '));
    }
    function setExamples(n, active, group = training) {
      learning = group.slice(0, n);
      $('.ih-count').textContent = n + (n === 1 ? ' example' : ' examples');
      $('.ih-examples').classList.toggle('double', n > 4);
      slots.forEach((slot, i) => {
        slot.hidden = i >= Math.max(n, 4);
        slot.toggleAttribute('data-added', i < n);
        slot.toggleAttribute('data-current', i === active);
      });
    }
    function drawTile(card, row, withScores) {
      const img = card.firstChild;
      if (!row) {
        photos.assign(card, '+');
        photos.predict(card);
        return;
      }
      if (img.getAttribute('src') !== src(row)) {
        img.alt = row.who;
        img.onload = () => { img.style.visibility = ''; };
        img.src = src(row);
        img.style.visibility = img.complete ? '' : 'hidden';
        const [x,y,w,h] = row.reading.box || [0,0,1,1];
        img.style.objectPosition = percent(x + w / 2) + ' ' + percent(y + h / 2);
      }
      const given = row.label || '';
      photos.assign(card, given.charAt(0).toUpperCase() + given.slice(1));
      const values = withScores && model.scores(row);
      if (values) photos.predict(card, labels[best(values)], Math.max(...values));
      else photos.predict(card);
      if (withScores && !values) {
        const result = card.querySelector('.iml-guess');
        result.hidden = false;
        result.textContent = 'No face';
        photos.tag(result, '');
        result.style.setProperty('--strength', '0%');
      }
    }
    const field = $('.ih-field'), plot = $('.ih-field > canvas'), probe = $('.ih-probe');
    const ctx = plot.getContext('2d');
    const pixels = ctx.createImageData(plot.width, plot.height);
    let mapDirty = true, point;
    const pins = labels.map((name, i) => {
      const pin = document.createElement('button');
      pin.type = 'button';
      pin.className = 'ih-pin';
      pin.style.left = percent(positions[i][0]);
      pin.style.top = percent(positions[i][1]);
      pin.innerHTML = '<span class="ih-disc"><span><img alt=""></span><b></b></span><span class="ih-name"></span>';
      photos.badge(pin.querySelector('.ih-disc'), name);
      photos.tag(pin, name);
      pin.onclick = () => toggleExample(i);
      $('.ih-pins').append(pin);
      return pin;
    });
    // The same palette as the prediction bars. Sample the classifier at grid
    // resolution, then let the browser interpolate between adjacent cells.
    function paintMap() {
      if (!mapDirty) return;
      mapDirty = false;
      if (!hasScores) { ctx.clearRect(0, 0, plot.width, plot.height); return; }
      const colors = pins.map(pin => {
        const hex = getComputedStyle(pin).getPropertyValue('--expression').trim();
        return hex.slice(1).match(/../g).map(pair => parseInt(pair, 16));
      });
      let offset = 0;
      for (let y = 0; y < plot.height; y++) {
        for (let x = 0; x < plot.width; x++) {
          const scores = model.at(x / (plot.width - 1), y / (plot.height - 1));
          const top = best(scores);
          let second = 0;
          for (let j = 0; j < scores.length; j++) if (j !== top) second = Math.max(second, scores[j]);
          pixels.data.set(colors[top], offset);
          pixels.data[offset + 3] = 55 + 164 * (scores[top] - second);
          offset += 4;
        }
      }
      ctx.putImageData(pixels, 0, 0);
    }
    function inspect(x, y) {
      if (!hasScores) return;
      point = [Math.max(0, Math.min(1, x)), Math.max(0, Math.min(1, y))];
      const scores = model.at(...point), top = best(scores);
      probe.hidden = false;
      probe.style.left = percent(point[0]);
      probe.style.top = percent(point[1]);
      $('.ih-guide').textContent = 'At this point · ' + labels[top] + ' ' + percent(scores[top]) + ' · Tap a face to retrain.';
    }
    plot.onclick = event => {
      const x = event.offsetX / plot.clientWidth, y = event.offsetY / plot.clientHeight;
      if (!hasScores) {
        const distances = positions.map(pos => distance2(x, y, pos));
        toggleExample(distances.indexOf(Math.min(...distances)));
        return;
      }
      paused = true;
      schedule();
      inspect(x, y);
    };
    plot.onkeydown = event => {
      const delta = {ArrowLeft: [-1,0], ArrowRight: [1,0], ArrowUp: [0,-1], ArrowDown: [0,1]}[event.key];
      if (!delta || !hasScores) return;
      event.preventDefault();
      paused = true;
      schedule();
      const [x, y] = point || [.5, .5];
      inspect(x + delta[0] * .05, y + delta[1] * .05);
    };
    const choices = [...tests, challenge, ...extras].map((row, i) => {
      const button = document.createElement('button');
      button.type = 'button';
      const text = document.createElement('span');
      text.textContent = labels[i];
      photos.badge(button, row.label);
      button.append(text);
      button.title = labels[i] + ' · ' + row.who;
      button.setAttribute('aria-label', 'Read ' + button.title);
      button.onclick = () => {
        testPhoto = row;
        trySet(3);
      };
      $('.ih-choices').append(button);
      return { button, row };
    });
    function drawMap(step) {
      paintMap();
      point = null;
      probe.hidden = true;
      plot.tabIndex = hasScores ? 0 : -1;
      field.classList.toggle('trained', hasScores);
      pins.forEach((pin, i) => {
        const row = anchors[i], included = learning.includes(row);
        const total = learning.filter(r => r.label === row.label).length;
        const img = pin.querySelector('img');
        if (included && !img.hasAttribute('src')) {
          img.src = src(row);
          const [x, y, w, h] = row.reading.box;
          img.style.width = percent(.7 / w);
          img.style.transform = 'translate(-' + percent(x + w / 2) + ', -' + percent(y + h / 2) + ')';
        }
        img.hidden = !included;
        pin.setAttribute('aria-pressed', included);
        pin.setAttribute('aria-label', (included ? 'Remove ' : 'Add ') + row.who + ' · ' + labels[i]);
        pin.toggleAttribute('data-current', current === row);
        pin.querySelector('b').textContent = included ? '−' : '+';
        pin.querySelector('.ih-name').textContent = labels[i] + (total > 1 ? ' × ' + total : '');
      });
      $('.ih-guide').textContent = hasScores ?
        'Tap a face to retrain. Tap a color to test a point.' :
        'Tap the map to add or remove a face. Choose at least two, then press Train.';
      $('.ih-choices').hidden = !hasScores || step < 3;
      for (const {button, row} of choices) button.setAttribute('aria-pressed', current === row);
    }
    function drawView() {
      const step = frames[index].step;
      const grid = layout === 'grid' || (layout === 'auto' && comparing);
      const map = !grid && layout !== 'single';
      root.classList.toggle('ih-mapped', map);
      $('.ih-map').hidden = !map;
      $('.ih-examples').hidden = map && learning.every(row => anchors.includes(row));
      $('.ih-choices').hidden = true;
      if (map) drawMap(step);
      root.classList.toggle('ih-grid', grid);
      $('.ih-reader').hidden = grid || !learning.length;
      $('.ih-group').hidden = !grid;
      viewButtons.forEach(b => b.setAttribute('aria-pressed', b.dataset.layout === layout));
      slots.forEach((card, i) => {
        if (!card.hidden && !$('.ih-examples').hidden) drawTile(card, learning[i], grid && hasScores);
      });
      if (!grid) { frame(); return; }
      // During comparisons the extra examples can include photos from other passes.
      // Always show the same four held-out people beside those presets.
      let shown = [...tests, challenge];
      if (step === 3 && !custom) {
        shown = sample.length <= 4 ? sample : [...(extras.includes(current) ? extras : tests), challenge];
      }
      $('.ih-sample').textContent = shown.every(row => check.includes(row)) ?
        shown.length + ' of ' + check.length + ' test photos' : 'Other photos';
      testSlots.forEach((card, i) => {
        card.hidden = i >= shown.length;
        if (card.hidden) return;
        card.toggleAttribute('data-current', shown[i] === current);
        drawTile(card, shown[i], hasScores);
      });
      $('.ih-key').textContent = hasScores ?
        'The face icon shows the label. The bar shows the prediction. ✓ Match · × Miss' :
        'The strips show the labels. Predictions appear when training starts.';
    }
    viewButtons.forEach(button => button.onclick = () => {
      layout = button.dataset.layout;
      drawView();
    });
    function train(key, n) {
      model = run(key);
      const info = model.train(n);
      metrics(info);
      return info;
    }
    function prediction(row) {
      const values = model.scores(row);
      return labels[best(values)] + ' ' + percent(Math.max(...values));
    }
    const meters = labels.map(name => {
      const line = document.createElement('div');
      line.className = 'm';
      photos.tag(line, name);
      const detector = document.createElement('span'), score = document.createElement('b');
      line.append(name, detector, score);
      $('.ih-meters').append(line);
      return {line, detector, score};
    });
    function bars(values) {
      const ex = current.reading.ex;
      const top = values ? best(values) : -1;
      meters.forEach(({line, detector, score}, i) => {
        const raw = ex?.[line.dataset.expression];
        const learned = values && learning.some(r => r.label === line.dataset.expression);
        line.classList.toggle('best', i === top);
        detector.textContent = raw == null ? '—' : percent(raw);
        detector.style.setProperty('--score', percent(raw || 0));
        score.textContent = learned ? percent(values[i]) : '—';
        score.style.setProperty('--score', learned ? percent(values[i]) : '0%');
      });
      const n = new Set(learning.map(row => row.label)).size;
      $('.ih-score-key').textContent = !current.reading.found ? 'No face detected.' :
        !values ? 'Train to see model scores.' : n === labels.length ? 'All 7 labels trained.' :
        n + ' of 7 labels trained · — Untrained';
    }

    // Only change the training mix or the number of rounds. The test group stays fixed.
    function compare(key, n) {
      mix = key;
      duration = n;
      const info = train(key, n);
      const batch = sets[key];
      setExamples(batch.length, -1, batch);
      mixButtons.forEach(b => b.setAttribute('aria-pressed', b.dataset.set === key));
      roundButtons.forEach(b => b.setAttribute('aria-pressed', Number(b.dataset.rounds) === n));
      $('.ih-line').textContent = n + ' rounds';
      $('.ih-breakdown').replaceChildren(...info.groups.map(({ hits, total }, i) => {
        const item = document.createElement('div'), score = document.createElement('b');
        score.textContent = hits + ' / ' + total;
        photos.tag(item, labels[i]);
        item.append(labels[i], score);
        return item;
      }));
      const desc = key === 'skew' ? 'Five smiles, one of each other expression.' :
        key === 'even' ? 'Two photos per expression.' : 'One photo per expression.';
      const angry = info.groups[3];
      const reference = n === 50 ? run(key).train(20) : null;
      const story = reference ?
        'At 20 rounds, ' + reference.hits + ' of ' + info.total + ' new photos matched. At 50 rounds, ' + info.hits + ' matched.' :
        desc + ' The model matched ' + angry.hits + ' of ' + angry.total + ' angry labels.';
      show(challenge, 'Same test photo', 'Label · Angry', story);
      bars(model.scores(challenge));
      $('.ih-ours').textContent = 'At 20 rounds, switch from Five smiles to Two each. Both sets have eight photos. Which expressions improve?';
    }

    // The illustrated photos rotate. Only members of the fixed group count in the score.

    function sequence() {
      const frames = [];
      const add = (step, ms, run, pictures) => frames.push({ step, ms, run, pictures });
      training.slice(0, 3).forEach((row, i) => add(1, 2000, () => {
        setExamples(i + 1, i);
        metrics(null);
        $('.ih-line').textContent = 'Training photos';
        show(row, 'Give examples', 'Label · ' + labels[i], [
          'Start with a smile. Give this photo the label “happy”.',
          'Add a second expression. This one is labelled “neutral”.',
          'A third photo teaches “surprised”. Keep the other photos for testing.'
        ][i]);
        bars(null);
      }, [row]));
      function fit(stage, n) {
        for (let r = 1; r <= rounds; r++) add(stage, r === rounds ? 1300 : 220, () => {
          if (r === 1) model = run(stage === 2 ? 'initial' : 'one');
          const info = model.train(1);
          metrics(info);
          const i = stage === 2 ? Math.floor((r - 1) * n / rounds) : n - 1;
          setExamples(n, i);
          $('.ih-line').textContent = 'Round ' + r + ' / ' + rounds;
          show(training[i], stage === 2 ? 'Training' : 'Retraining', 'Label · ' + labels[i],
            stage === 2 ? 'Can it recognise a new face? The 14 comparison photos stay out of training.' :
              'The model now knows four of seven labels. Will it change its prediction for Boris Karloff?');
          bars(model.scores(training[i]));
        }, r === 1 ? [...tests, challenge] : null);
      }
      fit(2, 3);
      const batch = cycle % (1 + Math.ceil(remaining.length / 3));
      const heldOut = batch === 0 ? [...tests, ...extras] : remaining.slice((batch - 1) * 3, batch * 3);
      sample = [...heldOut, challenge];
      for (const row of sample) add(3, row === challenge ? 4200 : 3000, () => {
        setExamples(3);
        const values = model.scores(row);
        const answer = values ? labels[best(values)] : '';
        const label = row.label ? 'Label · ' + row.label[0].toUpperCase() + row.label.slice(1) : 'No comparison label';
        $('.ih-line').textContent = check.includes(row) ? 'In the test group' : 'Outside the test group';
        let story = 'No face found. The model skips this photo.';
        if (values) {
          story = 'Prediction · ' + answer + ' ' + percent(Math.max(...values)) + '.';
          if (row === challenge) {
            before = prediction(row);
            story += ' It hasn’t learned “angry” yet.';
          } else if (row.label && !learning.some(r => r.label === row.label)) {
            story += ' There’s no “' + row.label + '” option yet.';
          } else if (row.label) {
            story += answer.toLowerCase() === row.label ? ' A match on a new photo.' : ' The suggested label differs.';
          }
        }
        show(row, 'Unseen photo', label, story);
        bars(values);
      }, [row]);
      add(4, 3400, () => {
        setExamples(4, 3);
        metrics(null);
        $('.ih-line').textContent = 'New training photo';
        show(training[3], 'Add a label', 'Label · Angry', 'Teach “angry” with a different face. Keep Boris Karloff for the test.');
        bars(null);
      }, [training[3]]);
      fit(4, 4);
      add(4, 5300, () => {
        setExamples(4);
        const values = model.scores(challenge);
        $('.ih-line').textContent = 'Same test photo';
        show(challenge, 'Test again', 'Label · Angry', 'Before · ' + before + ' → After · ' + prediction(challenge) + '. Same photo, new prediction.');
        bars(values);
      });
      for (const [key, n] of [['one', 20], ['one', 50], ['skew', 20], ['even', 20]]) {
        frames.push({ step: 4, ms: 5200, comparison: true, run: () => compare(key, n), pictures: sets[key].slice(4) });
      }
      return frames;
    }

    let frames = sequence(), index = 0, timer, visible = false;
    let paused = motion.matches || (still >= 1 && still <= 4);
    function render(action = frames[index].run) {
      const step = frames[index].step;
      const source = STEPS[step - 1];
      tabs.forEach((tab, i) => tab.setAttribute('aria-pressed', String(step === i + 1)));
      $('.ih-theory').textContent = source.theory;
      $('.ih-cite').textContent = source.cite;
      $('.ih-ours').textContent = source.ours;
      comparing = !!frames[index].comparison;
      $('.ih-compare').hidden = !comparing;
      $('.ih-experiment').textContent = comparing ? 'Replay four steps' : 'Compare training sets';
      action();
      drawView();
    }
    function schedule() {
      clearTimeout(timer);
      timer = null;
      $('.ih-status').textContent = custom ? 'your turn' : paused ? 'paused' : 'watching';
      $('.ih-play').textContent = custom ? 'Replay demo' : paused ? 'Play the demo' : 'Pause';
      if (paused || !visible || document.hidden) return;
      // Prepare only the next scene while the current one plays. A pause or manual
      // step invalidates the timer even if the image is still decoding.
      const next = frames[index + 1] || frames[0];
      const ready = Promise.all((next.pictures || []).map(row => {
        const image = new Image();
        image.fetchPriority = 'high';
        image.src = src(row);
        return image.decode().catch(() => {});
      }));
      const scheduled = setTimeout(async () => {
        await ready;
        if (timer !== scheduled) return;
        if (++index === frames.length) { cycle++; frames = sequence(); index = 0; }
        render();
        schedule();
      }, frames[index].ms);
      timer = scheduled;
    }
    // Taking over freezes the tour. Keep the same examples and test subject
    // across the four tabs until the visitor replays or chooses a preset.
    function toggleExample(i) {
      const step = frames[index].step;
      const row = anchors[i];
      if (!custom) {
        pool = comparing ? sets[mix].concat(extras) : anchors;
        testPhoto = check.includes(current) || extras.includes(current) ? current : challenge;
      }
      const previous = hasScores ? prediction(testPhoto) : '';
      const selected = new Set(learning.map(r => r.label));
      if (selected.has(row.label)) selected.delete(row.label);
      else selected.add(row.label);
      learning = pool.filter(r => selected.has(r.label));
      trySet(step === 1 ? 1 : 4, row, previous);
    }
    function trySet(target, changed, previous) {
      if (!changed && comparing) pool = sets[mix].concat(extras);
      paused = custom = true;
      const enough = new Set(learning.map(r => r.label)).size >= 2;
      if (!enough) target = 1;
      index = frames.findIndex(f => f.step === target);
      render(() => {
        const row = changed || learning[learning.length - 1];
        const selected = learning.includes(row);
        setExamples(learning.length, learning.indexOf(row), learning);
        if (target === 1) {
          metrics(null);
          $('.ih-line').textContent = enough ? 'Ready to train' : 'Choose two labels';
          const tip = enough ? 'Press Train to see how your examples divide the map.' :
            'Choose photos with at least two different labels to train.';
          if (row) {
            show(row, selected ? 'Your example' : 'Removed', 'Label · ' + row.label, tip);
            bars(null);
          }
          else $('.ih-story').textContent = tip;
          return;
        }
        if (changed || !hasScores || target === 2) train(learning, rounds);
        const focus = target === 2 ? row : testPhoto;
        const role = learning.includes(focus) ? 'Training photo' : check.includes(focus) ? 'Test photo' : 'Other photo';
        $('.ih-line').textContent = target === 2 ? '20 rounds' : check.includes(focus) ? 'In the test group' : 'Outside the test group';
        const answer = prediction(testPhoto);
        const story = previous ? 'Same photo. Before · ' + previous + ' → After · ' + answer :
          target === 2 ? 'Your model has trained for 20 rounds. Press Read it to test a photo.' :
          'Prediction · ' + answer + '. Change a training photo to test this face again.';
        show(focus, role, 'Label · ' + focus.label[0].toUpperCase() + focus.label.slice(1), story);
        bars(model.scores(focus));
      });
      schedule();
    }
    function jump(target) {
      // Rebuild only the model state required by the chosen scene.
      if (target >= 3) {
        train('initial', rounds);
        before = prediction(challenge);
      }
      index = frames.findIndex(f => f.step === target);
      if (paused && target === 4) {
        train('one', rounds);
        index = frames.findIndex(f => f.comparison) - 1;
      } else if (paused && target === 2) {
        train('initial', rounds - 1);
        index += rounds - 1;
      } else if (paused && target === 1) index += 2;
      render();
      schedule();
    }
    function experiment(key, n) {
      custom = false;
      pool = anchors;
      paused = true;
      index = frames.findIndex(f => f.comparison);
      render(() => compare(key, n));
      schedule();
    }
    mixButtons.forEach(b => b.onclick = () => experiment(b.dataset.set, duration));
    roundButtons.forEach(b => b.onclick = () => experiment(mix, Number(b.dataset.rounds)));
    function replay() {
      custom = false;
      pool = anchors;
      testPhoto = challenge;
      paused = motion.matches;
      cycle = 0;
      frames = sequence();
      jump(1);
    }
    $('.ih-experiment').onclick = () => comparing ? replay() : experiment('one', rounds);
    tabs.forEach((tab, i) => tab.onclick = () => custom ? trySet(i + 1) : jump(i + 1));
    $('.ih-play').onclick = () => {
      if (custom) { replay(); return; }
      paused = !paused;
      schedule();
    };
    $('details').ontoggle = () => {
      if ($('details').open) { paused = true; schedule(); }
    };
    motion.onchange = () => { paused = custom || motion.matches; schedule(); };
    document.addEventListener('visibilitychange', schedule);
    root.hidden = false;
    jump(still >= 1 && still <= 4 ? still : 1);
    new IntersectionObserver(entries => {
      visible = entries.some(e => e.isIntersecting);
      schedule();
    }, { threshold: 0.3 }).observe($('.ih-stage'));
  }

  async function load() {
    try {
      const response = await fetch('/home/data/emoplay/photos.json');
      if (!response.ok) throw Error(response.status);
      start(await response.json());
    } catch {
      root.textContent = 'The photo demo couldn’t load. Try the face playground below.';
      root.hidden = false;
    }
  }
  if (location.hash === '#in-emoplay') load();
  else {
    const observer = new IntersectionObserver(entries => {
      if (!entries.some(e => e.isIntersecting)) return;
      observer.disconnect();
      load();
    }, { rootMargin: '900px' });
    observer.observe(root.closest('.term'));
  }
})();

;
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

;
// The two "three ways" bands on the birds page. A ghost cursor plays each way once; a visitor who
// touches a card takes over. Logic and drawing live in dm-pieces.js; this file is the page wiring.
(function () {
  'use strict';
  const root = document.getElementById('dm-bands');
  if (!root || typeof DMPieces === 'undefined') return;   // no pieces file: the bands stay hidden and the page is as it was
  const P = DMPieces, NS = 'http://www.w3.org/2000/svg';
  const STILL = new URLSearchParams(location.search).has('still');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  let reduced = motion.matches;
  const RED = P.RED;
  const svgEl = (parent, name, attrs) => { const e = document.createElementNS(NS, name); for (const k in attrs) e.setAttribute(k, attrs[k]); parent.appendChild(e); return e; };
  const fmt = (k, v) => v.toFixed(P.RANGE[k].dp);

  // ---- the ghost cursor: one overlay per band, fixed to the window ------------------------------
  function makeOverlay() {
    const svg = svgEl(document.body, 'svg', {class: 'dm-ghost', 'aria-hidden': 'true'});
    const glyph = {
      beam: svgEl(svg, 'path', {d: 'M-4 -9 H4 M0 -9 V9 M-4 9 H4', stroke: RED, 'stroke-width': 2.2, fill: 'none', 'stroke-linecap': 'round', display: 'none'}),
      arrow: svgEl(svg, 'path', {d: 'M0 0 L0 20 L5.5 15 L9 23 L12.5 21.5 L9 14 L16 14 Z', fill: RED, stroke: '#fff', 'stroke-width': 1.6, 'stroke-linejoin': 'round', display: 'none'}),
      ring: svgEl(svg, 'g', {display: 'none'}),
      bird: svgEl(svg, 'path', {fill: RED, stroke: '#fff', 'stroke-width': 1.4, 'stroke-linejoin': 'round', display: 'none'})
    };
    svgEl(glyph.ring, 'circle', {r: 11, fill: 'none', stroke: RED, 'stroke-width': 2.4});
    svgEl(glyph.ring, 'circle', {r: 3.2, fill: RED});
    return function paint(spec) {
      for (const k in glyph) glyph[k].setAttribute('display', 'none');
      if (!spec || spec.done) return;
      const fade = P.clamp(1 - (spec.m || 0) * 3, 0, 1) * spec.alpha, g = glyph[spec.glyph];
      if (fade > 0.01) { g.setAttribute('display', 'inline'); g.setAttribute('opacity', fade); g.setAttribute('transform', `translate(${spec.x} ${spec.y})`); }
      if (spec.m > 0) {
        const pts = P.morphPoints(spec.m);
        glyph.bird.setAttribute('display', 'inline');
        glyph.bird.setAttribute('opacity', P.clamp(spec.m * 3, 0, 1));
        glyph.bird.setAttribute('d', 'M' + pts.map(p => `${(spec.x + p[0] * spec.u).toFixed(1)} ${(spec.y + p[1] * spec.u).toFixed(1)}`).join('L') + 'Z');
      }
    };
  }

  // ---- one band: a ghost plays its cards in turn, a visitor can take any card over --------------
  function createBand(section, cards, stillAt) {
    const paint = makeOverlay();
    const stack = !!section.querySelector('.dm-stack');   // one card in front at a time, the others wait behind it
    const tabs = [...section.querySelectorAll('.dm-tab')], status = section.querySelector('.dm-status');
    const turns = cards.map(c => c.turn), loop = turns.reduce((a, b) => a + b, 0);
    let paused = false, vis = false, t0 = performance.now(), curK = -1, last = performance.now();
    const band = {cards, state: () => ({paused, vis, curK, reduced})};
    // the card in front, and what its tag says
    function show(k, label) {
      cards.forEach((x, i) => { x.el.classList.toggle('on', i === k); x.tag.textContent = i === k ? label : label === 'your turn' ? 'ghost paused' : 'watching'; });
      tabs.forEach((b, i) => b.setAttribute('aria-pressed', String(i === k)));
      if (status) status.textContent = label;
    }
    const live = c => !stack || c.el.classList.contains('on');   // a card behind the front one neither steps nor draws
    function takeOver(c) {
      if (STILL) return;
      paused = true; paint(null);
      show(cards.indexOf(c), 'your turn');
      cards.forEach(x => { x.user = x === c; x.read.setAttribute('aria-live', x === c ? 'polite' : 'off'); });
    }
    band.takeOver = takeOver;
    cards.forEach(c => {
      c.el.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') takeOver(c); });
      c.el.addEventListener('pointerdown', () => takeOver(c));
      c.el.addEventListener('focusin', () => takeOver(c));
      c.el.addEventListener('pointerleave', e => {
        if (e.pointerType === 'mouse') { paused = false; t0 = performance.now(); curK = -1; cards.forEach(x => x.user = false); }
      });
    });
    function restart() { t0 = performance.now(); curK = -1; paint(null); }
    // a touch, a keyboard or a tab click has no pointerleave, so the ghost comes back after the visitor goes quiet
    let idleOwned = false, lastActivity = 0;
    const active = () => { lastActivity = performance.now(); };
    section.addEventListener('pointerdown', e => { idleOwned = e.pointerType !== 'mouse'; active(); }, true);
    tabs.forEach((b, i) => b.addEventListener('click', () => { const c = cards[i]; idleOwned = true; active(); c.reset(); takeOver(c); if (reduced) c.draw(performance.now()); }));
    for (const type of ['pointermove', 'input', 'keydown']) section.addEventListener(type, active, true);
    new IntersectionObserver(es => { for (const e of es) { vis = e.isIntersecting && !STILL; if (!STILL && !reduced) restart(); } }, {threshold: 0.2}).observe(section);
    band.play = () => { reduced = false; vis = vis || isShown(); restart(); };
    function isShown() { const r = section.getBoundingClientRect(); return r.bottom > 0 && r.top < innerHeight; }
    band.tick = now => {
      const dt = Math.min(100, now - last); last = now;
      if (!vis || reduced) return;
      if (paused && idleOwned && now - lastActivity > 15000) { paused = false; idleOwned = false; restart(); cards.forEach(x => { x.user = false; x.read.setAttribute('aria-live', 'off'); }); }
      if (!paused) {
        const t = ((now - t0) / 1000) % loop;
        let k = 0, start = 0; while (k < cards.length - 1 && t >= start + turns[k]) { start += turns[k]; k++; }
        const c = cards[k], lt = t - start;
        if (k !== curK) { curK = k; c.reset(); show(k, 'ghost playing'); }
        c.ghost(lt);
        paint(c.cursor(lt));
      }
      cards.forEach(c => { if (live(c)) c.step(dt, now); });
      cards.forEach(c => { if (live(c)) c.draw(now); });
    };
    // A frozen frame of each card, simulated forward from the start of its turn.
    band.still = () => {
      cards.forEach((c, i) => { c.reset(); c.settleTo(stillAt[i]); c.draw(performance.now()); });
      if (stack) { const front = Math.max(0, stillAt.paint); show(front, cards[front].stillTag); }
      cards.forEach(c => { c.tag.textContent = c.stillTag; });
      const place = () => { const c = cards[stillAt.paint]; paint(c ? c.cursor(stillAt[stillAt.paint]) : null); };
      requestAnimationFrame(place);
      addEventListener('scroll', place, {passive: true}); addEventListener('resize', place);
    };
    band.cards.forEach(c => { c.dirty = true; });
    if (stack) show(0, 'watching');   // a stack always has a card in front, even before the first frame
    return band;
  }

  // ---- shared helpers for the cards -------------------------------------------------------------
  function card(el, extra) {
    return Object.assign({el, tag: el.querySelector('.tag'), read: el.querySelector('.rr'), readIdle: el.querySelector('.rr').textContent, user: false}, extra);
  }
  function edge(c) { const r = c.el.getBoundingClientRect(); return {x: r.right - 24, y: r.top + 56}; }
  function inputSpot(c) { const r = c.input.getBoundingClientRect(); return {x: r.right - 16, y: r.bottom - 14}; }
  function lerpPos(a, b, p) { return {x: a.x + (b.x - a.x) * p, y: a.y + (b.y - a.y) * p}; }

  // ===== band 1: one triangle, turned three ways ===================================================
  function triangleBand() {
    const section = root.querySelector('#dm-tri');
    const els = ['A', 'B', 'C'].map(K => section.querySelector('#tri' + K));
    const TRI = P.TRI;
    const group = (svg, cls) => { const g = svgEl(svg, 'g', {}); svgEl(g, 'path', {d: TRI.path, class: cls}); return g; };
    const put = (g, a) => g.setAttribute('transform', `translate(${TRI.cx} ${TRI.cy}) rotate(${a})`);
    const cards = els.map((el, i) => {
      const K = 'ABC'[i], svg = el.querySelector('svg');
      const c = card(el, {K, svg, angle: 0, turn: P.TRI_TURN, input: el.querySelector('textarea'), slider: el.querySelector('input[type=range]'),
        out: el.querySelector('output'), pending: 0, stillTag: ['typed and sent', 'mid-slide', 'mid-drag'][i]});
      if (K === 'C') {
        svgEl(svg, 'path', {class: 'dm-arc', d: `M${TRI.cx + TRI.R} ${TRI.cy} A${TRI.R} ${TRI.R} 0 0 0 ${TRI.cx} ${TRI.cy - TRI.R}`});
        put(group(svg, 'tri-start'), 0);
        svgEl(svg, 'text', {class: 'dm-cap', x: TRI.cx, y: 238, 'text-anchor': 'middle'}).textContent = 'dotted triangle = where it started';
      } else {
        svgEl(svg, 'text', {class: 'dm-cap', x: TRI.cx, y: 28, 'text-anchor': 'middle'}).textContent =
          K === 'A' ? 'nothing happens to the triangle while you type' : 'the panel is under the picture';
      }
      c.tri = group(svg, 'tri-solid'); put(c.tri, 0);
      if (K === 'C') { c.arm = svgEl(svg, 'line', {class: 'dm-arm', x1: TRI.cx, y1: TRI.cy}); c.handle = svgEl(svg, 'circle', {class: 'dm-handle', r: 7}); }
      return c;
    });
    const [A, B, C] = cards;
    const redraw = c => { if (reduced) c.draw(performance.now()); };   // reduced motion has no loop, so a visitor's change draws itself
    cards.forEach(c => {
      c.reset = () => { c.angle = 0; c.read.textContent = c.readIdle; c.drag = false; if (c.input) c.input.value = ''; if (c.slider) { c.slider.value = 0; c.out.textContent = '0°'; } };
      c.step = () => {};
      c.draw = now => {
        put(c.tri, c.angle);
        if (c.K === 'C') {
          const h = P.handleOnArc(c.angle);
          c.handle.setAttribute('cx', h.x); c.handle.setAttribute('cy', h.y); c.arm.setAttribute('x2', h.x); c.arm.setAttribute('y2', h.y);
        }
        if (c.pending && c.user) { c.read.textContent = 'drawn ' + Math.max(0, now - c.pending).toFixed(0) + ' ms after your move'; c.pending = 0; }
      };
      c.ghost = lt => {
        c.angle = P.triAngle(c.K, lt);
        if (c.K === 'A') c.input.value = lt < P.TRI_SEND ? P.TRI_CMD.slice(0, P.triTyped(lt)) : '';
        if (c.K === 'B') { c.slider.value = -c.angle; c.out.textContent = Math.round(-c.angle) + '°'; }
      };
      c.settleTo = lt => c.ghost(lt);
      c.cursor = lt => {
        const wp = P.TRI_WAYPOINTS[c.K], s = P.triSegment(c.K, lt), T = wp[wp.length - 1].t;
        const at = w => {
          if (w.at === 'edge') return edge(c);
          if (w.at === 'input') return inputSpot(c);
          if (w.at === 'thumb') { const r = c.slider.getBoundingClientRect(); return {x: r.left + 8 + w.w / TRI.max * (r.width - 16), y: r.top + r.height / 2}; }
          const sr = c.svg.getBoundingClientRect(), u = sr.width / P.W, h = P.handleOnArc(w.a); return {x: sr.left + h.x * u, y: sr.top + h.y * u};
        };
        const pos = lerpPos(at(s.a), at(s.b), s.p);
        return {x: pos.x, y: pos.y, glyph: c.K === 'A' ? 'beam' : c.K === 'B' ? 'arrow' : 'ring', m: 0, alpha: P.sm(lt, 0, 0.5) * (1 - P.sm(lt, T, T + 0.6)), done: lt > T + 0.6, u: 1};
      };
    });
    // typed
    A.input.addEventListener('keydown', e => {
      if (e.key !== 'Enter') return;
      e.preventDefault();
      const r = P.parseTurn(A.input.value);
      if (!r.ok) { A.read.textContent = r.error; return; }
      A.angle = r.deg; A.pending = e.timeStamp; A.read.textContent = r.note || A.readIdle; A.input.value = ''; redraw(A);
    });
    // panel
    B.slider.addEventListener('input', e => { B.angle = -B.slider.valueAsNumber; B.out.textContent = B.slider.value + '°'; B.pending = e.timeStamp; redraw(B); });
    // dragged
    const pt = (c, e) => { const r = c.svg.getBoundingClientRect(); return {x: (e.clientX - r.left) * P.W / r.width, y: (e.clientY - r.top) * P.H / r.height}; };
    C.svg.addEventListener('pointerdown', e => {
      const p = pt(C, e), h = P.handleOnArc(C.angle);
      if (Math.hypot(p.x - h.x, p.y - h.y) < 26 || Math.hypot(p.x - TRI.cx, p.y - TRI.cy) < 30) {
        C.drag = true; try { C.svg.setPointerCapture(e.pointerId); } catch {} C.angle = P.angleFromPoint(p.x, p.y); C.pending = e.timeStamp; redraw(C);
      }
    });
    C.svg.addEventListener('pointermove', e => { if (C.drag) { const p = pt(C, e); C.angle = P.angleFromPoint(p.x, p.y); C.pending = e.timeStamp; redraw(C); } });
    C.svg.addEventListener('pointerup', () => { C.drag = false; });
    C.svg.addEventListener('pointercancel', () => { C.drag = false; });
    // card 3's handle has no keyboard twin here: card 2's slider turns the same triangle by the same amount
    const band = createBand(section, cards, Object.assign([4.0, 3.0, 2.6], {paint: -1}));
    return band;
  }

  // ===== band 2: the flock's three rules, set three ways, then the cursor turns into a bird ========
  function flockBand() {
    const section = root.querySelector('#dm-flock');
    const els = ['A', 'B', 'C'].map(K => section.querySelector('#flk' + K));
    const cards = els.map((el, i) => {
      const K = 'ABC'[i], sky = el.querySelector('canvas');
      const c = card(el, {K, sky, ctx: sky.getContext('2d'), sim: P.createSim(), turn: P.TIMING[K].turn, decided: false, hot: null, dragKey: null, acc: 0, dirty: true,
        input: el.querySelector('textarea'), stillTag: ['sent, forming', 'mid-slide', 'decided'][i], sliders: null, outs: null, twins: null});
      if (K === 'B') { c.sliders = {}; c.outs = {}; el.querySelectorAll('.dm-panel input').forEach(s => { c.sliders[s.dataset.k] = s; c.outs[s.dataset.k] = s.parentElement.querySelector('output'); }); }
      if (K === 'C') { c.twins = {}; el.querySelectorAll('.dm-sr input').forEach(s => { c.twins[s.dataset.k] = s; }); }
      const m = el.querySelector('.dm-meters');
      m.innerHTML = [['Alignment', 'pointing one way'], ['Separation', 'with room around them'], ['Cohesion', 'in the biggest group']]
        .map(([k, d]) => `<div class="m"><span class="k">${k}</span><b>–</b><i>${d}</i></div>`).join('');
      c.meterEls = [...m.querySelectorAll('b')];
      return c;
    });
    const [A, B, C] = cards;
    const ro = new ResizeObserver(() => cards.forEach(c => c.dirty = true));
    cards.forEach(c => ro.observe(c.sky));
    (function watchDpr() { matchMedia(`(resolution: ${devicePixelRatio}dppx)`).addEventListener('change', () => { cards.forEach(c => c.dirty = true); watchDpr(); }, {once: true}); })();
    function fit(c) {      // backing store = css px x dpr, redone on resize and on a change of dpr
      if (!c.dirty) return; c.dirty = false;
      const r = c.sky.getBoundingClientRect(), dpr = Math.min(devicePixelRatio || 1, 2);
      const w = Math.max(1, Math.round(r.width * dpr)), h = Math.max(1, Math.round(r.height * dpr));
      c.sky.width = w; c.sky.height = h; c.ctx.setTransform(w / P.W, 0, 0, h / P.H, 0, 0);
    }
    const showWeights = c => {
      const w = c.sim.weights;
      if (c.sliders) for (const k of P.NAMES) { c.sliders[k].value = w[k]; c.outs[k].textContent = fmt(k, w[k]); }
      if (c.twins) for (const k of P.NAMES) c.twins[k].value = w[k];
    };
    const undecide = c => { c.decided = false; c.el.classList.remove('decided'); c.sim.removeGuest(); c.sky.classList.remove('bird'); };
    const decide = c => { c.decided = true; c.el.classList.add('decided'); };
    // In reduced motion nothing animates by itself: a visitor's change settles the flock in one jump.
    const settle = c => { if (!reduced) return; for (let i = 0; i < 150; i++) c.sim.advance(); updateMeters(c); c.draw(); };
    function updateMeters(c) {
      const m = c.sim.measure();
      c.meterEls[0].textContent = m.agree.toFixed(2);
      c.meterEls[1].textContent = Math.round((1 - m.crowded) * 100) + '%';
      c.meterEls[2].textContent = Math.round(m.biggest * 100) + '%';
    }
    let nextMeters = 0;
    cards.forEach(c => {
      c.reset = () => {
        c.sim.reset(); Object.assign(c.sim.weights, {alignment: 0, separation: 0, cohesion: 0}); c.sim.removeGuest();
        c.decided = false; c.dragKey = null; c.hot = null; c.acc = 0; c.el.classList.remove('decided'); c.sky.classList.remove('bird', 'grab');
        if (c.input) c.input.value = '';
        c.read.textContent = c.readIdle; showWeights(c);
      };
      c.ghost = lt => {
        const T = P.TIMING[c.K];
        Object.assign(c.sim.weights, P.ghostWeights(c.K, lt));
        if (c.K === 'A') { c.input.value = lt < T.send ? P.CMD.slice(0, P.typedChars(lt)) : ''; c.read.textContent = lt >= T.send ? 'sent. the flock is forming' : c.readIdle; }
        showWeights(c);
        if (lt >= T.morph[1] && !c.sim.guest()) c.sim.addGuest(P.SKY_SPOT[c.K].x, P.SKY_SPOT[c.K].y, 0);
      };
      c.settleTo = lt => { for (let s = 0; s < lt * 30; s++) { c.ghost(s / 30); c.sim.advance(); } c.ghost(lt); c.stillLt = lt; updateMeters(c); };
      c.cursor = lt => {
        const wp = P.WAYPOINTS[c.K], s = P.segment(c.K, lt), T = P.TIMING[c.K];
        const sr = c.sky.getBoundingClientRect(), u = sr.width / P.W;
        const at = w => {
          if (w.at === 'edge') return edge(c);
          if (w.at === 'input') return inputSpot(c);
          if (w.at === 'thumb') { const r = c.sliders[w.k].getBoundingClientRect(); return {x: r.left + 8 + w.w / P.RANGE[w.k].max * (r.width - 16), y: r.top + r.height / 2}; }
          const h = w.at === 'handle' ? P.handlePos(w.k, w.w) : P.SKY_SPOT[c.K];
          return {x: sr.left + h.x * u, y: sr.top + h.y * u};
        };
        const pos = lerpPos(at(s.a), at(s.b), s.p);
        return {x: pos.x, y: pos.y, glyph: P.GLYPH[c.K], m: P.sm(lt, T.morph[0], T.morph[1]), alpha: P.sm(lt, 0, 0.5), done: lt >= T.morph[1], u};
      };
      c.step = dt => { c.acc += dt; while (c.acc >= 1000 / 30) { c.sim.advance(); c.acc -= 1000 / 30; } };
      c.draw = (now = performance.now()) => {
        fit(c); P.drawSky(c.ctx, {sim: c.sim, lens: c.K === 'C', hot: c.hot});
        if (now > nextMeters) { nextMeters = now + 250; cards.forEach(updateMeters); }
      };
    });
    // typed
    A.input.addEventListener('input', () => { if (A.decided) undecide(A); });
    A.input.addEventListener('keydown', e => {
      if (e.key !== 'Enter') return;
      e.preventDefault();
      const r = P.parseCommand(A.input.value);
      if (!r.ok) { A.read.textContent = r.error; return; }
      Object.assign(A.sim.weights, r.set);
      A.read.textContent = 'sent' + (r.notes.length ? '. ' + r.notes.join(', ') : '') + '. move onto the sky';
      A.input.value = ''; decide(A); settle(A);
    });
    // panel
    for (const k of P.NAMES) {
      B.sliders[k].addEventListener('input', () => {
        B.sim.weights[k] = B.sliders[k].valueAsNumber; B.outs[k].textContent = fmt(k, B.sim.weights[k]);
        if (B.decided) undecide(B); settle(B);
      });
      B.sliders[k].addEventListener('change', () => { decide(B); B.read.textContent = 'decided. move onto the sky'; });
    }
    // dragged, from the keyboard too (the twin sliders are hidden until focused)
    for (const k of P.NAMES) {
      const t = C.twins[k];
      t.addEventListener('focus', () => { C.hot = k; });
      t.addEventListener('blur', () => { C.hot = null; });
      t.addEventListener('input', () => { C.sim.weights[k] = t.valueAsNumber; if (C.decided) undecide(C); settle(C); });
      t.addEventListener('change', () => { decide(C); C.read.textContent = 'decided. move onto the sky'; });
    }
    const stagePt = (c, e) => { const r = c.sky.getBoundingClientRect(); return {x: (e.clientX - r.left) * P.W / r.width, y: (e.clientY - r.top) * P.H / r.height}; };
    cards.forEach(c => {
      c.sky.addEventListener('pointerdown', e => {
        if (c.K !== 'C') return;
        const p = stagePt(c, e), k = P.nearestHandle(c.sim.weights, p.x, p.y, 22);
        if (!k) return;
        c.dragKey = k; c.hot = k; try { c.sky.setPointerCapture(e.pointerId); } catch {} undecide(c);
        c.sky.classList.add('grab'); c.sim.weights[k] = P.weightFromPoint(k, p.x, p.y); showWeights(c); settle(c);
      });
      c.sky.addEventListener('pointermove', e => {
        const p = stagePt(c, e);
        if (c.dragKey) { c.sim.weights[c.dragKey] = P.weightFromPoint(c.dragKey, p.x, p.y); showWeights(c); settle(c); return; }
        if (!c.user) return;
        if (c.decided) {
          if (!c.sim.guest()) c.sim.addGuest(p.x, p.y, 0);
          c.sim.drive(p.x, p.y); c.sky.classList.add('bird'); if (reduced) c.draw();
        } else if (c.K === 'C') {
          const near = P.nearestHandle(c.sim.weights, p.x, p.y, 22); c.hot = near; c.sky.classList.toggle('grab', !!near);
        }
      });
      c.sky.addEventListener('pointerup', e => {
        if (!c.dragKey) return;
        const p = stagePt(c, e); c.dragKey = null; c.hot = null; decide(c);
        c.sim.addGuest(p.x, p.y, 0); c.sim.drive(p.x, p.y); c.sky.classList.remove('grab'); c.sky.classList.add('bird');
        c.read.textContent = 'decided. you are the red bird'; if (reduced) c.draw();
      });
      c.sky.addEventListener('pointerleave', () => { c.sim.release(); c.sky.classList.remove('bird', 'grab'); c.hot = null; });
      c.sky.addEventListener('pointercancel', () => { c.dragKey = null; c.sim.release(); c.sky.classList.remove('bird', 'grab'); });
    });
    const band = createBand(section, cards, Object.assign([8.7, 3.3, 8.0], {paint: 0}));
    return band;
  }

  // ---- go -----------------------------------------------------------------------------------------
  const bands = [];
  if (root.querySelector('#dm-tri')) bands.push(triangleBand());
  if (root.querySelector('#dm-flock')) bands.push(flockBand());
  root.hidden = false;
  if (STILL || reduced) bands.forEach(b => b.still());
  else bands.forEach(b => b.cards.forEach(c => c.draw(performance.now())));
  const playBtn = document.getElementById('dm-play');
  if (playBtn) playBtn.addEventListener('click', () => { reduced = false; bands.forEach(b => b.play()); });
  motion.addEventListener('change', () => { reduced = motion.matches; });
  (function loop(now) { bands.forEach(b => b.tick(now)); requestAnimationFrame(loop); })(performance.now());
  window.__dm = {bands, P};
})();

;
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
