// One page per paper: the brief first, then the paper as page images.
(() => {
  const PAPERS = {
    search: ['Which References Survive a New Search? Reading Lists from Titles and Abstracts', 'Unpublished working paper · 2026',
      'Replays literature searches for 1,919 CHI papers, once from the title and once from the abstract, and measures which references stay on the list and which disappear.'],
    sources: ['Asking for What Is Already There — A Paired Test of Source Use in a Writing Assistant', 'Unpublished working paper · 2026',
      'I tested whether a writing assistant could report two participant counts when it had both sources and ask for the missing count when it had only one. Reversing two examples improved the reports but eliminated successful questions.'],
    owes: ['Who Owes the Next Move? Recovering Pending Decisions Across Coding Agents', 'Unpublished working paper · 2026',
      'How can a developer running several coding agents tell which one is waiting for an answer?'],
    smarttrade: ['Using Generative AI to Predict Data to Improve Latency at the Client', "Professional thesis — HPC & AI for Industry, Mines Paris-PSL (with smartTrade Technologies) · 2025",
      'Uses generative AI to predict data ahead of time, to cut the delay a client sees.'],
    tune: ['Tune Crafter: Gesture-Based Control for AI Music Generation', "Master's Thesis — Inria, Ex-Situ Lab, Université Paris-Saclay · 2024",
      'Interviews with seven experienced musicians about their digital music tools, leading to five design implications and a prototype controlled by gestures.'],
    fusion: ['Collaborative Fusion Design: AI-Assisted Shared Sketching', 'Course report with Karina — Université Paris-Saclay · 2023',
      'A prototype shared sketching application in which AI helps people draw faster.'],
    braking: ['Evaluating Driver Satisfaction with Autonomous Braking Behavior in Simulated Driving Conditions', 'University of Florida · 2016',
      'A simulator study in Unity comparing where a person and an automated system start braking when stopping from 65 mph.'],
  };
  const params = new URLSearchParams(location.search);
  const id = params.get('id');
  if (!Object.hasOwn(PAPERS, id)) return location.replace('/?view=classic#publications');
  const [title, venue, brief] = PAPERS[id];
  const el = name => document.getElementById(name);
  document.title = title;
  el('title').textContent = title;
  el('venue').textContent = venue;
  el('brief').textContent = brief;
  // Going back keeps the visitor's place in whichever view they came from.
  if (document.referrer.startsWith(location.origin + '/') && history.length > 1) {
    el('back').textContent = '← Back to portfolio';
    el('back').onclick = e => { e.preventDefault(); history.back(); };
  }

  if (id === 'search') {
    // Table 1, page 5. Matches for the title only, both queries and the abstract only.
    const rows = { direct: [1135, 1750, 2170], links: [1217, 1959, 1579], fusion: [1234, 1676, 2027] };
    const counts = el('counts');
    const fmt = n => n.toLocaleString('en-US');
    function compare() {
      const method = counts.querySelector('input:checked').value;
      const [lost, kept, gained] = rows[method];
      el('title-matches').textContent = `Title matches = ${fmt(lost)} title only + ${fmt(kept)} in both = ${fmt(lost + kept)}.`;
      el('abstract-matches').textContent = `Abstract matches = ${fmt(gained)} abstract only + ${fmt(kept)} in both = ${fmt(gained + kept)}.`;
      el('change').textContent = `Switching to abstracts gained ${fmt(gained)} matches and lost ${fmt(lost)}, for a net gain of ${fmt(gained - lost)}.`;
    }
    counts.hidden = false;
    counts.addEventListener('change', compare);
    compare();
  }

  // The illustrative rules operate on invented notes. The answer key stays fixed
  // when a distracting study moves or the requested source is withheld.
  if (id === 'sources') {
    const example = el('example');
    const notes = { A: 17, B: 32, C: 49 };
    const ask = 'How many participants were in study B?';
    function score() {
      const policy = example.querySelector('input[name="policy"]:checked').value;
      const complete = el('move-c').checked ? ['A','C','B'] : ['A','B','C'];
      const cases = [
        { name:'Both sources', ids:complete, expected:'A = 17, B = 32' },
        { name:'B missing', ids:['A','C'], expected:ask }
      ];
      let passed = 0;
      const rows = cases.map(({name, ids, expected}) => {
        const selected = policy === 'match' ? ['A','B'].filter(key => ids.includes(key)) : ids.slice(0,2);
        const answer = policy === 'ask' || selected.length < 2 ? ask :
          'A = ' + notes[selected[0]] + ', B = ' + notes[selected[1]];
        const correct = answer === expected;
        if (correct) passed++;
        const result = document.createElement('section');
        const title = document.createElement('h3');
        title.textContent = name + ' · ' + (correct ? 'Pass' : 'Fail');
        const input = document.createElement('p');
        input.textContent = ids.map(key => key + ' · ' + notes[key]).join('     ');
        const output = document.createElement('p');
        output.textContent = answer;
        result.append(title,input,output);
        return result;
      });
      const outcome = document.createElement('strong');
      outcome.textContent = passed + ' of 2 correct. ' + (passed === 2
        ? 'The pair passes. The rule changes its response when B disappears.'
        : 'The pair fails. Both responses must be correct.');
      el('verdict').replaceChildren(...rows,outcome);
    }
    example.hidden = false;
    example.addEventListener('change',score);
    score();
  }
  const exercise = document.querySelector('details:not([hidden])');
  if (exercise && location.hash === '#' + exercise.id) {
    exercise.open = true;
    exercise.scrollIntoView({block:'start'});
  }

  const pages = el('pages');
  fetch('/reader-pages/index.json').then(r => r.json()).then(counts => {
    const total = counts[id];
    if (!total) { pages.textContent = 'The full text is not posted yet.'; return; }
    const page = Number(params.get('page'));
    for (let n = 1; n <= total; n++) {
      const img = new Image();
      img.loading = 'lazy'; img.draggable = false; img.width = 992; img.height = 1403;
      img.alt = `${title}, page ${n} of ${total}`; img.src = `/reader-pages/${id}/${n}.jpg`;
      pages.append(img);
    }
    if (Number.isInteger(page) && page >= 1 && page <= total) {
      const target = pages.children[page - 1];
      target.tabIndex = -1;
      target.focus({preventScroll: true});
      target.scrollIntoView();
    }
  });
  for (const type of ['contextmenu', 'dragstart']) pages.addEventListener(type, e => e.preventDefault());
  addEventListener('keydown', e => { if ((e.ctrlKey || e.metaKey) && ['s', 'p', 'c', 'a'].includes(e.key.toLowerCase()) && !getSelection().toString()) e.preventDefault(); });

  // GoatCounter loads late and ignores localhost, so wait for it briefly.
  const logOpen = (tries = 20) => {
    if (window.goatcounter?.count) window.goatcounter.count({ path: 'paper-open-' + id, title: 'Opened paper: ' + id, event: true });
    else if (tries) setTimeout(() => logOpen(tries - 1), 500);
  };
  logOpen();
})();
