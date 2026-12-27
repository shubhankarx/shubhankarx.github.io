// ---------------------------------------------------------------------------
// The fitting.
//
// A shape covers the floor without gaps when its outline can be cut into a few
// stretches that answer one another: this stretch is that one slid across, that
// one turned a third of the way round, that one flipped and slid, or a stretch
// is its own half-turn. There are nine general ways to cut an outline like
// that; every other way is one of these with a stretch shrunk to nothing.
//
// For one way, one choice of cuts and one starting point, the outlines that fit
// form a flat space, so the nearest one to the drawing is a small least-squares
// problem. The search is over ways, cuts and starting points.
// ---------------------------------------------------------------------------
const N = 96;

const T = 0, R3 = 3, R4 = 4, R6 = 6, GX = 7, GY = 8;
const turn = { [T]: 0, [R3]: 2 * Math.PI / 3, [R4]: Math.PI / 2, [R6]: Math.PI / 3 };

// v: which length each stretch shares. pairs: [stretch, answering stretch, how].
// half: stretches that are their own half-turn. tint: how each move changes the
// tone of a piece, so that no two neighbours are ever the same.
const WAYS = [
  { v: [0, 1, 2, 0, 1, 2], pairs: [[0, 3, T], [1, 4, T], [2, 5, T]], half: [], tint: [[1,2,0], [2,0,1], [1,2,0]] },
  { v: [0, 1, 1, 0, 2, 2], pairs: [[0, 3, T], [1, 2, GX], [4, 5, GX]], half: [], tint: [[1,2,0], [2,0,1], [1,2,0]] },
  { v: [0, 1, 2, 0, 2, 1], pairs: [[0, 3, T], [1, 5, GX], [2, 4, GX]], half: [], tint: [[1,2,0], [1,0,2], [2,1,0]] },
  { v: [0, 1, 2, 0, 3, 4], pairs: [[0, 3, T]], half: [1, 2, 4, 5], tint: [[1,2,0], [1,0,2], [2,1,0], [2,1,0], [1,0,2]] },
  { v: [0, 1, 2, 0, 3, 3], pairs: [[0, 3, T], [4, 5, GX]], half: [1, 2], tint: [[1,2,0], [1,2,0], [1,0,2], [2,1,0]] },
  { v: [0, 1, 2, 3, 1, 3], pairs: [[1, 4, GX], [3, 5, GY]], half: [0, 2], tint: [[1,2,0], [2,1,0], [1,0,2], [1,0,2]] },
  { v: [0, 0, 1, 1, 2, 2], pairs: [[0, 1, R3], [2, 3, R3], [4, 5, R3]], half: [], tint: [[1,2,0], [1,2,0], [1,2,0]] },
  { v: [0, 1, 1, 2, 2], pairs: [[1, 2, R3], [3, 4, R6]], half: [0], tint: [[1,2,0], [2,1,0], [1,0,2]] },
  { v: [0, 1, 1, 2, 2], pairs: [[1, 2, R4], [3, 4, R4]], half: [0], tint: [[1,0,2,3], [2,3,1,0], [3,2,1,0]] },
];

function prepare(way) {
  const m = way.v.length, cols = 2 * m, rows = [];
  way.joins = way.pairs.map(([p, q, how]) => {
    const flip = how >= GX, th = flip ? 0 : -turn[how];
    const ux = flip ? (how === GX ? 1 : -1) : Math.cos(th), uy = flip ? 0 : Math.sin(th);
    return { p, q, flip, ux, uy };
  });
  // the corners must agree with the joins: q's chord is p's chord, moved
  for (const { p, q, flip, ux, uy } of way.joins) {
    const a = p, b = (p + 1) % m, c = q, d = (q + 1) % m;
    const r1 = new Float64Array(cols), r2 = new Float64Array(cols);
    r1[2 * d] += 1; r1[2 * c] -= 1; r2[2 * d + 1] += 1; r2[2 * c + 1] -= 1;
    const put = (k, s) => {
      if (flip) { r1[2 * k] -= s * ux; r2[2 * k + 1] += s * ux; }
      else {
        r1[2 * k] -= s * ux; r1[2 * k + 1] += s * uy;
        r2[2 * k] -= s * uy; r2[2 * k + 1] -= s * ux;
      }
    };
    if (flip) { put(b, 1); put(a, -1); } else { put(a, 1); put(b, -1); }
    rows.push(r1, r2);
  }
  // orthonormal basis of the corners that satisfy them
  const ortho = (list, v) => {
    for (let pass = 0; pass < 2; pass++) for (const u of list) {
      let s = 0; for (let i = 0; i < cols; i++) s += u[i] * v[i];
      for (let i = 0; i < cols; i++) v[i] -= s * u[i];
    }
    const l = Math.hypot(...v);
    if (l < 1e-9) return false;
    for (let i = 0; i < cols; i++) v[i] /= l;
    list.push(v); return true;
  };
  const span = []; rows.forEach((r) => ortho(span, r));
  const fixed = span.length, all = span.slice();
  for (let i = 0; i < cols; i++) { const e = new Float64Array(cols); e[i] = 1; ortho(all, e); }
  const free = all.slice(fixed), D = free.length;
  way.m = m; way.D = D;
  way.M = Array.from({ length: cols }, (_, r) => Float64Array.from(free, (f) => f[r]));
  const mix = (f) => { // two rows, linear in the free numbers
    const x = new Float64Array(D), y = new Float64Array(D);
    f((k, xx, xy, yx, yy) => {
      for (let i = 0; i < D; i++) {
        const X = way.M[2 * k][i], Y = way.M[2 * k + 1][i];
        x[i] += xx * X + xy * Y; y[i] += yx * X + yy * Y;
      }
    });
    return [x, y];
  };
  for (const j of way.joins) {
    const a = j.p, b = (j.p + 1) % m;
    j.t = mix((add) => {
      add(j.q, 1, 0, 0, 1);
      if (j.flip) add(a, -j.ux, 0, 0, j.ux);
      else add(b, -j.ux, j.uy, -j.uy, -j.ux);
    });
  }
  way.halves = way.half.map((e) => ({ e, t: mix((add) => { add(e, 1, 0, 0, 1); add((e + 1) % m, 1, 0, 0, 1); }) }));
  way.nv = Math.max(...way.v) + 1;
  way.cost = Array(way.nv).fill(0); way.v.forEach((x) => way.cost[x]++);
  way.flips = way.joins.some((j) => j.flip);
}
WAYS.forEach(prepare);

// work space
const H = new Float64Array(144), B = [new Float64Array(12), new Float64Array(12)], at = new Int32Array(8), len = new Int32Array(8);

// goal: { x, y, w } arrays of N. Returns how far the nearest fitting outline is.
function solve(goal, way, k, off, build) {
  const { x, y, w } = goal, { m, D, M } = way, cols = way.flips ? 2 : 1;
  let p = off;
  for (let i = 0; i < m; i++) { at[i] = p % N; len[i] = k[way.v[i]]; p += len[i]; }
  for (let i = 0; i < D * D; i++) H[i] = 0;
  for (let i = 0; i < D; i++) B[0][i] = B[1][i] = 0;
  let c00 = 0, c01 = 0, c11 = 0;
  const row = (r, mu, d0, d1) => { // one equation r.s = d, weight mu
    for (let i = 0; i < D; i++) {
      const ri = r[i] * mu;
      B[0][i] += ri * d0; B[1][i] += ri * d1;
      for (let j = 0; j <= i; j++) H[i * D + j] += ri * r[j];
    }
  };
  for (let i = 0; i < m; i++) {
    const a = at[i], X = x[a], Y = y[a], g = w[a];
    row(M[2 * i], g, X, -Y); row(M[2 * i + 1], g, Y, X);
    const s = g * (X * X + Y * Y); c00 += s; c11 += s;
  }
  for (const j of way.joins) {
    const a0 = at[j.p], b0 = at[j.q], L = len[j.p];
    let mu = 0, sx = 0, sy = 0, ex = 0, ey = 0;
    for (let i = 1; i < L; i++) {
      const a = (a0 + i) % N, b = (b0 + (j.flip ? i : L - i)) % N;
      const g = w[a] * w[b] / (w[a] + w[b]);
      if (j.flip) {
        // the drawing, and the drawing turned a quarter: any angle is a mix of the two
        const dx = x[b] - j.ux * x[a], dy = y[b] + j.ux * y[a];
        const fx = -y[b] + j.ux * y[a], fy = x[b] + j.ux * x[a];
        sx += g * dx; sy += g * dy; ex += g * fx; ey += g * fy; mu += g;
        c00 += g * (dx * dx + dy * dy); c11 += g * (fx * fx + fy * fy); c01 += g * (dx * fx + dy * fy);
      } else {
        const dx = x[b] - (j.ux * x[a] - j.uy * y[a]), dy = y[b] - (j.uy * x[a] + j.ux * y[a]);
        const s = g * (dx * dx + dy * dy);
        sx += g * dx; sy += g * dy; ex -= g * dy; ey += g * dx; mu += g; c00 += s; c11 += s;
      }
    }
    if (mu > 0) { row(j.t[0], mu, sx / mu, ex / mu); row(j.t[1], mu, sy / mu, ey / mu); }
  }
  for (const h of way.halves) {
    const a0 = at[h.e], L = len[h.e];
    let mu = 0, sx = 0, sy = 0;
    for (let i = 1; i < L; i++) {
      const a = (a0 + i) % N, b = (a0 + L - i) % N;
      const g = 0.5 * w[a] * w[b] / (w[a] + w[b]), dx = x[a] + x[b], dy = y[a] + y[b];
      const s = g * (dx * dx + dy * dy);
      sx += g * dx; sy += g * dy; mu += g; c00 += s; c11 += s;
    }
    if (mu > 0) { row(h.t[0], mu, sx / mu, -sy / mu); row(h.t[1], mu, sy / mu, sx / mu); }
  }
  // Cholesky
  for (let i = 0; i < D; i++) for (let j = 0; j <= i; j++) {
    let s = H[i * D + j];
    for (let q = 0; q < j; q++) s -= H[i * D + q] * H[j * D + q];
    if (i === j) { if (s < 1e-12) return Infinity; H[i * D + i] = Math.sqrt(s); } else H[i * D + j] = s / H[j * D + j];
  }
  for (let c = 0; c < cols; c++) for (let i = 0; i < D; i++) {
    let s = B[c][i]; for (let q = 0; q < i; q++) s -= H[i * D + q] * B[c][q];
    B[c][i] = s / H[i * D + i];
  }
  let cs = 1, sn = 0, e;
  for (let i = 0; i < D; i++) c00 -= B[0][i] * B[0][i];
  if (cols === 2) {
    for (let i = 0; i < D; i++) { c11 -= B[1][i] * B[1][i]; c01 -= B[0][i] * B[1][i]; }
    const mid = (c00 + c11) / 2, r = Math.hypot((c00 - c11) / 2, c01);
    e = mid - r;
    const th = 0.5 * Math.atan2(-2 * c01, c11 - c00);
    cs = Math.cos(th); sn = Math.sin(th);
  } else e = c00;
  if (!build) return e;

  // the outline itself, and the moves that carry it to its neighbours
  const s = new Float64Array(D);
  for (let i = D - 1; i >= 0; i--) {
    let q = cs * B[0][i] + (cols === 2 ? sn * B[1][i] : 0);
    for (let j = i + 1; j < D; j++) q -= H[j * D + i] * s[j];
    s[i] = q / H[i * D + i];
  }
  const dot = (r) => { let q = 0; for (let i = 0; i < D; i++) q += r[i] * s[i]; return q; };
  const gx = Float64Array.from(x, (_, i) => cs * x[i] - sn * y[i]), gy = Float64Array.from(x, (_, i) => sn * x[i] + cs * y[i]);
  const ox = new Float64Array(N), oy = new Float64Array(N), moves = [];
  for (let i = 0; i < m; i++) { ox[at[i]] = dot(M[2 * i]); oy[at[i]] = dot(M[2 * i + 1]); }
  for (const j of way.joins) {
    const tx = dot(j.t[0]), ty = dot(j.t[1]), a0 = at[j.p], b0 = at[j.q], L = len[j.p];
    for (let i = 1; i < L; i++) {
      const a = (a0 + i) % N, b = (b0 + (j.flip ? i : L - i)) % N, wa = w[a] / (w[a] + w[b]), wb = 1 - wa;
      const qx = gx[b] - tx, qy = gy[b] - ty;
      const bx = j.flip ? j.ux * qx : j.ux * qx + j.uy * qy, by = j.flip ? -j.ux * qy : -j.uy * qx + j.ux * qy;
      const px = wa * gx[a] + wb * bx, py = wa * gy[a] + wb * by;
      ox[a] = px; oy[a] = py;
      ox[b] = (j.flip ? j.ux * px : j.ux * px - j.uy * py) + tx;
      oy[b] = (j.flip ? -j.ux * py : j.uy * px + j.ux * py) + ty;
    }
    moves.push({ f: j.flip, ux: j.ux, uy: j.uy, tx, ty });
  }
  for (const h of way.halves) {
    const tx = dot(h.t[0]), ty = dot(h.t[1]), a0 = at[h.e], L = len[h.e];
    for (let i = 1; i < L; i++) {
      const a = (a0 + i) % N, b = (a0 + L - i) % N, wa = w[a] / (w[a] + w[b]);
      ox[a] = wa * gx[a] + (1 - wa) * (tx - gx[b]); oy[a] = wa * gy[a] + (1 - wa) * (ty - gy[b]);
    }
    moves.push({ f: false, ux: -1, uy: 0, tx, ty });
  }
  calm(ox, oy, at, m);
  // turn everything back so that the drawing stays the way up it was drawn
  const X = new Float64Array(N), Y = new Float64Array(N);
  for (let i = 0; i < N; i++) { X[i] = cs * ox[i] + sn * oy[i]; Y[i] = -sn * ox[i] + cs * oy[i]; }
  for (const g of moves) {
    const tx = cs * g.tx + sn * g.ty, ty = -sn * g.tx + cs * g.ty;
    if (g.f) { // conj, then turn by -2 theta
      const c2 = cs * cs - sn * sn, s2 = 2 * cs * sn;
      const ux = g.ux * c2, uy = -g.ux * s2; g.ux = ux; g.uy = uy;
    }
    g.tx = tx; g.ty = ty;
  }
  return { e, x: X, y: Y, moves, corners: Array.from(at.subarray(0, m)) };
}

// Two stretches that disagree leave a stutter in the line. Take it out, looking
// only at the line close by, so answering stretches are smoothed alike and the
// pieces still meet exactly. Real corners bend one way and are left alone.
function calm(x, y, at, m) {
  const fast = new Uint8Array(N); for (let i = 0; i < m; i++) fast[at[i]] = 1;
  for (let pass = 0; pass < 3; pass++) {
    const X = x.slice(), Y = y.slice(), t = new Float64Array(N);
    for (let i = 0; i < N; i++) if (!fast[i]) {
      const a = (i + N - 1) % N, b = (i + 1) % N, ux = X[i] - X[a], uy = Y[i] - Y[a], vx = X[b] - X[i], vy = Y[b] - Y[i];
      t[i] = Math.atan2(ux * vy - uy * vx, ux * vx + uy * vy);
    }
    for (let i = 0; i < N; i++) if (!fast[i] && Math.abs(t[i]) > 0.2) {
      const a = (i + N - 1) % N, b = (i + 1) % N;
      if (t[i] * t[a] < -0.02 || t[i] * t[b] < -0.02) { x[i] = (X[a] + 2 * X[i] + X[b]) / 4; y[i] = (Y[a] + 2 * Y[i] + Y[b]) / 4; }
    }
  }
}

// moves of the plane: z -> u z + t, or u conj(z) + t
const still0 = { f: false, ux: 1, uy: 0, tx: 0, ty: 0 };
const go = (g, x, y) => (g.f
  ? [g.ux * x + g.uy * y + g.tx, g.uy * x - g.ux * y + g.ty]
  : [g.ux * x - g.uy * y + g.tx, g.uy * x + g.ux * y + g.ty]);
function after(g, h) { // g after h
  const [tx, ty] = go(g, h.tx, h.ty);
  const hy = g.f ? -h.uy : h.uy;
  return { f: g.f !== h.f, ux: g.ux * h.ux - g.uy * hy, uy: g.uy * h.ux + g.ux * hy, tx, ty };
}
function undo(g) {
  // direct: conj(u)(z - t); flipped: u conj(z - t)
  const ux = g.ux, uy = g.f ? g.uy : -g.uy;
  const h = { f: g.f, ux, uy, tx: 0, ty: 0 }, [a, b] = go(h, g.tx, g.ty);
  h.tx = -a; h.ty = -b; return h;
}

function crosses(x, y) {
  const n = x.length;
  for (let i = 0; i < n; i++) {
    const i1 = (i + 1) % n, ax = x[i], ay = y[i], bx = x[i1], by = y[i1];
    for (let j = i + 2; j < n; j++) {
      const j1 = (j + 1) % n; if (j1 === i) continue;
      const cx = x[j], cy = y[j], dx = x[j1], dy = y[j1];
      const o1 = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax), o2 = (bx - ax) * (dy - ay) - (by - ay) * (dx - ax);
      if (o1 * o2 >= 0) continue;
      const o3 = (dx - cx) * (ay - cy) - (dy - cy) * (ax - cx), o4 = (dx - cx) * (by - cy) - (dy - cy) * (bx - cx);
      if (o3 * o4 < 0) return true;
    }
  }
  return false;
}
const area = (x, y) => { let s = 0; for (let i = 0, n = x.length; i < n; i++) { const j = (i + 1) % n; s += x[i] * y[j] - x[j] * y[i]; } return s / 2; };

let seed = 7;
const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };

// A search that can be put down and picked up: each call to next() works for
// about `ms` and returns false when there is nothing left to try.
function search(goal, taste = null) {
  const size = goal.x.reduce((s, v, i) => s + v * v + goal.y[i] ** 2, 0);
  const best = WAYS.map(() => []); let tries = 0, way = 0, start = 0;
  const STARTS = 46;
  function climb(wi) {
    const W = WAYS[wi], k = Array(W.nv).fill(1);
    let left = N - W.cost.reduce((a, b) => a + b, 0);
    // random cuts that add up to the whole outline
    const share = k.map(() => -Math.log(1 - rnd())), sum = share.reduce((a, b) => a + b, 0);
    for (let i = 0; i < W.nv; i++) { const add = Math.min(Math.floor(left / W.cost[i]), Math.round(share[i] / sum * N / W.cost[i])); k[i] += Math.max(0, add); left -= Math.max(0, add) * W.cost[i]; }
    for (let i = 0; i < W.nv && left > 0; i++) { const add = Math.floor(left / W.cost[i]); k[i] += add; left -= add * W.cost[i]; }
    if (left) return;
    let off = Math.floor(rnd() * N), e = solve(goal, W, k, off); tries++;
    for (let step = 6; step >= 1; step = step > 1 ? step >> 1 : 0) {
      let better = true;
      while (better) {
        better = false;
        const test = (o) => { const f = solve(goal, W, k, o); tries++; if (f < e - 1e-9) { e = f; off = o; better = true; return true; } return false; };
        test((off + step) % N) || test((off - step + N) % N);
        for (let i = 0; i < W.nv; i++) for (let j = 0; j < W.nv; j++) {
          if (i === j) continue;
          const di = step * W.cost[j], dj = step * W.cost[i], g = W.cost[i] === W.cost[j] ? W.cost[i] : 1;
          const a = di / g, b = dj / g; if (k[j] - b < 1) continue;
          k[i] += a; k[j] -= b;
          if (!(test(off) || test((off - a + N) % N) || test((off + b) % N))) { k[i] -= a; k[j] += b; }
        }
      }
    }
    const list = best[wi];
    if (list.some((c) => Math.abs(c.e - e) < 1e-7 * size)) return;
    list.push({ way: wi, k: k.slice(), off, e }); list.sort((a, b) => a.e - b.e); if (list.length > 6) list.pop();
  }
  const usable = (c) => {
    if (c.fit === undefined) {
      const f = solve(goal, WAYS[c.way], c.k, c.off, true);
      c.fit = f && !crosses(f.x, f.y) && area(f.x, f.y) > 0 ? f : null;
      c.err = c.e / size;
    }
    return c.fit;
  };
  return {
    get tries() { return tries; },
    get way() { return way; },
    next(ms) {
      const t = performance.now();
      while (way < WAYS.length) {
        climb(way);
        if (++start >= STARTS) { start = 0; way++; return way < WAYS.length; }
        if (performance.now() - t > ms) break;
      }
      return way < WAYS.length;
    },
    best(wi) { return best[wi].find(usable) || null; },
    all() {
      return best.map((l) => l.find(usable)).filter(Boolean)
        .map((c) => ({ ...c, cost: c.err * (taste ? taste[c.way] : 1) })).sort((a, b) => a.cost - b.cost);
    },
  };
}
const refit = (goal, c) => solve(goal, WAYS[c.way], c.k, c.off, true);

// ---------------------------------------------------------------------------
// The floor.
// ---------------------------------------------------------------------------
const SPOTS = [[0.22, 0.2], [0.78, 0.2], [0.22, 0.8], [0.78, 0.8]];
const SAY = [['Draw', 'any shape'], ['Pull', 'this line'], ['Now mark', 'its inside']];
const UNIT = 100; // a tile is always UNIT x UNIT in area; the view decides how big that looks

// The first line on the floor: a hand, thumb out. Finger: root, tip, half widths.
const FINGERS = [[-58, 20, -110, -42, 15, 11], [-34, -32, -68, -98, 11, 8.8], [-8, -42, -16, -120, 11, 8.8], [18, -38, 38, -108, 11, 8.8], [40, -20, 82, -71, 10.1, 7.9]];
const WEBS = [[-50, -6], [-21, -40], [5, -44], [30, -34]];
const HEEL = [[[-34, 112], [-46, 70]], [[50, 40], [40, 80], [36, 112]]];
const OPENING = { way: 4, k: [4, 30, 32, 13], off: 8 };

function openHand() {
  const o = HEEL[0].slice();
  FINGERS.forEach(([x0, y0, x1, y1, r0, r1], i) => {
    const a = Math.atan2(y1 - y0, x1 - x0), nx = Math.sin(a), ny = -Math.cos(a), mx = (x0 + x1) / 2, my = (y0 + y1) / 2, r = (r0 + r1) * 0.52;
    o.push([x0 + nx * r0, y0 + ny * r0], [mx + nx * r, my + ny * r]);
    for (let t = -2; t <= 2; t++) o.push([x1 + r1 * Math.cos(a + t * Math.PI / 4), y1 + r1 * Math.sin(a + t * Math.PI / 4)]);
    o.push([mx - nx * r, my - ny * r], [x0 - nx * r0, y0 - ny * r0]);
    if (WEBS[i]) o.push(WEBS[i]);
  });
  return curve(o.concat(HEEL[1]), 10);
}

function curve(P, steps) { // through the points, closed
  const o = [], n = P.length;
  for (let i = 0; i < n; i++) {
    const a = P[(i - 1 + n) % n], b = P[i], c = P[(i + 1) % n], d = P[(i + 2) % n];
    for (let s = 0; s < steps; s++) {
      const t = s / steps, t2 = t * t, t3 = t2 * t;
      o.push([0, 1].map((q) => 0.5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t2 + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t3)));
    }
  }
  return o;
}

const far = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const xs = (P) => P.map((p) => p[0]), ys = (P) => P.map((p) => p[1]);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const box = (P) => { const x = xs(P), y = ys(P); return [Math.min(...x), Math.min(...y), Math.max(...x), Math.max(...y)]; };
function inside(P, x, y) {
  let c = false;
  for (let i = 0, j = P.length - 1; i < P.length; j = i++) if ((P[i][1] > y) !== (P[j][1] > y) && x < (P[j][0] - P[i][0]) * (y - P[i][1]) / (P[j][1] - P[i][1]) + P[i][0]) c = !c;
  return c;
}

// Any mess on a small sheet, turned into clean outlines, largest first.
function trace(paint, w, h) {
  const G = 190, s = (G - 14) / Math.max(w, h), cv = document.createElement('canvas');
  cv.width = Math.ceil(w * s) + 14; cv.height = Math.ceil(h * s) + 14;
  const c = cv.getContext('2d', { willReadFrequently: true });
  c.setTransform(s, 0, 0, s, 7, 7); paint(c);
  const W = cv.width, Hh = cv.height, px = c.getImageData(0, 0, W, Hh).data;
  const on = (x, y) => x >= 0 && y >= 0 && x < W && y < Hh && px[(y * W + x) * 4 + 3] > 110;
  const next = new Map(), key = (x, y) => y * (W + 1) + x;
  const link = (x0, y0, x1, y1) => { const k = key(x0, y0); (next.get(k) || next.set(k, []).get(k)).push([x1, y1]); };
  for (let y = 0; y < Hh; y++) for (let x = 0; x < W; x++) if (on(x, y)) {
    if (!on(x, y - 1)) link(x, y, x + 1, y);
    if (!on(x + 1, y)) link(x + 1, y, x + 1, y + 1);
    if (!on(x, y + 1)) link(x + 1, y + 1, x, y + 1);
    if (!on(x - 1, y)) link(x, y + 1, x, y);
  }
  const loops = [];
  while (next.size) {
    const k0 = next.keys().next().value; let k = k0, P = [];
    do {
      const l = next.get(k); if (!l) break;
      const p = l.pop(); if (!l.length) next.delete(k);
      P.push(p); k = key(p[0], p[1]);
    } while (k !== k0);
    if (P.length < 14) continue;
    for (let r = 0; r < 5; r++) P = P.map((p, i) => { const a = P[(i - 1 + P.length) % P.length], b = P[(i + 1) % P.length]; return [(a[0] + 2 * p[0] + b[0]) / 4, (a[1] + 2 * p[1] + b[1]) / 4]; });
    loops.push(P.map((p) => [(p[0] - 7) / s, (p[1] - 7) / s]));
  }
  return loops.map((P) => ({ P, a: area(xs(P), ys(P)) })).sort((p, q) => Math.abs(q.a) - Math.abs(p.a));
}

// A drawn stroke becomes a closed thing. p: [x, y, time]
function closeUp(p) {
  let P = p.filter((q, i) => !i || far(q, p[i - 1]) > 0.5);
  if (P.length < 3) return null;
  // people overshoot or stop short: join the two ends where they come nearest
  const n = P.length, part = Math.max(1, Math.floor(n * 0.22));
  let best = Infinity, a = 0, b = n - 1;
  for (let i = 0; i < part; i++) for (let j = n - part; j < n; j++) { const d = far(P[i], P[j]); if (j > i + 2 && d < best - 0.01) { best = d; a = i; b = j; } }
  if (best < 0.7 * far(P[0], P[n - 1])) P = P.slice(a, b + 1);
  let L = 0; for (let i = 1; i < P.length; i++) L += far(P[i], P[i - 1]);
  if (L < 24) return null;
  const A = Math.abs(area(xs(P), ys(P))), ring = L + far(P[0], P[P.length - 1]);
  const S = P.length > 260 ? P.filter((_, i) => i % Math.ceil(P.length / 260) === 0) : P;
  if (A / (ring * ring) < 0.012 || crosses(xs(S), ys(S))) { // a bare line, or a line over itself: it has thickness
    const thick = A / (ring * ring) < 0.012 ? L * 0.2 : L * 0.02;
    const [x0, y0, x1, y1] = box(P), m = thick;
    const loops = trace((c) => {
      c.translate(m - x0, m - y0); c.lineJoin = c.lineCap = 'round'; c.lineWidth = thick;
      c.beginPath(); P.forEach((q) => c.lineTo(q[0], q[1])); c.stroke();
      if (thick < L * 0.1) { c.closePath(); c.fill(); }
    }, x1 - x0 + 2 * m, y1 - y0 + 2 * m);
    if (!loops.length) return null;
    return loops[0].P.map(([x, y]) => [x + x0 - m, y + y0 - m]);
  }
  for (let r = 0; r < 2; r++) P = P.map((q, i) => (i && i < P.length - 1 ? [(P[i - 1][0] + 2 * q[0] + P[i + 1][0]) / 4, (P[i - 1][1] + 2 * q[1] + P[i + 1][1]) / 4, q[2]] : q));
  return P;
}

// N evenly spaced points; the ones nearest a corner sit on it. Also where the hand was slow.
function toGoal(P) {
  if (area(xs(P), ys(P)) < 0) P = P.slice().reverse();
  const Q = P.concat([P[0]]), L = [0];
  for (let i = 1; i < Q.length; i++) L.push(L[i - 1] + far(Q[i], Q[i - 1]));
  const all = L[L.length - 1], spot = (d) => {
    d = ((d % all) + all) % all; let lo = 0, hi = L.length - 1;
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (L[m] <= d) lo = m; else hi = m; }
    const u = (d - L[lo]) / (L[hi] - L[lo] || 1); return [Q[lo][0] + u * (Q[hi][0] - Q[lo][0]), Q[lo][1] + u * (Q[hi][1] - Q[lo][1]), lo];
  };
  const M = N * 4, step = all / M, fine = Array.from({ length: M }, (_, i) => spot(i * step));
  const bend = fine.map((p, i) => { const a = fine[(i - 4 + M) % M], b = fine[(i + 4) % M]; return Math.abs(Math.atan2((p[0] - a[0]) * (b[1] - p[1]) - (p[1] - a[1]) * (b[0] - p[0]), (p[0] - a[0]) * (b[0] - p[0]) + (p[1] - a[1]) * (b[1] - p[1]))); });
  const R = Array.from({ length: N }, (_, i) => {
    let at = i * 4;
    for (let d = -2; d <= 2; d++) { const j = (i * 4 + d + M) % M; if (bend[j] > 0.75 && bend[j] > bend[at] + 0.05) at = j; }
    return fine[at];
  });
  const slow = Array(N).fill(0.5);
  if (P[0].length > 2) {
    const v = R.map((r) => { const i = clamp(r[2], 1, P.length - 1); return far(P[i], P[i - 1]) / Math.max(1, Math.abs(P[i][2] - P[i - 1][2])); });
    const mean = v.reduce((a, b) => a + b, 0) / N || 1;
    for (let i = 0; i < N; i++) { let s = 0; for (let d = -4; d <= 4; d++) s += v[(i + d + N) % N]; slow[i] = clamp(1.05 - 0.5 * s / 9 / mean, 0, 1); }
  } else R.forEach((r, i) => { slow[i] = 0.5 + 0.32 * Math.sin(i * 0.41 + 1) * Math.sin(i * 0.17); });
  const A = area(xs(R), ys(R)), s = UNIT / Math.sqrt(A);
  let cx = 0, cy = 0; R.forEach((r, i) => { const q = R[(i + 1) % N], c = r[0] * q[1] - q[0] * r[1]; cx += (r[0] + q[0]) * c; cy += (r[1] + q[1]) * c; });
  cx /= 6 * A; cy /= 6 * A;
  return { x: Float64Array.from(R, (r) => (r[0] - cx) * s), y: Float64Array.from(R, (r) => (r[1] - cy) * s), w: new Float64Array(N).fill(1), slow, k: 1 / s, cx, cy };
}

// places: up to four [name, address] pairs to write on the pieces.
// cover: on a shelf, a function giving the scale the picture is shown at. The tool then draws once, that sharp, and rests.
export default function mount(root, { look, onLook, still, cover, places = [] }) {
  const make = (tag, cls, into = root) => { const e = document.createElement(tag); if (cls) e.className = cls; into.append(e); return e; };
  root.textContent = '';
  const cv = make('canvas', 'floor'), c = cv.getContext('2d');
  cv.tabIndex = 0; cv.setAttribute('role', 'application');
  cv.setAttribute('aria-label', 'A floor made of one shape. Draw another shape, or type a letter, and the floor is laid again to fit it. Left and right choose a place on the line, up and down pull it, Enter lays the same shape another way.');
  const under = document.createElement('canvas'), u = under.getContext('2d');
  const pad = make('div', 'pad'), say = make('p', 'say'), nav = make('nav');
  if (places.length) nav.setAttribute('aria-label', 'Parts of the site'); else nav.hidden = true;
  const names = places.map(([t, href]) => { const a = make('a', '', nav); a.href = href; a.textContent = t; a.draggable = false; return a; });

  let L = look(), S = [0, 0], dpr = 1;
  let goal, fit, cand, list = [], turnNo = 0, marks = [], tiles = [], view = { k: 1, cx: 0, cy: 0 };
  let first = true, pulled = false, marked = false, mode = 'rest', pen = null, pencil = [], lay = null, pull = null, hot = -1, keyAt = -1, quiet = null, frame = 0, seen = true;
  // The machine's habits. It does not care for plain sliding. Each time you
  // send a floor away it trusts that way less; each time you work on one, more.
  const taste = [1.7, 1, 1, 1.15, 0.95, 0.9, 1.1, 1.05, 1.05];
  // And it watches where on a line you pull: hollows, plain stretches or tips.
  // What you have fought for once, it holds on to harder in the next drawing.
  const care = [1.3, 1, 1.7];
  const kind = (G, i) => {
    const a = (i + N - 3) % N, b = (i + 3) % N, ux = G.x[i] - G.x[a], uy = G.y[i] - G.y[a], vx = G.x[b] - G.x[i], vy = G.y[b] - G.y[i];
    const t = Math.atan2(ux * vy - uy * vx, ux * vx + uy * vy); return t < -0.4 ? 0 : t > 0.6 ? 2 : 1;
  };

  // --- colour -------------------------------------------------------------
  let ink, paper, tone, mid, hand, faint, fills = [], words = [];
  const light = (col) => {
    const v = col[0] === '#' ? [1, 3, 5].map((i) => parseInt(col.slice(i, i + 2), 16)) : col.match(/[\d.]+/g).map(Number);
    const [r, g, b] = v.map((q) => (q / 255 <= 0.03928 ? q / 255 / 12.92 : ((q / 255 + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const apart = (a, b) => { const x = light(a), y = light(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
  function mix() {
    const k = L.colours;
    ink = k.fg; paper = k.bg; faint = k.muted;
    hand = L.bw ? '#d03a1b' : k.accent;
    mid = L.bw ? (L.dark ? k.border : k.soft) : k.saffron; tone = L.bw ? k.bg : k.soft;
    fills = [mid, ink, tone, faint];
    words = fills.map((f) => (apart(f, ink) >= apart(f, paper) ? ink : paper));
    root.style.setProperty('--ink', ink); root.style.setProperty('--paper', paper);
  }

  // --- the piece ----------------------------------------------------------
  let shape, path, lines, hatch, drawn = [];
  const SMOOTH = 4;
  function cut(X, Y, press) { // the outline as paths, in tile units
    const P = curve(Array.from(X, (x, i) => [x, Y[i]]), SMOOTH);
    path = new Path2D(); P.forEach((p, i) => (i ? path.lineTo(p[0], p[1]) : path.moveTo(p[0], p[1]))); path.closePath();
    shape = P;
    lines = Array.from({ length: 5 }, () => new Path2D());
    let was = -1;
    for (let i = 0; i < N; i++) {
      const b = clamp(Math.round(press[i] * 4), 0, 4);
      if (b !== was) lines[b].moveTo(P[i * SMOOTH][0], P[i * SMOOTH][1]);
      for (let j = 1; j <= SMOOTH; j++) { const p = P[(i * SMOOTH + j) % P.length]; lines[b].lineTo(p[0], p[1]); }
      was = b;
    }
    // hatching runs across the grain of the piece, so you can see which way it has been turned
    let xx = 0, yy = 0, xy = 0; P.forEach(([x, y]) => { xx += x * x; yy += y * y; xy += x * y; });
    const th = 0.5 * Math.atan2(2 * xy, xx - yy) + 0.72, cs = Math.cos(th), sn = Math.sin(th), gap = Math.max(5, S[0] * 0.0088) / view.k;
    const across = P.map(([x, y]) => -sn * x + cs * y), along = P.map(([x, y]) => cs * x + sn * y);
    const lo = Math.min(...across), hi = Math.max(...across), a0 = Math.min(...along), a1 = Math.max(...along);
    hatch = new Path2D();
    for (let d = lo + gap * 0.6, i = 1; d < hi; d += gap, i++) {
      const j = Math.sin(i * 12.9898) * gap * 0.22, q = Math.sin(i * 4.1414) * gap * 0.22;
      hatch.moveTo(cs * a0 - sn * (d + j), sn * a0 + cs * (d + j)); hatch.lineTo(cs * a1 - sn * (d + q), sn * a1 + cs * (d + q));
    }
    drawn = marks.map((m) => { // marks move with the line around them
      const o = new Path2D(), Q = [];
      m.P.forEach(([x, y]) => {
        let sx = 0, sy = 0, sw = 0;
        for (let j = 0; j < N; j++) { const d = (x - m.x[j]) ** 2 + (y - m.y[j]) ** 2 + 4, g = 1 / (d * d); sx += g * (X[j] - m.x[j]); sy += g * (Y[j] - m.y[j]); sw += g; }
        Q.push([x + sx / sw, y + sy / sw]);
      });
      Q.forEach((q, i) => o[i ? 'lineTo' : 'moveTo'](q[0], q[1]));
      if (m.shut) o.closePath();
      return { o, Q, dot: m.dot, hole: m.hole };
    });
  }

  // --- the floor ----------------------------------------------------------
  const px = (x, y) => [view.cx + view.k * x, view.cy + view.k * y];
  const un = (x, y) => [(x - view.cx) / view.k, (y - view.cy) / view.k];
  function spread() { // lay pieces outward from yours until the square is covered
    const way = WAYS[cand.way], gens = [...fit.moves, ...fit.moves.map(undo)], pose = [...way.tint, ...way.tint.map((p) => p.map((_, i) => p.indexOf(i)))];
    let r = 0; for (let i = 0; i < N; i++) r = Math.max(r, Math.hypot(fit.x[i], fit.y[i]));
    const [ox, oy] = un(S[0] / 2, S[1] / 2), R = Math.hypot(S[0], S[1]) / 2 / view.k + r * 1.25;
    let cx = 0, cy = 0; for (let i = 0; i < N; i++) { cx += fit.x[i] / N; cy += fit.y[i] / N; }
    const out = [{ g: still0, from: -1, by: -1, p: pose[0].map((_, i) => i), at: [cx, cy] }];
    for (let i = 0; i < out.length && out.length < 420; i++) for (let j = 0; j < gens.length; j++) {
      const g = after(out[i].g, gens[j]), at = go(g, cx, cy);
      if (Math.hypot(at[0] - ox, at[1] - oy) > R) continue;
      if (out.some((t) => t.g.f === g.f && Math.hypot(t.at[0] - at[0], t.at[1] - at[1]) < 3 && Math.hypot(t.g.ux - g.ux, t.g.uy - g.uy) < 0.1)) continue;
      out.push({ g, from: i, by: j, p: pose[j].map((v) => out[i].p[v]), at });
    }
    out.forEach((t) => { t.c = t.p[0]; t.d = Math.hypot(t.at[0] - cx, t.at[1] - cy); });
    tiles = out;
  }
  function move() { // same floor, new moves
    const gens = [...fit.moves, ...fit.moves.map(undo)];
    for (let i = 1; i < tiles.length; i++) tiles[i].g = after(tiles[tiles[i].from].g, gens[tiles[i].by]);
  }

  // The largest place for a word inside a piece: s is how much room there is.
  function room(g, w, h, k, angles, keepOff = []) {
    const P = shape.map((p) => go(g, p[0], p[1])).map(([x, y]) => [x * k, y * k]), [x0, y0, x1, y1] = box(P);
    let best = null;
    for (let i = 1; i < 12; i++) for (let j = 1; j < 12; j++) {
      const x = x0 + (x1 - x0) * i / 12, y = y0 + (y1 - y0) * j / 12;
      if (!inside(P, x, y)) continue;
      for (const a of angles) {
        const cs = Math.cos(a), sn = Math.sin(a); let s = 9;
        for (let q = 0; q < P.length; q += 2) { const dx = P[q][0] - x, dy = P[q][1] - y, m = Math.max(Math.abs(cs * dx + sn * dy) / w, Math.abs(cs * dy - sn * dx) / h); if (m < s) s = m; }
        for (const [p, q] of keepOff) { const dx = p * k - x, dy = q * k - y, m = Math.max(Math.abs(cs * dx + sn * dy) / w, Math.abs(cs * dy - sn * dx) / h); if (m < s) s = m; }
        const v = Math.min(s, 1.15) + 0.06 * Math.min(s, 2) - 0.32 * Math.abs(a);
        if (!best || v > best.v) best = { v, s, x: x / k, y: y / k, a };
      }
    }
    return best;
  }
  const LEAN = [0, -0.14, 0.14, -0.3, 0.3, -0.46, 0.46];
  const size = () => (S[0] < 480 ? 16 : clamp(S[0] * 0.0315, 17, 25));
  let wide = [];
  function measure() {
    c.font = `${size()}px ${getComputedStyle(say).fontFamily}`;
    wide = places.map(([t]) => c.measureText(t).width / 2 + 5);
  }
  function settle(k0) { // how big the pieces are, and which four carry the names
    const small = Math.min(S[0], S[1]), h = size() * 0.56 + 2;
    const memo = new Map();
    const roomFor = (t, i, k) => { const id = [i, t.g.f, t.g.ux.toFixed(2), t.g.uy.toFixed(2), k.toFixed(3)].join(); if (!memo.has(id)) memo.set(id, room({ ...t.g, tx: 0, ty: 0 }, wide[i], h, k, LEAN)); return memo.get(id); };
    let k = k0 || small / (S[0] < 480 ? 3.3 : first ? 4.5 : 4.9) / Math.sqrt(Math.abs(area(fit.x, fit.y)));
    for (let go2 = 0; names.length && go2 < 5 && !k0; go2++) { // make room for a name
      view.k = k; spread();
      const poses = new Map(tiles.slice(0, 40).map((t) => [[t.g.f, t.g.ux.toFixed(2), t.g.uy.toFixed(2)].join(), t]));
      const got = Math.max(...[...poses.values()].map((t) => roomFor(t, 0, k)?.s || 0));
      if (got >= 1.02) break;
      k *= 1.09;
    }
    view.k = k; spread();
    tiles.forEach((t) => { t.name = -1; });
    names.forEach((el, i) => {
      let best = null; const [sx, sy] = SPOTS[i];
      tiles.forEach((t, n) => {
        if (!n || t.name >= 0) return;
        const [qx, qy] = px(...t.at); if (qx < -90 || qy < -90 || qx > S[0] + 90 || qy > S[1] + 90) return;
        if ((qx - S[0] / 2) * (sx - 0.5) < -S[0] * 0.06 || (qy - S[1] / 2) * (sy - 0.5) < -S[1] * 0.06) return;
        const r = roomFor(t, i, k); if (!r) return;
        const lx = r.x + t.g.tx, ly = r.y + t.g.ty, [x, y] = px(lx, ly);
        if (x - wide[i] < 6 || x + wide[i] > S[0] - 6 || y - h < 6 || y + h > S[1] - 6) return;
        let v = 5 * Math.min(r.s, 1.05) + (t.c === 1 ? 1.3 : t.c === 2 ? 0 : 0.3) - 0.5 * Math.abs(r.a) - 1.5 * Math.hypot(x / S[0] - sx, y / S[1] - sy);
        if (el.at && Math.hypot(el.at[0] - x, el.at[1] - y) < 30) v += 0.4;
        if (!best || v > best.v) best = { v, t, n, r, l: undoAt(t.g, lx, ly) };
      });
      if (!best) return;
      best.t.name = i; el.tile = best.n; el.spot = best.l; el.lean = best.r.a; el.room = best.r.s;
    });
  }
  const undoAt = (g, x, y) => go(undo(g), x, y);
  function tell() { // the few words that go inside your own piece
    const words = SAY[first ? 0 : !pulled ? 1 : !marked ? 2 : 3]; say.textContent = '';
    if (!words || mode !== 'rest') { say.hidden = true; return; }
    const f = first ? size() * 0.98 : clamp(S[0] * 0.021, 13, 16);
    c.font = `${f}px ${getComputedStyle(say).fontFamily}`;
    let best = null;
    for (const ls of [words, words.join(' ').split(' '), [words.join(' ')]]) {
      const r = room(still0, Math.max(...ls.map((t) => c.measureText(t).width)) / 2 + 3, ls.length * f * 0.54, view.k, first ? [0] : LEAN, drawn.flatMap((m) => m.Q));
      if (r && (!best || Math.min(r.s, 1) > Math.min(best.r.s, 1) + 0.03)) best = { r, ls };
    }
    if (!best || best.r.s < 0.85) { say.hidden = true; return; }
    say.hidden = false; say.style.fontSize = `${f}px`;
    best.ls.forEach((t) => { make('span', '', say).textContent = t; });
    const [x, y] = px(best.r.x, best.r.y);
    say.style.transform = `translate(${x}px,${y}px) translate(-50%,-50%) rotate(${best.r.a}rad)`;
  }
  function label(ready = () => true) {
    names.forEach((el) => {
      const t = tiles[el.tile]; if (!t) return;
      const [x, y] = px(...go(t.g, ...el.spot)); el.at = [x, y];
      el.style.fontSize = `${size() * Math.min(1, Math.max(0.8, el.room))}px`;
      el.style.transform = `translate(${x}px,${y}px) translate(-50%,-50%) rotate(${el.lean}rad)`;
      const on = ready(t, el.tile);
      el.style.color = on ? words[t.c] : ink; el.style.backgroundColor = on ? fills[t.c] : paper;
    });
    const [x0, y0, x1, y1] = box(shape.map((p) => px(...p)));
    Object.assign(pad.style, { left: `${x0 - 14}px`, top: `${y0 - 14}px`, width: `${x1 - x0 + 28}px`, height: `${y1 - y0 + 28}px` });
  }

  // --- drawing ------------------------------------------------------------
  const weight = () => clamp(S[0] * 0.0052, 2.2, 4.2);
  const base = (q = c) => q.setTransform(dpr, 0, 0, dpr, 0, 0);
  function put(q, g) { // piece coordinates
    const k = view.k * dpr;
    q.setTransform(k * g.ux, k * g.uy, g.f ? k * g.uy : -k * g.uy, g.f ? -k * g.ux : k * g.ux, dpr * view.cx + k * g.tx, dpr * view.cy + k * g.ty);
  }
  function outline(q, col, w) {
    q.strokeStyle = col; q.lineJoin = q.lineCap = 'round';
    lines.forEach((l, i) => { q.lineWidth = w * (0.55 + 0.24 * i) / view.k; q.stroke(l); });
  }
  function piece(t, i) {
    const own = i === 0, k = view.k;
    put(c, t.g);
    c.fillStyle = own ? paper : fills[t.c];
    c.fill(path);
    if (!own && t.c === 2 && t.name < 0) {
      c.save(); c.clip(path); c.strokeStyle = ink; c.lineCap = 'butt'; c.lineWidth = Math.max(1.15, S[0] * 0.0019) / k; c.stroke(hatch); c.restore();
    }
    if (!(own && first)) outline(c, ink, weight());
    for (const { o, dot, hole, Q } of drawn) {
      if (t.name >= 0 && covered(t, Q)) continue;
      c.lineJoin = c.lineCap = 'round';
      const col = own ? hand : words[t.c], w = weight() * 0.92;
      if (t.c === 2 && !own && t.name < 0) { c.strokeStyle = tone; c.lineWidth = w * 2.9 / k; c.stroke(o); }
      if (hole && !own) { c.fillStyle = paper; c.fill(o); c.strokeStyle = ink; c.lineWidth = w / k; c.stroke(o); continue; }
      c.strokeStyle = c.fillStyle = col; c.lineWidth = w / k; c.stroke(o); if (dot) c.fill(o);
    }
  }
  function covered(t, Q) { // would this mark run under the name on the piece?
    const el = names[t.name], [x, y] = px(...go(t.g, ...el.spot)), cs = Math.cos(el.lean), sn = Math.sin(el.lean), w = wide[t.name] + 5, h = size() * 0.62 + 5;
    return Q.some((q) => { const [a, b] = px(...go(t.g, q[0], q[1])), dx = a - x, dy = b - y; return Math.abs(cs * dx + sn * dy) < w && Math.abs(cs * dy - sn * dx) < h; });
  }
  function yours(q = c, G = goal) { // the line exactly as you want it
    const P = curve(Array.from(G.x, (x, i) => [x, G.y[i]]), SMOOTH);
    base(q); q.beginPath(); P.forEach((p, i) => { const [x, y] = px(...p); if (i) q.lineTo(x, y); else q.moveTo(x, y); }); q.closePath();
    q.strokeStyle = hand; q.lineJoin = 'round'; q.lineWidth = weight() * (first ? 0.95 : 0.7); q.stroke();
  }
  function knob(i) {
    const [x, y] = px(goal.x[i], goal.y[i]);
    base(); c.beginPath(); c.arc(x, y, weight() * 1.9, 0, 7); c.fillStyle = hand; c.fill();
  }
  const reach = () => { let b = 0, v = -1; for (let i = 0; i < N; i++) { const d = Math.hypot(goal.x[i], goal.y[i]); if (d > v) { v = d; b = i; } } return b; };
  function floor(now = Infinity) {
    base(); c.fillStyle = paper; c.fillRect(0, 0, S[0], S[1]);
    if (now < Infinity) c.drawImage(under, 0, 0, S[0], S[1]);
    for (let i = tiles.length - 1; i >= 0; i--) if (!(tiles[i].when > now)) piece(tiles[i], i);
    if (now === Infinity || !first) yours();
    if (mode === 'rest') { if (keyAt >= 0) knob(keyAt); else if (hot >= 0) knob(hot); else if (!first && !pulled) knob(reach()); }
  }
  function pale() { // the last floor, rubbed down so the next line can be seen
    base(u); u.fillStyle = paper; u.fillRect(0, 0, S[0], S[1]);
    tiles.forEach((t) => { put(u, t.g); u.strokeStyle = L.colours.border; u.lineJoin = 'round'; u.lineWidth = 1.6 / view.k; u.stroke(path); });
    names.forEach((el) => { el.style.color = ink; el.style.backgroundColor = 'transparent'; });
  }
  const keep = () => { base(u); u.drawImage(cv, 0, 0, S[0], S[1]); };

  function paint(now = performance.now()) {
    if (mode === 'pen') {
      base(); c.drawImage(under, 0, 0, S[0], S[1]);
      c.beginPath(); pen.P.forEach((p) => c.lineTo(p[0], p[1])); c.strokeStyle = hand; c.lineJoin = c.lineCap = 'round'; c.lineWidth = weight(); c.stroke();
    } else if (mode === 'think') {
      base(); c.drawImage(under, 0, 0, S[0], S[1]);
      pencil.forEach((p, i) => { c.globalAlpha = i === pencil.length - 1 ? 1 : 0.28; c.strokeStyle = i === pencil.length - 1 ? ink : faint; c.lineJoin = 'round'; c.lineWidth = 1.2; c.stroke(p); });
      c.globalAlpha = 1; yours();
    } else floor(lay ? now : Infinity);
  }
  const wake = () => { if (!frame && seen) frame = requestAnimationFrame(tick); };
  const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (2 - 2 * t) ** 3 / 2);
  function tick(now) {
    frame = 0; let more = false;
    if (mode === 'think') more = think(now);
    if (lay) {
      const t = (now - lay.t0) / lay.long;
      if (t >= 1) { const l = lay; lay = null; mode = 'rest'; view = { ...l.to }; cut(fit.x, fit.y, goal.slow); label(); tell(); }
      else {
        const e = ease(Math.min(1, t * 1.5)), b = lay.bend ? ease(Math.min(1, t * 1.7)) : 1;
        view = { k: lay.from.k * (lay.to.k / lay.from.k) ** e, cx: lay.from.cx + (lay.to.cx - lay.from.cx) * e, cy: lay.from.cy + (lay.to.cy - lay.from.cy) * e };
        cut(fit.x.map((x, i) => goal.x[i] + (x - goal.x[i]) * b), fit.y.map((y, i) => goal.y[i] + (y - goal.y[i]) * b), goal.slow);
        label((q) => !(q.when > now)); more = true;
      }
    }
    paint(now);
    if (quiet && mode === 'rest') { if (!quiet.next(6)) { const q = quiet; quiet = null; consider(q); } else more = true; }
    if (more) wake();
  }

  // --- the machine's turn -------------------------------------------------
  function begin(P, inner = []) { // P: a closed line in the square's own pixels
    const G = toGoal(P);
    if (crosses(G.x, G.y)) return false;
    before = { goal, fit, cand, list, marks, view, first };
    goal = G; for (let i = 0; i < N; i++) goal.w[i] = care[kind(goal, i)];
    marks = inner.map((m) => ({ P: m.map(([x, y]) => [(x - goal.cx) / goal.k, (y - goal.cy) / goal.k]), shut: true, hole: true, x: goal.x.slice(), y: goal.y.slice() }));
    view = { k: goal.k, cx: goal.cx, cy: goal.cy };
    first = false; quiet = null; hot = keyAt = -1; say.hidden = true;
    mode = 'think'; pencil = []; job = { s: search(goal, taste), shown: -1, t: 0, plain: 0 };
    if (still) { while (job.s.next(50)); decide(); } else wake();
    return true;
  }
  let job = null, before = null;
  function think(now) {
    const { s } = job, busy = s.next(9);
    if (s.way - 1 > job.shown && now - job.t > 85) { // pencil in the best of the next way it has finished
      job.shown++; job.t = now;
      const b = s.best(job.shown);
      if (b) {
        const p = new Path2D(), f = b.fit;
        for (const g of [still0, ...f.moves, ...f.moves.map(undo)]) for (let i = 0; i <= N; i++) { const [x, y] = px(...go(g, f.x[i % N], f.y[i % N])); if (i) p.lineTo(x, y); else p.moveTo(x, y); }
        pencil.push(p);
      }
    }
    if (busy || job.shown < s.way - 1) return true;
    decide(); return !!lay;
  }
  function decide() {
    list = job.s.all(); turnNo = 0;
    while (!list.length && job.plain++ < 4) { // nothing fits: say the same thing more simply
      const { x, y } = goal;
      for (let n = 0; n < 14; n++) for (const v of [x, y]) { const o = v.slice(); for (let i = 0; i < N; i++) v[i] = (o[(i + N - 1) % N] + 2 * o[i] + o[(i + 1) % N]) / 4; }
      const s = search(goal, taste); while (s.next(50)); list = s.all();
    }
    job = null; pencil = [];
    if (list.length) { take(list[0], true); return; }
    ({ goal, fit, cand, list, marks, view, first } = before); back();
  }
  function take(next, fresh) { // ink it
    const from = { ...view }, now = performance.now();
    if (!fresh) keep(); 
    cand = next; fit = next.fit || refit(goal, next);
    cut(fit.x, fit.y, goal.slow);
    if (fresh) { view.cx = clamp(from.cx, S[0] * 0.4, S[0] * 0.6); view.cy = clamp(from.cy, S[1] * 0.4, S[1] * 0.6); }
    settle(fresh ? 0 : view.k);
    cut(fit.x, fit.y, goal.slow);
    const to = { ...view }, long = still ? 0 : fresh ? 1150 : 700, far1 = Math.max(...tiles.map((t) => t.d));
    tiles.forEach((t) => { t.when = now + long * (fresh ? 0.12 : 0) + long * 0.8 * (t.d / far1) ** 0.8; });
    mode = 'lay'; pencil = [];
    lay = { t0: now, long: long || 1, from, to, bend: fresh };
    if (still) { lay = null; mode = 'rest'; label(); tell(); paint(); } else { view = from; say.hidden = true; wake(); }
  }
  function another() { // the same shape, laid some other way
    if (lay || mode !== 'rest') return;
    if (quiet) { while (quiet.next(40)); const q = quiet; quiet = null; list = q.all(); turnNo = Math.max(0, list.findIndex((l) => l.way === cand.way)); }
    const good = list.filter((l, i) => i < 3 || l.err < list[0].err * 2.2); if (good.length < 2) return;
    taste[cand.way] *= 1.25;
    turnNo = (turnNo + 1) % good.length; if (good[turnNo].way === cand.way) turnNo = (turnNo + 1) % good.length;
    hot = -1; take(good[turnNo], false);
  }
  function consider(s) { // after you have pulled: is there now a much better way?
    const l = s.all(); if (!l.length) return;
    list = l; turnNo = Math.max(0, l.findIndex((q) => q.way === cand.way));
    const mine = l.find((q) => q.way === cand.way), now = cand.e === undefined ? Infinity : solveErr();
    if (first) return;
    if (l[0].way !== cand.way && l[0].err < 0.65 * Math.min(now, mine ? mine.err : Infinity)) { turnNo = 0; take(l[0], false); }
  }
  const solveErr = () => { let s = 0; for (let i = 0; i < N; i++) s += goal.x[i] ** 2 + goal.y[i] ** 2; return refit(goal, cand).e / s; };

  // --- the visitor's turn -------------------------------------------------
  function near(x, y, d) { // the closest place on your own line
    let b = -1, v = d;
    for (let i = 0; i < N; i++) for (const [X, Y] of [[goal.x, goal.y], [fit.x, fit.y]]) { const [a, e] = px(X[i], Y[i]), q = Math.hypot(a - x, e - y); if (q < v) { v = q; b = i; } }
    return b;
  }
  function tug(dx, dy) { // move the held place; its neighbours come along
    const { i, x, y, w } = pull, G = { ...goal, x: x.slice(), y: y.slice(), w: w.slice() }, m = Math.min(1, Math.hypot(dx, dy) / 6);
    for (let j = 0; j < N; j++) {
      const d = Math.min(Math.abs(j - i), N - Math.abs(j - i)), f = Math.exp(-((d / 5.2) ** 2));
      G.x[j] += dx * f; G.y[j] += dy * f; G.w[j] += 7 * f * m;
    }
    goal = G;
    const f = refit(goal, cand);
    if (f && !crosses(f.x, f.y) && area(f.x, f.y) > 1500) { fit = f; pull.good = G; move(); cut(fit.x, fit.y, goal.slow); label(); }
  }
  function letGo() {
    if (pull.good) goal = pull.good; else Object.assign(goal, { x: pull.x, y: pull.y, w: pull.w });
    if (crosses(goal.x, goal.y)) goal = { ...goal, x: fit.x.slice(), y: fit.y.slice() };
    const k = kind({ x: pull.x, y: pull.y }, pull.i); care[k] = Math.min(4, care[k] * 1.4);
    taste[cand.way] *= 0.88; if (!first) pulled = true; pull = null; mode = 'rest';
    settle(view.k); label(); tell(); quiet = search(goal, taste); wake();
  }
  const own = (x, y) => inside(shape, ...un(x, y));
  const at = (e) => { const r = root.getBoundingClientRect(); return [(e.clientX - r.left) * S[0] / r.width, (e.clientY - r.top) * S[1] / r.height]; };
  const nameAt = (x, y) => { const i = tiles.findIndex((t, n) => n && t.name >= 0 && inside(shape, ...undoAt(t.g, ...un(x, y)))); return i < 0 ? -1 : tiles[i].name; };

  let down = null, dragged = false;
  root.addEventListener('pointerdown', (e) => {
    cv.classList.add('byhand');
    if (e.button || !e.isPrimary || lay || mode === 'think') return;
    const [x, y] = at(e), touch = e.pointerType === 'touch';
    down = { x, y, t: e.timeStamp, pass: touch && e.target !== pad, id: e.pointerId, name: e.target.closest('a') ? names.indexOf(e.target.closest('a')) : nameAt(x, y), hold: first ? -1 : near(x, y, touch ? 20 : 9) };
    dragged = false; keyAt = -1;
  });
  root.addEventListener('pointermove', (e) => {
    const [x, y] = at(e);
    if (!down) {
      if (e.pointerType === 'touch' || mode !== 'rest' || lay) return;
      const h = first || e.target.closest('a') ? -1 : near(x, y, 9), n = h < 0 ? nameAt(x, y) : -1;
      names.forEach((a, i) => a.classList.toggle('on', i === n));
      cv.style.cursor = pad.style.cursor = h >= 0 ? 'grab' : n >= 0 ? 'pointer' : 'crosshair';
      if (h !== hot) { hot = h; wake(); }
      return;
    }
    if (e.pointerId !== down.id) return;
    if (!dragged) {
      const dx = Math.abs(x - down.x), dy = Math.abs(y - down.y);
      if (Math.hypot(dx, dy) < 5) return;
      if (down.pass && dx < 0.6 * dy) { down = null; return; } // a finger on its way down the page
      dragged = true; quiet = null; hot = -1; say.hidden = true; names.forEach((a) => a.classList.remove('on'));
      try { root.setPointerCapture(e.pointerId); } catch { /* the pointer has gone */ }
      if (down.hold >= 0) { mode = 'pull'; pull = { i: down.hold, x: goal.x, y: goal.y, w: goal.w }; cv.style.cursor = pad.style.cursor = 'grabbing'; }
      else { mode = 'pen'; pen = { P: [[down.x, down.y, down.t]], in: !first && own(down.x, down.y) }; if (!pen.in) pale(); else keep(); }
    }
    if (mode === 'pull') { tug((x - down.x) / view.k, (y - down.y) / view.k); hot = pull.i; }
    else for (const q of (e.getCoalescedEvents ? e.getCoalescedEvents() : [e])) { const [a, b] = at(q), l = pen.P[pen.P.length - 1]; if (Math.hypot(a - l[0], b - l[1]) > 1.5) pen.P.push([a, b, q.timeStamp]); }
    wake();
  });
  const up = (e) => {
    if (!down || e.pointerId !== down.id) return;
    const d = down; down = null; setTimeout(() => { if (!down) dragged = false; }, 0); // only the click that ends a drag is swallowed
    if (e.type === 'pointercancel') { if (mode === 'pull') letGo(); else if (mode === 'pen') back(); return; }
    if (!dragged && e.target.closest('a')) return;
    cv.classList.add('byhand'); cv.focus({ preventScroll: true });
    if (!dragged) {
      if (d.name >= 0) names[d.name].click();
      else if (!first && own(d.x, d.y)) { // a touch inside your piece is a dot on it
        const [x, y] = un(d.x, d.y), q = weight() * 0.9 / view.k;
        mark(Array.from({ length: 9 }, (_, i) => [x + q * Math.cos(i * 0.7), y + q * Math.sin(i * 0.7)]), true, true);
      } else another();
      return;
    }
    if (mode === 'pull') { letGo(); return; }
    if (mode !== 'pen') return;
    const P = pen.P, out = P.filter((p) => !own(p[0], p[1])).length;
    if (!first && pen.in && out < P.length * 0.25) { // inside your piece it is a mark; anywhere else it is a new shape
      let q = P.map((p) => un(p[0], p[1])); const [x0, y0, x1, y1] = box(P), long = Math.max(x1 - x0, y1 - y0);
      for (let n = 0; n < 3; n++) q = q.map((p, i) => (i && i < q.length - 1 ? [(q[i - 1][0] + 2 * p[0] + q[i + 1][0]) / 4, (q[i - 1][1] + 2 * p[1] + q[i + 1][1]) / 4] : p));
      mark(q, far(P[0], P[P.length - 1]) < 0.3 * long, long < 11); return;
    }
    const flat = !first && far(P[0], P[P.length - 1]) > 0.93 * P.reduce((l, p, i) => (i ? l + far(p, P[i - 1]) : 0), 0);
    const shut = flat ? null : closeUp(P); if (!shut || !begin(shut)) back(); // a slip of the hand is not a shape
  };
  function mark(P, shut, dot) {
    marks.push({ P, x: fit.x.slice(), y: fit.y.slice(), shut, dot });
    marked = true; taste[cand.way] *= 0.94; back();
  }
  function back() { mode = 'rest'; cut(fit.x, fit.y, goal.slow); label(); tell(); wake(); }
  root.addEventListener('touchmove', (e) => { if (down && dragged && e.cancelable) e.preventDefault(); }, { passive: false });
  root.addEventListener('pointerup', up); root.addEventListener('pointercancel', up);
  root.addEventListener('pointerleave', () => { if (!down && hot >= 0) { hot = -1; wake(); } names.forEach((a) => a.classList.remove('on')); });
  root.addEventListener('click', (e) => { if (dragged && e.target.closest('a')) e.preventDefault(); }, true);

  cv.addEventListener('blur', () => { cv.classList.remove('byhand'); keyAt = -1; if (mode === 'rest') wake(); });
  cv.addEventListener('keydown', (e) => {
    cv.classList.remove('byhand');
    if (e.ctrlKey || e.metaKey || e.altKey || mode !== 'rest' || lay) return;
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); another(); return; }
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); keyAt = ((keyAt < 0 ? reach() : keyAt) + (e.key === 'ArrowLeft' ? N - 2 : 2)) % N; wake(); return; }
    if ((e.key === 'ArrowUp' || e.key === 'ArrowDown') && keyAt >= 0) {
      e.preventDefault(); quiet = null;
      const i = keyAt, a = (i + 2) % N, b = (i + N - 2) % N, l = Math.hypot(goal.x[a] - goal.x[b], goal.y[a] - goal.y[b]) || 1, s = (e.key === 'ArrowUp' ? 7 : -7) / l;
      pull = { i, x: goal.x, y: goal.y, w: goal.w }; tug((goal.y[a] - goal.y[b]) * s, -(goal.x[a] - goal.x[b]) * s); letGo(); return;
    }
    if (e.key.length === 1 && /[\p{L}\p{N}]/u.test(e.key)) { // a letter is a shape too
      e.preventDefault(); pale();
      const f = Math.min(S[0], S[1]) * 0.62; c.font = `${f}px ${getComputedStyle(say).fontFamily}`; const w = c.measureText(e.key).width + f * 0.2, font = c.font;
      const got = trace((q) => { q.font = font; q.textAlign = 'center'; q.textBaseline = 'middle'; q.fillText(e.key, w / 2, f * 0.75); }, w, f * 1.5);
      if (!got.length) return;
      const put1 = (P) => P.map(([x, y]) => [x + S[0] / 2 - w / 2, y + S[1] / 2 - f * 0.75]);
      if (!begin(put1(got[0].P), got.slice(1).filter((g) => g.a < 0 && -g.a > got[0].a * 0.01).map((g) => put1(g.P)))) back();
    }
  });

  // --- size, colour, rest -------------------------------------------------
  function resize() {
    const w = root.clientWidth, h = root.clientHeight; if (!w || !h || (w === S[0] && h === S[1])) return;
    const old = S; S = [w, h]; dpr = Math.min(2, (window.devicePixelRatio || 1) * (cover ? cover() : 1));
    for (const k of [cv, under]) { k.width = Math.round(w * dpr); k.height = Math.round(h * dpr); }
    lay = null; job = null; down = null; pull = null; mode = 'rest';
    view.cx = old[0] ? view.cx * w / old[0] : w * 0.5; view.cy = old[1] ? view.cy * h / old[1] : h * 0.5;
    if (!goal) {
      goal = toGoal(openHand()); cand = { ...OPENING }; fit = refit(goal, cand);
      for (let i = 0; i < N; i++) { goal.x[i] += 0.55 * (fit.x[i] - goal.x[i]); goal.y[i] += 0.55 * (fit.y[i] - goal.y[i]); }
      fit = refit(goal, cand); if (!cover) quiet = search(goal, taste);
    } else if (!list.includes(cand) && !first) { list = []; quiet = search(goal, taste); fit = refit(goal, cand); }
    view.k = 1; cut(fit.x, fit.y, goal.slow); measure(); settle(0); cut(fit.x, fit.y, goal.slow); label(); tell(); paint(); wake();
  }
  // On a cover, for as long as someone points at it: one fingertip stretches, and every piece gives.
  let playing = false;
  function play(on) {
    playing = on; if (!on || pull || mode !== 'rest') return;
    const kept = [goal, fit], i = reach(), a = goal.x[i], b = goal.y[i], l = Math.hypot(a, b), t0 = performance.now();
    pull = { i, x: goal.x, y: goal.y, w: goal.w };
    const step = (now) => {
      const t = (now - t0) / 1700, s = 26 * Math.sin(t * 2 * Math.PI) / l;
      if (!playing && t >= 1 || !playing && Math.abs(s * l) < 2) { [goal, fit] = kept; pull = null; move(); cut(fit.x, fit.y, goal.slow); paint(); return; }
      tug(a * s, b * s); paint(); requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }

  mix(); resize();
  new ResizeObserver(resize).observe(root);
  document.fonts?.ready.then(() => { measure(); if (mode === 'rest' && !lay) { settle(view.k); label(); tell(); paint(); } });
  onLook((l) => { L = l; mix(); if (mode === 'pen' || mode === 'think') pale(); else label(); paint(); });
  new IntersectionObserver(([e]) => { seen = e.isIntersecting; if (seen) wake(); else if (frame) { cancelAnimationFrame(frame); frame = 0; } }).observe(root);
  return { play };
}
