// A globe in Labs opens the projects as album covers: pick a stream, flip from one project to the next.
(() => {
  const head = document.querySelector('.lab-head');
  if (!head || !window.HTMLDialogElement) return;
  const TOPICS = [['universe', 'Universe'], ['hci', 'HCI'], ['tech', 'AI, HPC & engineering'], ['business', 'Business']];
  const STREAMS = TOPICS.slice(1);
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const el = (tag, name, text) => {
    const node = document.createElement(tag);
    if (name) node.className = name;
    if (text) node.textContent = text;
    return node;
  };
  const button = (name, label, text) => {
    const node = el('button', name, text);
    node.type = 'button';
    if (label) node.setAttribute('aria-label', label);
    return node;
  };

  const globe = button('galaxy-globe', 'Browse projects as album covers');
  globe.title = 'Project covers';
  globe.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><ellipse cx="12" cy="12" rx="4" ry="9"/><path d="M3 12h18"/></svg>';
  head.append(globe);

  let dialog, shelf, info, tabs, count, scrub;
  let projects = [], shown = [], topic = 'universe', target = 0, position = 0, zoom = 1;

  // The project cards live on the home page, so read them from there the first time the globe opens.
  async function load() {
    const response = await fetch('/index.html');
    if (!response.ok) throw new Error(response.status);
    return read(new DOMParser().parseFromString(await response.text(), 'text/html'));
  }

  function read(page) {
    const seen = new Set();
    return [...page.querySelectorAll('article.project-card')].flatMap(card => {
      const text = selector => card.querySelector(selector)?.textContent.trim() || '';
      const title = text('.project-title');
      if (!title || seen.has(title)) return [];
      seen.add(title);
      const shelf = card.dataset.shelf;
      return [{title,
        art: card.querySelector('.project-cover img, .study-figure img, .project-gallery img')?.getAttribute('src') || '',
        topic: shelf === 'hci' || shelf === 'business' ? shelf : 'tech',
        when: text('.project-year'), where: text('.project-org'),
        about: text('.project-desc'),
        links: [...card.querySelectorAll('.project-links a[href]')].slice(0, 3)}];
    });
  }

  function build() {
    dialog = el('dialog', 'galaxy');
    dialog.setAttribute('aria-label', 'Project covers');
    shelf = el('div', 'galaxy-shelf');
    const top = el('div', 'galaxy-top');
    tabs = el('div', 'galaxy-topics');
    tabs.setAttribute('role', 'group');
    tabs.setAttribute('aria-label', 'Topics');
    for (const [key, label] of TOPICS) {
      const tab = button('', '', label);
      tab.dataset.topic = key;
      tab.onclick = () => choose(key);
      tabs.append(tab);
    }
    const close = button('galaxy-close', 'Close project covers', '×');
    close.onclick = () => dialog.close();
    top.append(tabs, close);
    info = el('div', 'galaxy-info');
    info.setAttribute('aria-live', 'polite');
    const tools = el('div', 'galaxy-tools');
    count = el('span');
    scrub = el('input');
    scrub.type = 'range';
    scrub.min = 0;
    scrub.setAttribute('aria-label', 'Scrub through the covers');
    scrub.oninput = () => go(Number(scrub.value));
    const tool = (label, text, run) => {
      const node = button('', label, text);
      node.onclick = run;
      return node;
    };
    tools.append(tool('Previous project', '‹', () => go(Math.round(target) - 1)), scrub,
      tool('Next project', '›', () => go(Math.round(target) + 1)), count,
      tool('Zoom out', '−', () => scale(-.2)), tool('Zoom in', '+', () => scale(.2)));
    dialog.append(shelf, top, info, tools);
    document.body.append(dialog);

    let settle, drag = null;
    dialog.addEventListener('wheel', event => {
      if (event.target.closest('.galaxy-info, .galaxy-topics')) return;
      event.preventDefault();
      if (event.ctrlKey) { scale(-event.deltaY / 200); return; }  // trackpad pinch
      const delta = (Math.abs(event.deltaY) > Math.abs(event.deltaX) ? event.deltaY : event.deltaX)
        * (event.deltaMode === 1 ? 16 : 1);
      go(target + Math.max(-.5, Math.min(.5, delta / 240)));
      clearTimeout(settle);
      settle = setTimeout(() => go(Math.round(target)), 160);
    }, {passive: false});
    shelf.onpointerdown = event => {
      drag = {x: event.clientX, y: event.clientY, from: target, moved: false,
        sleeve: event.target.closest('.galaxy-sleeve')};
      shelf.setPointerCapture(event.pointerId);
    };
    shelf.onpointermove = event => {
      if (!drag) return;
      const dx = drag.x - event.clientX, dy = drag.y - event.clientY;
      if (Math.hypot(dx, dy) > 6) drag.moved = true;
      if (drag.moved) go(drag.from + (Math.abs(dy) > Math.abs(dx) ? dy : dx) / 140);
    };
    shelf.onpointerup = () => {
      if (drag && !drag.moved && drag.sleeve) pick(Number(drag.sleeve.dataset.index));
      else go(Math.round(target));
      drag = null;
    };
    shelf.onpointercancel = () => { drag = null; go(Math.round(target)); };
    // On the document: a button that redraws itself away drops focus out of the dialog.
    document.addEventListener('keydown', event => {
      if (!dialog.open) return;
      const step = {ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1}[event.key];
      if (step) go(Math.round(target) + step);
      else if (event.key === '+' || event.key === '=') scale(.2);
      else if (event.key === '-') scale(-.2);
      else return;
      event.preventDefault();
    });
    dialog.addEventListener('close', () => { document.documentElement.style.overflow = ''; });
    addEventListener('resize', arrange);
  }

  function choose(key) {
    topic = key;
    shown = key === 'universe'
      ? STREAMS.map(([stream, title]) => ({stream, title, total: projects.filter(p => p.topic === stream).length}))
      : projects.filter(p => p.topic === key);
    for (const tab of tabs.children) tab.setAttribute('aria-pressed', String(tab.dataset.topic === key));
    target = 0;
    shelf.replaceChildren(...shown.map(sleeve));
    describe();
    arrange();
  }
  function go(next) {
    const before = Math.round(target);
    target = Math.max(0, Math.min(shown.length - 1, next));
    if (Math.round(target) !== before) { describe(); arrange(); }
  }
  function scale(by) { zoom = Math.max(.6, Math.min(1.6, zoom + by)); arrange(); }
  // A click on the front sleeve opens it; a click on any other brings it to the front.
  function pick(index) {
    if (index !== Math.round(target)) go(index);
    else if (shown[index].stream) choose(shown[index].stream);
  }
  // One square sleeve: the project's own picture, or a pressed-record design where it has none.
  function sleeve(item, index) {
    const node = button('galaxy-sleeve', item.title);
    node.dataset.index = index;
    node.classList.toggle('stream', Boolean(item.stream));
    node.style.setProperty('--hue', (projects.indexOf(item) < 0 ? index * 115 : projects.indexOf(item) * 47) % 360);
    const art = item.stream ? projects.find(p => p.topic === item.stream && p.art)?.art : item.art;
    if (art) {
      const image = el('img');
      image.src = art;
      image.alt = '';
      image.draggable = false;
      node.append(image);
    }
    node.append(el('strong', '', item.title.split(':')[0]));
    node.onclick = event => { if (!event.detail) pick(index); };  // keyboard; pointers are handled by the shelf
    return node;
  }
  function arrange() {
    if (!dialog?.open) return;
    const front = Math.round(target), size = shelf.firstElementChild?.offsetWidth || 0;
    [...shelf.children].forEach((node, index) => {
      const d = index - front, side = Math.sign(d), n = Math.abs(d);
      const x = side * size * (n ? .68 + (n - 1) * .22 : 0);
      node.style.transform = `translate(-50%, -50%) translateX(${x}px) scale(${zoom * (n ? .82 : 1)}) rotateY(${-side * 48}deg)`;
      node.style.zIndex = 100 - n;
      node.style.opacity = n > 5 ? 0 : 1 - n * .13;
      node.style.visibility = n > 5 ? 'hidden' : 'visible';
      node.toggleAttribute('aria-current', !n);
      node.tabIndex = n ? -1 : 0;
    });
  }

  function describe() {
    const project = shown[Math.round(target)];
    count.textContent = project ? `${Math.round(target) + 1} / ${shown.length}` : '0 / 0';
    scrub.max = Math.max(0, shown.length - 1);
    scrub.value = Math.round(target);
    info.replaceChildren();
    if (!project) return;
    if (project.stream) {
      const open = button('', '', 'Explore →');
      open.onclick = () => choose(project.stream);
      info.append(el('p', 'galaxy-meta', `${project.total} projects`), el('h2', '', project.title), open);
      return;
    }
    info.append(el('p', 'galaxy-meta', [project.when, project.where].filter(Boolean).join(' · ')),
      el('h2', '', project.title), el('p', '', project.about));
    const links = el('div', 'galaxy-links');
    for (const link of project.links) {
      const copy = el('a', '', link.textContent.replace('→', '').trim() + ' →');
      const href = link.getAttribute('href');
      copy.href = href.startsWith('#') ? '/' + href : href;
      if (link.target) { copy.target = link.target; copy.rel = 'noopener'; }
      else copy.onclick = () => dialog.close();
      links.append(copy);
    }
    info.append(links);
  }

  globe.onclick = async () => {
    if (!dialog) build();
    dialog.showModal();
    document.documentElement.style.overflow = 'hidden';
    zoom = 1;
    if (!projects.length) {
      info.replaceChildren(el('p', '', 'Loading projects…'));
      try { projects = await load(); } catch {
        info.replaceChildren(el('p', '', 'The projects did not load. Close this and try again.'));
        return;
      }
    }
    choose('universe');
  };
})();
