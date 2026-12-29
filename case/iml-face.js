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
