// A small text chat about the portfolio. Every answer is the page's own text, found in the browser.
(() => {
  const stop = new Set(('a about an and any anything are as at be been built by can could did do does for from get had has have he her ' +
    'him his how i in into is it its know like made make many me more much my of on or please she show so some tell than that the ' +
    'their them there these they this to up us was we were what when where which who why will with work would you your yourself hi hello hey speak shubhankar').split(' '));
  // Everyday words for a section, which its own text may never use.
  const sections = {
    contact: 'contact email reach hire touch', education: 'education degree school university studied graduate graduated',
    cv: 'experience job worked career', publications: 'publication paper thesis', skills: 'skill',
    research: 'project', code: 'code github repo repository'
  };
  let index, dialog, input, thread, starters, opener;

  // "Where did you study" asks about education; "user study" does not.
  const words = value => (value.toLowerCase().replace(/\b(did|you|he|she|they|shubhankar) study\b/g, 'studied').match(/[a-z0-9]+/g) || [])
    .map(word => word.length > 3 && word.endsWith('s') && !word.endsWith('ss') ? word.slice(0, -1) : word)
    .filter(word => word.length > 1 && !stop.has(word));
  const text = (selector, root) => [...root.querySelectorAll(selector)].map(el => el.textContent.trim()).join(' ');
  function node(tag, cls, value = '') {
    const el = document.createElement(tag);
    if (cls) el.className = cls;
    el.textContent = value;
    return el;
  }
  function link(label, href) {
    const a = node('a', '', label);
    a.href = href;
    if (/^https?:|\.pdf$/.test(href)) { a.target = '_blank'; a.rel = 'noopener'; }
    return a;
  }
  function address({section, project}) {
    if (!project) return '#' + section;
    return (document.documentElement.classList.contains('classic-active') ? '' : '/?view=classic') + '#research/' + project;
  }

  function buildIndex() {
    index = [];
    const add = (root, title, body, extras, section, project) => index.push({
      root, title: title.replace(/\s*↗$/, ''), body, section, project,
      titleWords: new Set(words(title)), extraWords: new Set(words(extras)), bodyWords: new Set(words(body)),
      sectionWords: new Set(words(sections[section] || ''))
    });
    const each = (selector, read) => document.querySelectorAll(selector).forEach(read);
    each('.projects-grid > article', el => add(el, text('.project-title', el), text('.project-desc', el),
      text('.project-org,.project-supervisors,.tag,.study-question', el), 'research', el.querySelector('.source-note').dataset.project));
    each('.repo-card', el => add(el, text('.repo-name', el), text('.repo-desc', el), text('.repo-lang', el), 'code'));
    each('.pub-item', el => add(el, text('h3', el), text('.pub-venue', el), '', 'publications'));
    each('.timeline-item', el => add(el, text('.timeline-role', el), text('.timeline-org,.project-desc', el), '', el.closest('section').id));
    each('.skill-group', el => add(el, text('h3', el), [...el.querySelectorAll('.skill-tag')].map(tag => tag.textContent.trim()).join(', ') + '.', '', 'skills'));
    each('.highlight', el => add(el, text('strong', el), text('.highlight-text', el).slice(text('strong', el).length).replace(/^[\s,—]+/, ''), '', 'highlights'));
    const contact = document.getElementById('contact');
    add(contact, 'Contact', text('.contact-desc', contact), text('.contact-links', contact), 'contact');
    add(document.querySelector('.hero'), 'Introduction', text('.hero-desc', document), '', 'main');
  }

  // Rare words count for more, and a title counts for more than the text under it.
  function search(query) {
    const asked = [...new Set(words(query))];
    if (!asked.length) return /\b(hi|hello|hey|who|yourself|shubhankar)\b/i.test(query) ? [{item: index.at(-1), score: 1}] : [];
    const weigh = (item, word) => 10 * item.sectionWords.has(word) + 4 * item.titleWords.has(word) + 2 * item.extraWords.has(word) + item.bodyWords.has(word);
    const rarity = new Map(asked.map(word => [word, Math.log(1 + index.length / (1 + index.filter(item => weigh(item, word)).length))]));
    const total = asked.reduce((sum, word) => sum + rarity.get(word), 0);
    return index.map(item => {
      const found = asked.filter(word => weigh(item, word));
      const covered = found.reduce((sum, word) => sum + rarity.get(word), 0) / total;
      // One shared word out of several is a coincidence, not an answer.
      if (covered < .5) return {item, score: 0};
      // "Tune Crafter" names the project itself before a thesis with those words in a longer title.
      const named = found.filter(word => item.titleWords.has(word)).length / item.titleWords.size;
      return {item, score: (1 + named) * found.reduce((sum, word) => sum + weigh(item, word) * rarity.get(word), 0)};
    }).filter(({score}) => score > 0).sort((a, b) => b.score - a.score);
  }

  function excerpt(value) {
    if (value.length <= 320) return value;
    const cut = value.slice(0, 320), end = cut.search(/[.?!](?=\s[^.?!]*$)/);
    return end > 0 ? cut.slice(0, end + 1) : cut.slice(0, cut.lastIndexOf(' ')) + '…';
  }
  function message(value, mine) {
    const el = node('div', 'chat-message' + (mine ? ' chat-message--user' : ''), value);
    thread.append(el);
    return el;
  }
  function answer(query) {
    if (!index) buildIndex();
    const [best, second] = search(query);
    const contacts = [...document.querySelectorAll('.contact-links a')].map(a => link(a.textContent.trim(), a.getAttribute('href')));
    if (!best) {
      message('I can’t find that on this site. Try a project name, or write to Shubhankar.').append(node('br'), contacts.find(a => a.protocol === 'mailto:'));
      return;
    }
    const {item} = best, links = [];
    if (item.section === 'contact') links.push(...contacts);
    else links.push(link('Open ' + item.title + ' →', address(item)));
    if (item.section === 'code' || item.section === 'publications') {
      for (const a of [item.root, ...item.root.querySelectorAll('a')].filter(el => el.matches('a[href]')))
        links.push(link(a.hostname === 'github.com' ? 'GitHub ↗' : a.textContent.trim(), a.getAttribute('href')));
    }
    const el = message('');
    el.append(node('strong', '', item.title), node('p', '', excerpt(item.body)));
    for (const a of links) el.append(a, ' ');
    if (second && second.score >= best.score * .6 && second.item.title !== item.title) {
      const also = node('p', '', 'Also: ');
      also.append(link(second.item.title, address(second.item)));
      el.append(also);
    }
  }
  function ask(value) {
    const query = value.trim();
    if (!query) return;
    starters.remove();
    const question = message(query, true);
    input.value = '';
    answer(query);
    // Start at the question, so a long answer is read from its first line.
    thread.scrollTop = question.offsetTop - thread.offsetTop - 14;
  }

  function open(source) {
    opener = source;
    if (!dialog.open) dialog.show();
    input.focus();
  }
  function close() {
    dialog.close();
    // Turning a page replaces the opener, so fall back to the new page's heading.
    (opener.isConnected ? opener : document.querySelector('.deck-heading h1')).focus({preventScroll: true});
  }

  function setup() {
    dialog = node('dialog', 'chat-window');
    dialog.setAttribute('aria-label', 'Chat about this portfolio');
    const head = node('div', 'chat-window__head'), shut = node('button', 'chat-window__close', '×');
    shut.type = 'button';
    shut.setAttribute('aria-label', 'Close chat');
    shut.onclick = close;
    head.append(document.querySelector('.chat-face').cloneNode(true), 'Ask about the work', shut);

    thread = node('div', 'chat-thread');
    thread.setAttribute('aria-live', 'polite');
    message('Hi. Ask me about a project, a job or a paper. My answers come from this site.');
    starters = node('div', 'chat-starters');
    for (const question of ['What is Tune Crafter?', 'What was built at Samsung?', 'How do I get in touch?']) {
      const button = node('button', '', question);
      button.type = 'button';
      button.onclick = () => { ask(question); input.focus(); };
      starters.append(button);
    }
    thread.append(starters);
    thread.addEventListener('click', event => {
      if (event.target.closest('a') && matchMedia('(max-width:600px)').matches) dialog.close();
    });

    const form = node('form', 'chat-window__form');
    input = node('input');
    input.placeholder = 'Ask a question';
    input.setAttribute('aria-label', 'Ask a question');
    form.append(input, node('button', '', 'Send'));
    form.onsubmit = event => { event.preventDefault(); ask(input.value); };

    const foot = node('div', 'chat-window__footer', 'Want to talk out loud? ');
    foot.append(link('Go to the voice page →', 'talk.html'));
    dialog.append(head, thread, form, foot);
    // The Square view turns pages on arrows and leaves a project on Escape; keys typed here are not for it.
    dialog.addEventListener('keydown', event => {
      event.stopPropagation();
      if (event.key === 'Escape') { event.preventDefault(); close(); }
    });
    document.body.append(dialog);

    document.addEventListener('click', event => {
      const source = event.target.closest('[data-chat]');
      if (!source || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      open(source);
    });
    // The Labs pages have no chat of their own, so their button comes here.
    if (new URLSearchParams(location.search).has('chat')) open(document.querySelector('.chat-open'));
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', setup);
  else setup();
})();
