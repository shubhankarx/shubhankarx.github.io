import { languageMarks } from './skill-marks.js';
import { lines } from './coverflow.js?v=mosaic-1';
import { tr } from './square-text.js';
import { songPlayer } from './song-player.js';

const one = (selector, root = document) => root.querySelector(selector);
const all = (selector, root = document) => [...root.querySelectorAll(selector)];
const label = (root, selector) => one(selector, root)?.textContent.trim() || '';
function node(tag, cls, text) {
  const el = document.createElement(tag);
  if (cls) el.className = cls;
  if (text) el.textContent = text;
  return el;
}
function image(src, alt = '') {
  const img = new Image();
  img.alt = alt;
  img.loading = 'lazy';
  img.decoding = 'async';
  img.src = src;
  return img;
}
// Native lazy loading can fetch several whole carousels on a phone. Only queue nearby previews.
const previewLoader = new IntersectionObserver(entries => {
  for (const {target, isIntersecting} of entries) {
    if (!isIntersecting) continue;
    target.src = target.dataset.preview;
    previewLoader.unobserve(target);
  }
}, {rootMargin:'240px'});
function link(text, href) {
  const a = node('a', '', text);
  a.href = href;
  a.target = '_blank';
  a.rel = 'noopener';
  return a;
}
function control(name, symbol, action) {
  const button = node('button', 'mo-control', symbol);
  button.type = 'button';
  button.setAttribute('aria-label', name);
  button.onclick = action;
  return button;
}

const main = node('main', 'mosaic');
main.id = 'mosaic';
main.tabIndex = -1;
const heading = node('header', 'mo-top');
const picker = node('select');
picker.setAttribute('aria-label', 'Jump to a section');
picker.add(new Option(tr('Sections'), ''));
picker.onchange = () => {
  const section = document.getElementById(picker.value);
  if (section && !showInDeck(section)) {
    section.scrollIntoView();
    one('h2', section).focus({preventScroll:true});
  }
  picker.selectedIndex = 0;
};
const contact = node('button', 'mo-contact', tr('Contact'));
const form = {title:tr('Contact'), source:one('#contact')};
contact.onclick = () => openItem([form], 0, form.title);
const title = node('h1', 'view-title', 'Mosaic');
title.insertAdjacentHTML('beforeend', `<svg viewBox="0 0 48 48" fill="currentColor" aria-hidden="true">
  <path d="M1 1h21v21H1zM26 1h21v9H26zM1 38h21v9H1zM26 26h21v21H26z"/>
  <path fill="var(--saffron)" d="M26 13h21v9H26zM1 26h21v9H1z"/>
</svg>`);
const actions = node('div', 'mo-actions');
actions.append(picker, contact);
heading.append(title, actions);
main.append(heading);

// The original nodes keep the project notes, media controls and unsent contact draft intact.
const reader = node('dialog', 'mo-reader');
const tools = node('div', 'mo-tools');
const position = node('span');
position.setAttribute('aria-live', 'polite');
const panel = node('div', 'mo-panel');
const prev = control('Previous item','‹', () => step(-1));
const next = control('Next item','›', () => step(1));
const close = control('Close','×', () => reader.close());
close.autofocus = true;
tools.append(position, prev, next, close);
reader.append(tools, panel);
let current;
function reset() {
  all('video,audio', panel).forEach(media => media.pause());
  if (current?.marker) current.marker.replaceWith(current.item.source);
  panel.replaceChildren();
  current = null;
}
function openItem(items, i, section) {
  reset();
  const item = items[i];
  current = {items, i, section, item};
  if (item.source) {
    current.marker = document.createComment('mosaic');
    item.source.replaceWith(current.marker);
    panel.append(item.source);
  } else {
    item.render(panel);
  }
  reader.setAttribute('aria-label', item.title);
  const single = items.length === 1;
  prev.hidden = next.hidden = single;
  position.textContent = single ? section : section + '   ' + (i+1) + ' / ' + items.length;
  if (!reader.open) reader.showModal();
  panel.scrollTop = 0;
}
function step(dir) {
  const {items, i, section} = current;
  // Arrow navigation can remove a focused cover control along with its article.
  if (panel.contains(document.activeElement)) (dir > 0 ? next : prev).focus({preventScroll:true});
  openItem(items, (i + dir + items.length) % items.length, section);
}
reader.onclose = reset;
reader.onclick = e => { if (e.target === reader) reader.close(); };
reader.onkeydown = e => {
  if (e.target.closest('input,textarea,select,video,audio') || e.altKey || e.metaKey) return;
  if (current.items.length > 1 && ['ArrowLeft','ArrowRight'].includes(e.key)) {
    e.preventDefault();
    step(e.key === 'ArrowRight' ? 1 : -1);
  }
};

// What each row holds, for the up-down decks.
const shelves = new Map();
function row(id, title, items, extra) {
  const section = node('section', 'mo-row mo-' + id);
  section.id = 'mosaic-' + id;
  const titleBar = node('div', 'mo-title');
  const name = node('h2', '', title);
  name.id = section.id + '-heading';
  name.tabIndex = -1;
  section.setAttribute('aria-labelledby', name.id);
  const list = node('div', 'mo-list');
  const move = dir => list.scrollBy({left:dir * (list.clientWidth - list.firstChild.offsetWidth * .45)});
  const back = control('Scroll ' + title + ' left', '‹', () => move(-1));
  const forward = control('Scroll ' + title + ' right', '›', () => move(1));
  titleBar.append(name, node('span','mo-count',String(items.length).padStart(2,'0')));
  if (extra) titleBar.append(extra);
  titleBar.append(back,forward);
  for (const [i,item] of items.entries()) {
    const tile = node('button', 'mo-tile');
    const art = node('span', 'mo-art ' + (item.style || ''));
    if (item.src) {
      const preview = new Image();
      preview.alt = '';
      preview.decoding = 'async';
      preview.dataset.preview = item.src;
      if (item.position) preview.style.objectPosition = item.position;
      art.append(preview);
      previewLoader.observe(preview);
      item.preview = preview;
    }
    if (item.art) art.append(item.art);
    tile.append(art,node('strong','',item.title));
    if (item.caption) tile.append(node('span','mo-caption',item.caption));
    tile.setAttribute('aria-haspopup','dialog');
    tile.onclick = () => {
      const visible = item.visibleItems || items;
      openItem(visible, visible.indexOf(item), title);
    };
    item.tile = tile;
    list.append(tile);
  }
  const sync = () => {
    const end = list.scrollWidth - list.clientWidth;
    back.hidden = forward.hidden = end < 2;
    back.disabled = list.scrollLeft < 2;
    forward.disabled = list.scrollLeft >= end - 2;
  };
  list.addEventListener('scroll', sync, {passive:true});
  new ResizeObserver(sync).observe(list);
  list.onkeydown = e => {
    if (!['ArrowLeft','ArrowRight'].includes(e.key)) return;
    e.preventDefault();
    const adjacent = e.key === 'ArrowLeft' ? e.target.previousElementSibling : e.target.nextElementSibling;
    adjacent?.focus();
  };
  section.append(titleBar, list);
  main.append(section);
  shelves.set(section,items);
  return section;
}

// The course and paper readers stay on this page and only load on demand.
function pageItem(title, src, url) {
  return {title,src,render(container) {
    const frame = node('iframe', 'mo-page');
    frame.title = title;
    frame.src = url;
    frame.onload = () => {
      const doc = frame.contentDocument;
      if (!doc) return;
      const style = node('style');
      style.textContent = '.nav,.flock-dock,#flock-sky,.social-links,.paper-page>header,.deck-status,.dock,.lang-offer{display:none!important}.deck-page{padding-left:clamp(18px,5vw,90px)!important}' +
        '.deck-layout,.classic-deck{grid-template: minmax(0,1fr) / minmax(0,1fr)!important}' +
        '.deck-flow{height:100%;overflow-y:auto;columns:auto!important;transform:none!important}.course-body{padding-top:16px!important}';
      doc.addEventListener('keydown', e => { if (e.key === 'Escape' && !e.defaultPrevented) reader.close(); });
      doc.head.append(style);
    };
    container.append(frame);
  }};
}
const sheetRows = JSON.parse(one('#lab-sheet-rows').textContent);
const studyCaptions = JSON.parse(one('#mosaic-previews')?.textContent || '{}');
function projectCover(key, fallback) {
  return studyCaptions[key] ? {cover:'/images/mosaic/' + key + '.svg', study:studyCaptions[key]} : {cover:fallback};
}
function projectFigure(key, sheet = 'figures') {
  const row = sheetRows.indexOf(key);
  if (row < 0) return {};
  return {
    src:'/images/lab-' + sheet + '.png',
    position:'50% ' + (100 * row / (sheetRows.length - 1)) + '%',
    style:sheet === 'figures' ? 'mo-figure' : 'mo-diagram'
  };
}
const groups = {hci:[], ml:[], parallel:[], maths:[], business:[]};
for (const [i,group] of ['parallel','ml','maths'].entries()) {
  const rail = one('#rail-' + i).closest('.project-rail');
  for (const card of all('a.shelf-card', rail)) {
    const original = one('.poster-face img:not(.lab-cover)',card)?.src;
    groups[group].push({
      ...pageItem(label(card,'strong'),original,card.href), ...projectFigure(card.dataset.motion),
      ...projectCover(card.dataset.motion,one('.poster-face',card).dataset.labCover),
      date:card.dataset.when, org:label(card,'small')
    });
  }
}
const covers = {
  tune:'gallery/tune-crafter-01', rangoli:'case/rg-hand', naviband:'case/nb-arrow',
  design:'gallery/rounded-tool-02', codesign:'case/pd-challenge', flora:'gallery/intelligent-flora-02',
  bmw:'bmw-braking', cockpit:'lab-cover-cockpit', dream:'lab-cover-dream',
  mining:'lab-cover-mining', mirrorpt:'/videos/mirror-study', nomads:'/videos/nomads-places'
};
const subjects = {0:'parallel', 1:'ml', samsung:'hci', dream:'ml', mining:'ml', gpu:'parallel', gamma:'maths'};
const first = ['tune','rangoli','naviband','cityevents','mirrorpt'];
for (const source of all('.projects-grid > .project-card')) {
  const key = one('.source-note',source).dataset.project;
  const group = subjects[key] || subjects[source.dataset.shelf] || source.dataset.shelf;
  const cover = covers[key];
  const src = cover ? (cover.startsWith('/') ? cover : '/images/' + cover) + '.jpg' : one('img',source)?.src;
  const rank = first.includes(key) ? first.indexOf(key) : first.length;
  // The GPU coursework shows memory use. The separate implementation card shows the kernel diagram.
  const preview = key === 'gpu' ? projectFigure(key,'diagrams') : {src};
  if (['cockpit','mining','detector','gamma'].includes(key)) preview.style = 'mo-plot';
  groups[group].push({
    title:label(source,'.project-title'),source,rank,...preview,
    date:label(source,'.project-year'), org:label(source,'.project-org'),
    ...projectCover(key === 'gpu' ? 'kernels' : key,src)
  });
}
groups.hci.sort((a,b) => a.rank-b.rank);
row('hci','HCI',groups.hci);
row('ml',label(document,'#rail-1'),groups.ml);
row('parallel',label(document,'#rail-0'),groups.parallel);
row('maths',document.documentElement.lang === 'en' ? 'Maths' : label(document,'#rail-2'),groups.maths);
row('business',label(document,'#business-heading'),groups.business);

const portrait = '/images/shubhankar-profile.jpg';
const aboutRoles = one('.about-roles');
row('me',tr('Me'),[
  {title:label(document,'.nav-logo span'),src:portrait,caption:label(document,'.hero-label'),render(container) {
    const intro = node('article','mo-bio');
    intro.append(image(portrait,'Shubhankar'),node('h2','',label(document,'.hero-label')),
      one('.hero-desc').cloneNode(true),aboutRoles,
      ...all('.hero-ctas a[href$=".pdf"]').map(a => a.cloneNode(true)));
    container.append(intro);
  }},
  {title:tr('Highlights'),src:'/images/gallery/graduation-01.jpg',source:one('.highlights-list')},
  pageItem(tr('Research questions'),'/images/gallery/xlab-01.jpg','?view=classic#questions'),
  pageItem(tr('Code & demos'),'/images/course-flock.jpg','?view=classic#code')
]);
const education = all('#education .timeline-item');
const jobs = all('#cv .timeline-item');
// Both affiliations share the bachelor’s entry. Keep Florida’s campus photos first on its own tile.
const florida = education[2].cloneNode(true);
for (const item of all('.iiitd-graduation',florida)) item.remove();
const organizations = [
  ['Samsung','samsung',jobs[2]], ['Inria','inria',jobs[1]], ['Mines Paris – PSL','mines-paris-psl',education[0]],
  ['smartTrade','smarttrade-mark',jobs[0]], ['Paris-Saclay','saclay-mark',education[1]],
  ['UPM Madrid','upm-mark',education[1]], ['IIIT-Delhi','delhi-mark',education[2]], ['University of Florida','florida-mark',florida]
].map(([title,file,source],i) => ({title,source,src:'/images/'+file+'.png',style:'mo-logo'+(i>5?' mo-blue':'')}));
row('places',tr('Affiliations'),organizations);

function player(id, title) {
  const frame = node('iframe','mo-player');
  frame.title = title;
  frame.allow = 'autoplay; fullscreen; encrypted-media; picture-in-picture';
  frame.src = 'https://www.youtube-nocookie.com/embed/' + id + '?autoplay=1';
  return frame;
}
const videoPosters = ['images/gallery/tune-crafter-02.jpg','images/gallery/city-events-01.jpg','images/dream-escape.jpg',
  'videos/tune-crafter-table.jpg','videos/mirror-pt.jpg','images/case/nb-arrow.jpg'];
row('videos',label(document,'#live-videos h2'),all('#live-videos .live-row figure').map((figure,i) => {
  const title = label(figure,'strong');
  const video = one('video',figure);
  const youtube = one('.live-play',figure);
  return {title,src:'/'+videoPosters[i],render(container) {
    const media = video ? video.cloneNode(true) : player(youtube.dataset.youtube,title);
    container.append(media,node('h2','',title),node('p','',label(figure,'figcaption span')));
    if (youtube) container.append(link('Watch on YouTube ↗',youtube.href));
    else media.play().catch(() => {});
  }};
}));
const papers = all('.pub-top a');
row('papers',tr('Publications'),all('#publications .pub-item').map((paper,i) => {
  const a = one('.project-link',paper);
  const title = papers.find(el => el.href === a.href)?.textContent || label(paper,'h3');
  const item = pageItem(title,null,a.href);
  item.caption = label(paper,'.pub-year') + ' · ' + label(paper,'.pub-venue');
  const logo = {smarttrade:3,tune:1,fusion:4,braking:7}[new URL(a.href).searchParams.get('id')];
  if (logo != null) {
    item.src = organizations[logo].src;
    item.style = organizations[logo].style;
  } else {
    item.art = node('span','mo-glyph',['⌕','¶','⇄'][i]);
    item.art.setAttribute('aria-hidden','true');
  }
  return item;
}));

const portraits = {
  'jon-snow': ["Kit Harington","Hilary, cropped by RanZag","https://commons.wikimedia.org/wiki/File:Kit_Harington_Comic-Con_2011.jpg","by/2.0"],
  'westworld': ["Evan Rachel Wood","David Shankbone","https://commons.wikimedia.org/wiki/File:Evan_Rachel_Wood_at_the_Tribeca_Film_Festival.jpg","by/3.0"],
  'youve-got-mail': ["Meg Ryan","David Shankbone","https://commons.wikimedia.org/wiki/File:Meg_Ryan_2_Met_Opera_2010_Shankbone.jpg","by/3.0"],
  'fault-in-our-stars': ["Shailene Woodley","Georges Biard","https://commons.wikimedia.org/wiki/File:Shailene_Woodley_2014.jpg","by-sa/3.0"],
  'hank-moody': ["David Duchovny","Colleen Sturtevant / WikiPortraits","https://commons.wikimedia.org/wiki/File:David_Duchovny_at_the_Sundance_Film_Festival.jpg","by/4.0"],
  'harry-sally': ["Billy Crystal","Gage Skidmore","https://commons.wikimedia.org/wiki/File:Billy_Crystal_by_Gage_Skidmore.jpg","by-sa/3.0"],
  'watts': ["Alan Watts","University of Vermont Alumni Magazine","https://commons.wikimedia.org/wiki/File:Alan_Watts_UVM_15_June_1958.jpg",null],
  'forgiveness': ["The Return of the Prodigal Son","Rembrandt, The Return of the Prodigal Son","https://commons.wikimedia.org/wiki/File:Rembrandt_Harmensz_van_Rijn_-_Return_of_the_Prodigal_Son_-_Google_Art_Project.jpg",null],
  'invictus': ["William Ernest Henley","Unknown artist","https://commons.wikimedia.org/wiki/File:Portrait_of_William_Ernest_Henley.jpg",null],
  'ram-dass': ["Ram Dass","Joan Halifax","https://commons.wikimedia.org/wiki/File:Ram_Dass.jpg","by/2.0"],
  'frankl': ["Viktor Frankl","Prof. Dr. Franz Vesely","https://commons.wikimedia.org/wiki/File:Viktor_Frankl2.jpg","by-sa/3.0/de"],
  'einstein': ["Albert Einstein","Oren Jack Turner","https://commons.wikimedia.org/wiki/File:Albert_Einstein_Head_cleaned.jpg",null],
  'patanjali': ["Patanjali","User:Alokprasad","https://commons.wikimedia.org/wiki/File:Patanjali_Statue.jpg","by-sa/3.0"],
  'gurdjieff': ["G. I. Gurdjieff","Janet Flanner-Solita Solano papers.","https://commons.wikimedia.org/wiki/File:Georges_Gurdjieff.JPG",null],
  'see-as-we-are': ["Anaïs Nin","Author unknown","https://commons.wikimedia.org/wiki/File:Anaisnin.jpg",null],
  'lao-tzu': ["Lao-Tzu","Zhang Lu","https://commons.wikimedia.org/wiki/File:Zhang_Lu-Laozi_Riding_an_Ox.jpg",null]
};
const posters = {
  'jon-snow': ["Jon Snow in Game of Thrones","HBO","https://en.wikipedia.org/wiki/File:Jon_Snow_Season_8.png","Wikipedia"],
  'westworld': ["Dolores in Westworld","HBO","https://en.wikipedia.org/wiki/File:DoloresAbernathy.png","Wikipedia"],
  'youve-got-mail': ["You've Got Mail poster","Warner Bros.","https://en.wikipedia.org/wiki/File:You%27ve_Got_Mail.jpg","Wikipedia"],
  'fault-in-our-stars': ["The Fault in Our Stars poster","20th Century Fox","https://en.wikipedia.org/wiki/File:The_Fault_in_Our_Stars_(Official_Film_Poster).png","Wikipedia"],
  'hank-moody': ["Californication poster","Showtime","https://www.themoviedb.org/tv/1215-californication","TMDB"],
  'harry-sally': ["When Harry Met Sally... poster","Columbia Pictures","https://en.wikipedia.org/wiki/File:WhenHarryMetSallyPoster.jpg","Wikipedia"]
};
let voicesPicture = 'posters';
try { if (localStorage.getItem('voices-pictures') === 'actors') voicesPicture = 'actors'; } catch {}
const photos = {
  'seed':'1416879595882-3373a0480b5b',
  'two-roads':'1441974231531-c6227db76b6e',
  'limitless':'1464822759023-fed622ff2c3b',
  'the-time':'1501139083538-0139583c060f',
  'aqua':'1518837695005-2083093ee35b',
  'the-vow':'1516589178581-6cd7833ae3b2',
  'om':'1470770841072-f978cf4d019e',
  'poem-1':'1462331940025-496dfbfc7564',
  'poem-2':'1496062031456-07b8f162a322',
  'poems-3-6':'1455390582262-044cdead277a',
  'rad-reckless':'1519608487953-e999c86e7455',
  'hostel-diaries':'1555854877-bab0e564b8d5',
  'thursday-walk':'1515694346937-94d85e41e6f0',
  'dying-man':'1519681393784-d120267933ba'
};
// The shelves show the SVG at rest. Only the open tape runs its animation.
const tapeArt = '/images/mix-tape.svg';
function tapeDrawing(title) {
  const drawing = node('div','mo-tape');
  const frame = node('iframe');
  frame.title = title + ' · Sony Walkman TPS-L2';
  frame.tabIndex = -1;
  frame.src = tapeArt + '#play';
  const controls = node('div','mo-pictures');
  controls.setAttribute('role','group');
  controls.setAttribute('aria-label',tr('Pictures'));
  const views = [['cassette',tr('Cassette')],['player',tr('Walkman')],['loaded',tr('Loaded')]];
  for (const [id,name] of views) {
    const button = node('button','',name);
    button.dataset.view = id;
    button.setAttribute('aria-pressed',String(id === 'loaded'));
    button.onclick = () => show(id);
    controls.append(button);
  }
  const replay = node('button','mo-replay','↻');
  replay.setAttribute('aria-label',tr('Replay'));
  replay.title = tr('Replay');
  replay.onclick = () => show('play');
  controls.append(replay);
  function show(id) {
    for (const button of all('[data-view]',controls)) {
      button.setAttribute('aria-pressed',String(button.dataset.view === (id === 'play' ? 'loaded' : id)));
    }
    // A change of fragment selects an SVG pose without adding a history entry.
    const win = frame.contentWindow;
    if (id === 'play' && win.location.hash === '#play') {
      for (const motion of frame.contentDocument.getAnimations()) motion.currentTime = 0;
    } else win.location.replace(new URL('#' + id,frame.src));
  }
  drawing.append(frame,controls);
  return drawing;
}
function writing(entry, shelf) {
  const key = one('.writing-thumb',entry).src.split('/').pop().split('.')[0];
  const title = label(entry,'h4');
  const portrait = portraits[key];
  const poster = posters[key];
  const suffix = portrait ? '-portrait' : photos[key] ? '-photo' : '';
  const picture = () => '/images/writing/' + key + (shelf === 'voices' && poster && voicesPicture === 'posters' ? '-poster' : suffix) + '.jpg';
  const verse = lines(one('.writing-verse',entry)).split('\n')[0];
  const caption = shelf === 'poems' ? verse : label(entry,'.writing-credit') || label(entry,'.pub-brief');
  const tag = entry.dataset.tag;
  if (shelf === 'books') {
    const src = '/images/writing/' + key + '.jpg';
    const cover = entry.dataset.cover;
    return {title,src,caption,tag,render(container) {
      const article = node('article','mo-text');
      const body = one('.pub-content',entry).cloneNode(true);
      const pic = node('figure');
      pic.append(image(src,''));
      if (cover !== 'plain') pic.append(node('figcaption','',tr('Cover via Open Library')));
      article.append(pic,body);
      container.append(article);
    }};
  }
  return {title,src:key === 'mix-tape' ? tapeArt : picture(),caption,render(container) {
    const article = node('article','mo-text');
    const body = one('.pub-content',entry).cloneNode(true);
    const pic = node('figure');
    const credit = node('figcaption');
    if (shelf === 'voices' && poster && voicesPicture === 'posters') {
      const [film,holder,url,via] = poster;
      credit.append(link(film + ' · ' + holder, url),' · via ' + via);
    } else if (portrait) {
      const [subject,author,url,cc] = portrait;
      credit.append(link(subject + ' · ' + author, url),' · ');
      credit.append(cc ? link('CC ' + cc.replace('/',' ').toUpperCase(), 'https://creativecommons.org/licenses/'+cc+'/') : 'Public domain');
    } else if (photos[key]) {
      credit.append(link('Photo on Unsplash','https://images.unsplash.com/photo-'+photos[key]));
    }
    const cover = key === 'mix-tape' ? tapeDrawing(title) : image(picture(),poster?.[0] || portrait?.[0] || '');
    pic.append(cover,credit);
    for (const details of all('details',body)) details.open = true;
    const tracks = one('.tape-tracks',body);
    if (tracks) {
      const media = node('div');
      pic.prepend(media);
      for (const song of all('[data-video] a',tracks)) {
        song.onclick = e => {
          if (e.metaKey || e.ctrlKey || e.shiftKey) return;
          e.preventDefault();
          cover.hidden = true;
          media.replaceChildren(player(song.closest('li').dataset.video,song.textContent));
          media.scrollIntoView({block:'nearest'});
        };
      }
    }
    article.append(pic,body);
    container.append(article);
    if (entry.dataset.sound) container.prepend(songPlayer(entry.dataset.sound,title));
  }};
}
let booksTag = 'biography';
try { if (['fiction','self','biography','business','philosophy'].includes(localStorage.getItem('books-tag'))) booksTag = localStorage.getItem('books-tag'); } catch {}
for (const [id,title] of [['poems','Poetry'],['voices','Borrowed Voices'],['quotes','Quote Wall'],['books','Books'],['songs','My songs'],['mixtapes','Mixtapes'],['stories','Short stories']]) {
  const shelf = one('#shelf-'+id);
  if (!shelf) continue; // a page cached before this shelf existed
  const rowTitle = document.documentElement.lang === 'en' ? title : label(shelf,'.shelf-title');
  const items = all('.writing-item',shelf).map(entry => writing(entry,id));
  let extra;
  if (id === 'voices') {
    const pictures = node('span','mo-pictures');
    pictures.setAttribute('role','group');
    pictures.setAttribute('aria-label',tr('Pictures'));
    const choice = value => {
      voicesPicture = value;
      try { localStorage.setItem('voices-pictures', value); } catch {}
      for (const item of items) {
        const key = item.src.split('/').pop().replace(/-(poster|portrait)\.jpg$/,'');
        item.src = '/images/writing/' + key + (value === 'posters' ? '-poster' : '-portrait') + '.jpg';
        item.preview.dataset.preview = item.preview.src = item.src;
      }
      for (const button of all('button',pictures)) button.setAttribute('aria-pressed',String(button.dataset.picture === value));
      if (current?.items === items) openItem(items,current.i,current.section);
    };
    for (const [value,name] of [['posters',tr('Film posters')],['actors',tr('Actors')]]) {
      const button = node('button','',name);
      button.type = 'button';
      button.dataset.picture = value;
      button.setAttribute('aria-pressed',String(voicesPicture === value));
      button.onclick = () => choice(value);
      pictures.append(button);
    }
    extra = pictures;
  }
  if (id === 'songs') extra = link('SoundCloud ↗','https://soundcloud.com/coolestmax');
  if (id === 'books') {
    const kinds = node('span','mo-pictures');
    kinds.setAttribute('role','group');
    kinds.setAttribute('aria-label',tr('Kinds'));
    const choice = value => {
      booksTag = value;
      try { localStorage.setItem('books-tag', value); } catch {}
      const visible = items.filter(item => item.tag === value);
      for (const item of items) {
        item.tile.hidden = item.tag !== value;
        item.visibleItems = visible;
      }
      const section = one('#mosaic-books');
      one('.mo-count',section).textContent = String(visible.length).padStart(2,'0');
      one('.mo-list',section).scrollTo({left:0,behavior:'smooth'});
      for (const button of all('button',kinds)) button.setAttribute('aria-pressed',String(button.dataset.kind === value));
      const pressed = one('button[aria-pressed="true"]',kinds);
      if (pressed) {
        const left = pressed.getBoundingClientRect().left - kinds.getBoundingClientRect().left + kinds.scrollLeft;
        const right = left + pressed.getBoundingClientRect().width;
        const next = left < kinds.scrollLeft ? left : right > kinds.scrollLeft + kinds.clientWidth ? right - kinds.clientWidth : kinds.scrollLeft;
        kinds.scrollTo({left: next, behavior: 'smooth'});
      }
      if (current?.section === rowTitle) {
        const index = visible.indexOf(current.item);
        if (index < 0) reader.close();
        else openItem(visible,index,rowTitle);
      }
    };
    for (const [value,name] of [['biography',tr('Biographies')],['business',tr('Business and entrepreneurship')],['philosophy',tr('Philosophy')],['self',tr('Self improvement')],['fiction',tr('Fiction')]]) {
      const button = node('button','',name);
      button.type = 'button';
      button.dataset.kind = value;
      button.setAttribute('aria-pressed',String(booksTag === value));
      button.onclick = () => choice(value);
      kinds.append(button);
    }
    extra = kinds;
    setTimeout(() => choice(booksTag));
  }
  row(id,rowTitle,items,extra);
}

const schools = [
  {src:'/images/gallery/mines-mila-01.jpg'},
  {src:'/images/gallery/graduation-01.jpg'},
  {src:one('.iiitd-graduation img',education[2]).src,style:'mo-portrait'}
];
const countries = [['🇫🇷','France'],['🇪🇸 🇫🇷','Spain and France'],['🇮🇳 🇺🇸','India and United States']];
function flags([symbol,name]) {
  const flag = node('span','mo-flag',symbol);
  flag.setAttribute('role','img');
  flag.setAttribute('aria-label',name);
  return flag;
}
row('education',tr('Education'),education.map((source,i) => ({
  title:label(source,'.timeline-org').split(' — ')[0], caption:label(source,'.timeline-role'),
  ...schools[i],art:flags(countries[i]),source
})));
const work = jobs.map((source,i) => ({
  ...organizations[[3,1,0][i]],title:label(source,'.timeline-role'),caption:label(source,'.timeline-org'),
  art:flags(i === 2 ? ['🇮🇳','India'] : countries[0])
}));
work.push({
  title:'Places I’ve worked and studied',caption:'France, India, Spain and the United States',
  style:'mo-countries',art:flags(['🇫🇷 🇮🇳 🇪🇸 🇺🇸','France, India, Spain and the United States']),source:one('.work-map')
});
row('experience',tr('Experience'),work);
row('skills',label(document,'#skills h2'),all('#skills .skill-group').map(source => {
  const title = label(source,'h3');
  const art = node('span','mo-marks');
  const languages = ['🇬🇧','🇫🇷','🇪🇸'];
  const names = all('.skill-tag',source).flatMap(el => el.textContent === 'C/C++' ? ['C','C++'] : el.textContent.trim());
  for (const [i,name] of names.entries()) {
    const icon = node('span');
    icon.title = name;
    if (languageMarks[name]) {
      icon.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true">'+languageMarks[name]+'</svg>';
    } else icon.append(languages[i] || '');
    icon.append(node('small','',name));
    art.append(icon);
  }
  art.setAttribute('aria-hidden','true');
  return {title,art,render(container) {
    container.append(node('h2','',title),art.cloneNode(true));
    one('.mo-marks',container).removeAttribute('aria-hidden');
  }};
}));

// Every view tells the same story in three parts: what I built, what I love, where I have been.
const parts = [
  ['projects',tr('Projects'),['hci','ml','parallel','maths','business','videos','papers']],
  ['passion',tr('Passion'),['poems','voices','quotes','books','songs','mixtapes','stories']],
  ['experience',tr('Experience'),['me','places','education','experience','skills']]
].map(([id,title,names]) => [id,title,names.filter(name => one('#mosaic-' + name,main))]);
for (const [id,title,names] of parts) {
  const part = node('div','mo-part',title);
  part.id = 'mosaic-part-' + id;
  part.setAttribute('role','heading');
  part.setAttribute('aria-level','2');
  const jump = document.createElement('optgroup');
  jump.label = title;
  const rows = names.map(name => one('#mosaic-' + name,main)).filter(Boolean);
  for (const section of rows) {
    one('h2',section).setAttribute('aria-level','3');
    jump.append(new Option(label(section,'h2'),section.id));
  }
  picker.append(jump);
  main.append(part,...rows);
}

const end = node('footer','mo-end');
const write = contact.cloneNode(true);
write.onclick = contact.onclick;
const top = node('a','','Back to top ↑');
top.href = '#mosaic';
end.append(top,write);
main.append(end);
document.body.append(main,reader);
one('.skip-link').href = '#mosaic';
one('.portfolio-nav [data-view="mosaic"]').setAttribute('aria-current','page');
document.title = 'Mosaic · ' + label(document,'.nav-logo span');
document.documentElement.classList.add('mosaic-active');
document.documentElement.classList.remove('view-pending');
const phoneRoom = navigator.maxTouchPoints > 0 && matchMedia('(max-width: 767px), (max-height: 500px) and (pointer: coarse)').matches;
const showRoom = xrRoom();

// XR is the desk room, live in the page and alone on it: the style sheet puts every row away while it shows.
// A touch phone gets the room's picture, which opens the room full screen.
function xrRoom() {
  const section = node('section','mo-room');
  section.setAttribute('aria-label',tr('My desk room in 3D'));
  const full = node('a','mo-room-open',tr('Full screen') + ' ↗');
  full.href = '/desk.html#xr';
  const stage = node('div','mo-room-stage');
  section.append(stage,full);
  heading.after(section);
  function place() {
    if (phoneRoom) {
      const still = node('a','mo-room-still');
      still.href = full.href;
      still.append(node('span','',tr('Look around the room') + ' ↗'));
      return still;
    }
    const frame = document.createElement('iframe');
    frame.src = '/desk.html';
    frame.title = tr('My desk room in 3D');
    frame.allow = 'xr-spatial-tracking; fullscreen; accelerometer; gyroscope';
    return frame;
  }
  return on => {
    if (!on) stage.replaceChildren();
    else if (!stage.firstChild) stage.append(place());
  };
}

// Small, self-contained views of the shelf, the project deck and the desk room.
const layoutIcons = {
  rows: `<clipPath id="mo-shelf-window"><rect x="8" y="4" width="32" height="13" rx="1.5"/></clipPath>
    <g clip-path="url(#mo-shelf-window)">
      <g class="mo-strip">
        <rect x="1" y="4" width="14" height="13" rx="2" opacity=".55"/>
        <rect x="17" y="4" width="14" height="13" rx="2" fill="var(--saffron)"/>
        <path d="M22 7v7l6-3.5z" fill="var(--fg)"/>
        <rect x="33" y="4" width="14" height="13" rx="2"/>
        <path d="M35 14l3-5 2 3 2-4 3 6z" fill="var(--fg)"/>
        <rect x="49" y="4" width="14" height="13" rx="2" opacity=".55"/>
      </g>
    </g>
    <path d="M8 20h9v8H8zm11 0h10v8H19zm12 0h9v8h-9z" opacity=".55"/>
    <path class="mo-direction" d="M5 7l-3.5 3.5L5 14M43 7l3.5 3.5L43 14"/>`,
  '3d': `<clipPath id="mo-stack-window"><rect x="16" y="6" width="16" height="20" rx="2"/></clipPath>
    <g class="mo-carousel">
      <path d="M8 11l5-2v14l-5-2zM40 11l-5-2v14l5-2z" opacity=".6"/>
      <g clip-path="url(#mo-stack-window)">
        <g class="mo-feed">
          <rect x="16" y="6" width="16" height="20" rx="2" fill="var(--saffron)"/>
          <path d="M22 10v8l6-4zM19 21h10v1.5H19z" fill="var(--fg)"/>
          <rect x="16" y="28" width="16" height="20" rx="2"/>
          <path d="M19 39l3-5 2 3 2-6 3 8zM19 42h8v2h-8z" fill="var(--fg)"/>
        </g>
      </g>
    </g>
    <path class="mo-direction" d="M5 13l-3.5 3L5 19m38-6 3.5 3-3.5 3M21 4l3-2.5L27 4M21 28l3 2.5 3-2.5"/>`,
  xr: `<path class="mo-direction" d="M4 19V3l8 4h24l8-4v16M12 7v10l-8 3M36 7v10l8 3" opacity=".65"/>
    <g class="mo-desk">
      <rect x="17" y="9" width="14" height="8" rx="1.5" fill="var(--saffron)"/>
      <path d="M23 17h2v2h10v2H13v-2h10z"/>
    </g>
    <path class="mo-direction" d="M8 24q16 10 32 0M9 29l-2-5 5-1M39 29l2-5-5-1"/>`
};

const showInDeck = views();
if (location.hash.startsWith('#mosaic-')) {
  const target = document.getElementById(location.hash.slice(1));
  if (target && !showInDeck(target)) target.scrollIntoView();
} else if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
  openMosaic();
}

// A single wall below the existing controls. Its seams widen into the project shelves.
function openMosaic() {
  if (main.dataset.layout==='xr' || scrollY>8) return;
  const names = ['tune-crafter-01','rg-hand','nb-arrow','codesign-workshop',
    'rg-table','lab-cover-ml','lab-cover-time','tune-crafter-02',
    'lab-cover-parallel','lab-cover-solver','lab-cover-gpu','lab-cover-spark'];
  const wall = node('div','mo-wall');
  wall.setAttribute('aria-hidden','true');
  const stop = new AbortController();
  function finish() {
    stop.abort();
    wall.remove();
    main.classList.remove('mo-unfold');
  }
  for (const event of ['pointerdown','wheel','keydown','resize','pagehide','scroll']) {
    window.addEventListener(event,finish,{passive:true,signal:stop.signal});
  }
  const started = performance.now();
  const photos = names.map(name=>{
    const im = new Image();
    im.fetchPriority = 'low';
    im.src = '/home/wall/' + name + '.jpg';
    im.alt = '';
    im.decoding = 'async';
    return im;
  });
  // Never wait to show the actual page on a slow connection.
  Promise.all(photos.map(im=>im.decode())).then(()=>{
    if (stop.signal.aborted || performance.now()-started>210 || scrollY>8) return finish();
    const head = heading.getBoundingClientRect();
    const width = Math.round(head.width);
    const top = Math.round(head.bottom)+14;
    const height = Math.min(innerHeight-top-12,Math.round(width*1.52));
    if (height<180) return finish();
    const deck = main.dataset.layout==='3d';
    const cols = !deck && width/height>1.23 ? 4 : 3;
    const rows = 12/cols;
    const sections = deck
      ? all('.mo-column:not(.is-far)',one('.mo-projects',main)).sort((a,b)=>a.getBoundingClientRect().left-b.getBoundingClientRect().left)
      : all('.mo-row',main);
    const slots = Array.from({length:12},(_,i)=>{
      const row = Math.floor(i/cols), col = i%cols;
      const section = deck ? sections[col] : sections[row];
      const tile = section && all('.mo-art',section)[deck ? row : col];
      return tile?.getBoundingClientRect();
    });
    const x = i=>Math.round(i*width/cols), y = i=>Math.round(i*height/rows);
    const unit = width/(cols*8);
    wall.style.cssText = `left:${head.left}px;top:${top}px;width:${width}px;height:${height}px;--unit:${unit}px`;
    const moves=[];
    photos.forEach((im,i)=>{
      const col=i%cols,row=Math.floor(i/cols);
      const left=x(col),upper=y(row),w=x(col+1)-left,h=y(row+1)-upper;
      const dest=slots[i];
      const dx=(dest?.left??head.left+left)-head.left, dy=(dest?.top??innerHeight)-top;
      const dw=dest?.width||w,dh=dest?.height||h;
      const W=Math.max(w,dw),H=Math.max(h,dh);
      const tile=node('div','mo-piece');
      tile.style.cssText=`width:${W}px;height:${H}px`;
      tile.append(im);
      wall.append(tile);
      // The crop opens with the card. The photo keeps its aspect ratio throughout.
      const pose=(x,y,width,height,radius,opacity,offset)=>({
        transform:`translate(${x+(width-W)/2}px,${y+(height-H)/2}px)`,
        clipPath:`inset(${(H-height)/2}px ${(W-width)/2}px round ${radius}px)`,
        opacity,offset
      });
      const ease = 'cubic-bezier(.5,0,.18,1)';
      const wait = 460, duration = 740;
      moves.push(tile.animate([
        pose(left,upper,w,h,0,1,0),
        pose(left+4,upper+4,w-8,h-8,5,1,.19),
        pose(dx,dy,dw,dh,12,1,.84),
        pose(dx,dy,dw,dh,12,0,1)
      ],{delay:wait,duration,easing:ease,fill:'both'}).finished);
      // Match the first three covers to their real shelf. Other panels turn away as the rows open.
      if (deck || i>2) {
        im.animate([{transform:'scaleX(1)'},{transform:'scaleX(.005)'}],
          {delay:wait+310+col*22,duration:245,easing:'ease-in',fill:'both'});
      }
    });
    document.body.append(wall);
    main.classList.add('mo-unfold');
    Promise.all(moves).then(finish,finish);
  },finish);
}

// All three layouts share the project records and the same reader.
function views() {
  const layouts = node('div','mo-pictures mo-layouts');
  layouts.setAttribute('role','group');
  layouts.setAttribute('aria-label',tr('View'));
  const group = node('select','mo-group');
  group.setAttribute('aria-label',tr('Group projects'));
  group.add(new Option(tr('By subject'),'subject'));
  group.add(new Option(tr('By year'),'year'));
  const options = node('div','mo-options');
  options.append(layouts,group);
  heading.insertBefore(options,actions);
  let layout = 'rows';
  // With three decks on the page, the one nearest the middle of the screen takes the arrow keys.
  const offCentre = el => { const r = el.getBoundingClientRect(); return Math.abs((r.top+r.bottom)/2 - innerHeight/2); };
  const takesKeys = stage => decks.every(d => offCentre(stage) <= offCentre(d.stage));

  // One up-down deck for each part: left and right between its sections, up and down inside one.
  function deck([id,title,names]) {
    const rows = names.map(name => one('#mosaic-' + name,main)).filter(Boolean);
    const browser = node('div','mo-projects');
    const nav = node('div','mo-browse');
    const tabs = node('div','mo-subjects');
    const stage = node('div','mo-stage');
    const space = node('div','mo-space');
    const bar = node('div','mo-status');
    const status = node('span');
    status.setAttribute('aria-live','polite');
    const read = node('button','mo-contact');
    nav.append(control(tr('Previous section'),'←',()=>select(active-1)),tabs,
      control(tr('Next section'),'→',()=>select(active+1)));
    stage.append(space);
    bar.append(node('span','mo-hint','← → ' + tr('Sections') + '　 ↑ ↓ ' + title),status,read);
    browser.append(nav,stage,bar);
    rows[0].before(browser);

    // The projects open on HCI, in the middle of their carousel.
    const order = id === 'projects' ? ['business','parallel','hci','ml','maths','videos','papers'] : names;
    const records = order.flatMap(name => {
      const section = one('#mosaic-' + name,main);
      const subject = label(section,'h2');
      return (shelves.get(section) || []).map(item => ({
        item,subject,row:name,year:(item.date || item.caption || '').match(/(?:19|20)\d{2}/g)?.at(-1) || tr('Undated')
      }));
    });
    const sections = [];
    const positions = new Map();
    let active = 0;
    const focused = () => sections[active];
    const selected = () => focused().items[focused().index];
    const pad = value => String(value).padStart(2,'0');
    function sync(section) {
      const {items,index,cards,up,down} = section;
      positions.set(section.name, index);
      up.disabled = index === 0;
      down.disabled = index === items.length - 1;
      cards.forEach((card,i) => {
        card.tabIndex = section === focused() && i === index ? 0 : -1;
        card.classList.toggle('is-current',i === index);
      });
      if (section === focused()) {
        status.textContent = pad(index+1)+' / '+pad(items.length)+'　'+items[index].title;
        read.textContent = ('cover' in items[index] ? tr('Open project') : tr('Open')) + ' ↗';
      }
    }
    function select(index) {
      active = (index+sections.length)%sections.length;
      const narrow = stage.clientWidth < 680;
      const width = Number.parseFloat(space.style.getPropertyValue('--column'));
      sections.forEach((s,i) => {
        // Wrap the far side of the carousel out of sight, never through the centre.
        let offset = i - active;
        if (Math.abs(offset) > sections.length/2) offset -= Math.sign(offset)*sections.length;
        if (s.offset == null || Math.abs(s.offset-offset)>1) {
          s.column.style.transition = 'none';
          requestAnimationFrame(()=>requestAnimationFrame(()=>s.column.style.transition=''));
        }
        s.offset = offset;
        const x = offset*width*(narrow ? 1.055 : 1.095);
        const z = -width*.58*Math.abs(offset);
        const angle = Math.sign(offset)*27;
        s.column.style.transform = 'translate3d('+x+'px,0,'+z+'px) rotateY('+angle+'deg)';
        s.column.inert = Math.abs(offset)>1 || (narrow && offset!==0);
        s.column.classList.toggle('is-far',Math.abs(offset)>1);
        s.column.classList.toggle('is-front',i===active);
        if (i===active) s.tab.setAttribute('aria-current','true');
        else s.tab.removeAttribute('aria-current');
        sync(s);
      });
      const tab = focused().tab;
      tabs.scrollLeft = tab.offsetLeft-tabs.offsetLeft+(tab.offsetWidth-tabs.clientWidth)/2;
    }
    function measure() {
      if (browser.hidden || !stage.clientWidth) return;
      const w = stage.clientWidth;
      const width = w < 680 ? w*.79 : Math.min(w*.392,655);
      space.style.setProperty('--column',width+'px');
      select(active);
      for (const s of sections) {
        s.starts = s.cards.map(card=>card.offsetTop - s.cards[0].offsetTop);
        s.list.style.paddingBottom = Math.max(6,s.list.clientHeight-s.cards.at(-1).offsetHeight)+'px';
        s.list.scrollTop = s.starts[s.index];
      }
    }
    function pick(s,index) {
      if (s !== focused()) select(sections.indexOf(s));
      s.index = Math.max(0,Math.min(index,s.items.length-1));
      s.list.scrollTop = s.starts[s.index];
      sync(s);
    }
    function openSelected() {
      const s = focused();
      openItem(s.items,s.index,s.name);
    }
    read.onclick = openSelected;
    reader.addEventListener('close', () => {
      if (!browser.hidden && current?.items === focused().items) {
        pick(focused(),current.i);
        focused().cards[current.i].focus({preventScroll:true});
      }
    },true);

    function makeSection(name,entries,index) {
      const column = node('section','mo-column');
      const list = node('div','mo-stack');
      const tab = node('button','',name);
      const top = node('div','mo-title');
      const title = node('h2');
      const go = node('button','',name);
      go.onclick = tab.onclick = () => select(index);
      title.append(go);
      tabs.append(tab);
      const s = {name,column,list,tab,items:entries.map(e=>e.item),index:positions.get(name)||0};
      if (new Set(entries.map(e=>e.row)).size===1) column.classList.add('mo-'+entries[0].row);
      s.up = control((id === 'projects' ? tr('Previous project') : tr('Previous'))+' · '+name,'↑',()=>pick(s,s.index-1));
      s.down = control((id === 'projects' ? tr('Next project') : tr('Next'))+' · '+name,'↓',()=>pick(s,s.index+1));
      top.append(title,node('span','mo-count',pad(entries.length)),s.up,s.down);
      s.cards = entries.map(({item,subject,year},i)=>{
        const card = node('button','mo-tile');
        // Keep the deck's previews independent of the flat rows and the project reader.
        const project = 'cover' in item;
        const style = !project || item.style==='mo-logo' || item.style==='mo-plot' ? item.style : '';
        const frame = node('span','mo-art ' + (item.study ? 'mo-study' : style || ''));
        const picture = project ? item.cover : item.src;
        if (picture) frame.append(image(picture,item.study || ''));
        if (picture && !project && item.position) frame.lastChild.style.objectPosition = item.position;
        if (!project && item.art) frame.append(item.art.cloneNode(true));
        const arrow = node('span','mo-enlarge','↗');
        arrow.setAttribute('aria-hidden','true');
        const name = node('strong','',item.title);
        // A floating control would obscure axis labels on narrow cards.
        (item.study ? name : frame).append(arrow);
        card.append(frame,name);
        if (project) {
          const meta = node('span','mo-meta');
          meta.append(node('span','',group.value==='year'?subject:item.org||subject),node('span','',year));
          card.append(meta);
        } else if (item.caption) card.append(node('span','mo-caption',item.caption));
        card.setAttribute('aria-haspopup','dialog');
        card.onclick = () => { pick(s,i); openSelected(); };
        list.append(card);
        return card;
      });
      list.onscroll = () => {
        if (!s.starts || browser.hidden) return;
        const y = list.scrollTop;
        const index = s.starts.reduce((best,x,i) => Math.abs(x-y)<Math.abs(s.starts[best]-y)?i:best,0);
        if (index !== s.index) {s.index = index; sync(s);}
      };
      column.setAttribute('aria-label',name);
      column.append(top,list);
      space.append(column);
      return s;
    }
    function rebuild(keep) {
      sections.length = 0;
      space.replaceChildren();
      tabs.replaceChildren();
      const field = id === 'projects' ? group.value : 'subject';
      const names = [...new Set(records.map(e=>e[field]))];
      if (field==='year') names.sort((a,b)=>(Number(b)||0)-(Number(a)||0));
      for (const name of names) {
        const entries = records.filter(e=>e[field]===name);
        const s = makeSection(name,entries,sections.length);
        const i = s.items.indexOf(keep);
        if (i>=0) {active=sections.length; s.index=i;}
        sections.push(s);
      }
      measure();
    }
    new ResizeObserver(measure).observe(stage);
    document.fonts.ready.then(measure);

    // Keep normal page scrolling and the other Mosaic shelves' keyboard controls.
    document.addEventListener('keydown', e=>{
      // Wherever the focus was left, the deck nearest the middle of the screen takes the key.
      const mine = takesKeys(stage) && (e.target===document.body || layouts.contains(e.target) || e.target.closest('.mo-projects'));
      if (browser.hidden || !mine || reader.open || e.defaultPrevented || e.altKey || e.metaKey || e.ctrlKey ||
          e.target.closest('input,select,textarea')) return;
      const rect = stage.getBoundingClientRect();
      if (rect.bottom<innerHeight/3 || rect.top>innerHeight*.8) return;
      if (e.key==='ArrowLeft' || e.key==='ArrowRight') select(active+(e.key==='ArrowRight'?1:-1));
      else if (e.key==='ArrowUp' || e.key==='ArrowDown') pick(focused(),focused().index+(e.key==='ArrowDown'?1:-1));
      else if (e.key==='Enter' && e.target===document.body) openSelected();
      else return;
      e.preventDefault();
      focused().cards[focused().index].focus({preventScroll:true});
    });
    let total=0, last=0, lockedUntil=0;
    stage.addEventListener('wheel',e=>{
      const dx = e.shiftKey && !e.deltaX ? e.deltaY : e.deltaX;
      if (e.ctrlKey || !e.shiftKey && Math.abs(dx)<=Math.abs(e.deltaY)) return;
      e.preventDefault();
      const now = performance.now();
      if (now<lockedUntil) return;
      if (now-last>150 || Math.sign(total)!==Math.sign(dx)) total=0;
      last=now;
      total+=dx*(e.deltaMode ? 28 : 1);
      if (Math.abs(total)>28) {
        select(active+Math.sign(total));
        total=0;
        lockedUntil=now+320;
      }
    },{passive:false});
    let drag;
    stage.onpointerdown = e=>{
      if (e.button===0 && e.isPrimary) drag={x:e.clientX,y:e.clientY,id:e.pointerId};
    };
    stage.onpointermove = e=>{
      if (!drag || e.pointerId!==drag.id || drag.captured) return;
      const dx=Math.abs(e.clientX-drag.x), dy=Math.abs(e.clientY-drag.y);
      if (dy>10 && dy>dx) drag=null;
      else if (dx>10 && dx>dy) {stage.setPointerCapture(e.pointerId); drag.captured=true;}
    };
    stage.onpointerup = e=>{
      if (drag?.captured && Math.abs(e.clientX-drag.x)>30) select(active-Math.sign(e.clientX-drag.x));
      drag=null;
    };
    stage.onpointercancel = () => {drag=null;};
    stage.onpointerleave = () => {if (!drag?.captured) drag=null;};
    return {
      stage,
      show(on) {
        browser.hidden = !on;
        for (const row of rows) row.hidden = on;
        if (on && !sections.length) rebuild(id === 'projects' ? groups.hci[0] : null);
        else measure();
      },
      regroup: () => rebuild(selected()),
      reveal(section) {
        if (!rows.includes(section)) return false;
        if (id === 'projects' && group.value !== 'subject') {group.value = 'subject'; rebuild(selected());}
        select(sections.findIndex(s => s.items.includes(shelves.get(section)[0])));
        browser.scrollIntoView({block:'start'});
        focused().tab.focus({preventScroll:true});
        return true;
      }
    };
  }
  const decks = parts.map(deck);
  function setLayout(value) {
    layout = value;
    main.dataset.layout = value;
    group.hidden = value!=='3d';
    showRoom(value==='xr');
    for (const d of decks) d.show(value==='3d');
    for (const b of layouts.children) b.setAttribute('aria-pressed',String(b.dataset.layout===value));
  }
  const choices = [
    ['rows','2D',tr('Swipe left or right along a row.')],
    ['3d','3D',tr('Swipe sideways between sections and up or down within a section.')],
    ['xr','XR',phoneRoom ? tr('Tap the room, then drag to look around.') : tr('Drag to look around the room.')]
  ];
  for (const [value,name,hint] of choices) {
    const b = node('button','',name);
    b.dataset.layout = value;
    b.title = hint;
    b.setAttribute('aria-description',hint);
    b.insertAdjacentHTML('afterbegin',`<svg viewBox="0 0 48 32" fill="currentColor" aria-hidden="true">${layoutIcons[value]}</svg>`);
    b.onclick = () => {
      if (value===layout) {
        const demo = b.getAnimations({subtree:true});
        if (demo.every(motion=>motion.playState==='finished')) {
          for (const motion of demo) motion.play();
        }
        return;
      }
      setLayout(value);
      const url = new URL(location.href);
      url.searchParams.set('layout',value);
      history.replaceState(history.state,'',url);
    };
    layouts.append(b);
  }
  group.onchange = () => decks[0].regroup();
  // Older links name the flat columns view, which 3D replaced.
  const requested = new URLSearchParams(location.search).get('layout')?.replace('columns','3d');
  setLayout(choices.some(([value])=>value===requested)?requested:'rows');
  return section => layout === '3d' && decks.some(d => d.reveal(section));
}
