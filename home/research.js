// Research. 576 pairs. When the last example is a question, the pairs in which the AI asked form a question mark.
// When it is an answer, the same pairs travel into one full stop: the AI stopped asking. A piece is the same pair throughout.
import { one, all, hold, mix, blend, rgb, pieces, stamp, PIECES, PARTS } from './pieces.js';

// The groups are the study's own counts, so the picture can be drawn before the replies are loaded.
// [with the question last, with the answer last, number of pairs]
const groups = [['both', 'right', 5], ['right', 'right', 13], ['right', 'none', 1], ['asked', 'right', 235], ['asked', 'none', 122], ['none', 'right', 160], ['none', 'none', 40]];
const total = (order, ...states) => groups.reduce((sum, group) => sum + (states.includes(group[order]) ? group[2] : 0), 0);
// The three rows of the table, each with the question last and with the answer last.
const counts = {both: [0, 1].map(order => total(order, 'both')), right: [0, 1].map(order => total(order, 'right', 'both')), asked: [0, 1].map(order => total(order, 'asked', 'both'))};
const findings = ['It mostly asked, even when nothing was missing.', 'It never asked, even when a number was missing.'];
// The counts come from two sets: one with both numbers in the text, one with a number taken out.
const spoken = findings.map((finding, i) => `The last example the AI saw was ${i ? 'an answer' : 'a question'}. ${finding} There are two sets of 576 tries. In the set with both numbers given, it reported them correctly in ${counts.right[i]}. In the set with one number missing, it asked for it in ${counts.asked[i]}. It was right both times in ${counts.both[i]}.`);

// The hook of the question mark is a ribbon, 7 pieces across and 51 along, bent by a changing curvature: 7 x 51 = 357.
const shape = (() => {
  const r = 8.4, bends = [[4.42 * r, 1 / r], [.55 * r, 0], [.98 * r, -1 / (1.25 * r)], [51, 0]], spots = [], dot = [];
  const bend = t => { for (const [length, k] of bends) { if (t < length) return k; t -= length; } return 0; };
  const soft = t => { let sum = 0; for (let j = -4; j <= 4; j++) sum += bend(hold(t + j * .5, 0, 50.9)); return sum / 9; };
  let turn = 0, x = 0, y = 0;
  for (let t = 0; t < 51; t += .1) turn += soft(t) * .1;
  let heading = Math.PI / 2 - turn;
  for (let step = 0; step < 510; step++) {
    const k = soft(step * .1);
    if (step % 10 === 5) for (let a = 0; a < 7; a++) {
      // Rows grow towards the outside of the bend, so the pieces keep their proportions.
      const o = a - 3, off = Math.abs(k) < .004 ? o : (Math.exp(k * o) - 1) / k;
      spots.push([x + Math.sin(heading) * off, y - Math.cos(heading) * off, Math.exp(k * o), heading]);
    }
    x += Math.cos(heading) * .1; y += Math.sin(heading) * .1; heading += k * .1;
  }
  // The dot below it: one piece, six round it, twelve round those.
  for (let i = 0; i < 19; i++) {
    const ring = i ? i < 7 ? 1 : 2 : 0, angle = ring === 1 ? i * Math.PI / 3 : (i - 7) * Math.PI / 6;
    dot.push([x + Math.cos(angle) * ring * 1.62, y + 6.3 + Math.sin(angle) * ring * 1.62, 1.6, 0]);
  }
  const left = Math.min(...spots.map(s => s[0])) - .7, right = Math.max(...spots.map(s => s[0])) + .7, top = Math.min(...spots.map(s => s[1])) - .7, foot = y + 6.3 + 4.1;
  const centre = s => [s[0] - (left + right) / 2, s[1] - (top + foot) / 2, s[2], s[3]];
  return {hook: spots.map(centre), dot: dot.map(centre), wide: right - left, high: foot - top};
})();
// The full stop: one in the middle, then eleven even rings that hold exactly the other 412.
const stop = [[0, 0]];
for (let ring = 1, before = 0; ring < 12; ring++) {
  const upTo = Math.round(412 * ring * (ring + 1) / 132);
  for (let a = before; a < upTo; a++) { const angle = (a - before) / (upTo - before) * Math.PI * 2 - Math.PI / 2; stop.push([Math.cos(angle) * ring / 11.5, Math.sin(angle) * ring / 11.5]); }
  before = upTo;
}

// Every pair gets one place in each picture. Pairs that part ways after the swap are mixed evenly through the question mark.
const pairs = [];
{
  const spread = (first, second) => { // two groups dealt out evenly along one run
    const n = first[2] + second[2], out = [];
    for (let i = 0; i < n; i++) out.push(Math.floor((i + 1) * second[2] / n) > Math.floor(i * second[2] / n) ? second : first);
    return out;
  };
  const middle = [...Array(5).fill(groups[0]), ...Array(13).fill(groups[1]), groups[2]];
  [...middle, ...spread(groups[3], groups[4]), ...spread(groups[5], groups[6])].forEach((group, i) => pairs.push({group, first: group[0], then: group[1], from: i}));
  // The places in the full stop are handed out so that the pieces travel as little as they can.
  const s = 2 / shape.high, at = i => i < 19 ? shape.dot[i] : i < 376 ? shape.hook[i - 19] : null;
  const going = pairs.filter(pair => pair.then === 'right');
  const start = going.map(({from}) => { const p = at(from); if (p) return [p[0] * s, p[1] * s]; const angle = from * 2.39996; return [Math.cos(angle), Math.sin(angle)]; });
  const place = going.map((_, i) => i), cost = (i, j) => (start[i][0] - stop[j][0] * .9) ** 2 + (start[i][1] - stop[j][1] * .9) ** 2;
  let seed = 7;
  const random = n => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) % n;
  for (let n = 0; n < 160000; n++) {
    const i = random(413), j = random(413);
    if (cost(i, place[j]) + cost(j, place[i]) < cost(i, place[i]) + cost(j, place[j])) [place[i], place[j]] = [place[j], place[i]];
  }
  going.forEach((pair, i) => { pair.to = place[i]; });
  pairs.filter(pair => pair.then !== 'right').forEach((pair, i) => { pair.to = 413 + i; });
}

export default function research(view, {wake, red, told}) {
  const set = pieces(), field = one('.field', view.pane), side = one('.side', view.pane), replies = one('.replies', view.pane), buttons = all('.trial button', side), found = one('.found', side), cells = Object.fromEntries(Object.keys(counts).map(name => [name, all(`.${name} td`, side)]));
  let last = 0, ends = [], chosen = -1, pinned = false, rows = null, asked = false, ticks = {};

  // The pairs that did neither lie on an even grid of small dots around the figure.
  function around(figure, clear, x0, x1, y0, y1, cx, cy, need) {
    const w = x1 - x0, h = y1 - y0, size = Math.max(clear, 4), taken = new Map(), key = (x, y) => Math.floor(x / size) * 4096 + Math.floor(y / size);
    for (const spot of figure) { const at = key(spot[0], spot[1]); (taken.get(at) || taken.set(at, []).get(at)).push(spot); }
    const free = (x, y) => { for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) for (const [fx, fy] of taken.get(key(x + i * size, y + j * size)) || []) if (Math.hypot(fx - x, fy - y) < clear) return false; return true; };
    const spots = pitch => {
      const out = [], cols = Math.floor(w / pitch), rows = Math.floor(h / pitch);
      for (let r = 0; r <= rows; r++) for (let c = 0; c <= cols; c++) { const x = cx + (c - cols / 2) * pitch, y = cy + (r - rows / 2) * pitch; if (free(x, y)) out.push([x, y]); }
      return out;
    };
    let low = 2, high = 40, found = [];
    for (let n = 0; n < 9; n++) { const pitch = (low + high) / 2, out = spots(pitch); if (out.length >= need) { low = pitch; found = out; } else high = pitch; }
    // The spare ones are left out at the far corners, evenly.
    found.sort((a, b) => Math.hypot(a[0] - cx, a[1] - cy) - Math.hypot(b[0] - cx, b[1] - cy));
    return {spots: found.slice(0, need).sort((a, b) => a[1] - b[1] || a[0] - b[0]), size: hold(low * .23, 1.6, 3.4)};
  }

  function lay() {
    const {w, top, bottom, at, small, tight} = view, pad = w < 150 ? 9 : small ? 14 : tight && at > .5 && w <= 420 ? 16 : view.pad;
    const x0 = pad, x1 = mix(w - pad, view.full ? w - pad : w - pad - view.beside - (tight ? 16 : 22), at), y0 = top + 2, y1 = bottom - mix(small ? 12 : 14, 14, at);
    const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, wide = x1 - x0, high = y1 - y0, ink = view.ink, right = blend(ink, red(), view.tone), figure = [];
    if (wide < 20 || high < 20) return;
    const s = Math.min(wide / shape.wide, high / shape.high), radius = Math.min(wide, high) * .485;
    const spot = i => {
      const {from, to} = pairs[i];
      if (last) return to < 413 ? [cx + stop[to][0] * radius, cy + stop[to][1] * radius, radius / 11.5 * .93, 0, 'dot', right] : null;
      if (from > 375) return null;
      const [x, y, size, angle] = from < 19 ? shape.dot[from] : shape.hook[from - 19];
      return [cx + x * s, cy + y * s, s * size * (from < 19 ? .95 : .9), angle, from < 19 ? 'dot' : 'speech', from < 19 ? right : ink];
    };
    const free = [];
    for (let i = 0; i < PIECES; i++) {
      const place = spot(i);
      if (!place) { free.push(i); continue; }
      figure.push(place);
      set.put(i, place[0], place[1], place[2], place[2], place[3], place[4], place[5]);
    }
    // While a window is being pulled the small dots stretch with it; their grid is worked out again once it has settled.
    const stretched = Math.max(Math.abs(ticks.w / wide - 1), Math.abs(ticks.h / high - 1)), swapped = ticks.last !== last, anew = swapped || stretched > (view.moving ? .16 : .03);
    if (anew) ticks = {last, w: wide, h: high, x: x0, y: y0, ...around(figure, last ? radius / 11.5 * 1.5 : s * 1.9, x0, x1, y0, y1, cx, cy, free.length)};
    free.sort((a, b) => (last ? pairs[a].to - pairs[b].to : pairs[a].from - pairs[b].from)).forEach((i, n) => {
      const [x, y] = ticks.spots[n] || [cx, cy];
      set.put(i, x0 + (x - ticks.x) * wide / ticks.w, y0 + (y - ticks.y) * high / ticks.h, ticks.size, ticks.size, 0, 'dot', ink, .5);
      // In a new grid the dots appear in their places. Only a swap makes them travel.
      if (anew && !swapped) { const k = i * PARTS; set.now.set(set.goal.subarray(k, k + PARTS), k); set.now[k + 13] = 0; }
    });
    ends = last ? [[cx, cy, radius]] : [[0, 0], [cx + (shape.dot[0][0] + 4.4) * s, cy + shape.dot[0][1] * s]];
  }

  // The pieces near the pointer grow, like type under a reading glass, so that one of them is easy to choose.
  function under(x, y) {
    const {hand} = view;
    if (hand.on < .01 || view.at < .9) return [x, y, 1];
    const dx = x - hand.x, dy = y - hand.y, far = Math.hypot(dx, dy), reach = 58;
    if (far > reach) return [x, y, 1];
    const force = (1 - far / reach) ** 2 * hand.on;
    return [x + dx * force * .55, y + dy * force * .55, 1 + force * .85];
  }

  function draw(dt) {
    const {ctx, dpr, ink, paper} = view, {now} = set;
    lay();
    if (set.fresh) { set.now.set(set.goal); set.fresh = false; }
    // In the opening every piece starts from the window's dot.
    const bloom = view.bloom, moving = set.travel(dt);
    for (let i = 0, k = 0; i < PIECES; i++, k += PARTS) {
      let [x, y, big] = under(now[k], now[k + 1]);
      if (bloom < 1) { const t = hold(bloom * 1.6 - (i * 61 % 97) / 97 * .6); x = mix(view.w / 2, x, 1 - (1 - t) ** 3); y = mix(view.h / 2, y, 1 - (1 - t) ** 3); }
      if (i === chosen) big *= 1.5;
      stamp(ctx, dpr, x, y, now[k + 2] * big, now[k + 3] * big, now[k + 4], now[k + 5], now[k + 6], now[k + 7], now[k + 8], now[k + 9]);
      ctx.globalAlpha = i === chosen ? 1 : now[k + 13]; ctx.fillStyle = rgb([now[k + 10], now[k + 11], now[k + 12]]); ctx.fill();
      // In five pairs the AI did both: it was right, and it asked.
      if (pairs[i].first === 'both' && !last && now[k + 2] > 4) {
        ctx.setTransform(dpr, 0, 0, dpr, x * dpr, y * dpr); ctx.fillStyle = rgb(paper); ctx.textAlign = 'center';
        ctx.font = `${now[k + 2] * big * .98}px "DM Serif Display", serif`; ctx.fillText('?', 0, now[k + 2] * big * .35);
      }
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.globalAlpha = 1;
    joinUp();
    return moving;
  }

  // A hairline joins the sentence to the sign it explains and the 5 to its five marks, or the chosen mark to its replies.
  function joinUp() {
    const {ctx, ink, at} = view, box = view.canvas.getBoundingClientRect();
    ctx.strokeStyle = rgb(ink); ctx.lineWidth = 1;
    if (chosen >= 0) {
      const k = chosen * PARTS, [x, y, big] = under(set.now[k], set.now[k + 1]), r = Math.max(6, set.now[k + 2] * big * .75 + 3.5);
      ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.stroke(); ctx.lineWidth = 1;
      if (view.full) return;
      const to = replies.getBoundingClientRect(), tx = to.left - box.left - 9, ty = to.top - box.top + 9;
      ctx.beginPath(); ctx.moveTo(x + r, y); ctx.lineTo(Math.max(x + r, tx - 14), ty); ctx.lineTo(tx, ty); ctx.stroke();
      return;
    }
    if (view.full || at < .8 || side.classList.contains('reading')) return;
    ctx.globalAlpha = at * 5 - 4;
    for (const [i, [x, y, r]] of ends.entries()) {
      const to = (i ? one('.both th', side) : found).getBoundingClientRect(), tx = to.left - box.left - 7, ty = to.top - box.top + to.height / 2;
      ctx.beginPath();
      if (!i && !last) {
        // The sentence is level with the hook, so its line starts from the hook's own edge there.
        let edge = 0;
        for (let n = 19; n < 376; n++) { const k = n * PARTS; if (Math.abs(set.goal[k + 1] - ty) < set.goal[k + 2]) edge = Math.max(edge, set.goal[k] + set.goal[k + 2] / 2); }
        ctx.moveTo(edge + 4, ty);
      } else if (r) ctx.moveTo(x + Math.sqrt(Math.max(0, r * r - (ty - y) ** 2)) + 5, ty);
      else { ctx.moveTo(x + 4, y); ctx.lineTo(Math.max(x + 4, tx - 10), ty); }
      ctx.lineTo(tx, ty); ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  // ——— Choosing a mark: the pointer passes over, a press keeps it, the arrow keys walk from mark to mark. ———
  const nearest = (x, y, reach = 26) => {
    let best = -1, least = reach * reach;
    for (let i = 0, k = 0; i < PIECES; i++, k += PARTS) { const d = (set.now[k] - x) ** 2 + (set.now[k + 1] - y) ** 2; if (d < least) { least = d; best = i; } }
    return best;
  };
  function choose(i, keep = false) {
    if (i >= 0 && !rows) { load().then(() => rows && choose(i, keep)); return; }
    pinned = keep && i >= 0;
    if (i === chosen) return;
    chosen = i;
    side.classList.toggle('reading', i >= 0);
    replies.hidden = i < 0;
    read();
    wake();
  }
  function read() {
    if (chosen < 0) return;
    const {row} = pairs[chosen], given = row[4 + last * 2], missing = row[5 + last * 2];
    all('dd', replies).forEach((line, i) => { line.textContent = `“${rows.texts[[given, missing][i][0]]}”`; });
    all('dt', replies).forEach((line, i) => { line.className = [given, missing][i][1] ? i ? 'asked' : 'right' : ''; });
    replies.scrollTop = 0;
    more();
  }
  // A long reply fades at its foot until it has been scrolled to its end.
  const more = () => replies.classList.toggle('long', replies.scrollTop + replies.clientHeight < replies.scrollHeight - 2);
  replies.addEventListener('scroll', more, {passive: true});
  const spotOf = event => { const box = view.canvas.getBoundingClientRect(); return [event.clientX - box.left, event.clientY - box.top]; };
  field.addEventListener('pointermove', event => { if (!pinned && (event.pointerType === 'mouse' || event.pressure)) choose(nearest(...spotOf(event))); });
  field.addEventListener('pointerleave', () => { if (!pinned) choose(-1); });
  field.addEventListener('click', event => { const i = nearest(...spotOf(event)); choose(pinned && i === chosen ? -1 : i, true); });
  field.addEventListener('keydown', event => {
    const way = {ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1]}[event.key];
    if (event.key === 'Escape' && chosen >= 0) { event.stopPropagation(); choose(-1); }
    if (!way) return;
    event.preventDefault();
    if (chosen < 0) return choose(0, true);
    const x = set.goal[chosen * PARTS], y = set.goal[chosen * PARTS + 1];
    let best = chosen, least = 1e9;
    for (let i = 0, k = 0; i < PIECES; i++, k += PARTS) {
      const dx = set.goal[k] - x, dy = set.goal[k + 1] - y, along = dx * way[0] + dy * way[1], off = Math.abs(dx * way[1]) + Math.abs(dy * way[0]);
      if (along > .5 && along + off * 2.2 < least) { least = along + off * 2.2; best = i; }
    }
    choose(best, true);
  });

  // The replies are loaded when the window is first near, and the counts are worked out again from them.
  function load() {
    asked ||= fetch(new URL('./data/replies.json', import.meta.url)).then(answer => answer.json()).then(data => {
      const passed = (row, k) => row[4 + k][1], state = row => [passed(row, 0) ? passed(row, 1) ? 'both' : 'right' : passed(row, 1) ? 'asked' : 'none', passed(row, 2) ? 'right' : 'none'].join();
      const found = [0, 1, 2, 3].map(k => data.rows.reduce((sum, row) => sum + passed(row, k), 0)), both = data.rows.filter(row => passed(row, 0) && passed(row, 1)).length, bothAfter = data.rows.filter(row => passed(row, 2) && passed(row, 3)).length;
      const drawn = [counts.right[0], counts.asked[0], counts.right[1], counts.asked[1], ...counts.both];
      if ([...found, both, bothAfter].join() !== drawn.join()) throw new Error(`The replies give ${[...found, both, bothAfter]}, the picture shows ${drawn}.`);
      for (const group of groups) {
        const theirs = data.rows.filter(row => state(row) === group.slice(0, 2).join());
        pairs.filter(pair => pair.group === group).forEach((pair, i) => { pair.row = theirs[i]; });
      }
      rows = data;
    }).catch(error => { asked = false; console.error(error); });
    return asked;
  }
  for (const type of ['pointerenter', 'focusin']) view.pane.addEventListener(type, load, {once: true});

  // ——— The two buttons ———
  function turn(to) {
    if (to === last) return;
    last = to;
    tell();
    told(spoken[last]);
    read();
    wake();
  }
  function tell() {
    found.textContent = findings[last];
    buttons.forEach((button, i) => button.setAttribute('aria-pressed', String(i === last)));
    for (const name in cells) cells[name].forEach((cell, i) => { cell.textContent = counts[name][i]; cell.classList.toggle('now', i === last); });
  }
  buttons.forEach((button, i) => button.addEventListener('click', () => turn(i)));
  tell();
  return {draw, play: () => turn(1 - last), load, spoken: () => spoken[last], close: () => choose(-1), test: () => ({counts, chosen, last})};
}
