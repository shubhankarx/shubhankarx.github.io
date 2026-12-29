// Page defaults never write a preference. Only a visitor's own choice follows them across pages.
(() => {
  const root = document.documentElement;
  const covers = {ribbon: 'light', monogram: 'dark', dial: 'dark'};
  const view = new URLSearchParams(location.search).get('view') || 'classic';
  const labs = /\/lab(\.html)?$/.test(location.pathname);
  const design = /\/design(\.html)?$/.test(location.pathname);
  const mosaic = !labs && view === 'mosaic';
  const pageCover = design ? 'ribbon' : mosaic ? 'monogram' : '';
  const colourFirst = labs || design || mosaic || view === 'vertical' || ['business', 'hire'].includes(root.dataset.portfolioView);
  let choice, modes;
  let lineButton, themeButton, reset;
  let coverButtons = [];

  function apply() {
    // An explicit Plain choice has an empty name. A missing choice follows the page.
    const cover = choice?.name ?? pageCover;
    // A chosen pattern keeps its own switches. The page defaults share Plain's switches.
    const settings = choice?.name ? choice : modes;
    const line = settings.line ?? !(colourFirst || ['comic', '2099'].includes(root.dataset.square));
    const theme = settings.theme ?? covers[cover] ?? (labs ? 'dark' : 'light');
    root.dataset.theme = theme;
    root.classList.toggle('line', line);
    if (cover) root.dataset.cover = cover;
    else delete root.dataset.cover;
    for (const button of coverButtons) {
      button.setAttribute('aria-pressed', String(button.dataset.coverChoice === cover));
    }
    lineButton?.setAttribute('aria-checked', String(line));
    themeButton?.setAttribute('aria-pressed', String(theme === 'dark'));
    if (reset) reset.hidden = !choice && modes.line == null && !modes.theme;
  }
  function read(key) {
    try { return localStorage.getItem(key); } catch { return null; }
  }
  function restore() {
    choice = null;
    try {
      const saved = JSON.parse(read('cover'));
      if (saved?.name === '') choice = saved;
      else if (typeof saved?.name === 'string' && Object.hasOwn(covers, saved.name)) {
        choice = {name: saved.name, line: saved.line === true, theme: saved.theme === 'dark' ? 'dark' : 'light'};
      }
    } catch {}
    const line = read('line'), theme = read('theme');
    modes = {
      line: line === null ? null : line === 'on',
      theme: theme === 'light' || theme === 'dark' ? theme : null
    };
    apply();
  }
  function save(key, value) {
    try {
      if (value === null) localStorage.removeItem(key);
      else localStorage.setItem(key, value);
    } catch {}
  }
  function chooseCover(name) {
    if (name === choice?.name) return;
    choice = {name};
    if (name) {
      choice.line = false;
      choice.theme = covers[name];
      save('private-pattern', name);
    }
    save('cover', JSON.stringify(choice));
    apply();
  }
  function setMode(key, value) {
    if (choice?.name) {
      choice[key] = value;
      save('cover', JSON.stringify(choice));
    } else {
      modes[key] = value;
      save(key, key === 'line' ? (value ? 'on' : 'off') : value);
    }
    apply();
  }
  restore();
  window.addEventListener('squarechange', apply);
  document.addEventListener('DOMContentLoaded', () => {
    lineButton = document.querySelector('.line-switch');
    themeButton = document.querySelector('.theme-toggle');
    reset = document.querySelector('.appearance-reset');
    reset?.querySelector('button').addEventListener('click', () => {
      choice = null;
      modes = {};
      for (const key of ['cover', 'line', 'theme']) save(key, null);
      apply();
      coverButtons.find(button => button.getAttribute('aria-pressed') === 'true')?.focus();
    });
    lineButton.addEventListener('click', () => {
      setMode('line', !root.classList.contains('line'));
    });
    themeButton.addEventListener('click', () => {
      setMode('theme', root.dataset.theme === 'dark' ? 'light' : 'dark');
    });
    coverButtons = [...document.querySelectorAll('[data-cover-choice]')];
    for (const button of coverButtons) {
      button.addEventListener('click', () => chooseCover(button.dataset.coverChoice));
    }
    apply();
  });
  window.addEventListener('pageshow', event => { if (event.persisted) restore(); });
  window.addEventListener('storage', event => {
    if (event.key === null || ['theme', 'line', 'cover'].includes(event.key)) restore();
  });
})();

document.addEventListener('DOMContentLoaded', () => {
  // Nav scroll state
  const nav = document.querySelector('.nav');
  const courses = document.documentElement.dataset.portfolioView === 'classic'
    ? null : document.getElementById('coursework');
  let scheduled = false;
  function updateNav() {
    scheduled = false;
    if (courses) {
      const bounds = courses.getBoundingClientRect();
      const readingLine = nav.offsetHeight + 32;
      document.documentElement.classList.toggle('in-coursework',
        bounds.top <= readingLine && bounds.bottom > readingLine);
    }
    nav.classList.toggle('scrolled', window.scrollY > 20);
  }
  function scheduleNav() {
    if (!scheduled) {
      scheduled = true;
      requestAnimationFrame(updateNav);
    }
  }
  window.addEventListener('scroll', scheduleNav, {passive: true});
  window.addEventListener('resize', scheduleNav);
  window.addEventListener('pageshow', scheduleNav);
  updateNav();

  const settings = nav.querySelectorAll('.header-tools details');
  function closeOutside(event) {
    for (const panel of settings) {
      if (panel.open && !panel.contains(event.target)) panel.open = false;
    }
  }
  document.addEventListener('pointerdown', closeOutside);
  document.addEventListener('focusin', closeOutside);
  nav.addEventListener('keydown', event => {
    const panel = event.target.closest('details[open]');
    if (panel && event.key === 'Escape') {
      event.preventDefault();
      panel.open = false;
      panel.querySelector('summary').focus();
    }
  });

  const language = nav.querySelector('.language-picker');
  if (language) {
    const choices = document.querySelectorAll('.language-panel a, .lang-offer a');
    const view = new URLSearchParams(location.search).get('view');
    function preserveView() {
      for (const choice of choices) {
        if (['vertical','mosaic','guide','classic'].includes(view)) choice.search = '?view=' + view;
        choice.hash = location.hash;
      }
    }
    preserveView();
    window.addEventListener('hashchange', preserveView);
    language.addEventListener('toggle', preserveView);
  }

  const tab = document.getElementById('flock-tab');
  const sky = document.getElementById('flock-sky');
  if (typeof createFlock !== 'function' || !sky.getContext('2d')) return;
  const dock = document.getElementById('flock-dock');
  const options = document.getElementById('flock-options');
  const mode = document.getElementById('flock-mode');
  const sliders = [...options.querySelectorAll('input[type="range"]')];
  const preference = 'flock-background';
  const optionsKey = 'flock-options';
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const directions = [1, -1, 1];
  let flock;
  const birdOptions = mountBirdOptions(document.getElementById('background-birds'),
    appearance => flock?.setAppearance(appearance));
  let variationTimer, welcomeTimer;
  let enabled = false;
  try {
    const choice = localStorage.getItem(preference);
    enabled = choice === 'on';
    // Until someone uses the switch, the birds fly for the first 15 seconds of their visit.
    if (!choice && !reducedMotion.matches) {
      const arrived = Number(sessionStorage.getItem('flock-welcome')) || Date.now();
      sessionStorage.setItem('flock-welcome', arrived);
      const left = arrived + 15000 - Date.now();
      enabled = left > 0;
      if (enabled) welcomeTimer = setTimeout(endWelcome, left);
    }
    const saved = JSON.parse(localStorage.getItem(optionsKey));
    if ([...mode.options].some(option => option.value === saved?.mode)) mode.value = saved.mode;
    for (const slider of sliders) {
      const value = saved?.weights?.[slider.name];
      if (Number.isFinite(value)) slider.value = value;
    }
  } catch {}

  function saveOptions() {
    const weights = Object.fromEntries(sliders.map(slider => [slider.name, slider.valueAsNumber]));
    try { localStorage.setItem(optionsKey, JSON.stringify({mode: mode.value, weights})); } catch {}
  }

  function applyWeights() {
    for (const slider of sliders) {
      if (flock) flock.weights[slider.name] = slider.valueAsNumber;
      slider.labels[0].querySelector('span').textContent = slider.value;
    }
  }

  function varyWeights() {
    sliders.forEach((slider, index) => {
      if (slider.valueAsNumber >= Number(slider.max)) directions[index] = -1;
      if (slider.valueAsNumber <= Number(slider.min)) directions[index] = 1;
      slider.stepUp(directions[index]);
    });
    applyWeights();
  }

  function update() {
    sky.hidden = !enabled;
    document.getElementById('flock-off-hint').hidden = enabled;
    if (enabled && !flock) {
      flock = createFlock(sky, {count: innerWidth < 600 ? 36 : 72, worldHeight: 520,
        tick: 1000 / 18, appearance: birdOptions.value});
    }
    applyWeights();
    const flying = enabled && !reducedMotion.matches && mode.value !== 'still' && !document.hidden;
    flock?.setPlaying(flying);
    clearInterval(variationTimer);
    if (flying && mode.value === 'auto') variationTimer = setInterval(varyWeights, 500);
    tab.setAttribute('aria-pressed', String(enabled));
    tab.querySelector('.flock-state').textContent = enabled ? 'On' : 'Off';
  }

  async function endWelcome() {
    await sky.animate({opacity: 0}, 1000).finished;
    enabled = false;
    update();
  }

  // Someone trying the bird settings keeps the birds.
  options.addEventListener('toggle', () => clearTimeout(welcomeTimer));
  tab.addEventListener('click', () => {
    clearTimeout(welcomeTimer);
    enabled = !enabled;
    update();
    try { localStorage.setItem(preference, enabled ? 'on' : 'off'); } catch {}
  });
  document.getElementById('flock-enable').addEventListener('click', () => {
    tab.click();
    mode.focus({preventScroll: true});
  });
  mode.addEventListener('change', () => { update(); saveOptions(); });
  for (const slider of sliders) {
    slider.addEventListener('input', () => {
      if (mode.value === 'auto') {
        mode.value = 'manual';
        update();
      } else {
        applyWeights();
      }
      saveOptions();
    });
  }
  document.getElementById('flock-reset').addEventListener('click', () => {
    birdOptions.reset();
    mode.value = 'manual';
    for (const slider of sliders) slider.value = slider.defaultValue;
    update();
    saveOptions();
  });
  document.addEventListener('pointerdown', event => {
    if (options.open && !dock.contains(event.target)) options.open = false;
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && options.open) {
      options.open = false;
      options.querySelector('summary').focus();
    }
  });
  document.addEventListener('visibilitychange', update);
  window.addEventListener('pagehide', () => { if (mode.value === 'auto') saveOptions(); });
  reducedMotion.addEventListener('change', update);
  update();
  dock.hidden = false;
});
