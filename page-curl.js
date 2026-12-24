// The geometry of one page being turned, measured on the open book: the spine is at x = w and the pages are h high.
// The paper folds along the line halfway between the corner's place at rest and the place where it is held.
export function curl(w, h, forward, top, point) {
  const cornerX = forward ? 2 * w : 0, cornerY = top ? 0 : h;
  let [x, y] = point;
  // Paper does not stretch, so the corner stays within reach of both ends of the spine.
  for (const [end, reach] of [[cornerY, w], [h - cornerY, Math.hypot(w, h)]]) {
    const far = Math.hypot(x - w, y - end);
    if (far > reach) { x = w + (x - w) * reach / far; y = end + (y - end) * reach / far; }
  }
  const length = Math.hypot(x - cornerX, y - cornerY);
  if (length < 1) return null;
  const nx = (x - cornerX) / length, ny = (y - cornerY) / length;
  const foldX = (x + cornerX) / 2, foldY = (y + cornerY) / 2;
  // Below zero lies the part that is folded over, above zero the part that is still flat.
  const side = ([px, py]) => (px - foldX) * nx + (py - foldY) * ny;
  const over = p => [p[0] - 2 * side(p) * nx, p[1] - 2 * side(p) * ny];
  const start = forward ? w : 0;
  const page = [[start, 0], [start + w, 0], [start + w, h], [start, h]];
  const cut = keep => page.flatMap((a, i) => {
    const b = page[(i + 1) % 4], from = keep * side(a), to = keep * side(b), t = from / (from - to);
    return [...(from >= 0 ? [a] : []), ...(from * to < 0 ? [[a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]] : [])];
  });
  const flat = cut(1), lifted = cut(-1);
  // The back of the paper is the next page, printed mirrored behind this one. Once turned it lies at `rest`.
  const rest = forward ? 0 : w, behind = ([px, py]) => [2 * w - px - rest, py];
  const [moveX, moveY] = over([2 * w - rest, 0]);
  // A CSS gradient that starts at the fold and runs along (gx, gy) across a page.
  const shade = ([px, py], gx, gy) => ({angle:Math.atan2(gx, -gy), at:(px - w / 2) * gx + (py - h / 2) * gy + (Math.abs(w * gx) + Math.abs(h * gy)) / 2});
  return {
    point:[x, y], progress:Math.abs(x - cornerX) / (2 * w),
    flat:flat.map(([px, py]) => [px - start, py]),
    back:lifted.map(behind),
    matrix:[2 * nx * nx - 1, 2 * nx * ny, -2 * nx * ny, 2 * nx * nx - 1, moveX - rest, moveY],
    shadow:lifted.map(over),
    backShade:shade(behind([foldX, foldY]), nx, -ny),
    underShade:shade([foldX - start, foldY], -nx, -ny)
  };
}
