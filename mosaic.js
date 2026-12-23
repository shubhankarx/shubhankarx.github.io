import { languageMarks } from './skill-marks.js';
import { lines } from './coverflow.js?v=mosaic-1';
import { tr } from './square-text.js';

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
  if (section) {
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

function row(id, title, items, extra) {
  const section = node('section', 'mo-row mo-' + id);
  section.id = 'mosaic-' + id;
  const titleBar = node('div', 'mo-title');
  const name = node('h2', '', title);
  name.id = section.id + '-heading';
  name.tabIndex = -1;
  section.setAttribute('aria-labelledby', name.id);
  picker.add(new Option(title, section.id));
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
      style.textContent = '.nav,.flock-dock,#flock-sky,.social-links,.paper-page>header,.deck-status,.deck-chapters,.lang-offer{display:none!important}' +
        '.deck-layout,.classic-deck{grid-template: minmax(0,1fr) / minmax(0,1fr)!important}' +
        '.deck-flow{height:100%;overflow-y:auto;columns:auto!important;transform:none!important}.course-body{padding-top:16px!important}';
      doc.addEventListener('keydown', e => { if (e.key === 'Escape' && !e.defaultPrevented) reader.close(); });
      doc.head.append(style);
    };
    container.append(frame);
  }};
}
const sheetRows = JSON.parse(one('#lab-sheet-rows').textContent);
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
    groups[group].push({...pageItem(label(card,'strong'),original,card.href), ...projectFigure(card.dataset.motion)});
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
  if (key === 'samsung') preview.style = 'mo-logo';
  if (['cockpit','mining','detector','gamma'].includes(key)) preview.style = 'mo-plot';
  groups[group].push({title:label(source,'.project-title'),source,rank,...preview});
}
row('hci','HCI',groups.hci.sort((a,b) => a.rank-b.rank));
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
const organizations = [
  ['Samsung','samsung',jobs[2]], ['Inria','inria',jobs[1]], ['Mines Paris – PSL','mines-paris-psl',education[0]],
  ['smartTrade','smarttrade-mark',jobs[0]], ['Paris-Saclay','saclay-mark',education[1]],
  ['UPM Madrid','upm-mark',education[1]], ['IIIT-Delhi','delhi-mark',education[2]], ['University of Florida','florida-mark',education[2]]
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
  return {title,src:picture(),caption,render(container) {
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
    pic.append(image(picture(),poster?.[0] || portrait?.[0] || ''),credit);
    for (const details of all('details',body)) details.open = true;
    const tracks = one('.tape-tracks',body);
    if (tracks) {
      const media = node('div');
      pic.prepend(media);
      for (const song of all('[data-video] a',tracks)) {
        song.onclick = e => {
          if (e.metaKey || e.ctrlKey || e.shiftKey) return;
          e.preventDefault();
          one('img',pic).hidden = true;
          media.replaceChildren(player(song.closest('li').dataset.video,song.textContent));
          media.scrollIntoView({block:'nearest'});
        };
      }
    }
    article.append(pic,body);
    container.append(article);
  }};
}
let booksTag = 'biography';
try { if (['fiction','self','biography','business','philosophy'].includes(localStorage.getItem('books-tag'))) booksTag = localStorage.getItem('books-tag'); } catch {}
for (const [id,title] of [['poems','Poetry'],['voices','Borrowed Voices'],['quotes','Quote Wall'],['books','Books'],['mixtapes','Mixtapes'],['stories','Short stories']]) {
  const shelf = one('#shelf-'+id);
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

const schools = ['mines-mila','graduation','delhi'];
const countries = [['🇫🇷','France'],['🇪🇸 🇫🇷','Spain and France'],['🇮🇳 🇺🇸','India and United States']];
function flags([symbol,name]) {
  const flag = node('span','mo-flag',symbol);
  flag.setAttribute('role','img');
  flag.setAttribute('aria-label',name);
  return flag;
}
row('education',tr('Education'),education.map((source,i) => ({
  title:label(source,'.timeline-org').split(' — ')[0], caption:label(source,'.timeline-role'),
  src:'/images/gallery/'+schools[i]+'-01.jpg',art:flags(countries[i]),source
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
if (location.hash.startsWith('#mosaic-')) document.getElementById(location.hash.slice(1))?.scrollIntoView();
