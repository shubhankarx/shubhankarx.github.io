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
        if (event.pointerType === 'mouse' && !panels.some(p => p.contains(document.activeElement))) {
          display(button);
        }
      });
      button.addEventListener('click', () => {
        pinned = pinned === button ? null : button;
        display(pinned);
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
    const dialog = document.createElement('dialog');
    dialog.className = 'project-dialog';
    const close = document.createElement('button');
    close.className = 'dialog-close';
    close.type = 'button';
    close.textContent = 'Close preview';
    const body = document.createElement('div');
    dialog.append(close, body);
    document.body.append(dialog);
    close.addEventListener('click', () => dialog.close());
    dialog.addEventListener('click', event => {
      if (event.target === dialog) {
        const rect = dialog.getBoundingClientRect();
        if (event.clientX < rect.left || event.clientX > rect.right ||
            event.clientY < rect.top || event.clientY > rect.bottom) dialog.close();
      }
    });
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
        button.addEventListener('click', () => {
          const detail = card.cloneNode(true);
          detail.removeAttribute('id');
          detail.querySelectorAll('[id]').forEach(el => el.removeAttribute('id'));
          detail.querySelectorAll('.source-note').forEach(enableProjectNote);
          detail.classList.remove('reveal', 'visible');
          dialog.setAttribute('aria-label', title);
          body.replaceChildren(detail);
          dialog.showModal();
          close.focus();
        });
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
    const list = row.querySelector('.shelf-list');
    // Scroll snapping can keep the old first card in view after we prepend a project.
    list.scrollLeft = 0;
    const tools = row.querySelector('.rail-tools');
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
    list.addEventListener('scroll', sync, {passive:true});
    new ResizeObserver(sync).observe(list);
    sync();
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
