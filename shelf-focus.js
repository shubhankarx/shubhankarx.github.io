// Labs cover shelf: enlarge and centre the selected tile (?shelf=focus).
// This file is injected, so it can run before the shelf exists: wait for the page.
(start => document.readyState === 'loading'
  ? addEventListener('DOMContentLoaded', start) : start())(() => {
  const shelf = document.querySelector('.study-shelf');
  if (!shelf || document.documentElement.dataset.shelf !== 'focus') return;

  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const wrap = document.createElement('div');
  wrap.className = 'shelf-focus';
  const prev = document.createElement('button');
  prev.type = 'button';
  prev.className = 'shelf-focus-step shelf-focus-prev';
  prev.setAttribute('aria-label', 'Previous project');
  prev.textContent = '←';
  const next = document.createElement('button');
  next.type = 'button';
  next.className = 'shelf-focus-step shelf-focus-next';
  next.setAttribute('aria-label', 'Next project');
  next.textContent = '→';
  shelf.before(wrap);
  wrap.append(prev, shelf, next);

  function current() {
    return shelf.querySelector('[aria-current]') || shelf.children[0];
  }
  function motion() {
    return reduceMotion.matches ? 'auto' : 'smooth';
  }
  function padTrack() {
    const tile = current();
    if (!tile) return;
    const pad = Math.max(5, (shelf.clientWidth - tile.offsetWidth) / 2);
    shelf.style.paddingInline = pad + 'px';
  }
  function centre(tile, smooth) {
    if (!tile) return;
    const area = shelf.getBoundingClientRect();
    const card = tile.getBoundingClientRect();
    const delta = card.left + card.width / 2 - (area.left + area.width / 2);
    if (Math.abs(delta) < 1) return;
    shelf.scrollBy({left: delta, behavior: smooth ? motion() : 'auto'});
  }
  function syncButtons() {
    const tile = current();
    const label = (dir, name) => name ? dir + ', ' + name.textContent : dir;
    prev.disabled = !tile?.previousElementSibling;
    next.disabled = !tile?.nextElementSibling;
    prev.setAttribute('aria-label', label('Previous project', tile?.previousElementSibling?.querySelector('strong')));
    next.setAttribute('aria-label', label('Next project', tile?.nextElementSibling?.querySelector('strong')));
  }
  function sync(smooth) {
    padTrack();
    centre(current(), smooth);
    syncButtons();
  }
  function select(tile) {
    if (!tile || tile.hasAttribute('aria-current')) return;
    const href = tile.getAttribute('href');
    if (href) location.hash = href;
    tile.focus({preventScroll: true});
  }
  function step(direction) {
    const tile = current();
    select(direction < 0 ? tile?.previousElementSibling : tile?.nextElementSibling);
  }

  prev.addEventListener('click', () => step(-1));
  next.addEventListener('click', () => step(1));
  shelf.addEventListener('keydown', event => {
    if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft') return;
    event.preventDefault();
    event.stopImmediatePropagation();
    step(event.key === 'ArrowRight' ? 1 : -1);
  }, true);

  let frame = 0;
  function schedule(smooth) {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(() => sync(smooth));
  }
  new MutationObserver(() => schedule(true)).observe(shelf, {
    subtree: true, attributes: true, attributeFilter: ['aria-current']
  });
  new ResizeObserver(() => schedule(false)).observe(shelf);
  if (!reduceMotion.matches) {
    shelf.addEventListener('transitionend', event => {
      if (event.target.classList?.contains('study-tile') && event.propertyName === 'flex-basis') {
        centre(current(), false);
        padTrack();
      }
    });
  }
  sync(false);
});
