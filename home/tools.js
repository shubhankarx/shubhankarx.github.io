// The tools from Labs, one at a time. Each stays for 20 seconds, then the next one comes.
// The time runs only while the tools are on screen and nobody is using one.
import {openTool} from '/tools/open.js?v=1';

const STAY = 20000;
const section = document.querySelector('#tools'), one = s => section.querySelector(s);
const list = JSON.parse(one('script').textContent);
const show = one('.show'), stage = one('.stage'), names = one('.names'), auto = one('.auto');
let now = -1, clock = null, seen = false, over = false, held = false;
let paused = matchMedia('(prefers-reduced-motion: reduce)').matches;

const items = list.map(({name}, i) => {
  const button = document.createElement('button'), bar = document.createElement('i');
  button.type = 'button';
  button.append(bar, name);
  button.onclick = () => turnTo(i);
  names.append(button);
  return {button, bar, host: null};
});
names.style.setProperty('--count', list.length);

function run() {
  auto.textContent = paused ? 'Play' : 'Pause';
  if (!clock) return;
  if (seen && !document.hidden && !paused && !over && !held) clock.play();
  else clock.pause();
}

function turnTo(i) {
  now = (i + list.length) % list.length;
  const tool = list[now], item = items[now];
  one('h3').textContent = tool.name;
  one('.line').textContent = tool.line + '.';
  one('.how').textContent = tool.how;
  one('.full').href = '/tools.html?tool=' + tool.key;
  items.forEach(({button, host}, n) => {
    button.setAttribute('aria-pressed', n === now);
    if (host) host.hidden = n !== now;
  });
  // A tool is opened the first time it is shown and then kept, with whatever was drawn in it.
  if (!item.host) {
    item.host = document.createElement('div');
    item.host.dataset.tool = tool.key;
    stage.append(item.host);
    openTool(item.host, tool.key).catch(error => { item.host.remove(); item.host = null; console.error(error); });
  }
  clock?.cancel();
  clock = item.bar.animate({transform: ['scaleX(0)', 'scaleX(1)']}, {duration: STAY, fill: 'forwards'});
  clock.onfinish = () => turnTo(now + 1);
  run();
}

one('.back').onclick = () => turnTo(now - 1);
one('.next').onclick = () => turnTo(now + 1);
auto.onclick = () => { paused = !paused; run(); };

// Never take a tool away from someone. A mouse holds it by resting on it, a finger or a key by using it.
stage.addEventListener('pointerenter', event => { if (event.pointerType === 'mouse') { over = true; run(); } });
stage.addEventListener('pointerleave', event => { if (event.pointerType === 'mouse') { over = false; run(); } });
const again = () => { if (clock) clock.currentTime = 0; };
stage.addEventListener('pointerdown', () => { held = true; again(); run(); });
for (const type of ['pointerup', 'pointercancel']) addEventListener(type, () => { if (held) { held = false; run(); } });
stage.addEventListener('keydown', again);
document.addEventListener('visibilitychange', run);

// Nothing is fetched until the tools are near.
new IntersectionObserver(([entry], near) => {
  if (!entry.isIntersecting) return;
  near.disconnect();
  turnTo(0);
}, {rootMargin: '300px'}).observe(section);
new IntersectionObserver(([entry]) => { seen = entry.isIntersecting; run(); }, {threshold: .5}).observe(show);
