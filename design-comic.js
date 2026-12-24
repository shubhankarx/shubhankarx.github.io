// The design work as a comic book, with one page for each project between two covers.
// The drawings and captions come from comic/book.py. Titles and questions come from design.html.
import {pages, spots, covers} from './comic/pages.js?v=2';

const wide = matchMedia('(min-width:1000px) and (min-height:540px)');
const still = matchMedia('(prefers-reduced-motion:reduce)');
const last = pages.length / 2 + 1;                 // the closing spread, with only the back cover
let book, leaves, pager, spread, titles, look, turning = [];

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

function show(to, animate) {
  const from = spread;
  for (const move of turning) move.cancel();
  turning = [];
  spread = to;
  const move = animate && from !== to && wide.matches && !still.matches;
  for (const leaf of leaves) leaf.classList.toggle('on', pair(to).includes(leaf) || (move && pair(from).includes(leaf)));
  book.dataset.closed = to === 0 ? 'front' : to === last ? 'back' : '';
  const [previous, label, next] = pager.querySelectorAll('button, output');
  previous.disabled = to === 0;
  next.disabled = to === last;
  label.textContent = to === 0 ? 'Cover' : to === last ? 'Back cover' : `${2 * to - 1}–${2 * to} of ${pages.length}`;
  if (wide.matches) for (const near of [to, to + 1, to - 1]) pair(near).forEach(load);
  if (!move) return;
  // The leaf that turns has a page on each side. Both swing around the fold. The first shows until it stands upright, then the second.
  const on = to > from ? 1 : -1;
  const swing = (leaf, start, end, shown) => leaf.animate([[0, start, shown], [.5, (start + end) / 2, shown], [.5, (start + end) / 2, !shown], [1, end, !shown]].map(([offset, angle, visible]) =>
    ({offset, transform:`perspective(2400px) rotateY(${angle}deg)`, filter:`brightness(${offset === .5 ? .8 : 1})`, opacity:visible ? 1 : 0, zIndex:1})),
  {duration:640, easing:'cubic-bezier(.45,.05,.35,1)'});
  turning = [swing(leaves[on > 0 ? 2 * from : 2 * from - 1], 0, -180 * on, true), swing(leaves[on > 0 ? 2 * to - 1 : 2 * to], 180 * on, 0, false)];
  turning[0].onfinish = () => { for (const leaf of leaves) leaf.classList.toggle('on', pair(spread).includes(leaf)); };
}
function turn(by) {
  const to = Math.min(last, Math.max(0, spread + by));
  if (to === spread) return;
  show(to, true);
  history.replaceState(null, '', address(to));
  remember();
}
// A project opened from the book leads back to the same page.
function remember() {
  document.querySelector('.bar a').href = location.hash;
}

function build(projects) {
  titles = Object.fromEntries(projects.map(item => [item.key, item]));
  document.querySelector('#comic').innerHTML = `<nav class="looks" aria-label="Covers">${[['', {name:'Clear line'}], ...Object.entries(covers)].map(([key, {name}], i) => `<a href="#comic${key && '-' + key}" style="--n:${i}">${name}</a>`).join('')}</nav>
    <div class="book"><section class="leaf cover front" aria-label="Cover and contents"></section>${pages.map((page, i) => onePage(page, i, titles[page.key])).join('')}${backCover}</div>`;
  book = document.querySelector('.book');
  leaves = [...book.children];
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

  // Pressing a right-hand page turns forward, and a left-hand page turns back.
  book.addEventListener('click', event => {
    const leaf = event.target.closest('.leaf');
    if (wide.matches && leaf && !event.target.closest('a') && !String(getSelection())) turn(leaves.indexOf(leaf) % 2 ? -1 : 1);
  });
  let start = null;
  book.addEventListener('pointerdown', event => { start = event.pointerType === 'touch' ? event.clientX : null; });
  book.addEventListener('pointerup', event => {
    if (wide.matches && start !== null && Math.abs(event.clientX - start) > 40) turn(event.clientX < start ? 1 : -1);
    start = null;
  });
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
  remember();
  if (!leaf) load(leaves[0]);
  if (!document.activeElement.closest('.looks')) leaves[leaf].querySelector('h2').focus({preventScroll:true});
  if (wide.matches || !leaf) scrollTo(0, 0);
  else leaves[leaf].scrollIntoView();
}
