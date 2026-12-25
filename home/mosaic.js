// Mosaic. A wall of 12 pictures cut into 576 square tiles with fine joints. They turn over in a wave from the point touched.
import { all, calm, hold, rgb, give, PIECES } from './pieces.js';

const from = (folder, ...names) => names.map(name => `/images/${folder}${name}.jpg`);
const parts = [
  [...from('', 'lab-cover-parallel'), ...from('case/', 'nb-arrow'), ...from('', 'lab-cover-spark'), ...from('case/', 'rg-hand'), ...from('', 'lab-cover-ml', 'codesign-workshop', 'lab-cover-time'), ...from('gallery/', 'tune-crafter-01'),
    ...from('', 'lab-cover-gpu'), ...from('case/', 'rg-table'), ...from('', 'lab-cover-solver'), ...from('gallery/', 'tune-crafter-02')],
  from('writing/', 'two-roads-photo', 'mix-tape', 'aqua-photo', 'two-roads', 'book-meditations', 'poem-1', 'poem-1-photo', 'thursday-walk', 'book-alchemist', 'om-photo', 'cinta-mixta', 'thursday-walk-photo'),
  from('gallery/', 'graduation-01', 'mines-piano-01', 'florida-01', 'upm-teamwork-01', 'mines-google-01', 'student-ambassador-03', 'delhi-02', 'mines-mila-01', 'florida-04', 'graduation-02', 'delhi-03', 'student-ambassador-09')
];
const ways = [[16, 36], [24, 24], [32, 18], [48, 12]]; // 576 as columns x rows, always in whole pictures of 8 x 6 tiles

export default function mosaic(view, {wake}) {
  const walls = [];
  let part = 0, before = null, turned = 1, origin = [0, 0], way = null, old = null, fade = 1;
  function wall(n) {
    return walls[n] ||= parts[n].map(src => {
      const tile = document.createElement('canvas'), image = new Image();
      tile.width = 400; tile.height = 300;
      image.onload = () => {
        const k = Math.max(400 / image.width, 300 / image.height), w = image.width * k, h = image.height * k;
        tile.getContext('2d').drawImage(image, (400 - w) / 2, (300 - h) / 2, w, h);
        wake();
      };
      image.src = src;
      return tile;
    });
  }

  function paint([c, r], top, alpha) {
    const {ctx, w, h, hand, ink, paper, bloom} = view, room = view.bottom - top, cell = Math.max(w / c, room / r), most = Math.hypot(w, room), still = {on: 0};
    const now = wall(part), was = before === null ? null : wall(before), joint = `rgb(${paper.map(v => v | 0).join(' ')} / ${hold((cell - 5) / 26, .12, .5)})`;
    ctx.globalAlpha = alpha;
    for (let i = 0; i < PIECES; i++) {
      const x = i % c, y = Math.floor(i / c);
      // Edges fall on whole pixels, so the joints between tiles stay fine and even.
      const x0 = Math.round(x * cell), x1 = Math.round((x + 1) * cell), y0 = Math.round(top + y * cell), y1 = Math.round(top + (y + 1) * cell);
      if (y0 > view.bottom || x0 > w) continue;
      const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, late = hold(Math.hypot(cx - origin[0], cy - origin[1]) / most) * .6, t = hold((turned - late) / .4);
      const come = bloom < 1 ? hold(bloom * 2.6 - Math.hypot(cx - w / 2, cy - h / 2) / most * 3.2) : 1;
      if (!come) continue;
      const sheet = t < .5 ? was : now, thin = Math.abs(Math.cos(t * Math.PI)), small = come * (1 - give(view.at > .5 ? hand : still, cx, cy, 74, 0)[2] * .4);
      const wide = (x1 - x0) * thin * small, high = (y1 - y0) * small, place = [cx - wide / 2, cy - high / 2, wide, high];
      if (sheet) ctx.drawImage(sheet[Math.floor(y / 6) * (c / 8) + Math.floor(x / 8)], x % 8 * 50, y % 6 * 50, 50, 50, ...place);
      else { ctx.fillStyle = rgb(ink); ctx.fillRect(...place); }
      // Each tile is set by hand, so no two catch the light alike.
      ctx.fillStyle = `rgb(${i * 7 % 5 < 2 ? '255 255 255' : '0 0 0'} / ${(i * 29 % 11) * .006})`; ctx.fillRect(...place);
      ctx.fillStyle = joint; ctx.fillRect(x1 - 1, y0, 1, y1 - y0); ctx.fillRect(x0, y1 - 1, x1 - x0, 1);
    }
    ctx.globalAlpha = 1;
  }

  function draw(dt) {
    const {w, h, top, bottom, bloom, ctx} = view, room = bottom - top;
    if (w < 24 || room < 16) return false;
    turned = calm.matches ? 1 : Math.min(1, turned + dt / 72);
    // The way of laying the pictures that wastes least wins. A better one fades in over the old one.
    const seen = ([c, r]) => { const cell = Math.max(w / c, room / r); return w * room / (c * r * cell * cell); };
    const best = ways.reduce((a, b) => seen(b) > seen(a) ? b : a);
    if (!way) way = best;
    else if (fade === 1 && best !== way && seen(best) > seen(way) * 1.25) { old = way; way = best; fade = calm.matches ? 1 : 0; }
    ctx.save(); ctx.beginPath(); ctx.rect(0, top, w, room); ctx.clip();
    if (fade < 1) { paint(old, top, 1); fade = Math.min(1, fade + dt / 14); }
    paint(way, top, fade);
    ctx.restore();
    // In the opening the wall is laid outwards from the window's dot.
    if (bloom < 1) { ctx.fillStyle = rgb(view.ink); ctx.globalAlpha = hold(1.6 - bloom * 4); ctx.beginPath(); ctx.arc(w / 2, h / 2, view.dot * hold(1.2 - bloom * 3), 0, 7); ctx.fill(); ctx.globalAlpha = 1; }
    return turned < 1 || fade < 1;
  }

  const phrases = all('[data-part]', view.pane);
  function turnTo(n, event) {
    if (n === part) return;
    const box = view.canvas.getBoundingClientRect();
    origin = event?.clientX ? [hold(event.clientX - box.left, 0, view.w), hold(event.clientY - box.top, view.top, view.bottom)] : [0, view.top];
    before = part; part = n; turned = calm.matches ? 1 : 0;
    phrases.forEach((phrase, i) => phrase.setAttribute('aria-pressed', String(i === n)));
    wall((n + 1) % 3);
    wake();
  }
  phrases.forEach((phrase, i) => phrase.addEventListener('click', event => turnTo(i, event.detail ? event : null)));
  // The other two walls are fetched once the window has been near.
  for (const type of ['pointerenter', 'focusin']) view.pane.addEventListener(type, () => { wall(1); wall(2); }, {once: true});
  return {draw, play: event => turnTo((part + 1) % 3, event), test: () => part};
}
