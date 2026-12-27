// ---------------------------------------------------------------- the skin
// A drum skin held along a closed edge. Its voices are the lowest solutions of
// -lap(u) = L u with u = 0 on the edge; pitch goes as sqrt(L).

const H = 0.0285;                 // grid step, in body units (a body has area 1)

function makeGrid(w, h) {
  const nx = Math.ceil(w / H) + 1, ny = Math.ceil(h / H) + 1;
  return { nx, ny, n: nx * ny, x0: -((nx - 1) * H) / 2, y0: -((ny - 1) * H) / 2 };
}

// Crossings of the edge with every grid line, one way (rows) or the other (columns).
function crossings(P, count, origin, a, b) {
  const lines = Array.from({ length: count }, () => []);
  const m = P.length;
  for (let i = 0; i < m; i++) {
    const p = P[i], q = P[(i + 1) % m];
    let u = (p[a] - origin) / H, v = (q[a] - origin) / H;
    if (u === v) continue;
    const lo = Math.max(0, Math.ceil(Math.min(u, v))), hi = Math.min(count - 1, Math.floor(Math.max(u, v)));
    for (let k = lo; k <= hi; k++) {
      if (k === Math.max(u, v)) continue;
      lines[k].push(p[b] + ((k - u) / (v - u)) * (q[b] - p[b]));
    }
  }
  for (const l of lines) l.sort((s, t) => s - t);
  return lines;
}

// Which grid points are in the skin, and how its springs join them.
function assemble(G, P) {
  const { nx, ny, n, x0, y0 } = G;
  const id = new Int32Array(n).fill(-1);
  const rows = crossings(P, ny, y0, 1, 0), cols = crossings(P, nx, x0, 0, 1);
  const at = [];
  const run = new Int16Array(n);
  for (let j = 0; j < ny; j++) {
    const c = rows[j];
    for (let r = 0; r + 1 < c.length; r += 2) {
      const lo = Math.max(0, Math.ceil((c[r] - x0) / H + 1e-6)), hi = Math.min(nx - 1, Math.floor((c[r + 1] - x0) / H - 1e-6));
      for (let i = lo; i <= hi; i++) { const k = j * nx + i; id[k] = at.length; run[k] = r + 1; at.push(k); }
    }
  }
  const N = at.length;
  const diag = new Float64Array(N), left = new Uint8Array(N), up = new Int32Array(N).fill(-1);
  const cut = (d) => 1 / Math.max(0.03, Math.min(1, d / H));
  for (let e = 0; e < N; e++) {
    const k = at[e], i = k % nx, j = (k / nx) | 0, x = x0 + i * H, y = y0 + j * H, c = rows[j], r = run[k] - 1;
    let d = 0;
    if (i > 0 && run[k - 1] === r + 1 && id[k - 1] >= 0) { left[e] = 1; d += 1; } else d += cut(x - c[r]);
    if (i < nx - 1 && run[k + 1] === r + 1 && id[k + 1] >= 0) d += 1; else d += cut(c[r + 1] - x);
    const v = cols[i];
    let above = -1e9, below = 1e9;
    for (const t of v) { if (t <= y) above = t; else { below = t; break; } }
    if (j > 0 && id[k - nx] >= 0 && y - above > H) { up[e] = id[k - nx]; d += 1; } else d += cut(y - above);
    if (j < ny - 1 && id[k + nx] >= 0 && below - y > H) d += 1; else d += cut(below - y);
    diag[e] = d;
  }
  return { N, id, at, diag, left, up };
}

// Skyline Cholesky, A = R R'.
function factor(S) {
  const { N, diag, left, up } = S;
  const first = new Int32Array(N), ptr = new Int32Array(N + 1);
  for (let i = 0; i < N; i++) { first[i] = up[i] >= 0 ? up[i] : left[i] ? i - 1 : i; ptr[i + 1] = ptr[i] + (i - first[i] + 1); }
  const L = new Float64Array(ptr[N]);
  for (let i = 0; i < N; i++) {
    const fi = first[i], pi = ptr[i] - fi;
    if (left[i]) L[pi + i - 1] = -1;
    if (up[i] >= 0) L[pi + up[i]] = -1;
    let dd = diag[i];
    for (let j = fi; j < i; j++) {
      const fj = first[j], pj = ptr[j] - fj;
      let s = L[pi + j];
      for (let k = fi > fj ? fi : fj; k < j; k++) s -= L[pi + k] * L[pj + k];
      s /= L[pj + j];
      L[pi + j] = s;
      dd -= s * s;
    }
    L[pi + i] = Math.sqrt(dd > 1e-9 ? dd : 1e-9);
  }
  return { N, L, first, ptr };
}
function solve(F, b) {
  const { N, L, first, ptr } = F;
  for (let i = 0; i < N; i++) {
    const p = ptr[i] - first[i];
    let s = b[i];
    for (let k = first[i]; k < i; k++) s -= L[p + k] * b[k];
    b[i] = s / L[p + i];
  }
  for (let i = N - 1; i >= 0; i--) {
    const p = ptr[i] - first[i], s = (b[i] /= L[p + i]);
    for (let k = first[i]; k < i; k++) b[k] -= L[p + k] * s;
  }
}
const dot = (a, b) => { let s = 0; for (let i = 0; i < a.length; i++) s += a[i] * b[i]; return s; };

// Eigenvalues of a small symmetric matrix, by Jacobi turns. Rows of V are vectors.
function jacobi(A) {
  const n = A.length, V = A.map((_, i) => A.map((__, j) => (i === j ? 1 : 0)));
  for (let sweep = 0; sweep < 12; sweep++) {
    let off = 0;
    for (let p = 0; p < n; p++) for (let q = p + 1; q < n; q++) {
      const g = A[p][q];
      if (Math.abs(g) < 1e-13 * Math.sqrt(Math.abs(A[p][p] * A[q][q])) + 1e-300) continue;
      off = 1;
      const t0 = (A[q][q] - A[p][p]) / (2 * g), t = Math.sign(t0 || 1) / (Math.abs(t0) + Math.sqrt(t0 * t0 + 1));
      const c = 1 / Math.sqrt(t * t + 1), s = t * c;
      for (let k = 0; k < n; k++) { const a = A[k][p], b = A[k][q]; A[k][p] = c * a - s * b; A[k][q] = s * a + c * b; }
      for (let k = 0; k < n; k++) { const a = A[p][k], b = A[q][k]; A[p][k] = c * a - s * b; A[q][k] = s * a + c * b; }
      for (let k = 0; k < n; k++) { const a = V[p][k], b = V[q][k]; V[p][k] = c * a - s * b; V[q][k] = s * a + c * b; }
    }
    if (!off) break;
  }
  return { val: A.map((r, i) => r[i]), vec: V };
}

// The lowest `count` voices, starting from the last ones we heard (fields on the whole grid).
function voices(G, P, count, was, turns) {
  const S = assemble(G, P), { N, at } = S;
  if (N < 60) return null;
  const F = factor(S), p = count;
  let X = [];
  for (let v = 0; v < p; v++) {
    const x = new Float64Array(N), w = was && was[v];
    if (w) for (let e = 0; e < N; e++) x[e] = w[at[e]];
    else { let r = 7 + v * 131; for (let e = 0; e < N; e++) { r = (r * 16807) % 2147483647; x[e] = r / 2147483647 - (v ? 0.5 : 0); } }
    X.push(x);
  }
  let val;
  for (let it = 0; it < turns; it++) {
    const Y = X.map((x) => { const y = x.slice(); solve(F, y); return y; });
    // modified Gram-Schmidt on Y, carrying X = A Y along
    for (let i = 0; i < p; i++) {
      for (let j = 0; j < i; j++) { const c = dot(Y[i], Y[j]), a = Y[i], b = Y[j], s = X[i], t = X[j]; for (let e = 0; e < N; e++) { a[e] -= c * b[e]; s[e] -= c * t[e]; } }
      const l = 1 / Math.sqrt(dot(Y[i], Y[i]) || 1), a = Y[i], s = X[i];
      for (let e = 0; e < N; e++) { a[e] *= l; s[e] *= l; }
    }
    const A = Y.map(() => new Array(p));
    for (let i = 0; i < p; i++) for (let j = i; j < p; j++) A[i][j] = A[j][i] = (dot(Y[i], X[j]) + dot(Y[j], X[i])) / 2;
    const E = jacobi(A), order = E.val.map((_, i) => i).sort((a, b) => E.val[a] - E.val[b]);
    val = order.map((i) => E.val[i] / (H * H));
    X = order.map((o) => {
      const x = new Float64Array(N), c = E.vec[o];
      for (let i = 0; i < p; i++) { const w = c[i], y = Y[i]; if (w) for (let e = 0; e < N; e++) x[e] += w * y[e]; }
      return x;
    });
  }
  const fields = X.map((x, v) => {
    const f = new Float32Array(G.n);
    let s = 1 / H;                               // so that the square of the field has area 1
    if (was && was[v]) { let d = 0; for (let e = 0; e < N; e++) d += x[e] * was[v][at[e]]; if (d < 0) s = -s; }
    else if (v === 0 && x.reduce((a, b) => a + b, 0) < 0) s = -s;
    for (let e = 0; e < N; e++) f[at[e]] = x[e] * s;
    return f;
  });
  spread(G, S.id, fields);
  return { val, fields, id: S.id, N };
}

// Carry each field a few cells past the edge, so its still lines run out to the rim.
function spread(G, id, fields) {
  const { nx, ny, n } = G;
  let seen = new Uint8Array(n);
  for (let k = 0; k < n; k++) seen[k] = id[k] >= 0 ? 1 : 0;
  for (let ring = 0; ring < 3; ring++) {
    const next = seen.slice();
    for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
      const k = j * nx + i;
      if (seen[k]) continue;
      let c = 0;
      const near = [];
      for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) if (seen[k + a * nx + b]) { near.push(k + a * nx + b); c++; }
      if (!c) continue;
      for (const f of fields) { let s = 0; for (const q of near) s += f[q]; f[k] = (s / c) * 0.8; }
      next[k] = 1;
    }
    seen = next;
  }
}

function sample(G, f, x, y) {
  const u = (x - G.x0) / H, v = (y - G.y0) / H, i = Math.max(0, Math.min(G.nx - 2, u | 0)), j = Math.max(0, Math.min(G.ny - 2, v | 0));
  const a = u - i, b = v - j, k = j * G.nx + i;
  return (f[k] * (1 - a) + f[k + 1] * a) * (1 - b) + (f[k + G.nx] * (1 - a) + f[k + G.nx + 1] * a) * b;
}

// ---------------------------------------------------------------- the edge
const STEP = 0.026;
function area(P) { let s = 0; for (let i = 0, m = P.length; i < m; i++) { const p = P[i], q = P[(i + 1) % m]; s += p[0] * q[1] - q[0] * p[1]; } return s / 2; }
// Even spacing; anything a point carries after x and y is carried along.
function even(P, step = STEP) {
  const m = P.length, len = [0];
  for (let i = 0; i < m; i++) { const p = P[i], q = P[(i + 1) % m]; len.push(len[i] + Math.hypot(q[0] - p[0], q[1] - p[1])); }
  const total = len[m], n = Math.max(24, Math.round(total / step)), out = [];
  for (let k = 0, i = 0; k < n; k++) {
    const s = (k * total) / n;
    while (len[i + 1] < s) i++;
    const t = (s - len[i]) / (len[i + 1] - len[i] || 1), p = P[i], q = P[(i + 1) % m];
    out.push(p.map((v, c) => v + (q[c] - v) * t));
  }
  return out;
}
function normals(P) {
  const m = P.length;
  return P.map((_, i) => { const a = P[(i + m - 1) % m], b = P[(i + 1) % m], x = b[0] - a[0], y = b[1] - a[1], l = Math.hypot(x, y) || 1; return [y / l, -x / l]; });
}
function crosses(P) {
  const m = P.length;
  for (let i = 0; i < m; i++) {
    const a = P[i], b = P[(i + 1) % m];
    for (let j = i + 2; j < m; j++) {
      if (i === 0 && j === m - 1) continue;
      const c = P[j], d = P[(j + 1) % m];
      if (Math.abs(a[0] - c[0]) + Math.abs(a[1] - c[1]) > 0.2) continue;
      const o = (p, q, r) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]);
      if (o(a, b, c) * o(a, b, d) < 0 && o(c, d, a) * o(c, d, b) < 0) return true;
    }
  }
  return false;
}

// The body it starts from: a pebble, after a few pulls and answers. The last number is 1 on the newest limb.
const FIRST = [[0.264,-0.698,0],[0.289,-0.69,0],[0.31,-0.676,0],[0.319,-0.652,0],[0.315,-0.626,0],[0.304,-0.603,0],[0.292,-0.58,0],[0.278,-0.558,0],[0.264,-0.536,0],[0.249,-0.515,0],[0.235,-0.493,0],[0.221,-0.471,0],[0.207,-0.449,0],[0.194,-0.427,0],[0.181,-0.404,0],[0.17,-0.381,0],[0.16,-0.357,0],[0.152,-0.332,0],[0.146,-0.307,0],[0.143,-0.281,0],[0.143,-0.255,0],[0.144,-0.229,0],[0.146,-0.203,0],[0.147,-0.177,0],[0.147,-0.151,0],[0.156,-0.128,0],[0.179,-0.124,0],[0.201,-0.137,0],[0.219,-0.155,0],[0.236,-0.175,0],[0.254,-0.194,0],[0.272,-0.212,0],[0.291,-0.23,0],[0.309,-0.249,0],[0.328,-0.267,0],[0.347,-0.285,0],[0.365,-0.303,0],[0.384,-0.321,0],[0.403,-0.339,0],[0.422,-0.357,0],[0.441,-0.374,0],[0.46,-0.392,0],[0.48,-0.409,0],[0.5,-0.425,0],[0.52,-0.441,0],[0.541,-0.456,0],[0.563,-0.471,0],[0.586,-0.483,0],[0.61,-0.493,0],[0.635,-0.498,0],[0.66,-0.493,0],[0.679,-0.477,0],[0.687,-0.453,0],[0.685,-0.427,0],[0.678,-0.402,0],[0.668,-0.378,0],[0.657,-0.355,0],[0.646,-0.331,0],[0.633,-0.308,0],[0.621,-0.286,0],[0.608,-0.263,0],[0.596,-0.24,0],[0.584,-0.217,0],[0.572,-0.194,0],[0.561,-0.171,0],[0.55,-0.147,0],[0.541,-0.123,0],[0.532,-0.098,0],[0.525,-0.073,0],[0.52,-0.048,0],[0.515,-0.022,0],[0.512,0.004,0],[0.509,0.029,0],[0.504,0.055,0],[0.496,0.08,0],[0.484,0.103,0],[0.468,0.123,0],[0.45,0.142,0],[0.43,0.158,0],[0.409,0.173,0],[0.387,0.188,0],[0.365,0.202,0],[0.344,0.216,0],[0.322,0.23,0],[0.3,0.245,0],[0.279,0.26,0],[0.259,0.276,0],[0.24,0.294,0],[0.222,0.313,0],[0.209,0.335,0],[0.207,0.361,0],[0.219,0.383,1],[0.238,0.401,1],[0.26,0.415,1],[0.283,0.427,1],[0.307,0.437,1],[0.331,0.446,1],[0.355,0.455,1],[0.38,0.464,1],[0.404,0.473,1],[0.429,0.482,1],[0.452,0.493,1],[0.474,0.507,1],[0.491,0.527,1],[0.494,0.552,1],[0.482,0.575,1],[0.462,0.591,1],[0.438,0.601,1],[0.413,0.608,1],[0.388,0.612,1],[0.362,0.615,1],[0.336,0.616,1],[0.31,0.616,1],[0.284,0.616,1],[0.258,0.616,1],[0.232,0.614,1],[0.206,0.613,1],[0.18,0.611,1],[0.154,0.609,1],[0.129,0.606,1],[0.103,0.603,1],[0.077,0.6,1],[0.051,0.597,1],[0.025,0.595,0],[-0.001,0.592,0],[-0.026,0.592,0],[-0.052,0.594,0],[-0.077,0.601,0],[-0.1,0.614,0],[-0.118,0.632,0],[-0.132,0.653,0],[-0.149,0.673,0],[-0.172,0.685,0],[-0.198,0.686,0],[-0.223,0.68,0],[-0.247,0.671,0],[-0.272,0.664,0],[-0.298,0.66,0],[-0.324,0.66,0],[-0.35,0.662,0],[-0.375,0.665,0],[-0.401,0.669,0],[-0.427,0.673,0],[-0.452,0.677,0],[-0.478,0.682,0],[-0.503,0.686,0],[-0.529,0.69,0],[-0.555,0.694,0],[-0.581,0.697,0],[-0.607,0.698,0],[-0.632,0.695,0],[-0.656,0.687,0],[-0.675,0.67,0],[-0.685,0.646,0],[-0.686,0.621,0],[-0.679,0.596,0],[-0.668,0.572,0],[-0.655,0.55,0],[-0.641,0.528,0],[-0.626,0.507,0],[-0.611,0.486,0],[-0.595,0.465,0],[-0.579,0.444,0],[-0.563,0.424,0],[-0.546,0.405,0],[-0.528,0.386,0],[-0.51,0.367,0],[-0.493,0.348,0],[-0.476,0.328,0],[-0.46,0.308,0],[-0.447,0.285,0],[-0.438,0.261,0],[-0.432,0.236,0],[-0.43,0.21,0],[-0.431,0.184,0],[-0.432,0.158,0],[-0.433,0.132,0],[-0.432,0.106,0],[-0.428,0.081,0],[-0.42,0.056,0],[-0.41,0.032,0],[-0.398,0.009,0],[-0.386,-0.014,0],[-0.374,-0.037,0],[-0.365,-0.062,0],[-0.359,-0.087,0],[-0.355,-0.112,0],[-0.352,-0.138,0],[-0.349,-0.164,0],[-0.344,-0.19,0],[-0.338,-0.215,0],[-0.33,-0.239,0],[-0.32,-0.263,0],[-0.308,-0.286,0],[-0.295,-0.309,0],[-0.281,-0.331,0],[-0.267,-0.353,0],[-0.253,-0.375,0],[-0.237,-0.396,0],[-0.221,-0.416,0],[-0.204,-0.435,0],[-0.186,-0.454,0],[-0.167,-0.472,0],[-0.147,-0.489,0],[-0.127,-0.505,0],[-0.106,-0.521,0],[-0.085,-0.536,0],[-0.064,-0.551,0],[-0.042,-0.565,0],[-0.02,-0.579,0],[0.002,-0.592,0],[0.024,-0.605,0],[0.047,-0.618,0],[0.07,-0.63,0],[0.093,-0.642,0],[0.116,-0.654,0],[0.14,-0.664,0],[0.164,-0.674,0],[0.188,-0.683,0],[0.213,-0.691,0],[0.239,-0.696,0]];

// ---------------------------------------------------------------- the ear
// Every chord of four small whole numbers, plainest first.
function chords() {
  const gcd = (a, b) => (b ? gcd(b, a % b) : a), out = [];
  const plain = (v) => { for (const p of [2, 3, 5, 7]) while (v % p === 0) v /= p; return v === 1; };
  for (let a = 2; a <= 12; a++) for (let b = a + 1; b <= 1.62 * a; b++) for (let c = b + 1; c <= 1.85 * a; c++) for (let d = c + 1; d <= 2.3 * a; d++) {
    if (![a, b, c, d].every(plain) || gcd(gcd(a, b), gcd(c, d)) > 1) continue;
    if (b * b + c * c > 4.95 * a * a) continue;      // at or past the limit of what any shape can sing
    const l = [a, b, c, d].map((v) => Math.log2(v / a));
    if (l[1] < 0.14 || l[2] - l[1] < 0.14 || l[3] - l[2] < 0.14) continue;
    out.push({ n: [a, b, c, d], l, cost: 0.006 * Math.log2(a * b * c * d) / 4 });
  }
  return out.sort((x, y) => x.cost - y.cost).slice(0, 48);
}
const pitch = (val) => [0, 1, 2, 3].map((k) => 0.5 * Math.log2(val[k] / val[0]));
const off = (p, l) => Math.hypot(p[1] - l[1], p[2] - l[2], p[3] - l[3]);

// How far each voice moves when each bit of the edge moves out (Hadamard's formula).
function feel(G, P, V) {
  const N = normals(P), m = P.length, d = 0.055, g = [0, 1, 2, 3].map(() => new Float64Array(m));
  for (let i = 0; i < m; i++) {
    const p = P[i], n = N[i];
    for (let k = 0; k < 4; k++) { const f = sample(G, V.fields[k], p[0] - n[0] * d, p[1] - n[1] * d) / d; g[k][i] = (-f * f * STEP) / V.val[k] / (2 * Math.LN2); }
  }
  return { g, N };
}

// Make a remembered pull again, somewhere else on the edge. D holds the pull in its own frame.
function press(P, i0, D, scale, flip, mark) {
  const F = even(P, STEP / 2), m = F.length, N = normals(F), c = P[i0];
  let j0 = 0, near = 9;
  for (let i = 0; i < m; i++) { const d = Math.hypot(F[i][0] - c[0], F[i][1] - c[1]); if (d < near) { near = d; j0 = i; } }
  let nx = 0, ny = 0;
  for (let k = -4; k <= 4; k++) { const n = N[(j0 + k + m) % m]; nx += n[0]; ny += n[1]; }
  const l = Math.hypot(nx, ny) || 1; nx /= l; ny /= l;
  const tx = -ny, ty = nx, last = D.t.length - 1, half = (last / 2) * D.dq;
  return even(F.map((p, i) => {
    let q = i - j0; if (q > m / 2) q -= m; if (q < -m / 2) q += m;
    q *= STEP / 2; if (flip) q = -q;
    const u = (q + half) / D.dq, k = Math.floor(u);
    if (k < 0 || k >= last) return [p[0], p[1], mark ? 0 : p[2]];
    const f = u - k, n = (D.n[k] * (1 - f) + D.n[k + 1] * f) * scale;
    let t = (D.t[k] * (1 - f) + D.t[k + 1] * f) * scale; if (flip) t = -t;
    return [p[0] + t * tx + n * nx, p[1] + t * ty + n * ny, mark ? (Math.hypot(t, n) > 0.2 * D.size * Math.abs(scale) ? 1 : 0) : p[2]];
  }));
}
// Skin will not hold a crease.
function soften(P, passes) {
  for (let s = 0, m = P.length; s < passes; s++) P = P.map((p, i) => { const a = P[(i + m - 1) % m], b = P[(i + 1) % m]; return [(a[0] + 2 * p[0] + b[0]) / 4, (a[1] + 2 * p[1] + b[1]) / 4, p[2]]; });
  return P;
}
function solve3(A, b) {
  const M = A.map((r, i) => [...r, b[i]]);
  for (let i = 0; i < 3; i++) {
    let p = i;
    for (let r = i + 1; r < 3; r++) if (Math.abs(M[r][i]) > Math.abs(M[p][i])) p = r;
    [M[i], M[p]] = [M[p], M[i]];
    for (let r = 0; r < 3; r++) if (r !== i) { const f = M[r][i] / (M[i][i] || 1e-12); for (let c = i; c < 4; c++) M[r][c] -= f * M[i][c]; }
  }
  return M.map((r, i) => r[3] / (r[i] || 1e-12));
}
// One small move of the whole edge toward a chord: the least the skin can do.
function nudge(G, P, V, chord) {
  const p = pitch(V.val), want = [1, 2, 3].map((k) => chord.l[k] - p[k]), { g, N } = feel(G, P, V), m = P.length;
  const R = [1, 2, 3].map((k) => {
    const r = Float64Array.from({ length: m }, (_, i) => (g[k][i] - g[0][i]) / STEP);
    for (let s = 0; s < 14; s++) { const q = r.slice(); for (let i = 0; i < m; i++) r[i] = 0.5 * q[i] + 0.25 * (q[(i + 1) % m] + q[(i + m - 1) % m]); }
    return r;
  });
  const A = [1, 2, 3].map((k, a) => R.map((r, b) => { let s = a === b ? 1e-6 : 0; for (let i = 0; i < m; i++) s += (g[k][i] - g[0][i]) * r[i]; return s; }));
  const c = solve3(A, want), v = new Float64Array(m);
  let top = 1e-9;
  for (let i = 0; i < m; i++) { v[i] = c[0] * R[0][i] + c[1] * R[1][i] + c[2] * R[2][i]; top = Math.max(top, Math.abs(v[i])); }
  for (let s = Math.min(1, 0.022 / top); s > 1e-3; s /= 2.5) {
    const Q = even(P.map((q, i) => [q[0] + N[i][0] * v[i] * s, q[1] + N[i][1] * v[i] * s, q[2]]));
    if (!crosses(Q)) return Q;
  }
  return null;
}
function box(P) { let a = 9, b = 9, c = -9, d = -9; for (const p of P) { a = Math.min(a, p[0]); b = Math.min(b, p[1]); c = Math.max(c, p[0]); d = Math.max(d, p[1]); } return [a, b, c, d]; }

// ---------------------------------------------------------------- the marking
// The still lines of the first voices, laid over one another. Wherever a line is
// crossed the skin changes colour, so the marking is the sound, drawn.
const SHOWN = 9, SOLVED = 14;

// Trace where a field is above zero, as closed loops, in body units.
function trace(G, f, b, path, sx) {
  const { nx, ny, x0, y0 } = G;
  const i0 = Math.max(1, Math.floor((b[0] - x0) / H) - 2), i1 = Math.min(nx - 2, Math.ceil((b[2] - x0) / H) + 2);
  const j0 = Math.max(1, Math.floor((b[1] - y0) / H) - 2), j1 = Math.min(ny - 2, Math.ceil((b[3] - y0) / H) + 2);
  const next = trace.next && trace.next.length === 2 * G.n ? trace.next.fill(-1) : (trace.next = new Int32Array(2 * G.n).fill(-1));
  const at = (i, j) => (i <= i0 || j <= j0 || i >= i1 || j >= j1 ? -1e-6 : f[j * nx + i] || -1e-9);
  // an edge is named by its left or top end: 2k runs right, 2k+1 runs down
  for (let j = j0; j < j1; j++) {
    let a = at(i0, j), d = at(i0, j + 1);
    for (let i = i0; i < i1; i++) {
      const c1 = at(i + 1, j), c2 = at(i + 1, j + 1), k = j * nx + i;
      const code = (a > 0 ? 1 : 0) | (c1 > 0 ? 2 : 0) | (c2 > 0 ? 4 : 0) | (d > 0 ? 8 : 0);
      if (code && code < 15) {
        const T = 2 * k, Lf = 2 * k + 1, B = 2 * (k + nx), Rt = 2 * (k + 1) + 1;
        switch (code) {                       // the high side is kept on the same hand all the way round
          case 1: next[T] = Lf; break;
          case 2: next[Rt] = T; break;
          case 3: next[Rt] = Lf; break;
          case 4: next[B] = Rt; break;
          case 5: if (a + c1 + c2 + d > 0) { next[T] = Rt; next[B] = Lf; } else { next[T] = Lf; next[B] = Rt; } break;
          case 6: next[B] = T; break;
          case 7: next[B] = Lf; break;
          case 8: next[Lf] = B; break;
          case 9: next[T] = B; break;
          case 10: if (a + c1 + c2 + d > 0) { next[Lf] = T; next[Rt] = B; } else { next[Rt] = T; next[Lf] = B; } break;
          case 11: next[Rt] = B; break;
          case 12: next[Lf] = Rt; break;
          case 13: next[T] = Rt; break;
          case 14: next[Lf] = T; break;
        }
      }
      a = c1; d = c2;
    }
  }
  const spot = (e) => {
    const k = e >> 1, i = k % nx, j = (k / nx) | 0, down = e & 1, a = at(i, j), b2 = down ? at(i, j + 1) : at(i + 1, j), t = a / (a - b2);
    return [x0 + (i + (down ? 0 : t)) * H, y0 + (j + (down ? t : 0)) * H];
  };
  for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) for (let q = 0; q < 2; q++) {
    let e = 2 * (j * nx + i) + q;
    if (next[e] < 0) continue;
    const pts = [];
    while (next[e] >= 0) { pts.push(spot(e)); const n = next[e]; next[e] = -1; e = n; }
    for (let pass = 0; pass < 2; pass++) { const m = pts.length, old = pts.map((p) => p.slice()); for (let i = 0; i < m; i++) { const a = old[(i + m - 1) % m], b = old[(i + 1) % m]; pts[i] = [(a[0] + 2 * old[i][0] + b[0]) / 4, (a[1] + 2 * old[i][1] + b[1]) / 4]; } }
    round(path, pts, sx);
  }
}
// A closed curve through the middles of a run of points.
function round(path, pts, s) {
  const n = pts.length;
  if (n < 3) return;
  const mid = (a, b) => [((a[0] + b[0]) / 2) * s[0] + s[1], ((a[1] + b[1]) / 2) * s[0] + s[2]];
  const m0 = mid(pts[n - 1], pts[0]);
  path.moveTo(m0[0], m0[1]);
  for (let i = 0; i < n; i++) { const p = pts[i], m = mid(p, pts[(i + 1) % n]); path.quadraticCurveTo(p[0] * s[0] + s[1], p[1] * s[0] + s[2], m[0], m[1]); }
  path.closePath();
}

// ---------------------------------------------------------------- the throat
function throat() {
  const C = window.AudioContext || window.webkitAudioContext;
  if (!C) return null;
  const a = new C(), out = a.createGain(), hold = a.createDynamicsCompressor();
  out.gain.value = 0.55; out.connect(hold); hold.connect(a.destination);
  const sway = a.createOscillator(), depth = a.createGain();
  sway.frequency.value = 4.6; depth.gain.value = 5; sway.connect(depth); sway.start();
  // four singers: a buzz, shaped by a mouth
  const sing = [0, 1, 2, 3].map((k) => {
    const o = a.createOscillator(), g = a.createGain();
    o.type = 'sawtooth'; o.frequency.value = 160; depth.connect(o.detune); g.gain.value = 0;
    [[520, 5, 1], [980, 8, 0.5], [2500, 9, 0.16], [260, 1, 0.35]].forEach(([f, q, v]) => {
      const b = a.createBiquadFilter(), w = a.createGain();
      b.type = 'bandpass'; b.frequency.value = f * (1 + 0.05 * k); b.Q.value = q; w.gain.value = v;
      o.connect(b); b.connect(w); w.connect(g);
    });
    g.connect(out); o.start();
    return { o, g };
  });
  return {
    a, out,
    tune(hz) { const t = a.currentTime; hz.forEach((f, k) => sing[k].o.frequency.setTargetAtTime(f, t, 0.03)); },
    swell(v, over) { const t = a.currentTime; sing.forEach((s, k) => { s.g.gain.cancelScheduledValues(t); s.g.gain.setTargetAtTime(Array.isArray(v) ? v[k] : v, t, over); }); },
    strike(hz, amp, fall) {
      const t = a.currentTime + 0.005;
      hz.forEach((f, k) => {
        if (f > 5000 || Math.abs(amp[k]) < 0.01) return;
        const o = a.createOscillator(), g = a.createGain();
        o.frequency.setValueAtTime(f * 1.03, t); o.frequency.exponentialRampToValueAtTime(f, t + 0.05);
        g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(amp[k] * 0.16, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t + 5 / fall[k]);
        o.connect(g); g.connect(out); o.start(t); o.stop(t + 5 / fall[k] + 0.05);
      });
    },
    hush(yes) { out.gain.setTargetAtTime(yes ? 0 : 0.55, a.currentTime, 0.05); },
    rest(yes) { yes ? a.suspend() : a.resume(); },
  };
}

// ---------------------------------------------------------------- the drum
const RED = '#d03a1b';

// Of the two warm colours, the one that stands further from both tones of the skin.
function odd(c) {
  const rgb = (v) => (v.match(/[\d.]+/g) || [0, 0, 0]).map(Number), gap = (a, b) => { const p = rgb(a), q = rgb(b); return Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]); };
  const far = (v) => Math.min(gap(v, c.fg), gap(v, c.card));
  return far(c.accent) > 130 || far(c.accent) >= far(c.saffron) ? c.accent : c.saffron;
}

// places: four [name, address] pairs to stand on the strings, the highest voice first.
// cover: on a shelf, a function giving the scale the picture is shown at. The tool then draws once, that sharp, and rests.
export default function mount(root, { look, onLook, still, cover, places = [] }) {
  const make = (tag, cls, into) => { const e = document.createElement(tag); if (cls) e.className = cls; (into || root).appendChild(e); return e; };
  const NS = 'http://www.w3.org/2000/svg';
  const box0 = make('div', 'skin');
  const canvas = make('canvas', '', box0), ink = canvas.getContext('2d');
  const svg = box0.appendChild(document.createElementNS(NS, 'svg'));
  const inner = svg.appendChild(document.createElementNS(NS, 'path')), rim = svg.appendChild(document.createElementNS(NS, 'path'));
  inner.setAttribute('class', 'inner'); rim.setAttribute('class', 'rim');
  svg.setAttribute('tabindex', '0'); svg.setAttribute('role', 'application');
  svg.setAttribute('aria-label', 'A drum skin. Left and right walk round its edge, up pulls, down pushes, Enter strikes it.');
  const names = places.map(([t, href], k) => { const a = make('a', 'name', box0); a.href = href; a.textContent = t; a.dataset.k = 3 - k; return a; });
  const words = make('p', 'words', box0); words.textContent = 'Pull me out of tune.';
  const hushed = make('button', 'hush', box0); hushed.type = 'button'; hushed.textContent = 'Hush'; hushed.hidden = true;

  const G = makeGrid(2.7, 2.9), LIB = chords();
  let W = 0, Hh = 0, dpr = 1, big = 40, size = 40, stage = [0, 0, 1, 1], eye = null;
  let col = look(), warm = odd(col.colours);
  let P = even(FIRST.map((p) => [p[0], p[1], p[2]])), V = voices(G, P, SOLVED, null, 12);
  let shown = V.fields.slice(0, SHOWN).map((f) => f.slice());
  let heard = [];                                    // chords it has been, latest first
  let memory = [];                                   // the visitor's last pulls: the only shapes it knows how to make
  let chord = hear(pitch(V.val))[0], flip = null;
  heard = [chord];
  const root1 = Math.sqrt(V.val[0]);
  let line = [0, 1, 2, 3].map((k) => level(k)), bent = [0, 0, 0, 0], shake = [0, 0, 0, 0], shakeT = 0;
  let state = 'rest', job = null, grab = null, waves = null, only = -1, tried = [], sound = null, quiet = false, mark = -1, lean = null, clock = 0, awake = false, seen = true, answered = 0;

  // Octaves above the first note it ever sang. A stretched skin is also a tighter one,
  // so the lowest voice only sways a little; the others keep their true distance from it.
  function level(k) {
    const low = Math.log2((Math.sqrt(V.val[0]) * Math.pow(area(P), 0.35)) / root1);
    return 0.07 * Math.tanh(low / 0.2) + 0.5 * Math.log2(V.val[k] / V.val[0]);
  }
  function bias(c) { return c.cost + (c === heard[0] ? 0.03 : c === heard[1] ? 0.015 : 0) - Math.min(0.02, 0.004 * (c.loved || 0)); }
  function hear(p, not) { let b, e = 9; for (const c of LIB) { if (not && not.includes(c)) continue; const d = off(p, c.l) + bias(c); if (d < e) { e = d; b = c; } } return [b, off(p, b.l), e]; }

  // ---- fitting the page
  function fit(Q) {
    const b = box(Q), w = stage[2] - stage[0], h = stage[3] - stage[1], s = Math.min(big, w / (b[2] - b[0]), h / (b[3] - b[1]));
    return [s, (stage[0] + stage[2]) / 2 - (s * (b[0] + b[2])) / 2, (stage[1] + stage[3]) / 2 - (s * (b[1] + b[3])) / 2];
  }
  function measure() {
    if (root.clientWidth < 40 || root.clientHeight < 40) return;
    W = root.clientWidth; Hh = root.clientHeight; dpr = Math.min(2, (window.devicePixelRatio || 1) * (cover ? cover() : 1));
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(Hh * dpr);
    svg.setAttribute('viewBox', `0 0 ${W} ${Hh}`);
    size = Math.max(21, Math.min(42, W * 0.055));
    box0.style.setProperty('--size', size + 'px');
    const pad = Math.max(8, W * 0.014);
    stage = [names.length ? size * 4.15 : pad, pad, W - pad, Hh - pad];
    big = Math.min((stage[2] - stage[0]) / 1.42, Hh / 1.55);
    eye = fit(P);
    wake();
  }

  // ---- drawing
  const run = (Q, s) => { const p = new Path2D(); round(p, Q, s); return p; };
  function limb() {                                  // the longest marked run of the edge
    const m = P.length; let best = [];
    for (let i = 0; i < m; i++) {
      if (P[i][2] <= 0.5 || P[(i + m - 1) % m][2] > 0.5) continue;
      const L = []; for (let j = i; P[j % m][2] > 0.5 && L.length < m; j++) L.push(P[j % m]);
      if (L.length > best.length) best = L;
    }
    return best.length > 4 ? best : null;
  }
  function yOf(v) { const oct = Hh * 0.56; return Hh * 0.8835 - v * oct; }
  function draw() {
    const { colours: c, bw } = col, w = ink, s = eye;
    const dark = c.fg, pale = bw ? c.bg : c.card, hot = bw ? RED : warm;
    w.setTransform(dpr, 0, 0, dpr, 0, 0); w.clearRect(0, 0, W, Hh);
    // the four strings
    w.lineWidth = Math.max(1, W / 600); w.strokeStyle = c.fg; w.lineJoin = 'round';
    const from = names.length ? stage[0] * 0.96 : 0, gap = Math.max(26, size * 1.12), rests = [];
    for (let k = 0; k < 4; k++) rests.push(Math.min(yOf(line[k]), k ? rests[k - 1] - gap : 1e9));
    for (let k = 0; k < 4; k++) {                    // a name crowded off its string leaves the string free
      const y = yOf(line[k]), b = bent[k], sh = shake[k];
      w.beginPath(); w.moveTo(rests[k] < y - 1 ? from : 0, y);
      if (Math.abs(b) < 0.15 && Math.abs(sh) < 0.15) w.lineTo(W, y);
      else for (let x = from; x <= W + 3; x += 3) {
        const u = (x - from) / (W - from), pin = Math.min(1, u * 5, (1 - u) * 5);
        w.lineTo(x, y + pin * b * Math.sin(u * (34 + 9 * k) + clock * (3 + k)) + sh * Math.sin(Math.PI * u * (k + 1)) * Math.cos(shakeT * (15 + 6 * k)));
      }
      w.stroke();
    }
    // its trials
    if (tried.length) { w.lineWidth = Math.max(1, W / 600); w.strokeStyle = hot; for (const T of tried) w.stroke(run(T, s)); }
    // the skin
    const Q = lean ? P.map((p) => { const d = Math.hypot(p[0] - lean[0], p[1] - lean[1]), g = Math.exp((-d * d) / 0.012) * lean[4]; return [p[0] + lean[2] * g, p[1] + lean[3] * g]; }) : P;
    const edge = run(Q, s), b = box(Q), hide = new Path2D();
    const set = only >= 0 ? [only] : shown.map((_, k) => k);
    let u = null;
    if (waves) {
      u = new Float32Array(G.n);
      const t = waves.t;
      for (let k = 0; k < SOLVED; k++) { const a = waves.a[k] * Math.exp(-waves.fall[k] * t) * Math.cos(waves.w[k] * t), f = V.fields[k]; if (Math.abs(a) > 1e-3) for (let q = 0; q < G.n; q++) u[q] += a * f[q]; }
    }
    for (const k of set) {
      let f = shown[k];
      if (u) { const z = new Float32Array(G.n); for (let q = 0; q < G.n; q++) z[q] = f[q] + u[q]; f = z; }
      trace(G, f, b, hide, s);
    }
    w.save(); w.clip(edge);
    w.fillStyle = pale; w.fillRect(0, 0, W, Hh);
    w.fillStyle = dark; w.fill(hide, 'evenodd');
    const L = limb();
    if (L) {                                         // the newest limb is the skin's own idea, so it is in another colour
      const cut = new Path2D(); L.forEach((q, i) => cut[i ? 'lineTo' : 'moveTo'](q[0] * s[0] + s[1], q[1] * s[0] + s[2])); cut.closePath();
      const all = only === 0;
      if (!waves && only < 0) tone(L);
      if (all || !flip) { w.clip(cut); w.fillStyle = hot; w.fill(hide, 'evenodd'); }
      else { hide.rect(-9, -9, W + 18, Hh + 18); w.clip(cut); w.fillStyle = hot; w.fill(hide, 'evenodd'); }
    }
    w.restore();
    w.lineWidth = Math.max(1.5, W / 400); w.strokeStyle = c.fg; w.stroke(edge);
    if (mark >= 0) {
      const p = P[mark % P.length], n = normals(P)[mark % P.length];
      w.beginPath(); w.arc(p[0] * s[0] + s[1] + n[0] * 12, p[1] * s[0] + s[2] + n[1] * 12, 6, 0, 7); w.fillStyle = c.fg; w.fill();
    }
    const d = `M${Q.map((p) => (p[0] * s[0] + s[1]).toFixed(1) + ' ' + (p[1] * s[0] + s[2]).toFixed(1)).join('L')}Z`;
    inner.setAttribute('d', d); rim.setAttribute('d', d);
    // the names sit on their strings
    if (names.length) for (let k = 0; k < 4; k++) names[3 - k].style.transform = `translateY(${rests[k].toFixed(1)}px) translateY(-100%)`;
  }
  // Which tone of the new limb changes colour: whichever there is more of.
  function tone(L) {
    let one = 0, all = 0;
    const b = box(L), inside = (x, y) => { let c = false; for (let i = 0, j = L.length - 1; i < L.length; j = i++) { const p = L[i], q = L[j]; if (p[1] > y !== q[1] > y && x < ((q[0] - p[0]) * (y - p[1])) / (q[1] - p[1]) + p[0]) c = !c; } return c; };
    for (let y = b[1]; y < b[3]; y += 0.035) for (let x = b[0]; x < b[2]; x += 0.035) if (inside(x, y)) { let t = 0; for (const f of shown) if (sample(G, f, x, y) > 0) t ^= 1; one += t; all++; }
    if (all && (flip === null || Math.abs(one / all - 0.5) > 0.08)) flip = one < all / 2;
  }

  // ---- listening to the body
  function listen(Q, turns) {
    const N = voices(G, Q, SOLVED, V.fields, turns);
    if (!N) return false;
    P = Q; V = N; return true;
  }
  function settle() {                                // give the body its own size back, without moving it on the page
    const b = box(P), s = 1 / Math.sqrt(area(P)), cx = (b[0] + b[2]) / 2, cy = (b[1] + b[3]) / 2;
    const carry = (f) => { const g = new Float32Array(G.n); for (let j = 0, k = 0; j < G.ny; j++) for (let i = 0; i < G.nx; i++, k++) g[k] = sample(G, f, Math.max(G.x0, Math.min(-G.x0, (G.x0 + i * H) / s + cx)), Math.max(G.y0, Math.min(-G.y0, (G.y0 + j * H) / s + cy))); return g; };
    const old = V.fields.map(carry); shown = shown.map(carry);
    P = even(P.map((p) => [(p[0] - cx) * s, (p[1] - cy) * s, p[2]]));
    eye = [eye[0] / s, eye[1] + eye[0] * cx, eye[2] + eye[0] * cy];
    V = voices(G, P, SOLVED, old, 3);
  }

  // ---- the visitor pulls
  const toBody = (x, y) => [(x - eye[1]) / eye[0], (y - eye[2]) / eye[0]];
  function hold() {
    tried = []; job = null; state = 'held'; waves = null; lean = null;
    settle(); hold.back = P.map((p) => p.slice());
  }
  function begin(x, y, dx, dy) {
    hold();
    const p = toBody(x, y);
    let i0 = 0, near = 9;
    P.forEach((q, i) => { const d = Math.hypot(q[0] - p[0], q[1] - p[1]); if (d < near) { near = d; i0 = i; } });
    if (near > 0.16) {                               // from deep inside: the side you are heading for
      const l = Math.hypot(dx, dy) || 1; let best = 9;
      P.forEach((q, i) => { const u = q[0] - p[0], v = q[1] - p[1], along = (u * dx + v * dy) / l, side = Math.abs(u * dy - v * dx) / l; if (along > 0 && side < 0.3 && side - along * 0.25 < best) { best = side - along * 0.25; i0 = i; } });
    }
    take(i0);
  }
  function take(i0) {
    const F = even(P, STEP / 2), m = F.length, c = P[i0]; let j0 = 0, near = 9;
    F.forEach((q, i) => { const d = Math.hypot(q[0] - c[0], q[1] - c[1]); if (d < near) { near = d; j0 = i; } });
    const N = normals(F); let nx = 0, ny = 0;
    for (let k = -4; k <= 4; k++) { const n = N[(j0 + k + m) % m]; nx += n[0]; ny += n[1]; }
    const l = Math.hypot(nx, ny) || 1;
    const c0 = F[j0], reach = F.map((q, i) => { let a = Math.abs(i - j0); a = (Math.min(a, m - a) * STEP) / 2; return Math.min(a, Math.max(Math.hypot(q[0] - c0[0], q[1] - c0[1]), a * 0.55)); });
    grab = { reach, F: F.map((q) => [q[0], q[1], 0]), j0, m, n: [nx / l, ny / l], len: 0, start: F.map((q) => [q[0], q[1]]) };
  }
  function drag(dx, dy) {                            // in body units
    const g = grab; if (!g) return;
    const far = (F) => Math.hypot(F[g.j0][0] - g.start[g.j0][0], F[g.j0][1] - g.start[g.j0][1]);
    const steps = Math.max(1, Math.ceil(Math.hypot(dx, dy) / 0.03));
    for (let s = 0; s < steps; s++) {
      const t0 = g.F[g.j0], s0 = g.start[g.j0], long = far(g.F), out = (t0[0] - s0[0]) * dx + (t0[1] - s0[1]) * dy > 0, give = out && long > 0.38 ? 1 / (1 + Math.pow((long - 0.38) / 0.14, 2)) : 1;
      const ux = (dx / steps) * give, uy = (dy / steps) * give;
      let ok = false;
      for (const thin of [1, 0.75, 0.55]) {          // where there is no room, a thinner limb slides out
        const sg = 0.185 * thin * (1 - 0.25 * Math.min(1, long / 0.5));
        const F = g.F.map((p, i) => { const w = Math.exp(-Math.pow(g.reach[i] / sg, 2.6) / 2); return [p[0] + ux * w, p[1] + uy * w, 0]; });
        const t = F[g.j0], x = t[0] * eye[0] + eye[1], y = t[1] * eye[0] + eye[2];
        if (x < stage[0] * 0.94 || y < 10 || x > W - 10 || y > Hh - 10 || Math.abs(t[0]) > 1.24 || Math.abs(t[1]) > 1.34) break;
        const E = soften(even(F), 4);
        if (crosses(E)) continue;
        g.F = F; g.len += Math.hypot(ux, uy); g.now = E; ok = true; break;
      }
      if (!ok) break;
    }
    wake();
  }
  function let_go() {
    const g = grab; grab = null;
    if (!g || !g.now || g.len < 0.015) { state = 'rest'; return; }
    listen(g.now, 3);
    const tip = [g.F[g.j0][0] - g.start[g.j0][0], g.F[g.j0][1] - g.start[g.j0][1]], size = Math.hypot(...tip);
    if (size > 0.14 || !memory.length) {
      const D = { dq: STEP / 2, t: [], n: [], size }, K = Math.min((g.m >> 1) - 1, Math.round(0.42 / D.dq)), [nx, ny] = g.n, out = tip[0] * nx + tip[1] * ny < 0 ? -1 : 1;
      for (let k = -K; k <= K; k++) { const i = (g.j0 + k + g.m) % g.m, x = g.F[i][0] - g.start[i][0], y = g.F[i][1] - g.start[i][1]; D.t.push(x * -ny + y * nx); D.n.push((x * nx + y * ny) * out); }
      memory.unshift(D); memory.length = Math.min(4, memory.length);
    }
    ask([g.F[g.j0][0], g.F[g.j0][1]]);
  }

  // ---- the skin answers: it tries your own pulls all round its edge
  function ask(mine) {
    const m = P.length, { g, N } = feel(G, P, V), p0 = pitch(V.val), list = [];
    // a limb has to stand clear of the body, and stay on the page
    const fits = (p, n, out, along) => {
      const u = p[0] + n[0] * out - n[1] * along, v = p[1] + n[1] * out + n[0] * along, x = u * eye[0] + eye[1], y = v * eye[0] + eye[2];
      if (x < stage[0] || x > stage[2] || y < stage[1] || y > stage[3]) return false;
      for (const q of P) if (Math.hypot(q[0] - u, q[1] - v) < 0.24) return false;
      return true;
    };
    memory.forEach((D, age) => {
      const last = D.t.length - 1, reach = (last * D.dq) / 2, span = Math.floor(reach / STEP);
      for (let i = age % 3; i < m; i += 3) {
        if (Math.hypot(P[i][0] - mine[0], P[i][1] - mine[1]) < 0.3) continue;
        for (const len of [0.3, 0.38, 0.46]) for (const fl of [false, true]) {
          const sc = len / D.size, s = [0, 0, 0, 0], c = last >> 1;
          if (!fits(P[i], N[i], D.n[c] * sc, D.t[c] * (fl ? -sc : sc))) continue;
          for (let j = -span; j <= span; j++) {
            const u = Math.max(0, Math.min(last, Math.round(((fl ? -j : j) * STEP + reach) / D.dq))), x = 0.1 * Math.tanh((D.n[u] * sc) / 0.1), q = (i + j + m) % m;
            for (let v = 0; v < 4; v++) s[v] += g[v][q] * x;
          }
          list.push({ D, i, sc, fl, len, e: hear(p0.map((v, k) => v + s[k] - s[0]))[2] - 0.04 * len + 0.01 * age });
        }
      }
    });
    list.sort((a, b) => a.e - b.e);
    const pick = [];
    for (const q of list) { if (pick.filter((o) => Math.abs(o.i - q.i) < 7).length >= 3) continue; pick.push(q); if (pick.length >= 30) break; }
    pick.sort((a, b) => a.i - b.i);                  // walk round the edge
    job = { pick, n: 0, best: null, from: P.map((p) => [p[0], p[1], 0]) };
    state = 'trying'; wake();
  }
  function tryOne() {
    const j = job, q = j.pick[j.n++];
    if (!q) return false;
    const T = press(j.from, q.i, q.D, q.sc, q.fl, true), b = box(T);
    if (crosses(T) || b[2] - b[0] > 1.95 || b[3] - b[1] > 2.05 || Math.max(-b[0], b[2]) > 1.25 || Math.max(-b[1], b[3]) > 1.35) return true;
    const N = voices(G, T, 8, V.fields, 3); if (!N) return true;
    tried.push(T);
    const spill = Math.max(0, stage[0] - b[0] * eye[0] - eye[1], b[2] * eye[0] + eye[1] - W, -b[1] * eye[0] - eye[2], b[3] * eye[0] + eye[2] - Hh) / eye[0];
    const h = hear(pitch(N.val)), score = h[2] - 0.04 * q.len + 0.25 * spill;
    if (!j.best || score < j.best.score) j.best = { q, score, chord: h[0], T };
    return true;
  }
  function decide() {
    const j = job;
    if (!j.best) { tried = []; chord = hear(pitch(V.val))[0]; j.trim = 0; state = 'trimming'; return; }
    chord = j.best.chord; j.t = 0; j.trim = 0; state = 'growing';
    flip = null;
  }
  function grow(t) {
    const q = job.best.q, k = 1 - Math.pow(1 - t, 3);
    listen(t >= 1 ? job.best.T : press(job.from, q.i, q.D, q.sc * Math.max(0.04, k), q.fl, true), t >= 1 ? 4 : 2);
  }
  function trimOne() {
    const p = pitch(V.val), e = off(p, chord.l) * 1200;
    if (e < 2.5 || job.trim > 60) return false;
    if (++job.trim % 8 === 0 && e > 8) { job.no = [chord, ...(job.no || [])]; chord = hear(p, job.no)[0]; }   // stuck: go for another chord
    const Q = nudge(G, P, V, chord); if (!Q) return false;
    listen(Q, 3); return true;
  }
  function done() {
    heard.unshift(chord); heard.length = Math.min(3, heard.length);
    job = null; state = 'rest'; settle(); answered++;
    if (sound) { sound.swell(0.1, 0.12); clearTimeout(done.t); done.t = setTimeout(() => sound.swell(0, 0.9), 900); }
    if (answered === 1) words.textContent = 'Now tap me.';
    shake = [5, 5, 5, 5].map((v) => (still ? 0 : v)); shakeT = 0;
  }

  // ---- striking it
  function strike(x, y) {
    const p = toBody(x, y), a = [], fall = [], w = [];
    for (let k = 0; k < SOLVED; k++) { a.push((sample(G, V.fields[k], p[0], p[1]) * 0.42) / (1 + 0.05 * k)); fall.push(1.5 + 0.28 * k); w.push(8.5 * Math.sqrt(V.val[k] / V.val[0])); }
    waves = { a, fall, w, t: 0 };
    chord.loved = (chord.loved || 0) + 1;
    if (!still) shake = [0, 1, 2, 3].map((k) => Math.max(-14, Math.min(14, a[k] * 16))); shakeT = 0;
    if (sound) { const f = hz(); sound.tune(f); sound.strike(V.val.slice(0, 10).map((v) => f[0] * Math.sqrt(v / V.val[0])), a.slice(0, 10).map((v, k) => (k < 4 ? Math.abs(v) : Math.abs(v) * 0.3)), fall); }
    if (answered && words.textContent) words.textContent = '';
    if (still) { waves.t = 0.05; draw(); setTimeout(() => { waves = null; wake(); }, 420); }
    wake();
  }
  const hz = () => [0, 1, 2, 3].map((k) => 164 * Math.pow(2, level(k)));
  function speak() {
    if (!sound) { try { sound = throat(); } catch (e) { sound = null; } if (sound) { hushed.hidden = false; if (quiet) sound.hush(true); } }
    if (sound && sound.a.state === 'suspended') sound.a.resume();
  }

  // ---- time
  function wake() { if (!awake && seen && W) { awake = true; wake.last = performance.now(); requestAnimationFrame(tick); } }
  function tick(now) {
    const dt = Math.min(0.05, (now - wake.last) / 1000); wake.last = now; clock += dt;
    const began = performance.now();
    if (state === 'held' && grab && grab.now && grab.now !== P) listen(grab.now, 2);
    else if (state === 'trying') {
      let more = true;
      do more = tryOne(); while (more && (still || performance.now() - began < 5));
      if (!more) decide();
    } else if (state === 'growing') { tried = tried.length && !still ? tried.slice(Math.ceil(tried.length / 9)) : []; job.t += still ? 1 : dt / 0.85; grow(Math.min(1, job.t)); if (job.t >= 1) state = 'trimming'; }
    else if (state === 'trimming') { let more; do more = trimOne(); while (more && still); if (!more) done(); }
    const busy = state !== 'rest';
    // the marking follows the voices; so do the strings
    let moving = 0;
    for (let k = 0; k < SHOWN; k++) { const a = shown[k], f = V.fields[k], r = still ? 1 : 0.34; let far = 0; for (let q = 0; q < G.n; q++) { const d = f[q] - a[q]; if (d) { a[q] += d * r; if (d > far) far = d; } } moving = Math.max(moving, far); }
    if (moving < 0.012) for (let k = 0; k < SHOWN; k++) shown[k].set(V.fields[k]);
    const p = pitch(V.val), near = state === 'growing' || state === 'trimming' || state === 'rest' ? chord : hear(p)[0];
    let slack = 0;
    for (let k = 0; k < 4; k++) {
      const to = level(k), far = (p[k] - near.l[k] - (k ? 0 : (p[1] + p[2] + p[3] - near.l[1] - near.l[2] - near.l[3]) / 3)) * 1200;
      const wob = state === 'rest' ? 0 : Math.max(-15, Math.min(15, far * 0.3));
      line[k] += (to - line[k]) * (still ? 1 : 0.25); bent[k] += (wob - bent[k]) * (still ? 1 : 0.2);
      slack = Math.max(slack, Math.abs(to - line[k]) * 100, Math.abs(wob - bent[k]));
      const ringing = only === k && !still ? 7 : 0;
      shake[k] = ringing ? shake[k] + (ringing - shake[k]) * 0.2 : shake[k] * Math.exp(-dt * (1.7 + 0.3 * k));
      if (Math.abs(shake[k]) < 0.15) shake[k] = 0;
    }
    shakeT += dt;
    if (waves && !still) { waves.t += dt; if (waves.t > 3.2) waves = null; }
    let glide = 0;
    if (state === 'rest' || state === 'growing') { const to = fit(P); for (let i = 0; i < 3; i++) { const d = to[i] - eye[i]; glide = Math.max(glide, Math.abs(d)); eye[i] += d * (still ? 1 : 0.12); } }
    if (lean) { lean[4] += (lean[5] - lean[4]) * 0.3; if (lean[5] === 0 && lean[4] < 0.03) lean = null; }
    if (sound && busy) sound.tune(hz());
    draw();
    const on = busy || (waves && !still) || moving >= 0.012 || slack > 0.2 || glide > 0.3 || shake.some((v) => v) || (lean && Math.abs(lean[5] - lean[4]) > 0.02);
    if (on && seen) requestAnimationFrame(tick); else awake = false;
  }

  // ---- hands
  let press0 = null;
  const here = (e) => { const r = box0.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  svg.addEventListener('pointerdown', (e) => {
    if (e.button) return;
    const [x, y] = here(e); press0 = { x, y, px: x, py: y, id: e.pointerId, pulling: false }; mark = -1; lean = null;
    try { svg.setPointerCapture(e.pointerId); } catch (_) { /* fine */ }
    speak();
  });
  svg.addEventListener('pointermove', (e) => {
    const [x, y] = here(e);
    if (press0 && press0.id === e.pointerId) {
      if (!press0.pulling && Math.hypot(x - press0.x, y - press0.y) > 6) {
        press0.pulling = true; begin(press0.x, press0.y, x - press0.x, y - press0.y); box0.classList.add('pulling');
        if (sound) { clearTimeout(done.t); sound.tune(hz()); sound.swell(0.055, 0.15); }
      }
      if (press0.pulling) { drag((x - press0.px) / eye[0], (y - press0.py) / eye[0]); press0.px = x; press0.py = y; }
      return;
    }
    if (e.pointerType !== 'mouse' || state !== 'rest' || still) return;
    const p = toBody(x, y); let n = 0, near = 9;    // the edge leans toward a hand
    P.forEach((q, i) => { const d = Math.hypot(q[0] - p[0], q[1] - p[1]); if (d < near) { near = d; n = i; } });
    if (near < 0.14) { const q = P[n], v = normals(P)[n]; lean = [q[0], q[1], v[0] * 0.045, v[1] * 0.045, lean ? lean[4] : 0, 1]; wake(); }
    else if (lean) { lean[5] = 0; wake(); }
  });
  const up = (e) => {
    if (!press0 || press0.id !== e.pointerId) return;
    const p = press0; press0 = null; box0.classList.remove('pulling');
    if (e.type === 'pointercancel') { if (grab) { grab = null; listen(hold.back, 4); state = 'rest'; } }   // the page is being scrolled
    else if (p.pulling) let_go(); else { speak(); strike(p.x, p.y); }
    if (state === 'rest' && sound && p.pulling) sound.swell(0, 0.3);
    wake();
  };
  svg.addEventListener('pointerup', up); svg.addEventListener('pointercancel', up);
  svg.addEventListener('pointerleave', () => { if (lean) { lean[5] = 0; wake(); } });

  svg.addEventListener('touchmove', (e) => { if (press0 && press0.pulling) e.preventDefault(); }, { passive: false });

  let rest = 0;
  svg.addEventListener('keydown', (e) => {
    const m = P.length;
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { if (grab) return e.preventDefault(); mark = ((mark < 0 ? 0 : mark) + (e.key === 'ArrowRight' ? 3 : m - 3)) % m; }
    else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
      speak();
      if (!grab) { const at = P[mark < 0 ? 0 : mark]; const sx = at[0] * eye[0] + eye[1], sy = at[1] * eye[0] + eye[2]; hold(); const q = toBody(sx, sy); let i0 = 0, near = 9; P.forEach((r, i) => { const d = Math.hypot(r[0] - q[0], r[1] - q[1]); if (d < near) { near = d; i0 = i; } }); take(i0); mark = -1; if (sound) { sound.tune(hz()); sound.swell(0.055, 0.15); } }
      const k = e.key === 'ArrowUp' ? 0.07 : -0.05; drag(grab.n[0] * k, grab.n[1] * k);
      clearTimeout(rest); rest = setTimeout(() => { let_go(); if (state === 'rest' && sound) sound.swell(0, 0.3); wake(); }, 650);
    } else if (e.key === 'Enter' || e.key === ' ') {
      speak(); const i = mark < 0 ? 0 : mark % m, p = P[i], n = normals(P)[i]; strike((p[0] - n[0] * 0.16) * eye[0] + eye[1], (p[1] - n[1] * 0.16) * eye[0] + eye[2]);
    } else return;
    e.preventDefault(); wake();
  });
  svg.addEventListener('focus', () => { if (svg.matches(':focus-visible')) { mark = 0; wake(); } });
  svg.addEventListener('blur', () => { mark = -1; wake(); });

  names.forEach((a) => {
    const k = +a.dataset.k;
    const on = () => { if (state !== 'rest') return; only = k; waves = null; if (sound) { sound.tune(hz()); sound.swell([0, 1, 2, 3].map((q) => (q === k ? 0.1 : 0)), 0.08); } wake(); };
    const gone = () => { if (only !== k) return; only = -1; if (sound) sound.swell(0, 0.25); wake(); };
    a.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') on(); }); a.addEventListener('pointerleave', gone);
    a.addEventListener('focus', on); a.addEventListener('blur', gone);
  });
  hushed.addEventListener('click', () => { quiet = !quiet; hushed.textContent = quiet ? 'Sing' : 'Hush'; if (sound) sound.hush(quiet); });

  // ---- the world around it
  onLook((l) => { col = l; warm = odd(l.colours); if (W) draw(); });
  new ResizeObserver(measure).observe(root);
  const attend = (yes) => { seen = yes && !document.hidden; if (sound) sound.rest(!seen); if (seen) wake(); else awake = false; };
  let inView = true;
  new IntersectionObserver((e) => { inView = e[e.length - 1].isIntersecting; attend(inView); }).observe(root);
  document.addEventListener('visibilitychange', () => attend(inView));
  measure();
  // On a cover, pointing at it strikes the skin once, without sound.
  return { play(on) { still = !on; if (on && W) strike(W * 0.56, Hh * 0.52); else { waves = null; shake = [0, 0, 0, 0]; wake(); } } };
}
