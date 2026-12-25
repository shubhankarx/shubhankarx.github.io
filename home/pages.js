// The three things to try below the Square, and the videos, which play only while they are on screen.
const root = document.querySelector('#inside'), one = (s, from = root) => from.querySelector(s), all = (s, from = root) => [...from.querySelectorAll(s)];
const press = (buttons, chosen) => buttons.forEach(b => b.setAttribute('aria-pressed', b === chosen));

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
all('video').forEach(video => {
  const button = one('button', video.closest('figure')); let stopped = calm;
  const name = () => { button.textContent = video.paused ? 'Play' : 'Pause'; };
  video.onplay = video.onpause = name; name();
  button.onclick = () => { stopped = !video.paused; stopped ? video.pause() : video.play().catch(() => {}); };
  new IntersectionObserver(([seen]) => { if (!seen.isIntersecting) video.pause(); else if (!stopped) video.play().catch(() => {}); }, {threshold: .35}).observe(video);
});
