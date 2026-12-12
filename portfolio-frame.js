// The color palette (color or Line) and brightness (light or dark) are independent.
(() => {
  const root = document.documentElement;
  const systemTheme = matchMedia('(prefers-color-scheme: dark)');
  let line = true;
  let chosenTheme = null;
  let lineButton, themeButton;

  function apply() {
    const theme = chosenTheme || (systemTheme.matches ? 'dark' : 'light');
    root.dataset.theme = theme;
    root.classList.toggle('line', line);
    lineButton?.setAttribute('aria-checked', String(line));
    themeButton?.setAttribute('aria-pressed', String(theme === 'dark'));
  }
  function restore() {
    try {
      line = localStorage.getItem('line') !== 'off';
      chosenTheme = localStorage.getItem('theme');
    } catch {}
    apply();
  }
  restore();
  document.addEventListener('DOMContentLoaded', () => {
    lineButton = document.querySelector('.line-switch');
    themeButton = document.querySelector('.theme-toggle');
    lineButton.addEventListener('click', () => {
      line = !line;
      try { localStorage.setItem('line', line ? 'on' : 'off'); } catch {}
      apply();
    });
    themeButton.addEventListener('click', () => {
      chosenTheme = root.dataset.theme === 'dark' ? 'light' : 'dark';
      try { localStorage.setItem('theme', chosenTheme); } catch {}
      apply();
    });
    apply();
  });
  systemTheme.addEventListener('change', apply);
  window.addEventListener('pageshow', event => { if (event.persisted) restore(); });
  window.addEventListener('storage', event => {
    if (event.key === null || event.key === 'theme' || event.key === 'line') restore();
  });
})();

document.addEventListener('DOMContentLoaded', () => {
  // Nav scroll state
  const nav = document.querySelector('.nav');
  const courses = document.documentElement.dataset.portfolioView === 'classic'
    ? null : document.getElementById('coursework');
  const tabs = nav.querySelector('.portfolio-nav');
  let scheduled = false;
  function updateNav() {
    scheduled = false;
    if (courses) {
      const bounds = courses.getBoundingClientRect();
      const readingLine = nav.offsetHeight + 32;
      const view = bounds.top <= readingLine && bounds.bottom > readingLine ? 'coursework' : 'browser';
      const current = tabs.querySelector('[aria-current]');
      if (current.dataset.view !== view) {
        current.removeAttribute('aria-current');
        tabs.querySelector('[data-view="' + view + '"]').setAttribute('aria-current', 'true');
      }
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

  // Mobile nav toggle
  const toggle = document.querySelector('.nav-toggle');
  const links = document.querySelector('.nav-links');
  toggle.addEventListener('click', () => {
    const open = links.classList.toggle('open');
    toggle.setAttribute('aria-expanded', open);
  });
  // Close mobile nav on link click
  nav.querySelectorAll('a').forEach(a => {
    a.addEventListener('click', () => {
      links.classList.remove('open');
      toggle.setAttribute('aria-expanded', 'false');
    });
  });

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
  let variationTimer;
  let enabled = false;
  try {
    enabled = localStorage.getItem(preference) === 'on';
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

  tab.addEventListener('click', () => {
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
