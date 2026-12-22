// Cover Flow for the writing section: the iPod-style carousel, switched on and off beside the title.
// One switch per shelf, remembered separately.
const key = shelf => 'writing-coverflow:' + shelf;
export const isOn = shelf => { try { return localStorage.getItem(key(shelf)) === '1'; } catch { return false; } };
const remember = (shelf, on) => { try { localStorage.setItem(key(shelf), on ? '1' : '0'); } catch { /* private mode */ } };
export const MIN_COVERS = 3;
// Text of an element with its <br> kept as line breaks (the minified page has no other newlines).
export const lines = el => el ? Array.from(el.childNodes, n => n.nodeName === 'BR' ? '\n' : n.textContent).join('').trim() : '';

export function entries(root = document) {
  return Array.from(root.querySelectorAll('.writing-item')).flatMap(el => {
    const link = el.querySelector('.pub-content > a'), name = el.querySelector('h4')?.textContent.trim() || '';
    const songs = Array.from(el.querySelectorAll('.tape-tracks li'), song => ({
      src: 'https://i.ytimg.com/vi/' + song.dataset.video + '/mqdefault.jpg',
      category: name,
      title: song.querySelector('.track-title').textContent.trim(),
      year: song.querySelector('.track-artist').textContent.trim(),
      verse: '', blurb: '', credit: '',
      video: song.dataset.video,
      href: song.querySelector('a').getAttribute('href'),
      label: 'Open on YouTube'
    }));
    if (songs.length) return songs;
    return [{
      src: el.querySelector('.writing-thumb')?.getAttribute('src') || '',
      category: el.closest('.writing-shelf')?.querySelector('.shelf-title')?.firstChild.textContent.trim() || '',
      year: el.querySelector('.pub-year')?.textContent.trim() || '',
      title: name,
      verse: lines(el.querySelector('.writing-verse')),
      blurb: el.querySelector('.pub-brief')?.textContent.trim() || '',
      credit: el.querySelector('.writing-credit')?.textContent.trim() || '',
      href: link?.getAttribute('href') || '',
      label: link?.textContent.replace('→', '').trim() || 'Read on the blog'
    }];
  });
}

export function toggleButton(shelf, onChange) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'coverflow-toggle';
  button.innerHTML = '<span class="cf-dot" aria-hidden="true"></span>Cover Flow <span class="cf-state"></span>';
  const paint = () => {
    button.setAttribute('aria-pressed', String(isOn(shelf)));
    button.querySelector('.cf-state').textContent = isOn(shelf) ? 'on' : 'off';
  };
  button.addEventListener('click', () => { remember(shelf, !isOn(shelf)); paint(); onChange(isOn(shelf)); });
  paint();
  button.repaint = paint;
  return button;
}

export function buildCoverFlow(list, start = 0, label = 'writing') {
  const root = document.createElement('div');
  root.className = 'coverflow';
  root.setAttribute('role', 'group');
  root.setAttribute('aria-label', 'Cover Flow: ' + label);
  root.innerHTML = '<p class="cf-category"></p><div class="cf-stage"><div class="cf-track"></div></div>' +
    '<div class="cf-info" aria-live="polite"><p class="cf-playing-status" hidden>Now Playing</p><h3 class="cf-title"></h3><p class="cf-year"></p></div>' +
    '<input class="cf-scrub" type="range" aria-label="Browse ' + label + '">' +
    '<div class="cf-more"><button type="button" class="cf-play" hidden>&#9654; Play</button><div class="cf-player" hidden></div>' +
    '<p class="cf-verse"></p><p class="cf-blurb"></p><p class="cf-credit"></p>' +
    '<a class="cf-link" target="_blank" rel="noopener"></a></div>';
  const player = root.querySelector('.cf-player'), play = root.querySelector('.cf-play');
  const stop = () => {
    player.replaceChildren(); player.hidden = true;
    root.classList.remove('is-playing');
    root.querySelector('.cf-playing-status').hidden = true;
  };
  play.addEventListener('click', () => {
    const frame = document.createElement('iframe');
    frame.src = 'https://www.youtube-nocookie.com/embed/' + list[current].video + '?autoplay=1&rel=0';
    frame.title = 'Playing ' + list[current].title;
    frame.allow = 'autoplay; encrypted-media';
    player.replaceChildren(frame); player.hidden = false; play.hidden = true;
    root.classList.add('is-playing');
    root.querySelector('.cf-playing-status').hidden = false;
  });
  const track = root.querySelector('.cf-track'), scrub = root.querySelector('.cf-scrub');
  const stage = root.querySelector('.cf-stage');
  let ignoreCoverClickUntil = 0;
  const covers = list.map((item, index) => {
    const cover = document.createElement('button');
    cover.type = 'button';
    cover.className = 'cf-cover';
    cover.setAttribute('aria-label', item.title + ', ' + item.year);
    const image = document.createElement('img');
    image.alt = ''; image.draggable = false; image.loading = 'lazy';
    const card = document.createElement('span');
    card.className = 'cf-card';
    const face = document.createElement('span');
    face.className = 'cf-face cf-front';
    face.append(image);
    const back = document.createElement('span');
    back.className = 'cf-face cf-back';
    card.append(face, back); cover.append(card);
    cover.addEventListener('click', () => {
      if (performance.now() < ignoreCoverClickUntil) return;
      if (index === current) flip();
      else show(index);
    });
    track.append(cover);
    return cover;
  });
  let current = Math.min(Math.max(start, 0), list.length - 1);
  let flipped = false;
  scrub.min = 0; scrub.max = list.length - 1; scrub.step = 1;

  function flip(force) {
    flipped = force === undefined ? !flipped : force;
    covers[current].classList.toggle('is-flipped', flipped);
    root.classList.toggle('is-flipped', flipped);
    covers[current].setAttribute('aria-label', list[current].title + ', ' + list[current].year + (flipped ? ', back of cover' : ', cover'));
  }

  function backText(item) {
    const escape = value => String(value).replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
    if (item.video) {
      const songs = list.filter(entry => entry.category === item.category);
      return '<span class="cf-back-label">TRACK LIST</span>' + songs.slice(0, 7).map(song =>
        '<span class="cf-back-line' + (song === item ? ' is-current' : '') + '">' + escape(song.title) + '</span>').join('');
    }
    const letter = item.verse || item.blurb || item.credit || item.title;
    return '<span class="cf-back-label">A LETTER</span><span class="cf-letter">' + escape(letter) + '</span>';
  }

  function show(index) {
    const next = Math.min(Math.max(index, 0), list.length - 1);
    if (next !== current) stop();   // a redraw of the same cover (resize) must not cut the music
    if (next !== current || flipped) flip(false);
    current = next;
    const size = covers[0].offsetWidth || 180;
    covers.forEach((cover, i) => {
      const offset = i - current, side = Math.sign(offset), far = Math.abs(offset);
      const x = side ? side * (size * 0.68 + (far - 1) * size * 0.26) : 0;
      const z = side ? -90 - far * 22 : 60;
      cover.style.setProperty('--cf-x', x + 'px');
      cover.style.setProperty('--cf-z', z + 'px');
      cover.style.setProperty('--cf-turn', -side * 62 + 'deg');
      cover.style.zIndex = String(50 - far);
      cover.style.opacity = far > 4 ? '0' : '1';
      const image = cover.querySelector('img');
      if (far <= 6 && !image.dataset.loaded) {
        image.src = list[i].src;
        image.dataset.loaded = 'true';
      }
      if (far <= 1) cover.querySelector('.cf-back').innerHTML = backText(list[i]);
      cover.tabIndex = offset ? -1 : 0;
      cover.setAttribute('aria-current', offset ? 'false' : 'true');
    });
    const item = list[current];
    root.querySelector('.cf-category').textContent = item.category;
    play.hidden = !item.video || !player.hidden;
    root.querySelector('.cf-year').textContent = item.year;
    root.querySelector('.cf-title').textContent = item.title;
    for (const [name, value] of [['verse', item.verse], ['blurb', item.blurb], ['credit', item.credit]]) {
      const line = root.querySelector('.cf-' + name);
      line.textContent = value; line.hidden = !value;
    }
    const link = root.querySelector('.cf-link');
    link.href = item.href; link.innerHTML = item.label + ' <span class="arrow">&rarr;</span>';
    scrub.value = current;
  }
  scrub.addEventListener('input', () => show(Number(scrub.value)));
  root.addEventListener('keydown', event => {
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    const step = { ArrowRight: 1, ArrowLeft: -1, Home: -Infinity, End: Infinity }[event.key];
    if (step === undefined) return;
    event.preventDefault();   // keeps the page's own arrow-key paging out of the way
    show(step === -Infinity ? 0 : step === Infinity ? list.length - 1 : current + step);
    if (event.target !== scrub) covers[current].focus({ preventScroll: true });
  });
  root.addEventListener('keydown', event => {
    if (event.key === 'Escape' && flipped) {
      event.preventDefault();
      flip(false);
    }
  });

  let pointer = null, wheelDistance = 0, wheelTimer;
  stage.addEventListener('pointerdown', event => {
    if (event.button !== undefined && event.button !== 0) return;
    pointer = { id: event.pointerId, x: event.clientX, time: performance.now(), dragging: false };
  });
  stage.addEventListener('pointermove', event => {
    if (!pointer || event.pointerId !== pointer.id) return;
    // Capture only once it is a drag: capturing on press would send the click to the stage, not the cover.
    if (!pointer.dragging) {
      if (Math.abs(event.clientX - pointer.x) < 6) return;
      pointer.dragging = true;
      stage.setPointerCapture?.(event.pointerId);
      stage.classList.add('is-dragging');
    }
    stage.style.setProperty('--cf-drag', (event.clientX - pointer.x) * .22 + 'px');
  });
  const finishDrag = event => {
    if (!pointer || event.pointerId !== pointer.id) return;
    const distance = event.clientX - pointer.x;
    const velocity = distance / Math.max(performance.now() - pointer.time, 1);
    stage.classList.remove('is-dragging');
    stage.style.setProperty('--cf-drag', '0px');
    pointer = null;
    if (Math.abs(distance) > 24) {
      ignoreCoverClickUntil = performance.now() + 350;
      show(current + (distance < 0 ? 1 : -1) * (Math.abs(velocity) > .75 ? 2 : 1));
    }
  };
  stage.addEventListener('pointerup', finishDrag);
  stage.addEventListener('pointercancel', finishDrag);
  stage.addEventListener('wheel', event => {
    if (Math.abs(event.deltaY) < Math.abs(event.deltaX) || !event.deltaY) return;
    event.preventDefault();
    wheelDistance += event.deltaY;
    if (Math.abs(wheelDistance) > 22) {
      show(current + (wheelDistance > 0 ? 1 : -1));
      wheelDistance = 0;
    }
    clearTimeout(wheelTimer);
    wheelTimer = setTimeout(() => { wheelDistance = 0; }, 140);
  }, { passive: false });
  show(current);
  new ResizeObserver(() => show(current)).observe(root);
  return root;
}

// Vertical page: each shelf gets its own switch beside its title and swaps its list for a carousel.
function startVertical() {
  const section = document.getElementById('writing');
  if (!section || ['classic','mosaic'].includes(document.documentElement.dataset.portfolioView)) return;
  for (const shelf of section.querySelectorAll('.writing-shelf')) {
    const list = shelf.querySelector('.writing-list'), title = shelf.querySelector('.shelf-title');
    const data = entries(shelf), name = shelf.dataset.shelf;
    if (!list || !title || data.length < MIN_COVERS) continue;
    let flow = null;
    const apply = () => {
      flow?.remove(); flow = null;
      list.hidden = isOn(name);
      if (isOn(name)) { flow = buildCoverFlow(data, 0, title.firstChild.textContent.toLowerCase()); list.before(flow); }
    };
    title.append(toggleButton(name, apply));
    apply();
  }
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', startVertical);
else startVertical();
