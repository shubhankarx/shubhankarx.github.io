// Opens a tool in an element of any page: full size to play with, or small and still as its own cover.
// A tool lives in a shadow root, so its styles and the page's styles cannot reach each other.
const root = document.documentElement;
const views = new Set();
let queued = 0;
new MutationObserver(() => {
  cancelAnimationFrame(queued);
  queued = requestAnimationFrame(() => views.forEach(tell => tell()));
}).observe(root, {attributes: true, attributeFilter: ['data-theme', 'data-cover', 'class']});

const COLOURS = {bg: '--bg', fg: '--fg', card: '--card-bg', muted: '--muted', border: '--border', accent: '--accent', soft: '--accent-soft', saffron: '--saffron'};
const BASE = '*,*::before,*::after{margin:0;padding:0;box-sizing:border-box}.tool{position:absolute;inset:0}i{display:none}';

export async function openTool(host, key, options = {}) {
  const shadow = host.attachShadow({mode: 'open'});
  const make = (tag, more) => shadow.appendChild(Object.assign(document.createElement(tag), more));
  make('style', {textContent: BASE});
  const styles = make('link', {rel: 'stylesheet', href: `/tools/${key}/tool.css?v=1`});
  // Pages and themes set their colours in different places, so they are read where the tool stands.
  const probe = make('i');
  const box = make('div', {className: 'tool'});
  const look = () => {
    const colours = {};
    for (const [name, variable] of Object.entries(COLOURS)) {
      probe.style.color = `var(${variable}, var(--accent))`;
      colours[name] = getComputedStyle(probe).color;
    }
    return {dark: root.dataset.theme === 'dark', bw: root.classList.contains('line'), theme: root.dataset.cover || 'plain', colours};
  };
  const [{default: mount}] = await Promise.all([
    import(`/tools/${key}/tool.js?v=1`),
    new Promise(done => { styles.onload = styles.onerror = done; }),
    document.fonts.ready
  ]);
  return mount(box, {look, onLook: tell => views.add(() => tell(look())),
    still: matchMedia('(prefers-reduced-motion: reduce)').matches, ...options});
}

// The cover is the tool's own first drawing, made at a comfortable size and scaled down to fit.
const SIDE = 440;
const waiting = new Map();
const near = new IntersectionObserver(entries => {
  for (const {target, isIntersecting} of entries) {
    if (!isIntersecting) continue;
    near.unobserve(target);
    waiting.get(target)();
    waiting.delete(target);
  }
}, {rootMargin: '200px'});

// link: what a visitor points at. The cover moves only then.
export function coverTool(slot, key, link) {
  const host = document.createElement('span');
  host.className = 'tool-cover';
  host.dataset.still = '';
  host.inert = true;
  host.setAttribute('aria-hidden', 'true');
  host.style.cssText = 'position:absolute;left:0;top:0;transform-origin:0 0';
  slot.append(host);
  let scale = 1;
  const fit = () => {
    scale = slot.clientHeight / SIDE;
    if (!scale) return;
    host.style.width = slot.clientWidth / scale + 'px';
    host.style.height = SIDE + 'px';
    host.style.transform = `scale(${scale})`;
  };
  new ResizeObserver(fit).observe(slot);
  let tool, on = false;
  const point = yes => {
    if (yes === on || (yes && matchMedia('(prefers-reduced-motion: reduce)').matches)) return;
    on = yes;
    tool?.play(on);
  };
  link.addEventListener('pointerenter', event => { if (event.pointerType === 'mouse') point(true); });
  link.addEventListener('pointerleave', () => point(false));
  link.addEventListener('focus', () => { if (link.matches(':focus-visible')) point(true); });
  link.addEventListener('blur', () => point(false));
  waiting.set(slot, async () => {
    fit();
    tool = await openTool(host, key, {still: true, cover: () => scale || 1});
    if (on) tool.play(true);
  });
  near.observe(slot);
}
