// Project shelves use ordinary links for coursework and the existing project cards for previews.
(() => {
  const index = document.querySelector('.section-index');
  if (index) {
    index.addEventListener('click', event => {
      if (event.target.closest('a')) index.open = false;
    });
    index.addEventListener('keydown', event => {
      if (event.key === 'Escape' && index.open) {
        index.open = false;
        index.querySelector('summary').focus();
      }
    });
    document.addEventListener('pointerdown', event => {
      if (index.open && !index.contains(event.target)) index.open = false;
    });
    index.addEventListener('focusout', event => {
      if (event.relatedTarget && !index.contains(event.relatedTarget)) index.open = false;
    });
  }

  const coverPickers = document.querySelectorAll('.cover-choice');
  if (coverPickers.length) {
    const coverKey = 'course-cover-style';
    function selectCovers(style) {
      const lab = style === 'lab';
      document.documentElement.dataset.courseCovers = lab ? 'lab' : 'original';
      if (lab) {
        for (const poster of document.querySelectorAll('[data-lab-cover]')) {
          if (poster.querySelector('.lab-cover')) continue;
          const image = new Image();
          image.className = 'lab-cover';
          image.alt = '';
          image.loading = 'lazy';
          image.addEventListener('load', () => image.classList.add('loaded'), {once:true});
          image.addEventListener('error', () => image.remove(), {once:true});
          poster.append(image);
          image.src = poster.dataset.labCover;
        }
      }
      for (const picker of coverPickers) {
        for (const button of picker.querySelectorAll('button')) {
          button.setAttribute('aria-pressed', String(button.dataset.covers === (lab ? 'lab' : 'original')));
        }
      }
    }
    function restoreCovers() {
      let saved;
      try { saved = localStorage.getItem(coverKey); } catch {}
      selectCovers(saved);
    }
    restoreCovers();
    for (const picker of coverPickers) {
      picker.hidden = false;
      picker.addEventListener('click', event => {
        const button = event.target.closest('button[data-covers]');
        if (!button) return;
        selectCovers(button.dataset.covers);
        try { localStorage.setItem(coverKey, button.dataset.covers); } catch {}
      });
    }
    window.addEventListener('pageshow', event => { if (event.persisted) restoreCovers(); });
    window.addEventListener('storage', event => { if (event.key === coverKey || event.key === null) restoreCovers(); });
  }
  const dismissNotes = new WeakMap();
  let noteNumber = 0;
  function enableProjectNote(note) {
    const preview = note.closest('.preview-content');
    const actions = note.querySelector('.note-actions');
    const buttons = [...actions.querySelectorAll('button')];
    const panels = [...note.querySelectorAll('.note-panel')];
    const number = ++noteNumber;
    let pinned = null;
    let leaveTimer;
    function display(active) {
      buttons.forEach((button, i) => {
        button.setAttribute('aria-expanded', String(button === active));
        panels[i].hidden = button !== active;
      });
    }
    buttons.forEach((button, i) => {
      panels[i].id = `project-note-${number}-${i}`;
      button.setAttribute('aria-controls', panels[i].id);
      button.addEventListener('pointerenter', event => {
        if (!preview && event.pointerType === 'mouse' && !panels.some(p => p.contains(document.activeElement))) {
          display(button);
        }
      });
      button.addEventListener('click', () => {
        pinned = pinned === button ? null : button;
        display(pinned);
        if (preview && pinned) note.scrollIntoView({block:'nearest'});
      });
    });
    note.addEventListener('pointerenter', () => clearTimeout(leaveTimer));
    note.addEventListener('pointerleave', () => {
      leaveTimer = setTimeout(() => {
        if (!panels.some(p => p.contains(document.activeElement))) display(pinned);
      }, 180);
    });
    note.addEventListener('focusout', event => {
      if (!note.contains(event.relatedTarget) && !note.matches(':hover')) display(pinned);
    });
    dismissNotes.set(note, () => {
      const active = buttons.find(button => button.getAttribute('aria-expanded') === 'true');
      if (!active) return false;
      clearTimeout(leaveTimer);
      if (note.contains(document.activeElement)) active.focus({preventScroll:true});
      pinned = null;
      display(null);
      return true;
    });
    display(null);
    actions.hidden = false;
  }
  document.querySelectorAll('.source-note').forEach(enableProjectNote);
  document.addEventListener('keydown', event => {
    if (event.key !== 'Escape') return;
    const focused = event.target.closest('.source-note');
    if (dismissNotes.get(focused)?.() || dismissNotes.get(document.querySelector('.source-note:hover'))?.()) {
      event.preventDefault();
    }
  });
  if (document.documentElement.dataset.portfolioView === 'mosaic') return;
  const chooser = document.querySelector('.feature-choices');
  if (chooser) {
    const buttons = [...chooser.querySelectorAll('button[aria-controls]')];
    for (const choice of buttons) {
      choice.addEventListener('click', () => {
        for (const button of buttons) {
          const selected = button === choice;
          document.getElementById(button.getAttribute('aria-controls')).hidden = !selected;
          button.setAttribute('aria-pressed', String(selected));
        }
      });
    }
    chooser.hidden = false;
  }
  const rail = document.getElementById('portfolio-rail');
  if (rail) {
    new IntersectionObserver(([entry]) => {
      document.body.classList.toggle('shelf-in-view', entry.isIntersecting);
    }).observe(document.getElementById('whats-new'));
    const cards = document.querySelectorAll('.projects-grid > .project-card');
    const dialog = document.querySelector('.project-dialog');
    const bar = dialog.querySelector('.preview-bar');
    const close = dialog.querySelector('.dialog-close');
    const body = dialog.querySelector('.preview-scroll');
    const mediaRails = [];
    close.addEventListener('click', () => dialog.close());
    function clearProject() {
      mediaRails.splice(0).forEach(observer => observer.disconnect());
      body.querySelectorAll('video').forEach(video => video.pause());
      body.replaceChildren();
      bar.querySelector('.project-meta')?.remove();
    }
    dialog.addEventListener('close', () => { if (!dialog.open) clearProject(); });
    dialog.addEventListener('click', event => {
      if (event.target === dialog) {
        const rect = dialog.getBoundingClientRect();
        if (event.clientX < rect.left || event.clientX > rect.right ||
            event.clientY < rect.top || event.clientY > rect.bottom) dialog.close();
      }
    });
    function prepareMedia(list) {
      const head = document.getElementById('preview-media').content.firstElementChild.cloneNode(true);
      const label = head.querySelector('h4');
      if (list.hasAttribute('aria-label')) label.textContent = list.getAttribute('aria-label');
      label.id = list.matches('.project-gallery') ? 'preview-pictures' : 'preview-videos';
      list.setAttribute('role', 'group');
      list.setAttribute('aria-labelledby', label.id);
      list.before(head);
      if (list.childElementCount === 1) {
        list.removeAttribute('tabindex');
        return;
      }
      const count = document.createElement('span');
      count.textContent = ' ' + list.childElementCount;
      label.append(count);
      list.tabIndex = 0;
      mediaRails.push(enableRail(list, head.querySelector('.rail-tools')));
    }
    // Reuse the translated card, including its citations, captions and links.
    function openProject(card) {
      if (body.childElementCount) clearProject();
      const detail = card.cloneNode(true);
      detail.className = 'preview-content';
      detail.removeAttribute('id');
      detail.querySelectorAll('[id]').forEach(el => el.removeAttribute('id'));
      const study = detail.querySelector('.study-story');
      if (study) study.replaceWith(...study.children);
      detail.querySelector('.project-title').id = 'preview-title';
      bar.prepend(detail.querySelector('.project-meta'));
      const spread = document.createElement('div');
      spread.className = 'preview-spread';
      const story = document.createElement('div');
      story.className = 'preview-story';
      const art = document.createElement('div');
      art.className = 'preview-art';
      for (const part of [...detail.children]) {
        if (part.matches('.source-note')) {
          if (part.querySelector('button')) enableProjectNote(part);
          else part.remove();
        } else if (part.matches('.project-videos, .project-gallery')) {
          prepareMedia(part);
        } else if (part.matches('.project-cover:not(.project-cover--blank), .study-figure, .case-strip')) {
          art.append(part);
        } else {
          story.append(part);
        }
      }
      spread.append(story);
      if (art.childElementCount) {
        const tags = story.querySelector('.project-tags');
        if (tags && !art.querySelector('.case-strip')) art.append(tags);
        spread.append(art);
      }
      const links = story.querySelector('.project-links');
      if (links?.childElementCount > 2) detail.prepend(links);
      detail.prepend(spread);
      body.replaceChildren(detail);
      dialog.showModal();
      body.scrollTop = 0;
    }
    for (const card of cards) {
      const title = card.querySelector('.project-title').textContent.trim();
      const date = card.querySelector('.project-year')?.textContent || '';
      const cover = document.createElement('span');
      cover.className = 'poster-face';
      const original = card.querySelector('.project-cover img, .study-figure img');
      if (original || card.querySelector('.cover-bmw')) {
        const image = document.createElement('img');
        image.loading = 'lazy';
        image.src = original?.getAttribute('src') || '/images/bmw-braking.jpg';
        if (original?.classList.contains('full-cover')) image.classList.add('full-cover');
        image.alt = '';
        cover.append(image);
      } else {
        const label = document.createElement('span');
        label.textContent = card.querySelector('.project-cover__kicker')?.textContent || title;
        cover.classList.add('art-gpu');
        cover.append(label);
      }
      const makeTile = () => {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'shelf-card';
        button.dataset.motion = card.querySelector('.source-note').dataset.project;
        button.setAttribute('aria-haspopup', 'dialog');
        const heading = document.createElement('strong');
        heading.textContent = title;
        const caption = document.createElement('small');
        caption.textContent = date;
        const description = document.createElement('span');
        description.className = 'shelf-description';
        description.textContent = card.querySelector('.project-desc')?.textContent.trim() || '';
        button.append(cover.cloneNode(true), heading, caption, description);
        button.addEventListener('click', () => openProject(card));
        return button;
      };
      rail.querySelector('.shelf-list').append(makeTile());
      if (card.hasAttribute('data-new')) {
        const tile = makeTile();
        tile.id = tile.dataset.motion;
        document.querySelector('.shelf-list[aria-labelledby="rail-new"]').prepend(tile);
      }
      const topic = card.dataset.shelf && document.getElementById(`rail-${card.dataset.shelf}`);
      // Numbered rails already hold coursework, so a project goes in front to stay visible.
      const list = topic?.closest('.project-rail').querySelector('.shelf-list');
      list?.[/^\d+$/.test(card.dataset.shelf) ? 'prepend' : 'append'](makeTile());
    }
    rail.hidden = !cards.length;
    for (const section of document.querySelectorAll('.topic-catalog')) {
      section.hidden = !section.querySelector('.shelf-card');
    }
  }
  let activeTile, hoverTimer, clip;
  function stopPreview() {
    clearTimeout(hoverTimer);
    clip?.remove();
    clip = activeTile = null;
  }
  function preview(tile, delay = 0) {
    if (activeTile === tile) return;
    stopPreview();
    activeTile = tile;
    const request = setTimeout(async () => {
      try {
        const {projectClip} = await import('/project-motion.js');
        if (tile !== activeTile || request !== hoverTimer) return;
        clip = projectClip(tile.dataset.motion);
        tile.querySelector('.poster-face').append(clip);
      } catch { if (tile === activeTile && request === hoverTimer) stopPreview(); }
    }, delay);
    hoverTimer = request;
  }
  for (const tile of document.querySelectorAll('.shelf-card[data-motion]')) {
    const item = document.createElement('div');
    item.className = 'shelf-item';
    tile.replaceWith(item);
    item.append(tile);
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'touch-preview';
    button.textContent = 'Preview';
    button.setAttribute('aria-label', 'Preview ' + tile.querySelector('strong').textContent);
    item.append(button);
    item.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') preview(tile, 200); });
    item.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse' && tile === activeTile) stopPreview(); });
    tile.addEventListener('focus', () => { if (tile.matches(':focus-visible')) preview(tile); });
    item.addEventListener('focusout', e => { if (tile === activeTile && !item.contains(e.relatedTarget)) stopPreview(); });
    tile.addEventListener('click', stopPreview);
    button.addEventListener('click', () => { stopPreview(); preview(tile); });
  }
  document.addEventListener('pointerdown', e => { if (activeTile && !activeTile.parentElement.contains(e.target)) stopPreview(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && activeTile) stopPreview(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) stopPreview(); });
  for (const row of document.querySelectorAll('.project-rail')) {
    enableRail(row.querySelector('.shelf-list'), row.querySelector('.rail-tools'));
  }
  function enableRail(list, tools) {
    // Scroll snapping can keep the old first card in view after we prepend a project.
    list.scrollLeft = 0;
    const [prev, next] = tools.querySelectorAll('button');
    const sync = () => {
      const end = list.scrollWidth - list.clientWidth;
      tools.hidden = end <= 2;
      prev.disabled = list.scrollLeft <= 2;
      next.disabled = list.scrollLeft >= end - 2;
    };
    const move = direction => list.scrollBy({
      left: direction * Math.max(160, list.clientWidth * .72),
      behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth'
    });
    prev.addEventListener('click', () => move(-1));
    next.addEventListener('click', () => move(1));
    list.addEventListener('keydown', event => {
      if (event.target !== list) return;
      if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
        event.preventDefault();
        move(event.key === 'ArrowLeft' ? -1 : 1);
      }
    });
    let frame;
    list.addEventListener('scroll', () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(sync);
    }, {passive:true});
    const observer = new ResizeObserver(sync);
    observer.observe(list);
    sync();
    return observer;
  }
  const picker = document.querySelector('.core-picker');
  if (picker) {
    picker.hidden = false;
    const select = picker.querySelector('select');
    const rows = document.querySelectorAll('.boids-plot .bar-row');
    select.addEventListener('change', () => {
      const {omp, tbb} = select.selectedOptions[0].dataset;
      [251, Number(omp), Number(tbb)].forEach((value, i) => {
        rows[i].querySelector('i').style.width = (100 * value / 300) + '%';
        rows[i].querySelector('b').textContent = value + ' ms';
      });
    });
  }
})();

// Give each chapter an equal stretch of the scrubber, even when the writing is much longer than the CV.
if (new URLSearchParams(location.search).get('view') === 'vertical') {
  const chapters = ['whats-new','coursework','hci-work','business-work','main','research','live-videos',
    'publications','writing','education','cv','skills','contact'].map(id => document.getElementById(id)).filter(s => s && !s.hidden);
  const nav = document.createElement('nav');
  nav.className = 'chapter-track';
  nav.setAttribute('aria-label', 'Jump between sections');
  const menu = document.createElement('select');
  menu.setAttribute('aria-label', 'Jump to section');
  const range = document.createElement('input');
  range.type = 'range';
  range.setAttribute('aria-label','Page position by section');
  range.setAttribute('aria-orientation','vertical');
  range.min = '0';
  range.max = chapters.length * 100;
  range.step = '1';
  const ticks = document.createElement('div');
  ticks.className = 'chapter-ticks';
  nav.style.setProperty('--chapters', chapters.length);
  const number = i => String(i+1).padStart(2,'0');
  const marks = chapters.map((section,i) => {
    const title = section.id === 'main' ? document.querySelector('.nav-logo span').textContent :
      section.querySelector('h1,h2').textContent.trim();
    const mark = document.createElement('a');
    mark.href = '#' + section.id;
    mark.textContent = title;
    mark.dataset.number = number(i);
    mark.style.top = i / chapters.length * 100 + '%';
    mark.addEventListener('click', event => {
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      move(i);
      history.replaceState(history.state,'',mark.hash);
      const heading = section.querySelector('h1,h2');
      heading.tabIndex = -1;
      heading.focus({preventScroll:true});
    });
    ticks.append(mark);
    menu.add(new Option(number(i) + '   ' + title, i));
    return mark;
  });
  const tag = document.createElement('span');
  tag.className = 'chapter-current';
  tag.setAttribute('aria-hidden','true');
  nav.append(ticks,range,menu,tag);
  document.body.append(nav);
  document.documentElement.classList.add('with-track');
  let geometry;
  function positions() {
    if (geometry) return geometry;
    const pad = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop);
    const end = document.documentElement.scrollHeight - innerHeight;
    // The desktop body's top margin sits outside its children's layout offsets.
    const origin = document.body.getBoundingClientRect().top + scrollY - pad;
    // Use layout offsets so the original heading entrance animation never moves a stop.
    function top(element) {
      let y = origin;
      for (let el = element; el && el !== document.body; el = el.offsetParent) y += el.offsetTop;
      return Math.round(y);
    }
    // Direct #links land at the section boundary. The rail lands just before the heading.
    const edges = chapters.map((s,i) => i ? Math.min(end, top(s.querySelector('h1,h2')) - 16) : 0).concat(end);
    const starts = chapters.map((s,i) => Math.min(edges[i],top(s)));
    geometry = {edges, starts};
    return geometry;
  }
  function move(value) {
    const {edges} = positions();
    const i = Math.min(Math.floor(value), chapters.length-1);
    window.scrollTo({top: edges[i] + (edges[i+1]-edges[i]) * (value-i), behavior:'instant'});
  }
  menu.onchange = () => {
    move(menu.selectedIndex);
    history.replaceState(history.state,'',marks[menu.selectedIndex].hash);
  };
  range.oninput = () => move(range.valueAsNumber/100);
  range.onchange = () => {
    const value = range.valueAsNumber/100;
    if (Math.abs(value-Math.round(value)) < .16) move(Math.round(value));
  };
  range.addEventListener('keydown', e => {
    if (!['ArrowDown','ArrowUp','ArrowLeft','ArrowRight','PageDown','PageUp'].includes(e.key)) return;
    e.preventDefault();
    const dir = ['ArrowDown','ArrowRight','PageDown'].includes(e.key) ? 1 : -1;
    move(Math.max(0,Math.min(chapters.length-1, menu.selectedIndex+dir)));
  });
  let pending = false, active = -1, timeout;
  function update() {
    pending = false;
    const {edges, starts} = positions();
    let i = 0;
    while (i < chapters.length-1 && scrollY >= starts[i+1] - 1) i++;
    const ratio = Math.min(1, Math.max(0, (scrollY-edges[i])/Math.max(1,edges[i+1]-edges[i])));
    const percent = (i+ratio)/chapters.length;
    range.value = (i+ratio)*100;
    nav.style.setProperty('--read', percent);
    if (i === active) return;
    if (active !== -1) {
      marks[active].removeAttribute('aria-current');
      nav.classList.add('changed');
      clearTimeout(timeout);
      timeout = setTimeout(() => nav.classList.remove('changed'), 1400);
    }
    active = menu.selectedIndex = i;
    marks[i].setAttribute('aria-current','location');
    range.setAttribute('aria-valuetext', marks[i].textContent);
    tag.textContent = marks[i].textContent;
    tag.dataset.count = number(i) + ' / ' + chapters.length;
  }
  function schedule() { if (!pending) {pending = true;requestAnimationFrame(update);} }
  window.addEventListener('scroll',schedule,{passive:true});
  function measure() {
    geometry = null;
    schedule();
  }
  window.addEventListener('resize',measure);
  window.addEventListener('pageshow',measure);
  const layout = new ResizeObserver(measure);
  for (const section of [document.body,...chapters]) layout.observe(section);
  update();
}
