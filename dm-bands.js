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
