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
