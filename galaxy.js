// A globe in the header opens the projects as a galaxy: pick a topic, scroll from one project to the next.
(() => {
  const bar = document.querySelector('.portfolio-bar');
  const cards = () => document.querySelectorAll('article.project-card');
  if (!bar || !cards().length || !window.HTMLDialogElement) return;
  const TOPICS = [['all', 'All'], ['hci', 'HCI'], ['tech', 'AI, HPC & engineering'], ['business', 'Business']];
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

  const globe = button('galaxy-globe', 'Browse projects as a galaxy');
  globe.title = 'Project galaxy';
  globe.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><ellipse cx="12" cy="12" rx="4" ry="9"/><path d="M3 12h18"/></svg>';
  bar.insertBefore(globe, bar.querySelector('.appearance'));

  let dialog, canvas, ctx, info, tabs, count, sky, sheet;
  let projects = [], shown = [], topic = 'all', target = 0, position = 0, zoom = 1, frame = 0, targets = [];

  function read() {
    const seen = new Set();
    return [...cards()].flatMap(card => {
      const text = selector => card.querySelector(selector)?.textContent.trim() || '';
      const title = text('.project-title');
      if (!title || seen.has(title)) return [];
      seen.add(title);
      const shelf = card.dataset.shelf;
      return [{title, card,
        topic: shelf === 'hci' || shelf === 'business' ? shelf : 'tech',
        when: text('.project-year'), where: text('.project-org'),
        about: text('.project-desc'),
        links: [...card.querySelectorAll('.project-links a[href]')].slice(0, 3)}];
    });
  }

  function build() {
    dialog = el('dialog', 'galaxy');
    dialog.setAttribute('aria-label', 'Project galaxy');
    canvas = el('canvas');
    canvas.setAttribute('aria-hidden', 'true');
    ctx = canvas.getContext('2d');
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
    const close = button('galaxy-close', 'Close galaxy', '×');
    close.onclick = () => dialog.close();
    top.append(tabs, close);
    info = el('div', 'galaxy-info');
    info.setAttribute('aria-live', 'polite');
    const tools = el('div', 'galaxy-tools');
    count = el('span');
    const tool = (label, text, run) => {
      const node = button('', label, text);
      node.onclick = run;
      return node;
    };
    tools.append(tool('Previous project', '‹', () => go(Math.round(target) - 1)), count,
      tool('Next project', '›', () => go(Math.round(target) + 1)),
      tool('Zoom out', '−', () => scale(-.2)), tool('Zoom in', '+', () => scale(.2)));
    dialog.append(canvas, top, info, tools);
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
    canvas.onpointerdown = event => {
      drag = {x: event.clientX, y: event.clientY, from: target, moved: false};
      canvas.setPointerCapture(event.pointerId);
    };
    canvas.onpointermove = event => {
      if (!drag) return;
      const dx = drag.x - event.clientX, dy = drag.y - event.clientY;
      if (Math.hypot(dx, dy) > 6) drag.moved = true;
      if (drag.moved) go(drag.from + (Math.abs(dy) > Math.abs(dx) ? dy : dx) / 140);
    };
    canvas.onpointerup = event => {
      if (drag && !drag.moved) {
        const box = canvas.getBoundingClientRect(), x = event.clientX - box.left, y = event.clientY - box.top;
        const hit = [...targets].reverse().find(t => Math.hypot(x - t.x, y - t.y) <= Math.max(22, t.r));
        if (hit) go(hit.index);
      } else go(Math.round(target));
      drag = null;
    };
    canvas.onpointercancel = () => { drag = null; go(Math.round(target)); };
    dialog.addEventListener('keydown', event => {
      const step = {ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1}[event.key];
      if (step) go(Math.round(target) + step);
      else if (event.key === '+' || event.key === '=') scale(.2);
      else if (event.key === '-') scale(-.2);
      else return;
      event.preventDefault();
    });
    dialog.addEventListener('close', () => {
      cancelAnimationFrame(frame);
      frame = 0;
      document.documentElement.style.overflow = '';
    });
    addEventListener('resize', request);

    sky = new Image();
    sheet = new Image();
    sky.onload = sheet.onload = request;
    sky.src = '/images/galaxy-sky.jpg';
    sheet.src = '/images/galaxy-planets.png';
  }

  function choose(key) {
    topic = key;
    shown = projects.filter(p => key === 'all' || p.topic === key);
    for (const tab of tabs.children) tab.setAttribute('aria-pressed', String(tab.dataset.topic === key));
    target = 0;
    position = still.matches ? 0 : -1.5;
    describe();
    request();
  }
  function go(next) {
    const before = Math.round(target);
    target = Math.max(0, Math.min(shown.length - 1, next));
    if (Math.round(target) !== before) describe();
    request();
  }
  function scale(by) { zoom = Math.max(.6, Math.min(1.8, zoom + by)); request(); }

  function describe() {
    const project = shown[Math.round(target)];
    count.textContent = project ? `${Math.round(target) + 1} / ${shown.length}` : '0 / 0';
    info.replaceChildren();
    if (!project) return;
    info.append(el('p', 'galaxy-meta', [project.when, project.where].filter(Boolean).join(' · ')),
      el('h2', '', project.title), el('p', '', project.about));
    const links = el('div', 'galaxy-links');
    for (const link of project.links) {
      const copy = el('a', '', link.textContent.replace('→', '').trim() + ' →');
      copy.href = link.getAttribute('href');
      if (link.target) { copy.target = link.target; copy.rel = 'noopener'; }
      links.append(copy);
    }
    info.append(links);
  }

  // Planet i sits i - position steps ahead along a winding path into the sky.
  function draw() {
    frame = 0;
    if (!dialog.open) return;
    const width = canvas.clientWidth, height = canvas.clientHeight, dpr = Math.min(devicePixelRatio || 1, 2);
    if (canvas.width !== Math.round(width * dpr) || canvas.height !== Math.round(height * dpr)) {
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
    }
    position += (target - position) * (still.matches ? 1 : .14);
    if (Math.abs(target - position) < .002) position = target;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = '#0b0d11';
    ctx.fillRect(0, 0, width, height);
    if (sky.complete && sky.naturalWidth) {
      const cover = Math.max(width / sky.width, height / sky.height) * (1.12 + (zoom - 1) * .1);
      const w = sky.width * cover, h = sky.height * cover;
      const drift = Math.min(1, Math.max(0, position / Math.max(1, shown.length - 1)));
      ctx.globalAlpha = .75;
      ctx.drawImage(sky, -(w - width) * drift, -(h - height) / 2, w, h);
      ctx.globalAlpha = 1;
    }
    const narrow = width < 700;
    const front = {x: width * (narrow ? .4 : .55), y: height * (narrow ? .32 : .6)};
    const reach = {x: width * (narrow ? .58 : .43), y: height * (narrow ? .2 : .42)};
    const size = Math.min(width * (narrow ? .2 : .11), height * .17) * zoom;
    targets = [];
    for (let i = shown.length - 1; i >= 0; i--) {
      const d = i - position;
      if (d < -1.2 || d > 6) continue;
      // Each step back closes 40% of the distance left and shrinks by 45%, so neighbours never cover each other.
      const away = 1 - Math.pow(.6, d);
      const x = d >= 0 ? front.x + reach.x * away : front.x + d * width * .5;
      const y = d >= 0 ? front.y - reach.y * away : front.y - d * height * .3;
      const r = d >= 0 ? size * Math.pow(.55, d) : size * (1 - d * .6);
      ctx.globalAlpha = Math.max(0, Math.min(1, d < 0 ? 1 + d : (6 - d) / 2));
      if (sheet.complete && sheet.naturalWidth) {
        const cell = sheet.naturalWidth / 4, id = projects.indexOf(shown[i]) % 12;
        ctx.drawImage(sheet, id % 4 * cell, Math.floor(id / 4) * cell, cell, cell, x - r, y - r, r * 2, r * 2);
      } else {
        ctx.fillStyle = '#8fa3b8';
        ctx.beginPath(); ctx.arc(x, y, r, 0, 2 * Math.PI); ctx.fill();
      }
      if (d > .5 && d < 2.5 && !narrow) {
        ctx.fillStyle = '#f1e7da';
        ctx.font = '13px Outfit, system-ui, sans-serif';
        ctx.textAlign = 'center';
        const name = shown[i].title.split(':')[0];
        const half = ctx.measureText(name).width / 2 + 8;
        ctx.fillText(name, Math.min(width - half, x), y + r + 18);
      }
      ctx.globalAlpha = 1;
      if (d > -.5) targets.push({x, y, r, index: i});
    }
    if (position !== target) request();
  }
  function request() { if (dialog?.open && !frame) frame = requestAnimationFrame(draw); }

  globe.onclick = () => {
    projects = read();
    if (!dialog) build();
    dialog.showModal();
    document.documentElement.style.overflow = 'hidden';
    zoom = 1;
    choose('all');
  };
})();
