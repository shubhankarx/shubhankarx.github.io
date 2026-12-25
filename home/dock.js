// The strip of sections. A mouse opens it by coming near, a finger by touching it, the keyboard with its button or by reaching a row.
const dock = document.querySelector('.dock'), button = dock.querySelector('.sections'), chosen = dock.querySelector('.chosen'), box = dock.querySelector('.rows'), rows = [...dock.querySelectorAll('a')];
const wide = matchMedia('(min-width: 1021px)'), isOpen = () => dock.classList.contains('open');
let here = 0, at = 0, timer = 0, touch = false;

const open = on => { clearTimeout(timer); dock.classList.toggle('open', on); button.setAttribute('aria-expanded', on); if (!on) look(here); };
const soon = (on, wait) => { clearTimeout(timer); timer = setTimeout(() => open(on), wait); };
const typing = () => dock.contains(document.activeElement) && document.activeElement.matches(':focus-visible');

// Put the block behind a row.
function look(i) {
  at = i;
  chosen.style.translate = `0 ${rows[i].getBoundingClientRect().top - box.getBoundingClientRect().top}px`;
  rows.forEach((row, n) => row.classList.toggle('on', n === i));
}

// The page has two places of its own. The block rests on the one that is in the middle of the screen.
new IntersectionObserver(([seen]) => {
  here = seen.isIntersecting ? 1 : 0;
  rows.forEach((row, n) => n === here ? row.setAttribute('aria-current', 'location') : row.removeAttribute('aria-current'));
  if (!isOpen()) look(here);
}, {rootMargin: '-50% 0px -50% 0px'}).observe(document.querySelector('#inside'));
addEventListener('resize', () => look(at));

dock.addEventListener('pointerenter', event => { if (wide.matches && event.pointerType === 'mouse') soon(true, 45); });
dock.addEventListener('pointerleave', event => { if (wide.matches && event.pointerType === 'mouse' && !typing()) soon(false, 200); });
addEventListener('pointerdown', event => { touch = event.pointerType !== 'mouse'; if (isOpen() && !dock.contains(event.target)) open(false); }, true);
rows.forEach((row, i) => {
  row.addEventListener('pointerenter', () => look(i));
  row.addEventListener('focus', () => { look(i); if (wide.matches && row.matches(':focus-visible')) open(true); });
  row.addEventListener('click', event => {
    // The first touch on the closed strip shows the names. The next one goes there.
    if (wide.matches && touch && !isOpen()) { event.preventDefault(); open(true); look(i); }
    else if (!wide.matches || touch || row.hash && row.pathname === location.pathname && !row.search) open(false);
  });
});
// With a mouse the strip is already open by the time its button is pressed, so there the press leaves it open.
button.addEventListener('click', event => open(wide.matches && !touch && event.detail ? true : !isOpen()));
dock.addEventListener('focusout', event => { if (event.relatedTarget && !dock.contains(event.relatedTarget)) open(false); });
dock.addEventListener('keydown', event => {
  const step = {ArrowDown: 1, ArrowUp: -1}[event.key];
  if (event.key === 'Escape' && isOpen()) { button.focus(); open(false); }
  else if (step && isOpen()) { event.preventDefault(); rows[(document.activeElement === button ? (step > 0 ? 0 : rows.length - 1) : at + step + rows.length) % rows.length].focus(); }
});
