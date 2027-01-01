// Blocks, in Labs on Home. The pictures and clips of the portfolio are cut to shapes, fall one at a time and lock into a full wall.
// Every piece is a link to the work it shows. The plan for each wall comes from blocks-pack.js.
import { pack, check, dice, shuffle } from './blocks-pack.js';

// Clips keep their whole frame. Each is the short silent cut of a video in Labs, and goes to the row where it plays in full.
const clips = [['tune-crafters', 'Tune Crafters'], ['naviband', 'NaviBand'], ['thesis', 'Thesis presentation'], ['mirror-pt', 'Mirror PT'], ['paper-prototype', 'Paper prototype'], ['dream-escape', 'Dream Escape']]
  .map(([file, name]) => ({clip: `/videos/preview-${file}.mp4`, name, href: '/lab.html#live-title'}));
// Pictures are cut to the shape of their piece. Each: picture, name, where it goes.
const pictures = [
  ['/reader-pages/search/1.jpg', 'Which References Survive?', '/paper.html?id=search'],
  ['/reader-pages/sources/1.jpg', 'Asking for What Is Already There', '/paper.html?id=sources'],
  ['/images/case/emoplay-teach.jpg', 'EmoPlay', '/case/face-emotion-detector.html#loop'],
  ['/images/case/flock.jpg', 'Steer a flock of birds', '/boids.html'],
  ['/images/project/bmw-simulator-setup.jpg', 'When do drivers brake?', '/paper.html?id=braking'],
  ['/images/gallery/tune-crafter-03.jpg', 'From faders to gestures', '/paper.html?id=tune'],
  ['/home/wall/tune-crafter-02.jpg', 'Control music by hand', '/Tune-Crafter/'],
  ['/images/shubhankar-profile.jpg', 'Talk to my work', '/talk.html'],
  ['/home/wall/nb-arrow.jpg', 'NaviBand', '/design.html#naviband'],
  ['/images/case/nb-sketch.jpg', 'Interactive sketches', '/design.html#sketches'],
  ['/images/rangoli-print.jpg', 'Rangoli', '/design.html#rangoli'],
  ['/images/gallery/rounded-tool-02.jpg', 'Rounded Tool', '/design.html#tool'],
  ['/images/gallery/vr-apollo-cover.jpg', 'Cardboard VR', '/design.html#cardboard'],
  ['/images/writing/book-worlds-i-see.jpg', 'My bookshelf', '/classic.html?view=mosaic#mosaic-books'],
  ['/images/gallery/graduation-01.jpg', 'Places I’ve worked and studied', '/classic.html?view=mosaic#mosaic-experience'],
  ['/home/wall/lab-cover-gpu.jpg', 'Labs', '/lab.html'],
].map(([picture, name, href]) => ({picture, name, href}));

const board = document.querySelector('#blocks'), again = document.querySelector('#again'), playing = document.querySelector('#clips');
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const small = matchMedia('(max-width: 600px)');
const BEAT = 75; // milliseconds for a piece to fall one cell
let falling = [], seed = Math.floor(Math.random() * 1e9);

// The outline of a piece inside its own box, in percent. Each cell is walked from one corner of the box and back, so the
// cells join into one shape, and a hair of the board shows where two pieces meet.
// With `whole`, every cell is the full box instead: the uncut picture, with the same number of corners, so one can turn into the other.
function outline(cells, left, top, wide, high, rows, whole) {
  const own = new Set(cells.map(cell => cell.join())), hair = .04, points = ['0 0'];
  for (const [x, y] of cells) {
    const a = x - left + (own.has([x - 1, y].join()) ? 0 : hair), b = x - left + 1 - (own.has([x + 1, y].join()) ? 0 : hair);
    const row = rows - 1 - y - top;
    const c = row + (own.has([x, y + 1].join()) ? 0 : hair), d = row + 1 - (own.has([x, y - 1].join()) ? 0 : hair);
    for (const [u, v] of whole ? [[hair, hair], [wide - hair, hair], [wide - hair, high - hair], [hair, high - hair], [hair, hair]] : [[a, c], [b, c], [b, d], [a, d], [a, c]]) points.push(`${(u / wide * 100).toFixed(3)}% ${(v / high * 100).toFixed(3)}%`);
    points.push('0 0');
  }
  return `polygon(nonzero, ${points.join(', ')})`;
}

function build() {
  const [cols, rows, wide] = small.matches ? [6, 6, 2] : [12, 8, 6];
  const random = dice(seed), plan = pack(cols, rows, wide, seed);
  const [held, found] = check(cols, rows, plan);
  if (!held) throw new Error('Blocks: ' + found);
  const clip = shuffle([...clips], random), picture = shuffle([...pictures], random);
  const made = plan.map((piece, turn) => {
    const work = piece.wide ? clip.pop() : picture.pop();
    const xs = piece.cells.map(cell => cell[0]), ys = piece.cells.map(cell => cell[1]);
    const left = Math.min(...xs), wideBy = Math.max(...xs) - left + 1, high = Math.max(...ys) - Math.min(...ys) + 1, top = rows - 1 - Math.max(...ys);
    const link = document.createElement('a');
    link.href = work.href;
    link.setAttribute('aria-label', work.name);
    link.dataset.name = work.name;
    link.style.cssText = `left:${left / cols * 100}%;top:${top / rows * 100}%;width:${wideBy / cols * 100}%;height:${high / rows * 100}%;clip-path:${outline(piece.cells, left, top, wideBy, high, rows)}`;
    let media;
    if (work.clip) {
      media = document.createElement('video');
      Object.assign(media, {muted: true, loop: true, playsInline: true, preload: 'auto', src: work.clip});
      media.setAttribute('aria-hidden', 'true');
    } else {
      media = new Image();
      Object.assign(media, {alt: '', decoding: 'async', src: work.picture});
    }
    link.append(media);
    return {link, turn, fall: top + high, high, top, left, whole: outline(piece.cells, left, top, wideBy, high, rows, true)};
  });
  // On the page the pieces follow reading order, so the Tab key walks the wall from the top left.
  board.replaceChildren(...[...made].sort((a, b) => a.top - b.top || a.left - b.left).map(piece => piece.link), caption);
  board.style.aspectRatio = cols / rows;
  return made;
}

function drop() {
  falling.forEach(motion => motion.cancel());
  const made = build();
  falling = [];
  if (!calm.matches) {
    for (const piece of made) {
      // One cell at a time, from above the board to its place. A piece starts three beats after the one before it, so it
      // can never catch up with a piece beneath it.
      const fell = piece.link.animate(
        [{transform: `translateY(${-piece.fall / piece.high * 100}%)`}, {transform: 'none'}],
        {duration: piece.fall * BEAT, delay: piece.turn * BEAT * 3, easing: `steps(${piece.fall})`, fill: 'backwards'});
      // The whole picture comes in first and is cut to its shape on the way down.
      const shape = piece.link.style.clipPath;
      const cut = piece.link.animate(
        [{clipPath: piece.whole}, {clipPath: piece.whole, offset: .2}, {clipPath: shape, offset: .6}, {clipPath: shape}],
        {duration: piece.fall * BEAT, delay: piece.turn * BEAT * 3, fill: 'backwards'});
      const locked = piece.link.animate([{filter: 'brightness(1.9)'}, {filter: 'none'}], {duration: 260, delay: piece.turn * BEAT * 3 + piece.fall * BEAT, easing: 'ease-out'});
      falling.push(fell, cut, locked);
    }
  }
  clipsPlay();
}

function clipsPlay() {
  const on = playing.getAttribute('aria-pressed') === 'true';
  for (const video of board.querySelectorAll('video')) on ? video.play().catch(() => {}) : video.pause();
}

// The name of the piece under the pointer or the keyboard.
const caption = document.createElement('p');
caption.setAttribute('aria-hidden', 'true');
function name(event) {
  const link = event.target.closest?.('a');
  caption.textContent = link && event.type !== 'pointerout' && event.type !== 'focusout' ? link.dataset.name : '';
}
for (const type of ['pointerover', 'pointerout', 'focusin', 'focusout']) board.addEventListener(type, name);

again.addEventListener('click', () => { seed++; drop(); });
playing.addEventListener('click', () => {
  const on = playing.getAttribute('aria-pressed') !== 'true';
  playing.setAttribute('aria-pressed', on);
  playing.querySelector('span').textContent = on ? 'on' : 'off';
  clipsPlay();
});
// Clips stay still until asked for when less movement is wanted.
if (calm.matches) { playing.setAttribute('aria-pressed', 'false'); playing.querySelector('span').textContent = 'off'; }
// A phone and a desk use different boards.
small.addEventListener('change', drop);

// The first drop waits until the square is on screen and this view is the one showing.
let started = false;
const seen = new IntersectionObserver(entries => {
  if (started || !entries.some(entry => entry.isIntersecting)) return;
  started = true;
  seen.disconnect();
  drop();
}, {threshold: .25});
seen.observe(board);
