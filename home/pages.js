import { songPlayer } from '../song-player.js';

// The three things to try below the Square, and the videos, which play only while they are on screen.
const root = document.querySelector('#inside'), one = (s, from = root) => from.querySelector(s), all = (s, from = root) => [...from.querySelectorAll(s)];
const press = (buttons, chosen) => buttons.forEach(b => b.setAttribute('aria-pressed', b === chosen));

const covers = all('.wall a');
function markCover() {
  for (const cover of covers) {
    if (cover.hash === location.hash) cover.setAttribute('aria-current', 'location');
    else cover.removeAttribute('aria-current');
  }
}
markCover();
addEventListener('hashchange', markCover);

// The credits are also the picture lists. Only prepare the next set while the wall is in view.
{
  const wall = one('.wall'), controls = one('.switches');
  const [previous, pause, next] = all('button', controls);
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const panels = covers.map(link => ({
    frame: one('.frame', link),
    figure: one(link.hash + ' figure'),
    pictures: all(`[data-collection="${link.hash.slice(4)}"] li`),
    index: 0
  }));
  const musicPanel = panels.find(panel => panel.pictures[0].dataset.picture === 'mix-tape');
  let visible = false, paused = false, changing = false, timer, tape;
  const active = () => visible && !document.hidden && !one('.collection:target') && !paused && !reduced.matches;

  function playTape() {
    const frame = musicPanel.frame;
    if (musicPanel.index || tape || !active()) return;
    // A new document restarts the complete cassette, door and reels sequence on each visit.
    tape = document.createElement('iframe');
    tape.tabIndex = -1;
    tape.title = 'Loading the cassette in the Walkman';
    tape.src = '/images/mix-tape.svg#play';
    tape.onload = event => {
      if (event.target !== tape) return;
      frame.classList.add('playing');
      if (!active()) tape.contentDocument.getAnimations().forEach(animation => animation.pause());
    };
    frame.append(tape);
  }

  function schedule() {
    clearTimeout(timer);
    pause.hidden = reduced.matches;
    pause.textContent = paused ? 'Play' : 'Pause';
    if (tape) {
      tape.contentDocument?.getAnimations().forEach(animation => {
        if (animation.playState !== 'finished') active() ? animation.play() : animation.pause();
      });
    }
    if (changing || !active()) return;
    playTape();
    timer = setTimeout(() => change(1, true), musicPanel.index ? 4900 : 6800);
  }

  // Each shutter has two hinged leaves. Keep the photographs still behind them.
  function shutter(frame, side, closing, delay) {
    const leaf = document.createElement('b');
    leaf.className = 'shutter ' + side;
    leaf.setAttribute('aria-hidden', 'true');
    leaf.style.transformOrigin = closing ? 'top' : 'bottom';
    leaf.dataset.word = frame.dataset.next;
    leaf.style.setProperty('--letters', leaf.dataset.word.length);
    frame.append(leaf);
    const flat = 'perspective(620px) rotateX(0deg)';
    const edge = 'perspective(620px) rotateX(' + (closing ? 90 : -90) + 'deg)';
    const animation = leaf.animate({transform: closing ? [edge, flat] : [flat, edge]}, {
      duration: 195, delay, easing: closing ? 'ease-out' : 'ease-in', fill: 'both'
    });
    return animation.finished;
  }

  async function turn(panel, index, image, delay) {
    const {frame, pictures} = panel, item = pictures[index];
    const motion = !reduced.matches && frame.animate;
    if (motion) {
      frame.dataset.next = item.dataset.label;
      await Promise.all([shutter(frame, 'top', true, delay), shutter(frame, 'bottom', true, delay + 82)]);
    }
    if (tape && frame.contains(tape)) {
      tape.remove();
      tape = null;
      frame.classList.remove('playing');
    }
    one('img', frame).replaceWith(image);
    one('small', frame).textContent = item.dataset.label;
    panel.index = index;
    if (panel.figure) {
      const large = one('img', panel.figure);
      large.alt = image.alt;
      large.width = image.naturalWidth;
      large.height = image.naturalHeight;
      large.src = image.src;
      if (panel.figure.closest('#in-nature')) one('#nature-title').textContent = image.alt;
      one('figcaption', panel.figure).replaceChildren(...item.cloneNode(true).childNodes);
    }
    if (motion) {
      all('.shutter', frame).forEach(leaf => leaf.remove());
      await Promise.all([shutter(frame, 'top', false, 175), shutter(frame, 'bottom', false, 257)]);
      all('.shutter', frame).forEach(leaf => leaf.remove());
      delete frame.dataset.next;
    }
  }

  async function change(step, automatic = false) {
    if (changing) return;
    changing = true;
    clearTimeout(timer);
    const ready = await Promise.all(panels.map(async panel => {
      const count = panel.pictures.length, index = (panel.index + count + step) % count;
      const item = panel.pictures[index], image = new Image();
      image.alt = one('a', item)?.textContent || item.textContent;
      image.src = item.dataset.picture === 'mix-tape' ? '/images/mix-tape.svg' : `/images/writing/${item.dataset.picture}.jpg`;
      if (item.dataset.crop === 'fit') image.className = 'device';
      else if (item.dataset.crop) image.style.objectPosition = '50% ' + item.dataset.crop;
      try { await image.decode(); } catch { return; }
      return {panel, index, image};
    }));
    if (!one('.collection:target') && (!automatic || active())) {
      await Promise.all(ready.map((slot, i) => slot && turn(slot.panel, slot.index, slot.image, i * 175)));
    }
    changing = false;
    schedule();
  }

  function collection() {
    controls.hidden = !!one('.collection:target');
    schedule();
  }

  previous.onclick = () => change(-1);
  next.onclick = () => change(1);
  pause.onclick = () => { paused = !paused; schedule(); };
  addEventListener('hashchange', collection);
  document.addEventListener('visibilitychange', schedule);
  reduced.addEventListener('change', schedule);
  new IntersectionObserver(([entry]) => {
    visible = entry.intersectionRatio >= .32;
    schedule();
  }, {threshold: .32}).observe(wall);
  collection();
}

// The links still lead to the individual songs without JavaScript. One player at a time.
const music = one('#in-music');
if (music) {
  const player = one('.listening', music);
  function stop() {
    player.replaceChildren();
    one('[aria-current]', music)?.removeAttribute('aria-current');
  }
  for (const link of all('[data-sound]', music)) {
    link.onclick = event => {
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      const selected = link.hasAttribute('aria-current');
      stop();
      if (selected) return;
      link.setAttribute('aria-current', 'true');
      const source = document.createElement('a');
      source.href = link.href;
      source.textContent = 'Open on SoundCloud ↗';
      source.target = '_blank';
      source.rel = 'noopener';
      player.append(songPlayer(link.dataset.sound, one('strong', link).textContent), source);
      player.scrollIntoView({block: 'nearest'});
    };
  }
  addEventListener('hashchange', () => { if (location.hash !== '#in-music') stop(); });
  addEventListener('pagehide', stop);
}

// Keep a paper. The first six results of the study's two searches for one paper, "Pagebreaks" (2025).
{
  const lists = {
    title: [['Exploration and Explanation in Computational Notebooks', 2018], ['Managing Messes in Computational Notebooks', 2019], ['Fork It', 2021], ['What’s Wrong with Computational Notebooks?', 2020], ['ToonNote', 2021], ['Notable', 2023]],
    abstract: [['Wrex', 2020], ['The Story in the Notebook', 2018], ['Callisto', 2020], ['Slide4N', 2023], ['NBSearch', 2021], ['What’s Wrong with Computational Notebooks?', 2020]],
  };
  const words = ['None', 'One', 'Two', 'Three', 'Four', 'Five', 'Six'], kept = new Map(), box = one('.keep'), list = one('.found', box), says = one('.says', box), ways = all('.pick button', box);
  let way = 'title';
  const draw = () => {
    const rows = [...kept, ...lists[way].filter(([name]) => !kept.has(name))];
    list.replaceChildren(...rows.map(([name, year]) => {
      const row = document.createElement('li'), text = document.createElement('span'), when = document.createElement('small'), button = document.createElement('button'), on = kept.has(name);
      when.textContent = year; text.append(name + ' ', when); row.className = on ? 'kept' : '';
      button.type = 'button'; button.textContent = on ? 'Kept' : 'Keep'; button.dataset.name = name; button.setAttribute('aria-pressed', on); button.setAttribute('aria-label', `Keep ${name}`);
      button.onclick = () => { on ? kept.delete(name) : kept.set(name, year); draw(); all('button', list).find(b => b.dataset.name === name)?.focus({preventScroll: true}); };
      row.append(text, button); return row;
    }));
    const now = new Set(lists.abstract.map(([name]) => name)), gone = lists.title.filter(([name]) => !now.has(name)), saved = gone.filter(([name]) => kept.has(name)).length, left = gone.length - saved;
    says.textContent = way === 'title' ? kept.size ? 'Now search by abstract.' : 'Keep a paper, then search by abstract.'
      : saved ? `${words[saved]} stayed because you kept ${saved > 1 ? 'them' : 'it'}. ${left ? `${words[left]} ${left > 1 ? 'are' : 'is'} gone.` : ''}` : `${words[left]} of the six are gone.`;
  };
  ways.forEach(b => b.onclick = () => { way = b.dataset.way; press(ways, b); draw(); });
  draw();
}

// Ask only when a source is missing.
{
  const box = one('.ask'), sources = all('.sources button', box), say = () => {
    const [a, b] = sources.map(s => s.getAttribute('aria-pressed') === 'true');
    one('.answer', box).textContent = a && b ? 'Study A had 24 people and study B had 31.' : a || b ? `How many people were in study ${a ? 'B' : 'A'}?` : 'How many people were in each study?';
  };
  sources.forEach(s => s.onclick = () => { const on = s.getAttribute('aria-pressed') !== 'true'; s.setAttribute('aria-pressed', on); s.lastElementChild.textContent = on ? 'Take away' : 'Put back'; say(); });
}

// One corner, three kinds of object.
{
  const box = one('.corner');
  one('input', box).oninput = e => box.style.setProperty('--r', `${e.target.value}px`);
  all('.things button', box).forEach(b => b.onclick = () => b.setAttribute('aria-pressed', b.getAttribute('aria-pressed') !== 'true'));
}

const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
all('figure video').forEach(video => {
  const button = one('button', video.closest('figure')); let stopped = calm;
  const name = () => { button.textContent = video.paused ? 'Play' : 'Pause'; };
  video.onplay = video.onpause = name; name();
  button.onclick = () => { stopped = !video.paused; stopped ? video.pause() : video.play().catch(() => {}); };
  new IntersectionObserver(([seen]) => { if (!seen.isIntersecting) video.pause(); else if (!stopped) video.play().catch(() => {}); }, {threshold: .35}).observe(video);
});

// Y Combinator dots: one dot for each company in the batches of a year. Drag the year and the batch grows
// while the consumer dots stay put. Once, when it comes into view, it runs from 2015 to 2025 by itself.
{
  const fig = one('#inside-business .dots');
  if (fig) {
    const YEARS = {2015:[207,82,45],2016:[218,81,53],2017:[238,67,54],2018:[275,99,52],2019:[359,145,62],2020:[422,201,53],2021:[711,336,78],2022:[624,295,60],2023:[485,329,29],2024:[585,369,58],2025:[614,400,42]}; // batch year: [companies, business to business, consumer]
    const COLS = 36, SLOTS = COLS * 20, svg = one('svg', fig), read = one('.read', fig), input = one('input', fig);
    const dots = Array.from({length: SLOTS}, (_, i) => {
      const dot = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
      dot.setAttribute('cx', 4 + (i % COLS) * 8); dot.setAttribute('cy', 4 + Math.floor(i / COLS) * 8); dot.setAttribute('r', 3.1);
      svg.append(dot); return dot;
    });
    const nf = n => n.toLocaleString('en');
    const show = year => {
      const [total, b2b, consumer] = YEARS[year];
      dots.forEach((dot, i) => dot.setAttribute('class', i >= total ? 'n' : i < consumer ? 'c' : i < consumer + b2b ? 'b' : 'o'));
      read.innerHTML = `<b>${year}</b>: ${nf(total)} companies. <i class="b"></i>${nf(b2b)} business to business, <i class="c"></i>${nf(consumer)} consumer, <i class="o"></i>${nf(total - b2b - consumer)} other. ${year === 2015 ? '' : ` In 2015 there were ${YEARS[2015][0]} companies, ${YEARS[2015][1]} business to business and ${YEARS[2015][2]} consumer.`}`;
      input.value = year;
    };
    show(2025);
    fig.closest('.insight').hidden = false;
    let sweeping = false;
    input.addEventListener('input', () => { sweeping = false; read.setAttribute('aria-live', 'polite'); show(+input.value); });
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
      new IntersectionObserver(([seen], watch) => {
        if (!seen.isIntersecting) return;
        watch.disconnect(); sweeping = true;
        const began = performance.now(), run = now => {
          if (!sweeping) return;
          const t = Math.min(1, (now - began) / 3600);
          show(2015 + Math.floor(t * 10.999));
          if (t < 1) requestAnimationFrame(run); else sweeping = false;
        };
        requestAnimationFrame(run);
      }, {threshold: .6}).observe(fig);
    }
  }
}

// The four views of the Y Combinator data: Growth, Outcomes, Places, Words. Arrow keys move between them.
{
  const box = one('#inside-business .insight');
  if (box) {
    const tabs = all('[role=tab]', box), panels = all('[role=tabpanel]', box);
    const pick = (i, focus) => {
      tabs.forEach((tab, k) => { tab.setAttribute('aria-selected', k === i); tab.tabIndex = k === i ? 0 : -1; panels[k].hidden = k !== i; });
      if (focus) tabs[i].focus();
    };
    tabs.forEach((tab, i) => {
      tab.addEventListener('click', () => pick(i));
      tab.addEventListener('keydown', ev => {
        const to = {ArrowRight: (i + 1) % tabs.length, ArrowLeft: (i + tabs.length - 1) % tabs.length, Home: 0, End: tabs.length - 1}[ev.key];
        if (to !== undefined) { ev.preventDefault(); pick(to, true); }
      });
    });
  }
}
