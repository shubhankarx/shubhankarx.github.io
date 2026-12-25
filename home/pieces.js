// What the four windows share: small helpers, and a set of 576 pieces that travel to wherever a layout puts them.
// Everything looks inside the cover only: the page goes on below it.
export const cover = document.querySelector('#cover');
export const one = (query, from = cover) => from.querySelector(query);
export const all = (query, from = cover) => [...from.querySelectorAll(query)];
export const calm = matchMedia('(prefers-reduced-motion: reduce)');
export const hold = (value, low = 0, high = 1) => Math.max(low, Math.min(high, value));
export const mix = (a, b, t) => a + (b - a) * t;
export const ease = t => t < .5 ? 2 * t * t : 1 - (2 - 2 * t) ** 2 / 2;
export const hex = colour => [1, 3, 5].map(i => parseInt(colour.slice(i, i + 2), 16));
export const blend = (a, b, t) => [0, 1, 2].map(i => mix(a[i], b[i], t));
export const rgb = colour => `rgb(${colour[0] | 0} ${colour[1] | 0} ${colour[2] | 0})`;

export const PIECES = 576, PARTS = 14;
// Each piece: x, y, length, width, angle, inner angle, four corners, red, green, blue, alpha.
const corners = {tile: [0, 0, 0, 0], petal: [0, 1, 0, 1], speech: [.5, .5, 0, .5], dot: [.5, .5, .5, .5]};
export function pieces() {
  const now = new Float32Array(PIECES * PARTS), goal = new Float32Array(PIECES * PARTS);
  return {
    now, goal, fresh: true,
    put(i, x, y, long, wide, angle, shape, colour, alpha = 1) {
      goal.set([x, y, long, wide, angle, shape === 'petal' ? -Math.PI / 4 : 0, ...corners[shape], ...colour, alpha], i * PARTS);
    },
    // Each piece keeps its own pace, so a shape loosens before it forms again. Returns whether anything is still moving.
    travel(dt) {
      let left = 0;
      for (let i = 0; i < PIECES; i++) {
        const pace = calm.matches ? 1 : 1 - Math.exp(-dt / (6 + (i * 7 % 13) * .75));
        for (let part = 0, k = i * PARTS; part < PARTS; part++, k++) {
          const step = goal[k] - now[k];
          now[k] += step * pace;
          left = Math.max(left, Math.abs(step) * (part < 4 ? 1 : part < 10 ? 8 : part < 13 ? .1 : 5));
        }
      }
      return left > .05;
    }
  };
}
export function stamp(ctx, dpr, x, y, long, wide, angle, inner, a, b, c, d) {
  const ca = Math.cos(angle) * dpr, sa = Math.sin(angle) * dpr, ci = Math.cos(inner), si = Math.sin(inner);
  ctx.setTransform(ca * long * ci - sa * wide * si, sa * long * ci + ca * wide * si, -ca * long * si - sa * wide * ci, -sa * long * si + ca * wide * ci, x * dpr, y * dpr);
  ctx.beginPath();
  ctx.roundRect(-.5, -.5, 1, 1, [a, b, c, d]);
}
// The pieces give way under the hand. Returns where a piece is drawn and how strongly it is touched.
export function give(hand, x, y, reach, push) {
  if (hand.on < .01) return [x, y, 0];
  const dx = x - hand.x, dy = y - hand.y, far = Math.hypot(dx, dy) || 1;
  if (far > reach) return [x, y, 0];
  const force = (1 - far / reach) ** 2 * hand.on;
  return [x + dx / far * force * push, y + dy / far * force * push, force];
}
