import {mountDock} from '/home/dock.js?v=strip-1';

const dock = document.querySelector('.dock');
mountDock(dock).stay([...dock.querySelectorAll('a')].findIndex(link => link.pathname === '/hire-me/'));

const byId = id => document.getElementById(id);
const cells = [...document.querySelectorAll('.scores tbody td')];
for (const cell of cells) cell.style.setProperty('--end', Number(cell.textContent) * 100 / 576 + '%');

const fields = ['task', 'scope', 'length', 'model'].map(byId);
const orders = ['Question last', 'Answer last'];
const button = byId('swap');
const replies = document.querySelectorAll('#readout blockquote');
const finding = document.querySelector('#readout .finding');
const explanation = finding.textContent;

// Preserve the selected example and table if the recorded data cannot be loaded.
function wireExample(row, texts) {
  const quote = index => texts[row[index][0]];
  const mismatch = quote(7).lastIndexOf('60');
  if (mismatch < 0 || quote(5) !== replies[0].textContent || quote(7) !== replies[1].textContent) {
    throw new Error('The example does not match the recorded replies.');
  }
  let present = false;
  button.addEventListener('click', () => {
    present = !present;
    button.textContent = present ? 'Remove source B' : 'Restore source B';
    byId('source-b').textContent = present ? '10' : 'Missing';
    replies[0].textContent = quote(present ? 4 : 5);
    if (present) {
      replies[1].textContent = quote(6);
    } else {
      const mark = document.createElement('mark');
      mark.textContent = '60';
      replies[1].replaceChildren(quote(7).slice(0, mismatch), mark, quote(7).slice(mismatch + 2));
    }
    finding.textContent = present
      ? 'With both sources available, the model gave the right counts in either order.'
      : explanation;
  });
  button.hidden = false;
}

function wireBrowser(rows, texts) {
  const examples = rows.filter(row => row[4][1] && row[5][1]);
  const key = row => row.slice(0, 4).join('/');
  const index = new Map(rows.map(row => [key(row), row]));
  const task = fields[0];
  for (const id of new Set(rows.map(row => row[0]))) task.add(new Option(id, id));
  function show(row) {
    fields.forEach((field, i) => { field.value = row[i]; });
    const cards = orders.map((order, i) => {
      const section = document.createElement('section');
      const h3 = document.createElement('h3');
      h3.textContent = order;
      section.append(h3);
      ['Both sources', 'Source B missing'].forEach((state, j) => {
        const [text, pass] = row[4 + i * 2 + j];
        const name = document.createElement('b');
        name.textContent = state + (pass ? ' · Pass' : ' · Fail');
        name.classList.toggle('fail', !pass);
        const output = document.createElement('p');
        output.textContent = texts[text];
        section.append(name, output);
      });
      return section;
    });
    byId('answers').replaceChildren(...cards);
  }
  const selected = () => index.get(fields.map(field => field.value).join('/'));
  fields.forEach(field => field.addEventListener('change', () => show(selected())));
  byId('another').addEventListener('click', () => {
    const next = (examples.indexOf(selected()) + 1) % examples.length;
    show(examples[next]);
  });
  const example = index.get('22/flat/1/base');
  show(example);
  byId('browser').hidden = false;
  wireExample(example, texts);
}

function scores(rows) {
  const count = (...keys) => rows.filter(row => keys.every(i => row[i][1])).length;
  return [count(4), count(6), count(5), count(7), count(4, 5), count(6, 7)];
}

function wireFilter(rows) {
  const filter = byId('setting');
  const settings = new Map([['', rows]]);
  for (const row of rows) {
    const [, scope, length, model] = row;
    const key = row.slice(1, 4).join('/');
    if (!settings.has(key)) {
      const option = [scope === 'flat' ? 'All notes' : 'Linked notes',
        length === 1 ? '1 sentence' : '2 sentences',
        model === 'base' ? 'base' : 'adapter'];
      filter.add(new Option(option.join(' · '), key));
      settings.set(key, []);
    }
    settings.get(key).push(row);
  }
  function draw(subset) {
    document.querySelectorAll('.denom').forEach(label => { label.textContent = subset.length; });
    scores(subset).forEach((n, i) => {
      cells[i].textContent = n;
      cells[i].style.setProperty('--end', n * 100 / subset.length + '%');
    });
  }
  filter.addEventListener('change', () => draw(settings.get(filter.value)));
  window.addEventListener('beforeprint', () => draw(rows));
  window.addEventListener('afterprint', () => draw(settings.get(filter.value)));
  byId('filter').hidden = false;
}

async function load() {
  try {
    const response = await fetch('/home/data/replies.json');
    if (!response.ok) throw new Error('Could not load the study records.');
    const {rows, texts} = await response.json();
    const totals = scores(rows);
    if (rows.length !== 576 || totals.some((n, i) => n !== Number(cells[i].textContent))) {
      throw new Error('Recorded scores do not agree with the table.');
    }
    wireFilter(rows);
    wireBrowser(rows, texts);
  } catch (error) {
    console.error(error);
    byId('notice').textContent = 'The interactive replies could not load. You can check the original records using the downloads below.';
  }
}
load();
