// One sentence, cut the way each of four papers cuts a stream of bytes.
// Used by the Literature Review page and by its panel in Labs.
const text = 'The quick brown fox jumps over the lazy dog.';
// Bits of surprise about the next letter, counted from letter pairs in 7,600 news stories (AG News).
// They stand in for the small byte model that the Byte Latent Transformer paper trains.
const surprise = [0, 3.58, 2.77, 3.79, 5.21, 1.36, 3.77, 3.65, 3.52, 2.95, 5.21, 3.38, 3.86, 3.91, 3.24, 3.59, 5.21, 3.1, 3.91, 3.17, 5.21, 2.2, 3.77, 3.27, 3.67, 3.23, 5.21, 3.91, 1.59, 3.79, 3.86, 5.21, 3.46, 2.77, 3.79, 5.21, 3.55, 3.94, 3.05, 2.35, 5.21, 2.85, 3.91, 3.33];
const every = size => index => index % size === 0;
const papers = [
  ['MambaByte', every(1), 'It never groups them. It reads the bytes one by one and carries a memory of fixed size.'],
  ['MegaByte', every(8), 'For text, it cuts every 8 bytes. That is quick to do, but the cut can land in the middle of a word.'],
  ['bGPT', every(16), 'It cuts every 16 bytes. There are fewer pieces to follow, and more to guess inside each one.'],
  ['Byte Latent Transformer', index => index === 0 || surprise[index] > 4, 'It cuts where the next letter is hard to guess. In this small stand-in, that is just after every space, so the pieces are the nine words.']
];

const style = document.createElement('style');
style.textContent = `
  .cutter { --cut-line: var(--line, var(--border)); --cut-ink: var(--ink, var(--fg)); --cut-paper: var(--paper, var(--bg)); margin: 20px 0 28px; border: 1px solid var(--cut-line); border-radius: 12px; padding: 16px; }
  .cutter fieldset { border: 0; margin: 0 0 18px; padding: 0; display: flex; flex-wrap: wrap; gap: 8px; }
  .cutter legend { padding: 0; margin-bottom: 8px; font-weight: 600; }
  .cutter label { display: inline-flex; align-items: center; min-height: 40px; padding: 6px 14px; border: 1px solid var(--cut-line); border-radius: 999px; font-weight: 500; font-size: .95rem; cursor: pointer; }
  .cutter input { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); }
  .cutter label:focus-within { outline: 2px solid var(--accent); outline-offset: 3px; }
  .cutter label:has(input:checked) { background: var(--cut-ink); color: var(--cut-paper); border-color: var(--cut-ink); }
  .cutter .stream { display: flex; flex-wrap: wrap; gap: 12px 6px; margin: 0; font: 500 clamp(1rem, 1.9vw, 1.15rem)/1 ui-monospace, Menlo, monospace; }
  .cutter .stream.whole { column-gap: 2px; }
  .cutter .stream b { display: flex; border-radius: 5px; font-weight: inherit; background: color-mix(in srgb, #c9a227 22%, transparent); }
  .cutter .stream b:nth-child(even) { background: color-mix(in srgb, #3f8fa0 26%, transparent); }
  .cutter .stream span { display: grid; place-items: center; width: .96em; height: 2.1em; }
  .cutter .said { margin: 16px 0 0; min-height: 3em; max-width: 62ch; }
  .cutter .said strong { font: 400 1.7rem/1 'DM Serif Display', Georgia, serif; color: var(--accent); }
  .cutter small { display: block; margin-top: 6px; color: var(--muted); }`;
document.head.append(style);

for (const [number, home] of [...document.querySelectorAll('.cutter')].entries()) {
  home.innerHTML = `<fieldset><legend>Choose a paper and see where it cuts</legend>${papers.map(([name], index) =>
    `<label><input type="radio" name="cut-${number}" value="${index}"${index === 3 ? ' checked' : ''}> ${name}</label>`).join('')}</fieldset>
    <p class="stream" role="img" aria-label="${text}"></p><p class="said" aria-live="polite"></p>
    <small>For the last paper, counts of letter pairs from 7,600 news stories stand in for its own small model, which could cut elsewhere.</small>`;
  const stream = home.querySelector('.stream');
  const cut = ([, starts, said]) => {
    stream.replaceChildren();
    [...text].forEach((letter, index) => {
      if (starts(index)) stream.append(document.createElement('b'));
      stream.lastChild.append(Object.assign(document.createElement('span'), {textContent: letter === ' ' ? '\u00a0' : letter}));
    });
    const pieces = stream.children.length;
    stream.classList.toggle('whole', pieces === text.length);
    stream.setAttribute('aria-label', pieces === text.length ? text : [...stream.children].map(piece => piece.textContent).join(' | '));
    home.querySelector('.said').innerHTML = `<strong>${pieces}</strong> pieces from ${text.length} bytes. ${said}`;
  };
  home.addEventListener('change', event => cut(papers[event.target.value]));
  cut(papers[3]);
}
