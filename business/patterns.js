/* The map of every company in the Y Combinator directory, in the Y Combinator article.
   Each dot is a company, placed by what its description says. The data is in yc-map.json and is
   fetched when the map comes near the screen. Colour by outcome or by batch, find a company by name,
   look at one group of ideas, and read a card for the dot you point at or tap. */
const root = document.querySelector('#yc-map');

if (root) {
  const OUT = { a: 'Acquired', s: 'Shut down', p: 'Went public', n: 'No outcome on record' };
  const ORDER = ['a', 's', 'p', 'n'];
  const MATURE = 2020; // batches after this have had too little time to end (see the page)
  const PALETTE = {
    light: { a: '#2563c9', s: '#d9661a', p: '#0f8f7c', n: '#a9a79c', ramp: ['#b9d6a7', '#1d5a14'] },
    dark: { a: '#6aa5ff', s: '#ff9a4d', p: '#4fd1bd', n: '#6b6a64', ramp: ['#3d6a33', '#c3f2a6'] }
  };
  const nf = new Intl.NumberFormat('en');
  const mix = (a, b, t) => {
    const pa = [1, 3, 5].map(i => parseInt(a.slice(i, i + 2), 16)), pb = [1, 3, 5].map(i => parseInt(b.slice(i, i + 2), 16));
    return '#' + pa.map((v, i) => Math.round(v + (pb[i] - v) * t).toString(16).padStart(2, '0')).join('');
  };
  const el = (tag, attrs = {}, kids = []) => {
    const n = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) k === 'text' ? n.textContent = v : n.setAttribute(k, v);
    for (const kid of kids) n.append(kid);
    return n;
  };

  const note = root.querySelector('.mapnote');
  let started = false;
  const start = async () => {
    if (started) return;
    started = true;
    note.textContent = 'Loading the map…';
    try {
      const res = await fetch(root.dataset.src);
      if (!res.ok) throw new Error(res.status);
      build(await res.json());
      note.remove();
    } catch (err) {
      note.textContent = 'The map did not load. The groups it shows are listed in the table below.';
    }
  };
  new IntersectionObserver((e, o) => { if (e[0].isIntersecting) { o.disconnect(); start(); } }, { rootMargin: '600px' }).observe(root);

  function build(D) {
    const N = D.n, K = D.labels.length;
    const years = D.yr, yMin = Math.min(...years), yMax = Math.max(...years);
    const lower = D.name.map(s => s.toLowerCase());
    const state = { mode: 'fate', hide: new Set(), group: -1, q: '', sel: -1, names: true, matches: [] };

    // ---- controls
    const modeBtns = [['fate', 'Outcome'], ['year', 'Batch year']].map(([k, t]) => el('button', { type: 'button', 'data-mode': k, 'aria-pressed': k === 'fate', text: t }));
    const search = el('input', { type: 'search', id: 'ycq', autocomplete: 'off', placeholder: 'Find a company, e.g. Airbnb' });
    const groupSel = el('select', { id: 'ycg' });
    const sizes = Array.from({ length: K }, () => 0);
    for (const c of D.c) sizes[c]++;
    groupSel.append(el('option', { value: '-1', text: `All ${K} groups` }));
    [...sizes.keys()].sort((a, b) => sizes[b] - sizes[a]).forEach(i => groupSel.append(el('option', { value: i, text: `${D.labels[i]} (${nf.format(sizes[i])})` })));
    const namesBox = el('input', { type: 'checkbox', id: 'ycn' });
    namesBox.checked = true;
    const bar = el('div', { class: 'mapbar' }, [
      el('div', { class: 'row', role: 'group', 'aria-label': 'Colour the dots by' }, [el('span', { text: 'Colour by' }), ...modeBtns]),
      el('div', { class: 'row' }, [el('label', { for: 'ycq', text: 'Company' }), search]),
      el('div', { class: 'row' }, [el('label', { for: 'ycg', text: 'Group' }), groupSel]),
      el('div', { class: 'row' }, [namesBox, el('label', { for: 'ycn', text: 'Name the groups' })])
    ]);
    const key = el('div', { class: 'mapkey' });
    const finds = el('ul', { class: 'mapfind', 'aria-label': 'Companies that match' });
    const canvas = el('canvas', { role: 'img', 'aria-label': `A map of ${nf.format(N)} companies in the Y Combinator directory, placed by what their descriptions say. Use the controls above it to look at one outcome, one group or one company.` });
    const stat = el('p', { class: 'mapstat', 'aria-live': 'polite' });
    const card = el('div', { class: 'mapcard', 'aria-live': 'polite' });
    root.append(bar, key, finds, canvas, card, stat);
    const ctx = canvas.getContext('2d');

    // ---- state helpers
    const matchSet = () => (state.matches.length && state.matches.length <= 400 ? new Set(state.matches) : null);
    const inGroup = i => state.group < 0 || D.c[i] === state.group;
    const shown = (i, ms) => !state.hide.has(D.f[i]) && inGroup(i) && (!ms || ms.has(i));

    let W = 0, H = 0, PX, PY, grid, cell = 14, cols = 0;
    const dark = () => document.documentElement.dataset.theme === 'dark';
    const pad = 14;
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    for (let i = 0; i < N; i++) { x0 = Math.min(x0, D.x[i]); x1 = Math.max(x1, D.x[i]); y0 = Math.min(y0, D.y[i]); y1 = Math.max(y1, D.y[i]); }

    function layout() {
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      W = Math.floor(canvas.parentNode.clientWidth);
      H = Math.max(340, Math.min(660, Math.round(W * 0.78)));
      canvas.style.height = H + 'px';
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const sx = (W - 2 * pad) / (x1 - x0), sy = (H - 2 * pad) / (y1 - y0);
      PX = new Float32Array(N); PY = new Float32Array(N);
      cols = Math.ceil(W / cell) + 1;
      grid = new Map();
      for (let i = 0; i < N; i++) {
        PX[i] = pad + (D.x[i] - x0) * sx;
        PY[i] = pad + (D.y[i] - y0) * sy;
        const k = Math.floor(PY[i] / cell) * cols + Math.floor(PX[i] / cell);
        (grid.get(k) || grid.set(k, []).get(k)).push(i);
      }
    }

    function nearest(mx, my, reach) {
      const ms = matchSet();
      let best = -1, bd = reach * reach;
      const gx = Math.floor(mx / cell), gy = Math.floor(my / cell), span = Math.ceil(reach / cell);
      for (let yy = gy - span; yy <= gy + span; yy++) for (let xx = gx - span; xx <= gx + span; xx++) {
        const list = grid.get(yy * cols + xx);
        if (!list) continue;
        for (const i of list) {
          if (!shown(i, ms)) continue;
          const d2 = (PX[i] - mx) ** 2 + (PY[i] - my) ** 2;
          if (d2 < bd) { bd = d2; best = i; }
        }
      }
      return best;
    }

    // ---- drawing
    function colourOf(i, pal) {
      if (state.mode === 'fate') return pal[D.f[i]];
      const t = Math.round(12 * (years[i] - yMin) / (yMax - yMin)) / 12;
      return mix(pal.ramp[0], pal.ramp[1], t);
    }

    function draw() {
      const pal = dark() ? PALETTE.dark : PALETTE.light;
      const cs = getComputedStyle(root);
      const ink = cs.color;
      const paper = getComputedStyle(root.closest('.biz') || document.body).backgroundColor;
      const ms = matchSet();
      const r = Math.max(1.25, Math.min(2.1, W / 640));
      ctx.clearRect(0, 0, W, H);
      const filtering = state.hide.size > 0 || state.group >= 0 || !!ms;
      const batches = new Map();
      const faint = [];
      for (let i = 0; i < N; i++) {
        if (shown(i, ms)) {
          const c = colourOf(i, pal);
          (batches.get(c) || batches.set(c, []).get(c)).push(i);
        } else faint.push(i);
      }
      const big = ms ? r * 1.7 : r;
      const dots = (list, colour, alpha, rad = r) => {
        if (!list.length) return;
        ctx.globalAlpha = alpha; ctx.fillStyle = colour; ctx.beginPath();
        for (const i of list) { ctx.moveTo(PX[i] + rad, PY[i]); ctx.arc(PX[i], PY[i], rad, 0, 6.2832); }
        ctx.fill();
      };
      dots(faint, pal.n, filtering ? 0.16 : 0);
      // quiet dots first so the coloured ones sit on top
      const quiet = pal.n;
      for (const [c, list] of batches) if (c === quiet) dots(list, c, state.mode === 'fate' ? (filtering ? 0.5 : 0.42) : 0.85, big);
      for (const [c, list] of batches) if (c !== quiet) dots(list, c, 0.88, big);
      ctx.globalAlpha = 1;

      if (state.names) {
        const font = W < 520 ? 10 : 12;
        ctx.font = `600 ${font}px "Outfit", system-ui, sans-serif`;
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        const placed = [];
        const order = [...sizes.keys()].filter(k => state.group < 0 || k === state.group).sort((a, b) => sizes[b] - sizes[a]);
        for (const k of order) {
          const xs = [], ys = [];
          for (let i = 0; i < N; i++) if (D.c[i] === k) { xs.push(PX[i]); ys.push(PY[i]); }
          xs.sort((a, b) => a - b); ys.sort((a, b) => a - b);
          const cx = xs[xs.length >> 1], cy = ys[ys.length >> 1];
          const tw = ctx.measureText(D.labels[k]).width + 8;
          const box = [cx - tw / 2, cy - font, cx + tw / 2, cy + font];
          const bx = Math.min(Math.max(box[0], 2), W - tw - 2) - box[0];
          box[0] += bx; box[2] += bx;
          if (placed.some(p => box[0] < p[2] && box[2] > p[0] && box[1] < p[3] && box[3] > p[1])) continue;
          placed.push(box);
          ctx.lineWidth = 4; ctx.strokeStyle = paper; ctx.lineJoin = 'round';
          ctx.strokeText(D.labels[k], cx + bx, cy);
          ctx.fillStyle = ink; ctx.fillText(D.labels[k], cx + bx, cy);
        }
      }
      if (state.sel >= 0) {
        const i = state.sel;
        ctx.lineWidth = 4; ctx.strokeStyle = paper; ctx.beginPath(); ctx.arc(PX[i], PY[i], 8, 0, 6.2832); ctx.stroke();
        ctx.lineWidth = 2; ctx.strokeStyle = ink; ctx.beginPath(); ctx.arc(PX[i], PY[i], 8, 0, 6.2832); ctx.stroke();
      }
    }

    // ---- legend, numbers and card
    function counts() {
      const ms = matchSet();
      const c = { a: 0, s: 0, p: 0, n: 0 }, old = { a: 0, s: 0, p: 0, n: 0 };
      let total = 0, oldTotal = 0;
      for (let i = 0; i < N; i++) {
        if (!inGroup(i) || (ms && !ms.has(i))) continue;
        c[D.f[i]]++; total++;
        if (years[i] <= MATURE) { old[D.f[i]]++; oldTotal++; }
      }
      return { c, old, total, oldTotal };
    }

    function legend() {
      const { c, total } = counts();
      key.replaceChildren();
      if (state.mode === 'fate') {
        const pal = dark() ? PALETTE.dark : PALETTE.light;
        for (const k of ORDER) {
          const b = el('button', { type: 'button', 'data-fate': k, 'aria-pressed': !state.hide.has(k) }, [
            el('i', { style: `background:${pal[k]}`, 'aria-hidden': 'true' }),
            document.createTextNode(`${OUT[k]} `), el('b', { text: nf.format(c[k]) })
          ]);
          key.append(b);
        }
      } else {
        const pal = dark() ? PALETTE.dark : PALETTE.light;
        key.append(
          el('span', { text: String(yMin) }),
          el('i', { class: 'ramp', 'aria-hidden': 'true', style: `background:linear-gradient(90deg,${pal.ramp[0]},${pal.ramp[1]})` }),
          el('span', { text: `${yMax}  ·  older to newer batches` })
        );
      }
    }

    function words() {
      const { c, old, total, oldTotal } = counts();
      const many = `${nf.format(total)} ${total === 1 ? 'company' : 'companies'}`;
      const who = state.group < 0 ? (total === N ? `All ${many}` : many[0].toUpperCase() + many.slice(1)) : `“${D.labels[state.group]}”: ${many}`;
      const subset = state.matches.length && state.matches.length <= 400 ? ` matching “${state.q}”` : '';
      stat.textContent = oldTotal
        ? `${who}${subset}. Of the ${nf.format(oldTotal)} in batches through ${MATURE}, ${old.s} shut down, ${old.a} were acquired and ${old.p} went public. Later batches have had less time, so most have no outcome on record.`
        : `${who}${subset}.`;
    }

    function showCard() {
      card.replaceChildren();
      const i = state.sel;
      if (i < 0) { card.append(el('p', { class: 'hint', text: 'Move over a dot, or tap one, to read about its company.' })); return; }
      card.append(
        el('p', { class: 'top' }, [el('b', { text: D.name[i] }), document.createTextNode(`  ·  Batch ${years[i]}  ·  ${OUT[D.f[i]]}`)]),
        ...(D.one[i] ? [el('p', { text: D.one[i] })] : []),
        el('p', { class: 'grp', text: `Group: ${D.labels[D.c[i]]}` })
      );
    }

    function results() {
      finds.replaceChildren();
      const q = state.q.trim().toLowerCase();
      state.matches = [];
      if (q.length >= 2) {
        const hits = [];
        for (let i = 0; i < N; i++) if (lower[i].includes(q)) hits.push(i);
        hits.sort((a, b) => (lower[b].startsWith(q) - lower[a].startsWith(q)) || lower[a].length - lower[b].length);
        state.matches = hits;
        for (const i of hits.slice(0, 6)) {
          finds.append(el('li', {}, [el('button', { type: 'button', 'data-i': i, text: `${D.name[i]}  ·  ${years[i]}  ·  ${OUT[D.f[i]]}` })]));
        }
        if (!hits.length) finds.append(el('li', { class: 'none', text: 'No company has that in its name.' }));
        else if (hits.length > 6) finds.append(el('li', { class: 'none', text: `${nf.format(hits.length - 6)} more` }));
      }
    }

    function all() { legend(); words(); showCard(); draw(); }

    // ---- events
    bar.addEventListener('click', ev => {
      const b = ev.target.closest('button[data-mode]');
      if (!b) return;
      state.mode = b.dataset.mode;
      modeBtns.forEach(x => x.setAttribute('aria-pressed', String(x === b)));
      all();
    });
    key.addEventListener('click', ev => {
      const b = ev.target.closest('button[data-fate]');
      if (!b) return;
      const k = b.dataset.fate;
      state.hide.has(k) ? state.hide.delete(k) : state.hide.add(k);
      if (state.hide.size === ORDER.length) state.hide.clear();
      all();
    });
    groupSel.addEventListener('change', () => { state.group = +groupSel.value; if (state.sel >= 0 && !inGroup(state.sel)) state.sel = -1; all(); });
    namesBox.addEventListener('change', () => { state.names = namesBox.checked; draw(); });
    search.addEventListener('input', () => { state.q = search.value; results(); all(); });
    search.addEventListener('keydown', ev => {
      if (ev.key === 'Enter' && state.matches.length) { ev.preventDefault(); choose(state.matches[0]); }
    });
    finds.addEventListener('click', ev => {
      const b = ev.target.closest('button[data-i]');
      if (b) choose(+b.dataset.i);
    });
    function choose(i) {
      state.sel = i;
      // a chosen company is shown even when a filter would hide it
      if (state.hide.has(D.f[i])) state.hide.delete(D.f[i]);
      if (state.group >= 0 && D.c[i] !== state.group) { state.group = -1; groupSel.value = '-1'; }
      all();
    }
    canvas.addEventListener('pointermove', ev => {
      if (ev.pointerType !== 'mouse') return;
      const rc = canvas.getBoundingClientRect();
      const i = nearest(ev.clientX - rc.left, ev.clientY - rc.top, 10);
      canvas.style.cursor = i >= 0 ? 'pointer' : '';
      if (i >= 0 && i !== state.sel) { state.sel = i; showCard(); draw(); }
    });
    canvas.addEventListener('click', ev => {
      const rc = canvas.getBoundingClientRect();
      const i = nearest(ev.clientX - rc.left, ev.clientY - rc.top, ev.pointerType === 'mouse' ? 12 : 22);
      if (i >= 0) { state.sel = i; showCard(); draw(); }
    });

    let frame = 0;
    const redo = () => { cancelAnimationFrame(frame); frame = requestAnimationFrame(() => { layout(); draw(); }); };
    new ResizeObserver(() => { if (Math.floor(canvas.parentNode.clientWidth) !== W) redo(); }).observe(root);
    new MutationObserver(() => { legend(); draw(); }).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    if (W === 0 && root.clientWidth < 520) { state.names = false; namesBox.checked = false; }

    layout();
    all();
  }
}
