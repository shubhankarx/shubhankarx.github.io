// The design work as a comic book, with one page for each project between two covers.
// The drawings and captions come from comic/book.py. Titles and questions come from design.html.
import {pages, spots, covers} from './comic/pages.js?v=3';
import {curl} from './page-curl.js?v=1';

const wide = matchMedia('(min-width:1000px) and (min-height:540px)');
const still = matchMedia('(prefers-reduced-motion:reduce)');
const last = pages.length / 2 + 1;                 // the closing spread, with only the back cover
let book, leaves, pager, spread, titles, look, turning, paper;

const picture = (src, w, h, alt) => `<img data-src="comic/panels/${src}" width="${w}" height="${h}" alt="${alt}">`;
const place = (names, area) => names.map((name, i) => `--${name}:${area[i]}%`).join(';');
const arrow = '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"><path d="M4 20 20 4M6 4h14v14"/></svg>';

const clearCover = () => `<picture><source media="(max-width:599px)" data-srcset="comic/panels/phone.svg" width="720" height="1960">${picture('front.svg', 1288, 1430, '')}</picture>
    <div class="words"><h2 tabindex="-1">Design</h2><p>Sixteen projects, one page each.<br>Pick an object to open its page.</p></div>
    ${pages.map(({key}, i) => `<a class="thing" href="#comic-${key}" style="${place(['x', 'y', 'w', 'h'], spots[key].page)};${place(['px', 'py', 'pw', 'ph'], spots[key].phone)}"><span>${i + 1} ${titles[key].title}</span></a>`).join('')}`;
// The title and names are part of these drawings. The links carry them too, for pressing, for reading aloud and as a list on a phone.
const otherCover = ({alt, areas, after}) => `${picture(look + '.svg', 1288, 1430, alt)}
    <h2 tabindex="-1">Design</h2>
    <div class="list">${pages.map(({key}, i) => `<a href="#comic-${key}">${areas[key].map((area, n) =>
      `<i class="${area[0] < 15 ? 'start' : area[0] + area[2] > 85 ? 'end' : ''}" style="${place(['x', 'y', 'w', 'h'], area)}">${n ? '' : `<span>${i + 1} ${titles[key].title}${after ? ` <small>after ${after[key]}</small>` : ''}</span>`}</i>`).join('')}</a>`).join('')}</div>`;
const contents = () => look ? '#comic-' + look : '#comic';

function dress(to) {
  look = to;
  leaves[0].dataset.look = to;
  leaves[0].innerHTML = to ? otherCover(covers[to]) : clearCover();
  for (const link of document.querySelectorAll('.pager a, .contents')) link.href = contents();
  for (const link of document.querySelectorAll('.looks a')) {
    if (link.hash === contents()) link.setAttribute('aria-current', 'true');
    else link.removeAttribute('aria-current');
  }
}
function onePage({key, layout, panels}, i, {title, question}) {
  return `<article class="leaf" aria-label="Page ${i + 1}, ${title}"><div class="inside">
    <header><h2 tabindex="-1"><a href="#${key}" title="See the photos and credits"><span class="number">${i + 1}</span> <span class="name">${title}</span> ${arrow}</a></h2><p>${question}</p></header>
    <div class="panels" data-layout="${layout}">${panels.map(({src, w, h, caption, alt, low}) =>
      `<figure${low ? ' class="low"' : ''} style="--shape:${w}/${h}">${picture(src, w, h, alt)}<figcaption>${caption.replace('\n', '<br> ')}</figcaption></figure>`).join('')}</div>
    <a class="contents" href="#comic">Back to the contents</a>
  </div></article>`;
}
const backCover = `<section class="leaf cover back" aria-label="Back cover">${picture('back.svg', 1288, 1430, '')}
  <div class="words"><h2 tabindex="-1">About these drawings</h2>
    <p>The projects are real. The people are invented and the scenes are imagined.</p>
    <p>Most pages keep one colour for the thing that matters.</p>
    <a href="#gallery">See the photographs and credits</a></div>
</section>`;

function load(leaf) {
  for (const item of leaf?.querySelectorAll('[data-src],[data-srcset]') ?? []) {
    for (const name of ['srcset', 'src']) if (item.dataset[name]) item[name] = item.dataset[name];
    item.removeAttribute('data-src');
    item.removeAttribute('data-srcset');
  }
}
const pair = number => [leaves[2 * number - 1], leaves[2 * number]].filter(Boolean);
const address = number => number === 0 ? contents() : number === last ? '#comic-back' : '#comic-' + pages[2 * number - 2].key;

// Where a closed book sits, so that its one visible page is in the middle.
const middle = number => number === 0 ? -25 : number === last ? 25 : 0;

function arrive(to) {
  stacks(Math.min(spread, to), Math.max(spread, to));
  spread = to;
  book.dataset.closed = to === 0 ? 'front' : to === last ? 'back' : '';
  const [previous, label, next] = pager.querySelectorAll('button, output');
  previous.disabled = to === 0;
  next.disabled = to === last;
  label.textContent = to === 0 ? 'Cover' : to === last ? 'Back cover' : `${2 * to - 1}–${2 * to} of ${pages.length}`;
  if (wide.matches) for (const near of [to, to + 1, to - 1]) pair(near).forEach(load);
  if (turning) turning.back.style.pointerEvents = 'none';      // it flies over the arrows, which must keep working
  awake();
}
// The edges of the pages on each side. A page in the air belongs to neither side until it lands.
function stacks(left, right) {
  book.style.setProperty('--left', left);
  book.style.setProperty('--right', last - right);
}
// While a page is in the air, only the pair being read can be pressed, focused or read aloud.
function awake() {
  for (const leaf of leaves) for (const part of leaf.children) part.inert = !!turning && !pair(spread).includes(leaf);
}
// Lay every page flat and show only the open pair.
function settle() {
  if (turning) {
    cancelAnimationFrame(turning.frame);
    for (const leaf of [turning.front, turning.back, turning.under]) leaf?.removeAttribute('style');
    book.classList.remove('turning', 'raised');
    turning = null;
  }
  for (const leaf of leaves) leaf.classList.toggle('on', pair(spread).includes(leaf));
  book.style.setProperty('--slide', middle(spread) + '%');
  stacks(spread, spread);
  awake();
}
// Take hold of a corner. The page has three sides to show: its front, its back, and the page under it.
function lift(to, top, slide = middle(spread)) {
  const on = to > spread, {width, height} = book.getBoundingClientRect();
  turning = {to, on, top, slide, w:width / 2, h:height,
    front:leaves[on ? 2 * spread : 2 * spread - 1], back:leaves[on ? 2 * to - 1 : 2 * to], under:leaves[on ? 2 * to : 2 * to - 1]};
  turning.corner = [on ? width : 0, top ? 0 : height];
  turning.point = turning.corner;
  turning.progress = 0;
  pair(to).forEach(load);
  for (const leaf of [turning.back, turning.under]) leaf?.classList.add('on');
  turning.front.style.zIndex = 2;
  turning.back.style.zIndex = 4;
  turning.back.style.clipPath = unseen;
  book.classList.add('turning');
  awake();
}
const unseen = 'inset(50%)';      // unlike a hidden page, this one can already take the focus
const outline = (points, margin = 0) => `polygon(${points.map(([x, y]) => `${(x + margin).toFixed(1)}px ${(y + margin).toFixed(1)}px`).join(',')})`;
// A soft roll beside the fold: dark in the crease, a line of light where the paper bends, then flat again.
const roll = ({angle, at}, stops) => `linear-gradient(${angle}rad,${stops.map(([color, far]) => `${color} ${(at + far * turning.w).toFixed(1)}px`).join(',')})`;

function hold(point) {
  turning.point = point;
  const {w, h, on, top, front, back} = turning, sheet = curl(w, h, on, top, point);
  turning.progress = sheet?.progress ?? 0;
  paper.style.visibility = sheet ? '' : 'hidden';
  front.style.clipPath = sheet ? outline(sheet.flat) : '';
  book.style.setProperty('--slide', turning.slide + (middle(turning.to) - turning.slide) * turning.progress + '%');
  if (!sheet) { back.style.clipPath = unseen; return; }
  const [shadow, under, shade] = paper.children, rest = on ? 0 : w;
  const placed = {transformOrigin:'0 0', transform:`matrix(${sheet.matrix.join(',')})`, clipPath:outline(sheet.back)};
  Object.assign(back.style, placed);
  // The roll grows with the turn, and is gone once the page lies flat.
  const deep = Math.sin(Math.PI * Math.min(1, Math.max(.04, turning.progress))) ** .6;
  Object.assign(shade.style, placed, {left:rest + 'px', background:roll(sheet.backShade, [
    [`rgb(26 25 23/${.34 * deep})`, 0], [`rgb(26 25 23/${.1 * deep})`, .035], [`rgb(255 255 255/${.55 * deep})`, .085],
    [`rgb(26 25 23/${.12 * deep})`, .2], ['transparent', .46]])});
  // Under the last page lies the table, which takes no shade.
  Object.assign(under.style, {visibility:turning.under ? '' : 'hidden', left:(on ? w : 0) + 'px', background:roll(sheet.underShade, [
    [`rgb(26 25 23/${.42 * deep})`, 0], [`rgb(26 25 23/${.13 * deep})`, .09], ['transparent', .3]])});
  shadow.firstElementChild.style.clipPath = outline(sheet.shadow, 100);      // the CSS gives the shadow this margin around the book
  shadow.style.opacity = Math.min(1, 4 * (1 - turning.progress));
}
// Let the held corner travel to a place. A page that turns by itself is lifted a little on the way.
function glide(end, time, done, arc = 0) {
  const mine = turning, [x, y] = mine.point;
  let began;      // counted from the first frame, which has new pictures to draw
  cancelAnimationFrame(mine.frame);
  const step = now => {
    if (turning !== mine) return;
    began ??= now;
    const t = Math.min(1, (now - began) / time), eased = arc ? (t < .5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2) : 1 - (1 - t) ** 3;
    hold([x + (end[0] - x) * eased, y + (end[1] - y) * eased + Math.sin(Math.PI * eased) * arc * (mine.top ? 1 : -1)]);
    if (t < 1) mine.frame = requestAnimationFrame(step);
    else done?.();
  };
  mine.frame = requestAnimationFrame(step);
}
const across = ({corner:[x, y], w}) => [2 * w - x, y];
const rest = () => glide(turning.corner, 260, settle);

function show(to, animate) {
  const raised = turning?.to === to && turning.raised;       // its corner is already up under the pointer
  const slide = parseFloat(book.style.getPropertyValue('--slide'));      // a cover may still be on its way
  if (!raised) settle();
  if (!animate || spread === to || !wide.matches || still.matches) { arrive(to); settle(); return; }
  if (!raised) lift(to, false, slide);
  turning.raised = false;
  book.classList.remove('raised');
  arrive(to);
  glide(across(turning), 820, settle, turning.h * .15);
}
function turn(by) {
  const to = Math.min(last, Math.max(0, spread + by));
  if (to === spread) return;
  show(to, true);
  located(to);
}
function located(to) {
  history.replaceState(null, '', address(to));
  remember();
}
// A project opened from the book leads back to the same page.
function remember() {
  document.querySelector('.bar a').href = location.hash;
}

// Hold a page anywhere and it follows the hand. Let go past the middle, or with a flick, and it falls over. Otherwise it springs back.
function grip() {
  let start = null, moved = false;
  const place = event => { const box = book.getBoundingClientRect(); return [event.clientX - box.left, event.clientY - box.top]; };
  // Pictures and links would start a drag of their own.
  book.addEventListener('dragstart', event => event.preventDefault());
  // Only the first finger holds a page. A second one is a pinch.
  book.addEventListener('pointerdown', event => {
    if (!event.isPrimary) return;
    moved = false;
    const words = event.pointerType === 'mouse' && event.target.closest('figcaption, p, h2') && !event.target.closest('a');   // leave these for selecting text
    start = wide.matches && !event.button && !event.ctrlKey && !words && !zoomed() ? {x:event.clientX, y:event.clientY, speed:0} : null;
  });
  book.addEventListener('pointermove', event => {
    if (!event.isPrimary) return;
    if (start && !event.buttons && event.pointerType !== 'touch') release(event);      // it was let go outside the book
    if (!start) return corner(event);
    const dx = event.clientX - start.x, dy = event.clientY - start.y;
    if (!start.page) {
      if (Math.abs(dx) < 7 || Math.abs(dx) < Math.abs(dy)) return;
      const to = spread + (dx < 0 ? 1 : -1);
      moved = true;
      if (to < 0 || to > last || still.matches) return;
      const [x, y] = place(event);
      if (!(turning?.raised && turning.to === to)) {
        settle();
        lift(to, y < book.getBoundingClientRect().height / 2);
      }
      cancelAnimationFrame(turning.frame);
      turning.raised = false;
      book.classList.remove('raised');
      // From wherever it is held, moving the hand to the far edge turns the page completely.
      const room = Math.max(turning.w, to > spread ? x : 2 * turning.w - x);
      Object.assign(start, {page:turning, base:turning.point, reach:2 * turning.w / room, last:event.clientX, then:event.timeStamp});
      book.setPointerCapture(event.pointerId);
      getSelection()?.removeAllRanges();
    }
    if (turning !== start.page) return;      // a key or a button has turned the page meanwhile
    const passed = event.timeStamp - start.then;
    if (passed > 0) start.speed = .6 * start.speed + .4 * (event.clientX - start.last) / passed;
    Object.assign(start, {last:event.clientX, then:event.timeStamp});
    // The book itself slides while its cover opens, so measure the hand, not the book.
    hold([start.base[0] + dx * start.reach, start.base[1] + dy]);
  });
  const release = event => {
    if (!event.isPrimary) return;
    const {page, speed, then} = start ?? {}, dx = event.clientX - start?.x;
    start = null;
    if (!page) {
      if (moved && still.matches && event.type === 'pointerup' && Math.abs(dx) > 40) turn(dx < 0 ? 1 : -1);
      return;
    }
    if (turning !== page) return;
    const flick = event.timeStamp - then < 90 ? speed * (turning.on ? -1 : 1) : 0;
    if (event.type !== 'pointerup' || flick < -.25 || (turning.progress < .5 && flick < .45)) return rest();
    const {to, progress} = turning;
    arrive(to);
    located(to);
    glide(across(turning), 180 + 420 * (1 - progress), settle);
  };
  book.addEventListener('pointerup', release);
  book.addEventListener('pointercancel', release);
  // The press that ends a drag must not also open a link or turn another page.
  book.addEventListener('click', event => {
    if (moved && event.detail) { event.preventDefault(); event.stopImmediatePropagation(); moved = false; }
  }, true);

  // A bottom corner lifts when the pointer comes near it, which shows that the page can be turned. Links and text being selected stay clear.
  function corner(event) {
    if (event.pointerType !== 'mouse' || !wide.matches || still.matches || (turning && !turning.raised)) return;
    const [x, y] = place(event), {width, height} = book.getBoundingClientRect(), near = Math.min(120, width * .1);
    const to = x > width - near ? spread + 1 : x < near ? spread - 1 : -1;
    const inside = to >= 0 && to <= last && x >= 0 && x <= width && y > height - near && y <= height && !event.buttons && !event.target.closest('a');
    if (inside && !turning) raise(to);
    else if (turning?.raised && !turning.falling && (!inside || turning.to !== to)) { turning.falling = true; rest(); }
  }
  book.addEventListener('pointerleave', () => { if (turning?.raised && !turning.falling) { turning.falling = true; rest(); } });
  wide.addEventListener('change', settle);
  addEventListener('resize', () => { if (turning) settle(); });
  // On an enlarged page a finger moves the view, not the paper.
  const zoomed = () => window.visualViewport?.scale > 1.01;
  window.visualViewport?.addEventListener('resize', () => { book.style.touchAction = zoomed() ? 'auto' : ''; });
}
function raise(to) {
  lift(to, false);
  turning.raised = true;
  book.classList.add('raised');
  const [x, y] = turning.corner, size = turning.w * .13;
  glide([x + (turning.on ? -size : size), y - size * .7], 280);
}

function build(projects) {
  titles = Object.fromEntries(projects.map(item => [item.key, item]));
  document.querySelector('#comic').innerHTML = `<nav class="looks" aria-label="Covers">${[['', {name:'Clear line'}], ...Object.entries(covers)].map(([key, {name}], i) => `<a href="#comic${key && '-' + key}" style="--n:${i}">${name}</a>`).join('')}</nav>
    <div class="book"><section class="leaf cover front" aria-label="Cover and contents"></section>${pages.map((page, i) => onePage(page, i, titles[page.key])).join('')}${backCover}</div>`;
  book = document.querySelector('.book');
  leaves = [...book.children];
  book.insertAdjacentHTML('beforeend', '<div class="paper" aria-hidden="true"><div class="shadow"><i></i></div><div class="under"></div><div class="shade"></div></div>');
  paper = book.lastElementChild;
  // Fetch a cover as soon as someone points at it, so that it is there when they press.
  document.querySelector('.looks').addEventListener('pointerover', event => {
    const key = event.target.closest('a')?.hash.slice(7);
    if (key) new Image().src = `comic/panels/${key}.svg`;
  });
  document.querySelector('.mast').insertAdjacentHTML('beforeend', `<div class="pager" role="group" aria-label="Turn the pages"><a href="#comic">Contents</a>
    <button type="button" aria-label="Previous pages">←</button><output aria-live="polite"></output><button type="button" aria-label="Next pages">→</button></div>`);
  pager = document.querySelector('.pager');
  const [previous, next] = pager.querySelectorAll('button');
  previous.addEventListener('click', () => turn(-1));
  next.addEventListener('click', () => turn(1));

  // Pressing the right half turns forward, and the left half turns back, also while a page is in the air.
  book.addEventListener('click', event => {
    const {left, width} = book.getBoundingClientRect();
    if (wide.matches && (turning || event.target.closest('.leaf')) && !event.target.closest('a') && !String(getSelection()))
      turn(event.clientX > left + width / 2 ? 1 : -1);
  });
  grip();
  document.addEventListener('keydown', event => {
    const by = {ArrowLeft:-1, ArrowRight:1, Home:-Infinity, End:Infinity}[event.key];
    if (!by || !wide.matches || !book.getClientRects().length || event.altKey || event.metaKey || event.ctrlKey || event.shiftKey ||
        document.querySelector('dialog[open], .portfolio-bar details[open]')) return;
    event.preventDefault();
    turn(by);
  });
  const near = new IntersectionObserver(entries => {
    for (const {target, isIntersecting} of entries) if (isIntersecting) load(target);
  }, {rootMargin:'700px 0px'});
  leaves.forEach(leaf => near.observe(leaf));
}

export function open(projects, key) {
  const first = !book;
  if (first) build(projects);
  // A page keeps the cover that was chosen before it.
  const to = Object.hasOwn(covers, key) ? key : pages.some(page => page.key === key) || key === 'back' ? look ?? '' : '';
  if (to !== look) dress(to);
  const leaf = key === 'back' ? leaves.length - 1 : pages.findIndex(page => page.key === key) + 1;
  show(Math.ceil(leaf / 2), !first);
  // Once per visit the cover lifts its corner, as a hint that this book opens.
  if (first && !leaf && wide.matches && !still.matches) setTimeout(() => {
    if (turning || spread || !wide.matches || still.matches) return;
    raise(1);
    const hint = turning;
    setTimeout(() => { if (turning === hint && hint.raised && !book.matches(':hover')) rest(); }, 1100);
  }, 1000);
  remember();
  if (!leaf) load(leaves[0]);
  if (!document.activeElement.closest('.looks')) leaves[leaf].querySelector('h2').focus({preventScroll:true});
  if (wide.matches || !leaf) scrollTo(0, 0);
  else leaves[leaf].scrollIntoView();
}
