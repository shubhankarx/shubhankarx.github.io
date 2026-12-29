/* The full list of topics in the Economics 2030–40 article. Filter by field or by trend, and sort.
   Without this script the table shows all rows in the order the page gives them. */
const root = document.querySelector('#econ-all');

if (root) {
  const tools = root.querySelector('.tools');
  const body = root.querySelector('tbody');
  const rows = [...body.rows];
  rows.forEach((row, i) => { row.dataset.i = i; });
  const state = { field: 'all', trend: 'all', sort: 'trend' };

  const GROUPS = [
    { key: 'field', label: 'Field', options: [['all', 'All'], ['software', 'Software and AI'], ['hardware', 'Hardware and engineering'], ['bio', 'Biology, health and energy']] },
    { key: 'trend', label: 'Trend in French grants', options: [['all', 'All'], ['rising', 'Rising'], ['startups', 'In startups'], ['steady', 'Steady'], ['falling', 'Falling']] }
  ];
  const SORTS = [['trend', 'Trend, then French grants'], ['name', 'Topic, A to Z'], ['fr', 'French grants, most first'], ['us', 'US computing grants, most first'], ['yc', 'YC descriptions, most first']];

  const el = (tag, attrs = {}, kids = []) => {
    const n = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) k === 'text' ? n.textContent = v : n.setAttribute(k, v);
    for (const kid of kids) n.append(kid);
    return n;
  };
  const howMany = (key, value) => rows.filter(r => value === 'all' || r.dataset[key] === value).length;

  const status = el('p', { class: 'count', role: 'status' });
  const empty = el('tr', { class: 'none', hidden: '' }, [el('td', { colspan: '6', text: 'No topic has both of these tags.' })]);
  body.append(empty);

  const draw = () => {
    const shown = rows.filter(r => (state.field === 'all' || r.dataset.field === state.field) && (state.trend === 'all' || r.dataset.trend === state.trend));
    const order = {
      trend: (a, b) => a.dataset.i - b.dataset.i,
      name: (a, b) => a.dataset.name.localeCompare(b.dataset.name, 'en'),
      fr: (a, b) => b.dataset.fr - a.dataset.fr || a.dataset.i - b.dataset.i,
      us: (a, b) => b.dataset.us - a.dataset.us || a.dataset.i - b.dataset.i,
      yc: (a, b) => b.dataset.yc - a.dataset.yc || a.dataset.i - b.dataset.i
    }[state.sort];
    rows.forEach(r => { r.hidden = !shown.includes(r); });
    [...rows].sort(order).forEach(r => body.insertBefore(r, empty));
    empty.hidden = shown.length > 0;
    status.textContent = `Showing ${shown.length} of ${rows.length} topics`;
  };

  for (const group of GROUPS) {
    const buttons = group.options.map(([value, text]) => {
      const b = el('button', { type: 'button', 'aria-pressed': String(value === 'all'), 'data-value': value, text: `${text} ${howMany(group.key, value)}` });
      b.addEventListener('click', () => {
        state[group.key] = value;
        buttons.forEach(x => x.setAttribute('aria-pressed', String(x === b)));
        draw();
      });
      return b;
    });
    tools.append(el('div', { class: 'row', role: 'group', 'aria-label': group.label }, [el('span', { text: group.label }), ...buttons]));
  }

  const select = el('select', { id: 'econ-sort' }, SORTS.map(([value, text]) => el('option', { value, text })));
  select.addEventListener('change', () => { state.sort = select.value; draw(); });
  tools.append(el('div', { class: 'row' }, [el('label', { for: 'econ-sort', text: 'Sort by' }), select]), status);
  tools.hidden = false;
  draw();
}
