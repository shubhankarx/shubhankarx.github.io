// The public assistant falls back to the page’s search index when offline.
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
  // Comic faces are drawn for this site; the glossy ones are Microsoft's, see faces/license.txt.
  const faces = ['Robot', 'Fox', 'Panda', 'Cat', 'Monkey', 'Alien', 'Rabbit', 'Tiger', 'Pip', 'Dot', 'Biscuit', 'Inky', 'Simple'];
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  let index, dialog, input, thread, starters, opener, face, faceButton, picker;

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
  const picture = name => `/faces/${name.toLowerCase()}.svg`;
  function move(selector, frames, duration, iterations) {
    if (!still.matches) faceButton?.querySelector(selector)?.animate(frames, {duration, iterations});
  }
  function pick(opened) {
    picker.hidden = !opened;
    faceButton.setAttribute('aria-expanded', opened);
    faceButton.focus();
  }
  function wear(name) {
    face = name;
    const shown = document.querySelector('.chat-open .chat-face');
    shown.src = picture(name);
    faceButton.replaceChildren(shown.cloneNode());
    for (const button of picker.children) button.setAttribute('aria-pressed', button.title === name);
  }
  // Drawn into the page instead of shown as an image, so the eyes and mouth can move.
  async function wake() {
    const name = face;
    try {
      const reply = await fetch(picture(name)), drawing = await reply.text();
      if (reply.ok && name === face) faceButton.innerHTML = drawing;
    } catch {}
  }
  function message(value, mine) {
    if (!mine) move('.face-mouth', [{transform: 'none'}, {transform: 'scaleY(1.35)'}, {transform: 'none'}], 220, 5);
    const el = node('div', 'chat-message' + (mine ? ' chat-message--user' : ''), value);
    thread.append(el);
    return el;
  }
  // An opt-in reader of public project descriptions. Questions stay in this tab.
  const preview = new URLSearchParams(location.search).get('chat') === 'preview';
  let projects, previous;
  function projectAnswer(query) {
    const decline = () => {
      previous = null;
      message('I can only answer from the published project descriptions. Try “How did Tune Crafter work?” or “Compare NaviBand and Tune Crafter”.');
    };
    if (query.length > 240 || /[<>{}\x00-\x1f]|https?:|@/i.test(query)) return decline();
    if (!projects) {
      projects = [...document.querySelectorAll('.projects-grid > article')].map(root => {
        const title = text('.project-title', root);
        const paragraphs = [...root.querySelectorAll('.project-desc')].map(p => p.textContent.trim()).filter(Boolean);
        const org = text('.project-org', root);
        const project = root.querySelector('.source-note')?.dataset.project;
        const labels = new Set(words(title + ' ' + org));
        const body = new Set(words(paragraphs.join(' ')));
        const terms = new Set(words([title, org, ...paragraphs, text('.tag,.study-question', root)].join(' ')));
        return {title, paragraphs, org, project, labels, terms, body};
      }).filter(p => p.title && p.paragraphs.length && p.project);
    }
    const normalized = query.toLowerCase().replace(/[’']s\b/g, '').replace(/\btunecrafter\b/g, 'tune crafter')
      .replace(/\b(navi band)\b/g, 'naviband').replace(/\b(music|musical)\b/g, 'musician')
      .replace(/\bgraphics processors?\b/g, 'gpu').replace(/\b(android apps?|mobile apps?)\b/g, 'android');
    const detail = /\b(results?|findings?|outcomes?|learn|learned|found|find|impact|feedback|users|participants|interviewed|tested)\b/.test(normalized);
    const org = /\b(where|organization|company|lab)\b/.test(normalized);
    const match = phrase => {
      const subject = phrase.replace(/\b(projects?|use[ds]?|using|build|create[ds]?|developed|explain|describe|involve[ds]?|research|result[s]?|findings?|outcomes?|learned|learn|found|find|impact|feedback|participants|interviewed|tested|users|achieve[ds]?|organization|company|lab|details?|happened|related|doing|help|give|example|involving)\b/g, ' ');
      const terms = [...new Set(words(subject))];
      if (!terms.length) {
        const followUp = detail || org || /\b(more|details|that project|about it|how did it work)\b/.test(phrase);
        return followUp ? previous : null;
      }
      // Every substantive word must be supported by the same public project.
      const hits = projects.filter(p => terms.every(w => p.terms.has(w))).map(p => ({
        p, score: terms.reduce((n,w) => n + (p.labels.has(w) ? 5 : p.body.has(w) ? 3 : 1), 0)
      })).sort((a,b) => b.score - a.score);
      if (!hits.length || (hits[0].score < 5 && terms.length === 1 && !/^(musician|gesture|braking|metro|cuda|transformer|android|hci|unity|figma|ai|gpu|vr|ux|python|design|trading|visualization|prototype)$/.test(terms[0]))) return null;
      return hits[0].p;
    };
    const parts = normalized.replace(/^compare\s+/, '').replace(/^(?:what the |what is the |the )?difference between\s+/, '')
      .split(/\s+(?:vs\.?|versus|compared (?:with|to)|and)\s+/);
    const items = parts.length === 2 ? parts.map(match) : [match(normalized)];
    if (!items.every(Boolean) || new Set(items).size !== items.length) return decline();
    for (const item of items) {
      const el = message('');
      el.append(node('strong', '', item.title));
      if (org && item.org) el.append(node('p', '', item.org));
      const body = detail || previous === item ? item.paragraphs.slice(1).join(' ') : '';
      el.append(node('p', '', excerpt(body || item.paragraphs[0])), link('Open project →', address(item)));
    }
    previous = items.length === 1 ? items[0] : null;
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
  async function respond(query, send) {
    if (preview) return projectAnswer(query);
    send.disabled = true;
    const pending = message('Checking the portfolio…');
    try {
      const {askPortfolio} = await import('/portfolio-api.js');
      const {reply, links} = await askPortfolio(query);
      pending.textContent = reply;
      if (links.length) pending.append(node('br'), ...links);
      move('.face-mouth', [{transform:'none'}, {transform:'scaleY(1.35)'}, {transform:'none'}], 220, 4);
    } catch {
      pending.textContent = 'AI is unavailable. Showing local portfolio results.';
      answer(query);
    } finally {
      send.disabled = false;
    }
  }
  async function ask(value) {
    const send = input.form.querySelector('button');
    const query = value.trim();
    if (!query || send.disabled) return;
    starters.remove();
    const question = message(query, true);
    input.value = '';
    const reply = respond(query, send);
    thread.scrollTop = thread.scrollHeight;
    const start = thread.scrollTop;
    await reply;
    // Show the answer from the start unless the reader scrolled back while waiting.
    if (thread.scrollTop >= start - 2) thread.scrollTop = question.offsetTop - thread.offsetTop - 14;
  }

  function open(source) {
    opener = source;
    if (!dialog.matches(':popover-open')) dialog.showPopover();
    input.focus();
    wake();
  }
  function close() {
    dialog.hidePopover();
    // Turning a page replaces the opener, so fall back to the new page's heading.
    (opener.isConnected ? opener : document.querySelector('.deck-heading h1')).focus({preventScroll: true});
  }

  function setup() {
    dialog = node('dialog', 'chat-window');
    dialog.popover = 'manual';
    dialog.setAttribute('aria-label', 'Chat about this portfolio');
    const head = node('div', 'chat-window__head'), shut = node('button', 'chat-window__close', '×');
    shut.type = 'button';
    shut.setAttribute('aria-label', 'Close chat');
    shut.onclick = close;
    faceButton = node('button', 'chat-window__face');
    faceButton.type = 'button';
    faceButton.setAttribute('aria-label', 'Choose a face');
    faceButton.setAttribute('aria-expanded', false);
    faceButton.onclick = () => pick(picker.hidden);
    picker = node('div', 'chat-faces');
    picker.hidden = true;
    for (const name of faces) {
      const button = node('button'), image = new Image();
      button.type = 'button';
      button.title = name;
      image.alt = '';
      // Not fetched until the row is opened.
      image.loading = 'lazy';
      image.src = picture(name);
      button.append(image);
      button.onclick = async () => {
        wear(name);
        pick(false);
        try { localStorage.setItem('chat-face', name); } catch {}
        await wake();
        move('svg', [{translate: 0}, {translate: '0 -9px'}, {translate: 0}], 320, 1);
      };
      picker.append(button);
    }
    let saved;
    try { saved = localStorage.getItem('chat-face'); } catch {}
    wear(faces.includes(saved) ? saved : faces[0]);
    dialog.addEventListener('pointermove', event => {
      const box = faceButton.getBoundingClientRect();
      faceButton.style.setProperty('--turn', (event.clientX - box.x - box.width / 2) / 14 + 'deg');
      faceButton.style.setProperty('--nod', (box.y + box.height / 2 - event.clientY) / 22 + 'deg');
    });
    head.append(faceButton, 'Ask about the work', shut, picker);

    thread = node('div', 'chat-thread');
    thread.setAttribute('aria-live', 'polite');
    message(preview ? 'Preview · Ask about a project, compare two, or follow up on the results. Answers come from public project descriptions.' : 'Ask about Shubhankar’s research, education or experience. Cloudflare AI processes your question. Please leave out personal details and check the linked sources.');
    starters = node('div', 'chat-starters');
    for (const question of ['What is Tune Crafter?', 'What was built at Samsung?', preview ? 'Compare NaviBand and Tune Crafter' : 'How do I get in touch?']) {
      const button = node('button', '', question);
      button.type = 'button';
      button.onclick = () => { ask(question); input.focus(); };
      starters.append(button);
    }
    thread.append(starters);
    thread.addEventListener('click', event => {
      if (event.target.closest('a') && matchMedia('(max-width:600px)').matches) dialog.hidePopover();
    });

    const form = node('form', 'chat-window__form');
    input = node('input');
    input.maxLength = preview ? 240 : 320;
    input.autocomplete = 'off';
    input.placeholder = 'Ask a question';
    input.setAttribute('aria-label', 'Ask a question');
    form.append(input, node('button', '', 'Send'));
    form.onsubmit = event => { event.preventDefault(); ask(input.value); };

    const foot = node('div', 'chat-window__footer', preview ? 'Local preview · ' : '15 AI questions daily per browser and IP address. ');
    foot.append(link('Go to the voice page →', 'talk.html'));
    dialog.append(head, thread, form, foot);
    // The Square view turns pages on arrows and leaves a project on Escape; keys typed here are not for it.
    dialog.addEventListener('keydown', event => {
      event.stopPropagation();
      if (event.key !== 'Escape') return;
      event.preventDefault();
      if (picker.hidden) close();
      else pick(false);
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
