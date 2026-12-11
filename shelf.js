// Project shelves use ordinary links for coursework and the existing project cards for previews.
(() => {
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
        image.src = original?.getAttribute('src') || '/images/bmw-braking.jpg';
        image.loading = 'lazy';
        image.alt = '';
        cover.append(image);
      } else {
        const label = document.createElement('span');
        label.textContent = card.querySelector('.project-cover__kicker')?.textContent || title;
        cover.classList.add('art-gpu');
        cover.append(label);
      }
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'shelf-card';
      button.setAttribute('aria-haspopup', 'dialog');
      const heading = document.createElement('strong');
      heading.textContent = title;
      const caption = document.createElement('small');
      caption.textContent = date;
      const description = document.createElement('span');
      description.className = 'shelf-description';
      description.textContent = card.querySelector('.project-desc')?.textContent.trim() || '';
      button.append(cover, heading, caption, description);
      button.addEventListener('click', () => {
        const detail = card.cloneNode(true);
        detail.removeAttribute('id');
        detail.querySelectorAll('[id]').forEach(el => el.removeAttribute('id'));
        detail.classList.remove('reveal', 'visible');
        dialog.setAttribute('aria-label', title);
        body.replaceChildren(detail);
        dialog.showModal();
        close.focus();
      });
      rail.querySelector('.shelf-list').append(button);
    }
    rail.hidden = !cards.length;
  }
  for (const row of document.querySelectorAll('.project-rail')) {
    const list = row.querySelector('.shelf-list');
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
