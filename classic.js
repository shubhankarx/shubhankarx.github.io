import { projectScene } from './project-motion.js?v=mosaic-1';
import { languageMarks } from './skill-marks.js';
import { tr } from './square-text.js';
import { isOn as coverFlowOn, entries as writingEntries, toggleButton, buildCoverFlow, MIN_COVERS, lines } from './coverflow.js?v=mosaic-1';

// One reading order for the sidebar, the phone selector and the arrow keys.
const sections = [
  ['', [['main',tr('Introduction')]]],
  [tr('Research'), [['questions',tr('Research questions')],['publications',tr('Publications')]]],
  [tr('Work'), [['highlights',tr('Highlights')],['research',tr('Projects')],['code',tr('Code & demos')]]],
  [tr('Background'), [['education',tr('Education')],['cv',tr('Experience')],['skills',tr('Skills')]]],
  [tr('Interests'), [['writing',tr('Letters for a Start')]]],
  ['', [['contact',tr('Contact')]]]
];
const chapters = sections.flatMap(([,items])=>items);
const shortNames = {
  tune:'Tune Crafter',cockpit:'Cockpit trading',gpu:'GPU transformers',samsung:'Samsung apps',
  nomads:'Digital Nomads',bmw:'Autonomous braking',dream:'Dream Escape',vr:'Virtual reality',
  mining:'Credit-card default',gamma:'Gamma inference',design:'Design & prototyping',naviband:'NaviBand',codesign:'Design workshop',rangoli:'Printed rangoli',
  flora:'Intelligent Flora',emoplay:'EmoPlay',nightscape:'NightScape Analytica',situated:'Situated Interaction',
  cityevents:'City Events',teachme:'TEACHME',aicompass:'AI Compass',eitlife:'Seminar and student life'
};
const cards = new Map(Array.from(document.querySelectorAll('.projects-grid > article'),
  card => [card.querySelector('.source-note').dataset.project,card]));
const all = (selector,root=document) => Array.from(root.querySelectorAll(selector));
const text = (selector,root=document) => root.querySelector(selector)?.textContent.trim() || '';
function node(tag,cls='',value='') {
  const el=document.createElement(tag);
  if(cls) el.className=cls;
  if(value) el.textContent=value;
  return el;
}
function link(label,href) {
  const a=node('a','',label);a.setAttribute('href',href);return a;
}
function route(path) {return '?view=classic#'+path;}
function linksFrom(selector, root=document) {
  const group=node('div','deck-links');
  for(const source of all(selector,root)) {
    const a=link(source.textContent.trim(),source.getAttribute('href'));
    if(source.target) {a.target=source.target;a.rel='noopener';}
    group.append(a);
  }
  return group;
}
// Keep the same controls and unsent draft when switching between chapters.
const contactForm=document.getElementById('contact-form');
const aboutRoles=document.querySelector('.about-roles');

const shell=node('div','classic-deck');
shell.innerHTML='<div class="deck-layout"><nav class="deck-chapters">'+
  `<div class="view-title">Square
    <svg viewBox="0 0 48 48" fill="none" stroke-width="5" aria-hidden="true">
      <path stroke="currentColor" d="M4 4h16v16H4zM28 28h16v16H28z"/>
      <path stroke="var(--saffron)" d="M28 4h16v16H28zM4 28h16v16H4z"/>
    </svg>
  </div>`+
  '<button class="chapter-picker" type="button" aria-expanded="false" aria-controls="chapter-list"></button>'+
  '<div id="chapter-list"></div></nav><main class="deck-page" aria-label="Square portfolio">'+
  '<div class="deck-heading"><a class="deck-back" href="?view=classic#research">← All projects</a><h1 tabindex="-1"></h1><nav class="deck-tabs" aria-label="Project details" hidden></nav></div>'+
  '<div class="deck-window"><div class="deck-flow"></div></div></main></div>'+
  '<div class="deck-status"><span class="deck-counter" aria-live="polite" aria-atomic="true"></span>'+
  '<div class="deck-arrows"><button type="button">← <span></span></button><button type="button"><span></span> →</button></div>'+
  '<progress></progress></div>';
const rail=shell.querySelector('.deck-chapters'), picker=rail.querySelector('.chapter-picker');
const chapterList=rail.querySelector('#chapter-list');
const title=shell.querySelector('h1'), back=shell.querySelector('.deck-back');
const frame=shell.querySelector('.deck-window'), flow=shell.querySelector('.deck-flow');
const counter=shell.querySelector('.deck-counter'), progress=shell.querySelector('progress');
const [previous,next]=shell.querySelectorAll('.deck-arrows button');
const header=document.querySelector('header.nav');
shell.prepend(header);
shell.prepend(document.getElementById('flock-sky'));
const statusBar=shell.querySelector('.deck-status'), languages=document.querySelector('.lang-offer');
if(languages) statusBar.before(languages);
statusBar.append(...document.querySelectorAll('body > .social-links'),document.getElementById('flock-dock'));
previous.querySelector('span').textContent=tr('Previous');
next.querySelector('span').textContent=tr('Next');
previous.setAttribute('aria-label',tr('Previous page'));
next.setAttribute('aria-label',tr('Next page'));
progress.setAttribute('aria-label',tr('Section progress'));
rail.setAttribute('aria-label',tr('Sections'));
picker.textContent=tr('Sections');
for(const [heading,items] of sections) {
  let group=chapterList;
  if(heading) {
    group=node('details','chapter-group');
    group.setAttribute('name','square-sections');
    group.append(node('summary','',heading));
    chapterList.append(group);
  }
  for(const [id,label] of items) group.append(link(label,'#'+id));
}
function closePicker() {
  if(picker.getAttribute('aria-expanded')==='true') picker.setAttribute('aria-expanded','false');
}
picker.onclick=()=>{
  if(picker.getAttribute('aria-expanded')==='true') return closePicker();
  const group=chapterList.querySelector('details[open]');
  if(group) group.open=false;
  picker.setAttribute('aria-expanded','true');
  chapterList.scrollTop=0;
};
chapterList.addEventListener('click',event=>{
  if(event.target.closest('a')) closePicker();
});
function dismissPicker(event) {
  if(!rail.contains(event.target)) closePicker();
}
document.addEventListener('pointerdown',dismissPicker);
document.addEventListener('focusin',dismissPicker);
const skips=document.querySelector('.skip-link');
const identity=node('p','intro-identity',text('.hero-label'));
const aboutLink=link('',route('main/bio'));
aboutLink.className='intro-about';
aboutLink.append(node('span','intro-portrait'),node('em','',tr('From code to poetry')),node('span','about-label',tr('About me')));

// The door: a still of the desk room under the last rail entry. It leads to About me, and from
// About me into the room itself. Without the rail, About me shows a banner (deskEntry) for that.
const touchPhone=navigator.maxTouchPoints>0 && matchMedia('(max-width: 767px), (max-height: 500px) and (pointer: coarse)').matches;
let deskWords=touchPhone?tr('Look around the room'):tr('Open the 3D room');
let doorToDesk=false;
const door=link('',route('main/bio'));
door.className='room-door';
const roomCard=node('span','room-card');
const badge=node('span','room-badge',tr('3D'));
const caption=node('span','room-caption');
const doorTitle=node('strong','',tr('About me')), doorNote=node('small','',tr('Step into my room'));
caption.append(doorTitle,doorNote);
// A paper bird flies out of the room and back in: the picture is a place, not a photograph.
function roomBird() {
  const bird=node('span','room-bird');
  bird.setAttribute('aria-hidden','true');
  bird.innerHTML='<svg viewBox="-5 -7.5 10 15"><path d="M4.2 0Q1.6-1.3-2.8-6.2Q-2.5-2.4-.8-.6L-3.8 0L-.8.6Q-2.5 2.4-2.8 6.2Q1.6 1.3 4.2 0Z"/></svg>';
  return bird;
}
const doorBird=roomBird();
let flightStart=0;
doorBird.addEventListener('animationstart',event=>{if(event.target===doorBird) flightStart=performance.now();});
doorBird.addEventListener('animationiteration',event=>{if(event.target===doorBird) flightStart=performance.now();});
roomCard.append(doorBird,badge,caption);
door.append(roomCard);
chapterList.after(door);
// Where I worked and studied. A tall window has room under the door; elsewhere the marks follow the introduction.
function placeMarks() {
  const marks=document.querySelector('.hero-inner .affiliations').cloneNode(true);
  for(const [name,file,entry,label] of [
    ['Université Paris-Saclay','saclay-mark','2',tr('HCI student')],
    ['Universidad Politécnica de Madrid','upm-mark','2',tr('HCI student')],
    ['IIIT-Delhi','delhi-mark','3',tr('Computer science')]
  ]) {
    const a=link('',route('education/'+entry)), mark=new Image();
    mark.src='/images/'+file+'.png';mark.alt=name;mark.className=file;
    a.append(mark,node('span','',label));
    marks.append(a);
  }
  for(const a of marks.children) a.title=a.querySelector('img').alt+' · '+text('span',a);
  return marks;
}
const railMarks=placeMarks();
railMarks.classList.add('rail-marks');
door.after(railMarks);
function pointDoor(toDesk) {
  doorToDesk=toDesk;
  door.setAttribute('href',toDesk?'/desk.html#xr':route('main/bio'));
  doorTitle.textContent=toDesk?deskWords:tr('About me');
  doorNote.hidden=toDesk;
  door.classList.toggle('to-desk',toDesk);
}
door.onpointermove=event=>{
  if(event.pointerType==='touch') return;
  const bounds=door.getBoundingClientRect();
  const x=(event.clientX-bounds.left)/bounds.width-.5;
  const y=(event.clientY-bounds.top)/bounds.height-.5;
  roomCard.style.setProperty('--yaw',(x*10+2)+'deg');
  roomCard.style.setProperty('--pitch',(-y*8-2)+'deg');
};
door.onpointerleave=()=>{roomCard.style.removeProperty('--yaw');roomCard.style.removeProperty('--pitch');};
// Reaching for the room sends the bird out at once, unless it is already in the air.
door.onpointerenter=()=>{
  if(!doorToDesk||performance.now()-flightStart<7000) return;
  doorBird.style.animation='none';
  doorBird.offsetWidth;
  doorBird.style.animation='';
};

const deskEntry=link('','/desk.html#xr');
deskEntry.className='desk-entry';
const deskAction=node('span','desk-action',deskWords);
deskEntry.append(roomBird(),deskAction);
navigator.xr?.isSessionSupported?.('immersive-vr').then(supported=>{
  if(supported) {
    badge.textContent=tr('XR');
    deskWords=tr('Enter in XR');
    deskAction.textContent=deskWords;
    pointDoor(doorToDesk);
  }
}).catch(()=>{});
title.before(identity);
title.after(aboutLink);
title.id='classic-heading';skips.href='#classic-heading';
skips.addEventListener('click',event=>{event.preventDefault();title.focus();});
const shelves=all('#writing .writing-shelf').map(el=>({el,id:el.dataset.shelf,title:el.querySelector('.shelf-title').firstChild.textContent,hint:text('.shelf-hint',el)}));
const shelfTabs=node('nav','deck-tabs deck-shelves');shelfTabs.setAttribute('aria-label','Writing shelves');shelfTabs.hidden=true;
for(const s of shelves) {const a=link(s.title,route('writing/'+s.id));a.dataset.shelf=s.id;shelfTabs.append(a);}
shell.querySelector('.deck-tabs').after(shelfTabs);
let current='', currentProject='', tab='', page=0, pages=1, entryIndex=-1, entryCount=0, shelf=shelves[0], base='';
const compactLabel=node('label','paper-switch','Compact view');
const compactPapers=node('input');
compactPapers.type='checkbox';
compactPapers.setAttribute('role','switch');
compactLabel.append(compactPapers);
title.after(compactLabel);
let paperPage=0;
try {compactPapers.checked=localStorage.getItem('compact-papers')==='1';} catch {}
compactPapers.onchange=()=>{
  if(compactPapers.checked) paperPage=page;
  try {localStorage.setItem('compact-papers',compactPapers.checked?'1':'0');} catch {}
  render(false,compactPapers.checked?0:paperPage);
};
let lastProject=cards.keys().next().value;
const tabs=shell.querySelector('.deck-tabs');
let previewTab=null, previewTimer;
function showProjectTab(view) {
  for(const a of tabs.children) {
    if(a.dataset.view===view) a.setAttribute('aria-current','page');else a.removeAttribute('aria-current');
  }
  flow.replaceChildren(projectDetail(currentProject,view));page=0;layout();
}
for(const [id,label] of [['','Overview'],['notes','Notes'],['how','How it works'],['references','✦ References']]) {
  const a=link(label,'#research');a.dataset.view=id;
  a.addEventListener('pointerenter',event=>{
    const keyboardReading=flow.contains(document.activeElement)&&document.activeElement.matches(':focus-visible');
    if(event.pointerType!=='mouse'||!currentProject||keyboardReading) return;
    clearTimeout(previewTimer);
    if(previewTab===id||(!previewTab&&id===tab)) return;
    previewTimer=setTimeout(()=>{if(a.matches(':hover')) {previewTab=id;showProjectTab(id);}},160);
  });
  a.addEventListener('click',()=>{
    clearTimeout(previewTimer);previewTab=null;
    if(id===tab && currentProject) showProjectTab(id);
  });
  tabs.append(a);
}
shell.querySelector('.deck-page').addEventListener('pointerleave',()=>{
  clearTimeout(previewTimer);
  if(previewTab!==null&&!flow.contains(document.activeElement)) {previewTab=null;showProjectTab(tab);}
});

function summaryList(items,make) {
  const list=node('div','deck-entries');
  for(const item of items) list.append(make(item));
  return list;
}
function entry(date,heading,description,links) {
  const el=node('div','deck-entry');
  if(date) el.append(node('span','deck-date',date));
  el.append(node('h2','',heading));
  if(description) el.append(node('p','',description));
  if(links?.childElementCount) el.append(links);
  return el;
}
function projectIndex() {
  const layout=node('div','deck-projects'), list=node('div','deck-project-list'), stage=node('div','deck-preview');
  let selected;
  function preview(key) {
    if(key===selected) return;
    selected=key;
    for(const a of list.children) a.classList.toggle('previewed',a.dataset.key===key);
    stage.replaceChildren(projectScene(cards.get(key),key));
  }
  for(const [key,card] of cards) {
    const a=link(shortNames[key] || text('.project-title',card),route('research/'+key));
    a.dataset.key=key;a.setAttribute('aria-label',text('.project-title',card));
    a.addEventListener('pointerenter',event=>{if(event.pointerType==='mouse') preview(key);});
    a.addEventListener('focus',()=>preview(key));list.append(a);
  }
  preview(lastProject);
  layout.append(list,stage);return layout;
}
function projectDetail(key,view) {
  const card=cards.get(key), group=node('div','deck-project-detail');
  if(view==='how' || view==='references') {
    const panel=card.querySelector(view==='how'?'.how-panel':'.research-refs').cloneNode(true);
    panel.removeAttribute('id');panel.removeAttribute('hidden');panel.className='deck-reading';
    group.append(panel);return group;
  }
  const spread=node('div','deck-spread'), copy=node('div','deck-copy');
  if(view==='notes') {
    copy.append(node('p','deck-date',[text('.project-year',card),text('.project-org',card)].filter(Boolean).join(' · ')));
    for(const p of all('.study-question,.project-supervisors,.project-desc',card)) copy.append(node('p','',p.textContent.trim()));
    const tags=all('.tag',card).map(t=>t.textContent.trim());if(tags.length) copy.append(node('p','deck-tags',tags.join(' · ')));
    const caption=text('.study-figure figcaption',card);if(caption) copy.append(node('p','deck-caption',caption));
    copy.append(linksFrom('.project-links a',card));return copy;
  }
  copy.append(node('p','deck-lead',text('.project-desc',card)));
  const links=linksFrom('.project-links a',card);
  if(links.firstElementChild) copy.append(links.firstElementChild);
  const media=node('div','deck-art');media.append(projectScene(card,key));
  spread.append(copy,media);group.append(spread);
  for(const media of all('.project-videos,.project-gallery',card)) group.append(media.cloneNode(true));
  return group;
}
const paperNames = {
  search:'Which References Survive?',sources:'Asking for What Is Already There',tune:'Tune Crafter',
  fusion:'Collaborative Fusion Design',smarttrade:'Latency prediction',braking:'Autonomous braking'
};
function paperURL(id,page) {return '/paper.html?id='+id+'&page='+page;}

// The same publication can connect several authors to several of my papers.
function workBranch(work,topic) {
  const branch=node('details','work-branch'), summary=node('summary');
  const title=node('span','',topic||work.work);
  const credit=work.authors.length>2?work.authors[0]+' et al.':work.authors.join(' & ');
  title.append(node('small','',credit+' · '+work.year));
  summary.append(title);
  const body=node('div','research-note');
  const edges=node('ul','citing-papers');
  for(const {paper,page,ref,bibliography} of work.citations) {
    const item=node('li'), source=paperNames[paper]+' · p. '+page+(ref?' ['+ref+']':'');
    item.append(node('small','',bibliography?'Bibliography entry':'Discussed in'),link(source,paperURL(paper,page)));
    edges.append(item);
  }
  body.append(edges,node('p','',work.note),link('Read the work · '+work.work,work.url));
  if(topic==='Co-adaptation') {
    body.insertAdjacentHTML('beforeend',`
      <p><small>In Mackay’s words</small>“The most common on-going customization occurs when the user becomes aware of a commonly-repeated pattern of behavior and encodes it as a customization.”</p>
      <a href="https://dspace.mit.edu/entities/publication/6486ac13-8044-476e-ae06-0cbfc29508e1">Mackay · MIT thesis, 1990 · abstract, finding 3g</a>
      ${readingList([
        ['Sharing customizations · Mackay, 1990','Patterns of Sharing Customizable Software','https://doi.org/10.1145/99332.99356'],
        ['Learning gestures · Bau & Mackay, 2008','OctoPocus','https://doi.org/10.1145/1449715.1449724'],
        ['Defining interactions on paper · Tsandilas & Mackay, 2010','Knotty Gestures','https://doi.org/10.1145/1842993.1843020']
      ])}
      <p><small>From my thesis</small>“How do we know if musicians are learning the system or finding it complicated? When is customization important, and when should the software adapt itself?”</p>
      <a href="${paperURL('tune',9)}">Tune Crafter · reader p. 9</a>
      <p class="research-interest"><small>My research question</small>In <em>Tune Crafter</em>, the prototype I built, musicians could use gestures I had defined or teach the system their own by demonstrating them to a camera. Which parts of an instrument should musicians be able to change for themselves?</p>`);
  }
  if(work.citations.some(c=>c.paper==='tune'&&c.ref===18)) {
    body.insertAdjacentHTML('beforeend',`
      ${comparison('Mean movement time in seconds · one-handed gestures',['Linear','Circular'],15,
        [['Guided path',9.160,11.340],['Flat surface',9.504,14.380],['Free space',11.981,14.851]],3)}
      <p>Twelve participants navigated a wall display. Both gestures took longer in free space than along a guided path. These times describe navigation. The effect of guidance on musical accuracy remains an open question.</p>
      <a href="https://3dvar.com/Nancel2011Mid.pdf#page=9">Nancel et al. · CHI 2011, Table 3</a>`);
  }
  if(work.authors.length>2) {
    const byline=node('details','coauthors');
    byline.append(node('summary','',work.authors.length+' authors'),node('p','',work.authors.join(', ')));
    body.append(byline);
  }
  branch.append(summary,body);
  return branch;
}

function citationGraph(container,works) {
  const normalize=value=>value.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase();
  const authors=new Map();
  for(const work of works) {
    for(const author of work.authors) {
      if(!authors.has(author)) authors.set(author,[]);
      authors.get(author).push(work);
    }
  }
  const names=Array.from(authors.keys()).sort((a,b)=>a.localeCompare(b,'en'));
  const search=node('input'), select=node('select'), graph=node('div','citation-tree'), status=node('p','map-status');
  search.type='search';search.placeholder='Find an author or work';
  search.setAttribute('aria-label',search.placeholder);
  select.setAttribute('aria-label','Author or group');
  status.setAttribute('role','status');
  const fields=node('div','map-fields');
  fields.append(search,select);
  container.append(node('p','','Follow an author’s work to the page where I cite it. The graph includes both working papers on search and writing, plus selected references from four earlier projects.'),fields,status,graph);
  let terms=[];
  const matchesText=value=>terms.every(term=>normalize(value).includes(term));
  function matchesFor(name) {
    const works=authors.get(name)||[];
    return matchesText(name)?works:works.filter(work=>matchesText(work.work));
  }
  function showWorks() {
    const selected=select.value, list=matchesFor(selected);
    status.textContent=list.length?selected+' · '+list.length+(list.length===1?' work':' works'):'No match. Try a surname or a shorter title.';
    graph.replaceChildren(...list.map(work=>workBranch(work)));
  }
  function filter() {
    terms=normalize(search.value.trim()).split(/\s+/);
    const matches=names.filter(name=>matchesFor(name).length);
    const previous=select.value||'Han L. Han';
    select.replaceChildren(...matches.map(name=>new Option(name,name)));
    select.disabled=!matches.length;
    if(matches.includes(previous)) select.value=previous;
    showWorks();
  }
  search.addEventListener('input',filter);
  select.addEventListener('change',showWorks);
  filter();
}

// Keep an opened note in reach near the bottom of the deck.
function revealOpenNotes(group) {
  group.addEventListener('toggle',event=>{
    if(event.target.open) event.target.scrollIntoView({block:'nearest'});
  },true);
}
function compactPublications(entries) {
  const list=node('div','paper-list');
  for(const item of entries) {
    const paper=node('details'), summary=node('summary');
    summary.append(item.querySelector('.deck-date'),node('span','',text('h2',item)));
    paper.append(summary,item.querySelector('p'),item.querySelector('.deck-links'));
    list.append(paper);
  }
  revealOpenNotes(list);
  return list;
}
function researchLibrary(group) {
  let library;
  revealOpenNotes(group);
  for(const panel of all('[data-library]',group)) {
    panel.addEventListener('toggle',async ()=>{
      if(!panel.open||panel.querySelector('.library-body')) return;
      const body=node('div','research-note library-body','Loading references…');
      panel.append(body);
      try {
        library??=fetch('/citations.json?v=1').then(response=>{
          if(!response.ok) throw new Error('Unable to load citations');
          return response.json();
        });
        const works=await library;
        body.replaceChildren();
        if(panel.dataset.library==='authors') citationGraph(body,works);
        else {
          const topics=[
            ['tune',16,'Co-adaptation'],['tune',12,'Instrumental interaction'],['search',1,'Reification and reuse'],
            ['tune',18,'Physical guidance'],['tune',2,'Musical control'],['tune',30,'Thematic analysis']
          ];
          for(const [paper,ref,label] of topics) {
            const work=works.find(w=>w.citations.some(c=>c.paper===paper&&c.ref===ref));
            body.append(workBranch(work,label));
          }
        }
        if(panel.open) panel.scrollIntoView({block:'nearest'});
      } catch {
        library=null;
        body.textContent='References could not load. Close and reopen to retry, or ';
        body.append(link('read the papers',route('publications')),'.');
        body.classList.remove('library-body');
        panel.addEventListener('toggle',()=>body.remove(),{once:true});
      }
    });
  }
}

// A qualitative comparison has no numeric scale or bars.
function comparison(caption,series,max,rows,decimals=0) {
  const columns=series.map(name=>'<th scope="col">'+name+'</th>').join('');
  const format=new Intl.NumberFormat('en-US',{minimumFractionDigits:decimals});
  const lines=rows.map(([label,...values])=>{
    const cells=values.map(value=>max===null ? '<td>'+value+'</td>' :
      '<td style="--value:'+value/max*100+'%">'+format.format(value)+'</td>').join('');
    return '<tr><th scope="row">'+label+'</th>'+cells+'</tr>';
  });
  return '<table class="study-chart'+(max===null?' rank-trace':'')+'"><caption>'+caption+'</caption><thead><tr><td></td>'+columns+
    '</tr></thead><tbody>'+lines.join('')+'</tbody></table>';
}

function readingList(works) {
  const items=works.map(([byline,title,url])=>
    `<li><small>${byline}</small><a href="${url}">${title}</a></li>`);
  return '<ul class="citing-papers">'+items.join('')+'</ul>';
}

function researcher(name,area,profile,works,interest,results='') {
  return `<details class="researcher">
    <summary><span>${name}<small>${area}</small></span></summary>
    <div class="research-note">
      <a href="${profile}" aria-label="${name} · research profile">Research profile</a>
      ${readingList(works)}
      ${results}
      <p class="research-interest"><small>My research interest</small>${interest}</p>
    </div>
  </details>`;
}

// Reference numbers belong to the versions linked here. The dashed join is a proposal.
const mediaGroups=[
  {
    id:'memory', name:'Cyborg Psychology', lead:'Pat Pataranutaporn', profile:'patpat',
    cue:'Who noticed first?', question:'Whose observation do I remember?',
    readings:[
      {label:'Leading questions',by:'Loftus & Palmer · 1974',url:'https://doi.org/10.1016/S0022-5371(74)80011-3',
       title:'Reconstruction of automobile destruction — An example of the interaction between language and memory',note:'A single verb in a question about a collision changed how fast witnesses thought the cars were going.'},
      {label:'Witness interviews',by:'Chan et al. · 2024',ref:11,url:'https://arxiv.org/pdf/2408.04681v1#page=5',
       title:'Conversational AI Powered by Large Language Models Amplifies False Memories in Witness Interviews',note:'After watching a crime video, people interviewed by a generative chatbot recalled an average of 1.82 false details out of five immediately afterwards. The control group recalled 0.54.'},
      {label:'Altered images',by:'Pataranutaporn et al. · 2024',ref:10,url:'https://arxiv.org/pdf/2409.08895v1#page=2',
       title:'Synthetic Human Memories — AI-Edited Images and Videos Can Implant False Memories and Distort Recollection (preprint)',note:'Here the researchers changed the visual record itself. People who saw videos made from edited images reported about twice as many false memories as those who saw the original photos.'}
    ],
    intuition:'I could remember the right number and still be wrong about where I saw it. I’d ask each reader to mark a passage before talking. A week later, could they distinguish what they saw, what their partner pointed out and what they inferred together? I’d compare pairs who kept signed notes with pairs who merged them.'
  },
  {
    id:'selection', name:'Social Algorithms', lead:'Karrie Karahalios', profile:'kkarahal',
    cue:'What went missing?', question:'Did my coauthor leave that paper out?',
    readings:[
      {label:'Mental models',by:'Norman · 1988',url:'https://www.hachettebookgroup.com/titles/don-norman/the-psychology-of-everyday-things/9780465067091/',
       title:'The Psychology of Everyday Things',note:'People build a picture of how a device works from the controls and feedback it gives them.'},
      {label:'Hidden posts',by:'Eslami et al. · 2015',ref:30,url:'https://courses.cs.umbc.edu/graduate/691/spring23/pdf/Eslami_Algorithms_CHI15.pdf#page=1',
       title:'“I always assumed that I wasn’t really that close to [her]” — Reasoning about invisible algorithms in news feeds',note:'Of 40 Facebook users, 25 were unaware that their feed hid posts. Some interpreted a friend’s absence as a sign of distance between them.'},
      {label:'Folk theories',by:'Eslami et al. · 2016',ref:9,url:'https://www.motahhare.com/_files/ugd/a93a93_9f11e7a71a414025a0f1f44cc2252340.pdf?index=true#page=3',
       title:'First I “like” it, then I hide it — Folk Theories of Social Feeds',note:'The authors identified ten explanations people had for how a feed selects stories. Their methods section links back to the same study. One set of interviews answered two questions.'}
    ],
    intuition:'I might read a colleague’s silence about a paper as disagreement. They may never have seen it. I’d give partners different search results, then let some pairs compare their lists. Can they tell a paper that fell below tenth place from one their partner read and rejected? I’d record when they ask each other before revising the claim.'
  },
  {
    id:'evidence', name:'Multisensory Intelligence', lead:'Paul Pu Liang', profile:'ppliang',
    cue:'Which cues matter?', question:'What can two readers see together?',
    readings:[
      {label:'Shared information',by:'Williams & Beer · 2010',url:'https://arxiv.org/abs/1004.2515',
       title:'Nonnegative Decomposition of Multivariate Information',note:'Two inputs can repeat the same information, each add something distinct or reveal something only in combination.'},
      {label:'Words and tone',by:'Liang et al. · 2023',ref:112,url:'https://arxiv.org/pdf/2302.12247v5#page=7',
       title:'Quantifying & Modeling Multimodal Interactions — An Information Decomposition Framework',note:'On a sarcasm dataset, annotators disagreed over how much the words alone conveyed and how much depended on the other cues. A single score for the clip can hide that disagreement.'},
      {label:'Individual cases',by:'Liang · 2026',ref:197,url:'https://arxiv.org/pdf/2601.04563v3#page=4',
       title:'A Vision for Multisensory Intelligence — Sensing, Science, and Synergy',note:'Liang asks how to measure what different signals contribute to a single case. A pattern across a dataset can miss the moment when a particular cue matters.'}
    ],
    intuition:'One reader learns that group A consisted of beginners. The other sees a plot where the new interface saved time overall but slowed group A down. Would they recommend it for a first lesson? I’d compare pairs with solo readers given both pieces, then try a plot that simply repeats the average.'
  }
];

function mediaProposal() {
  const [first,second]=mediaGroups[1].readings.slice(1);
  return `<p class="mit-kicker">Proposed collaboration · All three groups</p>
    <h2>Two papers. Did we count the same people twice?</h2>
    <p>You bring a <a href="${first.url}">paper about 40 Facebook users</a>. I bring a <a href="${second.url}">second paper about 40</a>. We’re about to write “across two studies” when you spot reference [9] on page 3. The two papers describe the same interviews.</p>
    <p>I replayed searches for <a href="${paperURL('search',5)}">1,919 papers</a>. Switching from titles to abstracts recovered more citations overall, yet 1,135 earlier matches fell out of the top ten. I’d use those paired lists to study what a second reader can recover.</p>
    <h3>A test with two readers</h3>
    <p>I’d give coauthors different lists. Each marks the sentence or figure that supports their count. Then they compare notes, either merged or side by side with each reader’s initials. Can they tell what the search hid, which clues they needed together and who spotted the overlap?</p>
    <p>A week later, each reader tries new papers alone, without the marks. If they catch more overlaps but also merge more independent studies, have they learned to check, or just to doubt?</p>`;
}

function mediaReading(group) {
  const {name,lead,profile,question,readings,intuition}=group;
  return `<p class="mit-kicker"><a href="https://www.media.mit.edu/people/${profile}/overview/">${lead}</a> · ${name}</p>
    <h2>${question}</h2>
    ${readings.map(({by,title,note,url})=>`<p><a href="${url}" title="${title}">${by}</a> · ${note}</p>`).join('')}
    <h3>My intuition</h3><p>${intuition}</p>`;
}

// The visitor supplies both the selection and the question. Keep the draft on this page.
function mediaNote(nodes) {
  const form=node('form','mit-note'), choices=node('fieldset'), selected=new Set();
  choices.append(node('legend','','Which papers would you connect?'));
  for(const {name,readings} of mediaGroups) {
    const pair=node('div');
    pair.append(node('strong','',name));
    for(const work of readings.slice(1)) {
      const label=node('label'), check=node('input');
      check.type='checkbox';
      check.oninput=()=>{
        if(check.checked) selected.add(work);else selected.delete(work);
        nodes.get(work).classList.toggle('mit-selected',check.checked);
      };
      label.append(check,work.label);
      pair.append(label);
    }
    choices.append(pair);
  }
  const label=node('label','','What would you ask a collaborator?');
  const question=node('textarea'), save=node('button','','Download note');
  question.rows=3;question.required=true;save.disabled=true;
  label.append(question);
  form.oninput=()=>{save.disabled=!question.value.trim()||!selected.size;};
  form.onsubmit=event=>{
    event.preventDefault();
    const lines=[question.value.trim(),''];
    for(const {name,lead,readings} of mediaGroups) {
      const works=readings.filter(work=>selected.has(work));
      if(!works.length) continue;
      lines.push(name+' · '+lead);
      for(const work of [readings[0],...works]) lines.push((work.ref?'Selected':'Foundation')+' · '+work.by+' · '+work.title,work.url);
      lines.push('');
    }
    const url=URL.createObjectURL(new Blob([lines.join('\n')],{type:'text/plain;charset=utf-8'}));
    const download=link('',url);
    download.download='research-question.txt';download.click();
    setTimeout(()=>URL.revokeObjectURL(url),1000);
  };
  form.append(node('p','mit-kicker','Your research question'),choices,label,
    node('small','','Select at least one paper and write a question. Download your note with its sources before leaving this page. Nothing is sent.'),save);
  return form;
}

function mediaMap(initial) {
  const view=node('div','mit-map'), figure=node('figure'), graph=node('div','mit-graph');
  const panel=node('div','mit-panel'), reading=node('article');
  const nodes=new Map();
  panel.id='mit-reading';
  reading.setAttribute('aria-live','polite');
  reading.setAttribute('aria-atomic','true');
  graph.setAttribute('role','group');
  graph.setAttribute('aria-label','Choose a group, the joint study or your own question');
  for(const {id,name,lead,readings,cue} of mediaGroups) {
    const branch=node('button','mit-branch');
    branch.dataset.path=id;
    branch.setAttribute('aria-label',name+' · '+lead+' · '+cue);
    branch.innerHTML=`<span class="mit-lead"><b>${name}</b><small>${lead}</small></span>
      ${readings.map(({label,by,ref})=>`<span class="mit-work">
        ${ref?`<span class="mit-ref">[${ref}]</span>`:''}
        <b>${label}</b><small>${by}</small></span>`).join('')}
      <span class="mit-cue">${cue}</span>`;
    all('.mit-work',branch).forEach((el,i)=>nodes.set(readings[i],el));
    graph.append(branch);
  }
  graph.insertAdjacentHTML('beforeend',`<svg class="mit-join" viewBox="0 0 300 48" preserveAspectRatio="none" aria-hidden="true">
    <path d="M50 0 C50 22 110 22 150 22 S250 22 250 0 M150 0V22 M113 48Q113 22 150 22Q187 22 187 48"/>
  </svg><div class="mit-actions"><button data-path="">Joint study</button><button data-path="note">Your question</button></div>`);
  const caption=node('figcaption');
  caption.innerHTML='<span>↑ Cites reference [n]</span><span>┄ Proposed connection</span>';
  figure.append(node('p','mit-kicker','Follow a group’s citations'),graph,caption);
  const editor=mediaNote(nodes);
  panel.append(reading,editor);
  view.append(figure,panel);
  const buttons=all('button',graph);
  function select(id) {
    const group=mediaGroups.find(g=>g.id===id);
    const note=id==='note';
    for(const button of buttons) {
      button.setAttribute('aria-controls',panel.id);
      button.setAttribute('aria-pressed',button.dataset.path===(note?'note':group?.id||''));
    }
    editor.hidden=!note;reading.hidden=note;
    if(note) return;
    reading.innerHTML=group?mediaReading(group):mediaProposal();
    for(const a of all('a',reading)) {a.target='_blank';a.rel='noopener';}
  }
  for(const button of buttons) button.onclick=()=>{
    const id=button.dataset.path;
    select(id);
    history.replaceState(history.state,'','#questions/mit'+(id?'/'+id:''));
    if(panel.getBoundingClientRect().top>=figure.getBoundingClientRect().bottom) panel.scrollIntoView({block:'start'});
    else flow.scrollTop=0;
  };
  select(initial);
  return view;
}

function researchQuestions() {
  const group=node('div','deck-questions');
  group.innerHTML=`
    <div class="question-pair">
      <details class="research-aim">
        <summary><span><small>${tr('Proposed study · Information retrieval')}</small>${tr('Can a literature search challenge a prediction?')}</span></summary>
        <div class="research-note">
          <p>I expected freer gestures to give musicians finer control. In a <a href="https://doi.org/10.1145/1978942.1978969">wall-display study</a>, Nancel and colleagues found that participants rated free-space gestures the most tiring. Would fatigue offset any gain in control when musicians sustain a tempo?</p>
          <p><strong>Proposed study.</strong> Given the same research question, I would compare searches using the question alone, the researcher’s prediction, and a plausible rival prediction. Each condition would return ten papers from the same collection.</p>
          <p>Reviewers unaware of the search condition would judge whether a passage warrants changing a stated design decision. I would also count relevant studies displaced from the original list. A surprising result is useful only if the evidence bears on the decision.</p>
        </div>
      </details>
      <details class="research-aim">
        <summary><span><small>${tr('Proposed study · Scholarly writing')}</small>${tr('How can a writer trace a missing reference?')}</span></summary>
        <div class="research-note">
          <p>A paper can disappear because its rank fell below ten, a filter excluded it, or the system withheld the entire list. Each cause calls for a different response from the writer.</p>
          <p><strong>Proposed study.</strong> After revising a draft, writers would diagnose why a saved reference left the top ten and decide whether to change the query. Both interfaces would preserve the selection and show the two rankings. One would also show the sequence of search operations.</p>
          <p>I would measure diagnostic accuracy, time to a decision and unnecessary edits. Including unchanged searches would reveal whether the extra detail leads writers to see errors where none occurred.</p>
        </div>
      </details>
      <details data-library="foundations">
        <summary>Intellectual foundations in HCI</summary>
      </details>
      <details data-library="authors">
        <summary>Citation graph by author</summary>
      </details>
    </div>
    <aside class="question-side">
      <section class="study-results">
        <h2>${tr('Research findings')}</h2>
        <details>
          <summary id="search-title">Which References Survive?</summary>
          <div class="research-note">
            <p>I replayed searches for 1,919 CHI papers using either the title or the abstract. A match counts one recorded reference in a paper’s first ten results.</p>
            ${retrievalChart()}
            <p>The total rose from 2,885 to 3,920, yet 1,135 earlier matches disappeared. A historical citation tells us what an author cited. Only the writer can say which of those losses mattered.</p>
            <a href="${paperURL('search',5)}">Working paper · Table 1, p. 5</a>
            <details class="search-example">
              <summary>One search in detail · CrossLit</summary>
              <p>I chose <a href="https://doi.org/10.1145/3772318.3791418">CrossLit</a> after examining the results. Two of its references entered the top ten when I followed citation links from the abstract search.</p>
              <table class="study-chart rank-trace">
                <caption>Top ten results for the CrossLit abstract</caption>
                <thead><tr><td></td><th scope="col">Chung et al.</th><th scope="col">Head et al.</th></tr></thead>
                <tbody>
                  <tr><th scope="row">Text search</th><td>Absent</td><td>Absent</td></tr>
                  <tr><th scope="row">Citation links</th><td>Rank 4</td><td>Rank 7</td></tr>
                  <tr><th scope="row">Combined ranks</th><td>Absent</td><td>Retained</td></tr>
                </tbody>
              </table>
              <p>Combining the rankings kept <a href="https://doi.org/10.1145/3411764.3445648">Head et al.’s work on definitions</a> and dropped <a href="https://doi.org/10.1145/3491102.3501819">TaleBrush</a>, even though TaleBrush ranked higher on the citation list. A writer looking for an example of narrative control would lose the more pertinent lead.</p>
              <a href="${paperURL('search',7)}">Working paper · case study, p. 7</a>
            </details>
          </div>
        </details>
        <div class="study-links">
          <a href="/paper.html?id=search" id="search-paper" aria-labelledby="search-paper search-title">${tr('Working paper · 2026')}</a>
          <a href="/paper.html?id=search#counts">${tr('Check the counts')}</a>
        </div>
        <details>
          <summary id="sources-title">Asking for What Is Already There</summary>
          <div class="research-note">
            <p>I asked a small language model to report two participant counts, then withheld the second source. I reversed two worked examples to see whether the model would follow the evidence or the last example.</p>
            ${evaluationChart()}
            <p>Putting a report last improved complete drafts and eliminated successful requests for missing evidence. The 576 pairs span 72 tasks on one model. My next test would check the writer’s source selections independently before asking a question.</p>
            <a href="${paperURL('sources',1)}">Working paper · paired results, p. 1</a>
          </div>
        </details>
        <div class="study-links">
          <a href="/paper.html?id=sources" id="sources-paper" aria-labelledby="sources-paper sources-title">${tr('Working paper · 2026')}</a>
          <a href="/paper.html?id=sources#example">${tr('Try a paired test')}</a>
        </div>
        <details>
          <summary>Tune Crafter</summary>
          <div class="research-note">
            <p>While designing a gesture-controlled musical instrument, I interviewed seven musicians about how they adjusted sound.</p>
            ${comparison('Musicians discussing each theme · themes overlap',['Out of 7'],7,[['Feedback and sensitivity',6],['Visualization',5],['Learning and customization',3]])}
            <p>These accounts led me to ask whether greater freedom of movement improves control. I would compare free and physically guided gestures at the same audio latency, measuring absolute tempo error and fatigue.</p>
            <a href="${paperURL('tune',15)}">Thesis · interview findings, reader p. 15</a> · <a href="${route('research/tune')}">Prototype</a>
          </div>
        </details>
        <div class="study-links">
          <a href="/paper.html?id=tune">${tr('Master’s thesis · 2024')}</a>
          <a href="https://youtu.be/Ol-az5jA8v0">${tr('Watch presentation')} ↗</a>
        </div>
      </section>
      <section>
        <h2>Researchers I’d like to collaborate with</h2>
        <a class="mit-link" href="${route('questions/mit')}">
          <span>MIT Media Lab<small>Collaboration graph · Three research groups</small></span><span aria-hidden="true">→</span>
        </a>
        <details class="school">
          <summary>Carnegie Mellon University</summary>
          ${researcher('Aniket Kittur','Scholarly synthesis','https://www.hcii.cmu.edu/people/aniket-kittur',[
            ['Kang et al. · 2022','Threddy','https://doi.org/10.1145/3526113.3545660'],
            ['Kang et al. · 2023 · Fig. 8','Synergi','https://arxiv.org/pdf/2308.07517#page=9']
          ],'How do researchers use the papers they cite? Which papers prompt someone to add a control, change what they measure or rethink a hypothesis?',
            comparison('Mean expert ratings of outline helpfulness · Synergi',['Out of 7'],7,[['Baseline',3],['GPT-4',4],['Synergi',5.6]],1))}
          ${researcher('Sherry Tongshuang Wu','Underspecification in LLM prompts','https://www.hcii.cmu.edu/people/sherry-tongshuang-wu',[
            ['Kang et al. · 2023','Synergi','https://doi.org/10.1145/3586183.3606759'],
            ['Yang et al. · 2026 · Fig. 3','What Prompts Don’t Say','https://aclanthology.org/2026.findings-acl.441/']
          ],'I want to study when researchers accept, revise, or reject a suggested connection and what evidence they consult to make that judgment.',
            comparison('Requirements with an accuracy drop over 20 percentage points after a model update',['Percent'],10,[['Specified',3],['Unspecified',5.9]],1))}
          ${researcher('Haiyi Zhu','Participatory design of AI agents','https://www.hcii.cmu.edu/people/haiyi-zhu',[
            ['Smith et al. · 2020','Keeping Community in the Loop','https://arxiv.org/abs/2001.04879'],
            ['Kuo et al. · 2026 · Fig. 7','Botender','https://arxiv.org/pdf/2509.25492#page=11']
          ],'Involving practitioners in deciding what an agent should reveal and permit them to change',
            comparison('Which examples revealed more ways to improve the bot’s instructions?',['Out of 90'],90,[['Botender',58],['Baseline',17],['No difference',15]]))}
          ${researcher('Jeffrey P. Bigham','Collaborative web navigation','https://www.hcii.cmu.edu/people/jeffrey-bigham',[
            ['Huq et al. · 2025 · Table 2','CowPilot','https://aclanthology.org/2025.naacl-demo.17.pdf#page=5'],
            ['Huq et al. · 2026','Modeling Distinct Human Interaction in Web Agents','https://aclanthology.org/2026.findings-emnlp.2029/']
          ],'Supervision of web agents · when people intervene and when they take over',
            comparison('Task accuracy on a subset of WebArena · CowPilot',['Percent'],100,[['GPT-4o alone',48],['Human alone',89],['Human and GPT-4o',95]]))}
        </details>
        <details class="school">
          <summary>Georgia Tech</summary>
          ${researcher('Alex Endert','Conversational goals','https://va.gatech.edu/endert/',[
            ['Endert et al. · 2012','Semantic Interaction for Sensemaking','https://doi.org/10.1109/TVCG.2012.260'],
            ['Coscia et al. · 2025 · §5.2.1','OnGoal','https://va.gatech.edu/endert/files/OnGoalCoscia2025.pdf#page=10']
          ],'Decisions made under an earlier goal · chronological transcript versus a view organized by goal',
            comparison('Mean time reviewing the conversation after the task · 20 participants',['Seconds'],30,[['Baseline',16.8],['OnGoal',30]],1))}
          ${researcher('Christopher MacLellan','Interactive task learning','https://tail.cc.gatech.edu/people.html',[
            ['Lawley & MacLellan · 2024','VAL','https://doi.org/10.1145/3613904.3641915'],
            ['Zhou et al. · 2026 · §7.1','When Should Users Check?','https://arxiv.org/pdf/2510.05307#page=11']
          ],'Revising instructions after a change of goal · intervention before the next dependent action',
            comparison('Mean task time by confirmation schedule · 48 participants',['Seconds'],300,[['End only',264.7],['Intermediate',228.86]],2))}
          ${researcher('Matthew Gombolay','Decision-making authority','https://peopletech.gatech.edu/people/matthew-gombolay',[
            ['Gombolay et al. · 2014 · Fig. 3','Decision-Making Authority, Team Efficiency and Human Worker Satisfaction','https://people.csail.mit.edu/gombolay/Publications/Gombolay_RSS_2014.pdf#page=6'],
            ['Gombolay et al. · 2017','Computational Design of Mixed-Initiative Human–Robot Teaming','https://doi.org/10.1177/0278364916688255']
          ],'Supervision when a system’s actions have physical consequences · decision-making authority after a change of goal',
            comparison('Mean rescheduling time · 24 participants, 2014',['Seconds'],315,[['Manual',315],['Semi-autonomous',108],['Autonomous',30]]))}
          ${researcher('Mark O. Riedl','Counterfactual explanations','https://faculty.cc.gatech.edu/~riedl/',[
            ['Singh et al. · 2026','Counterfactual Explanations for Agentic Workflows','https://eilab.gatech.edu/pubs/Singh2026Introspective.pdf'],
            ['Okamoto et al. · 2026 · Table 2','Explainable Model Routing for Agentic Workflows','https://arxiv.org/pdf/2604.03527#page=5']
          ],'Changing a goal partway through an agent’s task · which earlier decisions still matter',
            comparison('Topaz example · tasks assigned to Mistral Small as cost sensitivity increases',['Out of 6'],6,[['0.0',0],['0.5',2],['1.0',5]]))}
          ${researcher('Sonia Chernova','Confidence-based autonomy','https://ml.gatech.edu/people/sonia-chernova',[
            ['Chernova & Veloso · 2009 · Fig. 8','Interactive Policy Learning through Confidence-Based Autonomy','https://arxiv.org/pdf/1401.3439#page=18'],
            ['Chernova & Veloso · 2010','Confidence-Based Multi-Robot Learning from Demonstration','https://www.cs.cmu.edu/~mmv/papers/10ijsr-ChernovaVeloso.pdf']
          ],'Adaptive autonomy · when to request a demonstration and when to let a teacher correct the action',
            comparison('Simulated driving · demonstrations before requests stopped, without corrective teaching',['Demonstrations'],1008,[['Single fixed threshold',1008],['Multiple adaptive thresholds',504]]))}
        </details>
        <details class="school">
          <summary>UC San Diego</summary>
          ${researcher('Haijun Xia','Interactive diagrams','https://haijunxia.ucsd.edu/',[
            ['Jiang et al. · 2023','Graphologue','https://arxiv.org/abs/2305.11473'],
            ['Xie et al. · 2024 · Table 2, tasks A1–A6','WaitGPT','https://arxiv.org/pdf/2408.01703#page=10']
          ],'I would like to work with Xia on which search operations a writer needs to see. A trace could expose a filtering error yet offer little help when a source simply falls in rank. I would measure diagnostic accuracy separately for each cause.',
            `<p>In <em>WaitGPT</em>, Xia and colleagues represent generated analysis code as a sequence of operations that people can inspect and edit. Twelve participants evaluated the system.</p>`+
            comparison('Correct judgments · six people per condition per task',['Diagram','No diagram'],6,[['A1 · Incorrect sort',5,2],['A2 · Missing grouping rule',3,3],['A3 · Correct code',6,6],['A4 · Missing filter',4,5],['A5 · Duplicates kept',3,3],['A6 · Correct code',6,6]])+
            `<p>More participants detected the sorting error with WaitGPT. The direction reversed for the missing filter. The small groups make these task-level differences descriptive.</p>`)}
          ${researcher('Philip J. Guo','Tacit expert knowledge','https://pg.ucsd.edu/',[
            ['Drosos & Guo · 2021 · §§IV.C, V.A','Streamers Teaching Programming, Art, and Gaming','https://pg.ucsd.edu/publications/livestreaming-cognitive-apprenticeship_VLHCC-2021.pdf#page=3'],
            ['Hou et al. · 2026','Beyond the Desk','https://arxiv.org/abs/2603.19504']
          ],'In <em>Beyond the Desk</em>, Irene Hou, Professor Philip Guo and their colleagues describe how much laboratory work depends on tacit knowledge. With Professor Guo, I’d like to study how a novice watching a demonstration learns what an expert pays attention to. Could a system demonstrate two slightly different finger movements on a violin so a learner could hear the difference and reproduce it?',
            comparison('Drosos & Guo · One data science stream (D1)',['Observation'],null,[['Outlier','13–0 score → news search to verify the result'],['Chart selection','Several plots → choice of plots left unexplained']]))}
        </details>
        <details class="school">
          <summary>UCLA</summary>
          ${researcher('Xiang “Anthony” Chen','Scientific hypothesis generation','https://hci.prof/',[
            ['Liu et al. · 2026 · Table 3d','Behavioral Indicators of Overreliance','https://arxiv.org/abs/2602.11567'],
            ['Jeon et al. · 2026','HALO','https://arxiv.org/abs/2607.18564']
          ],'Professor Xiang “Anthony” Chen’s team built HALO to help chemists develop hypotheses. With him, I would investigate how to bring earlier findings to a scientist’s attention when they challenge an emerging hypothesis.',
            comparison('Article summarization · observations at 50–60 s',['Navigation and editing'],null,[['Higher overreliance','Broad scrolling → long paste'],['Lower overreliance','Targeted clicks → typing and deletion']]))}
          ${researcher('J.D. Zamfirescu-Pereira','Evaluation criteria','https://zamfi.net/',[
            ['Shankar et al. · 2024','Who Validates the Validators?','https://arxiv.org/abs/2404.12272'],
            ['Zamfirescu-Pereira et al. · 2025 · §6.1.3','Beyond Code Generation','https://arxiv.org/abs/2503.06911']
          ],'Professors J.D. Zamfirescu-Pereira and Eunice Jun found that PAIL helped programmers explore more alternatives but could also overwhelm them. With them, I would study when a single question is enough.',
            comparison('Features participants valued in PAIL · responses overlap',['Out of 11'],11,[['Design panel',10],['Decision summaries and tracking',8],['Rationales and alternatives',7]]))}
          ${researcher('Eunice Jun','Domain assumptions','https://samueli.ucla.edu/people/eunice-jun/',[
            ['Jun et al. · 2024 · Table 2','rTisane','https://emjun.github.io/assets/files/jun2024rTisane.pdf'],
            ['Zamfirescu-Pereira et al. · 2025','Beyond Code Generation','https://arxiv.org/abs/2503.06911']
          ],'Researchers would assess a claim about which search worked better. Some would see my question in the margin (“What happened to the first list?”), others a direct account of what disappeared, and a third group neither. I would examine which sources they revisit and whether they revise the claim when warranted. Weeks later, without assistance, they would encounter a classifier whose accuracy had improved. Would they check whether it now fails on cases it once handled correctly?',
            comparison('Analysts who produced a statistical model · paired observations',['Out of 11'],11,[['Without rTisane',8],['With rTisane',11]]))}
        </details>
        <details class="school">
          <summary>Columbia University</summary>
          ${researcher('Lydia B. Chilton','Journalistic angle ideation','https://www.cs.columbia.edu/~chilton/chilton.html',[
            ['Petridis et al. · 2023 · Table 2','AngleKindling','https://www.cs.columbia.edu/~chilton/web/my_publications/Petridis_AngleKindling_CHI_2023.pdf#page=9'],
            ['Kim et al. · 2023','Metaphorian','https://doi.org/10.1145/3563657.3595996']
          ],'I would like to work with Chilton on the gap between generating an alternative and acting on it. Could a rival prediction, linked to a specific passage, prompt a researcher to change a planned comparison? Independent readers would assess the justification for each revision.',
            `<p>Chilton and her colleagues developed <a href="https://doi.org/10.1145/3544548.3580907">AngleKindling</a> to help journalists develop competing interpretations of a press release. Twelve professional journalists compared it with INJECT.</p>`+
            comparison('Mean ratings on a seven-point scale',['AngleKindling','INJECT'],7,[['Helpfulness',6.17,3.92],['Willingness to pursue',6.33,4.5],['Mental demand',1.83,3.42]],2)+
            `<p>Journalists rated AngleKindling more helpful and less demanding. The difference in willingness to pursue an angle was inconclusive (<i>p</i> = .058).</p>`)}
          ${researcher('Xuhai “Orson” Xu','Adaptive interventions','https://www.vagelos.columbia.edu/profile/xuhai-o-xu-phd',[
            ['Xu et al. · 2022','TypeOut','https://sea-lab.space/publication/xu-typeout-2022/'],
            ['Orzikulova et al. · 2024 · §6.4.1','Time2Stop','https://arxiv.org/pdf/2403.05584#page=12']
          ],'Learning from participants and domain specialists before deciding what a health-centered system should predict or how it should intervene',
            comparison('Time2Stop · visits to monitored apps as a percentage of baseline frequency',['Percent'],100,[['Baseline week',100],['Control',93],['Personalized',92.2],['Adaptive with explanation',91.7],['Adaptive without explanation',89.8]],1))}
        </details>
      </section>
    </aside>`;
  researchLibrary(group);
  return group;
}
// The introduction and the longer research notes use the same observations.
function evaluationChart() {
  return comparison('Passes out of 576 pairs · which example came last?',['Question','Report'],576,
    [['Correct report',19,413],['Targeted question',362,0],['Both in a pair',5,0]]);
}
function retrievalChart() {
  return comparison('Direct search · matches across both queries',['Matches'],2170,
    [['Title only',1135],['Both lists',1750],['Abstract only',2170]]);
}

const samples = {
  evals: {
    label:tr('AI evaluation'), context:tr('Working paper · 2026'),
    title:tr('Should the AI answer or ask?'),
    story:tr('I asked an AI how many people took part in each of two studies. Moving the example answer after the example question raised correct reports from 19 to 413 out of 576. When one study was missing, requests for its participant count fell from 362 to zero.'),
    links:[[tr('Try a paired test'),'/paper.html?id=sources#example'],[tr('Read the paper'),'/paper.html?id=sources']],
    figure:()=>projectScene(document.createElement('div'),'asking')
  },
  search: {
    label:tr('Search'), context:tr('Working paper · 2026'),
    title:tr('What drops out of the top ten?'),
    story:tr('For each of 1,919 papers, I searched first with its title, then with its abstract. I checked the top ten results against the paper’s bibliography. Abstracts found 2,170 matches that titles missed, but lost 1,135 that titles had found.'),
    links:[[tr('Compare results'),paperURL('search',5)],[tr('Follow one search'),paperURL('search',7)]],
    figure:()=>projectScene(document.createElement('div'),'retrieval')
  },
  android: {
    label:'Android', context:'Samsung Research · 2016–22',
    title:'Finding the crop in a screenshot',
    story:'I built Smartcrop to detect the content inside a screenshot and suggest where to crop it. The feature shipped on millions of devices. I also led Android and watch development for Global Goals.',
    links:[['Explore Samsung projects',route('research/samsung/notes')],['Experience',route('cv')]],
    figure:()=>projectScene(cards.get('samsung'),'samsung')
  },
  systems: {
    label:tr('Systems'), context:'C++ and MPI · Mines Paris–PSL',
    title:'When do more processes slow a solver down?',
    story:'I timed a conjugate gradient solver on a fixed 100 × 100 grid with an artificial communication delay. Four processes were fastest in this run. I would repeat the timings before generalising.',
    links:[['Explore the benchmark','/coursework/solver/'],['Solver code','https://github.com/shubhankarx/Distributed-Linear-Algebra']],
    figure:()=>comparison('Setup and five solves · one timing per configuration',['Time (ms)'],30.484,
      [['1 process',30.484],['2 processes',4.228],['4 processes',3.513],['8 processes',12.391]],3)
  },
  music: {
    label:'HCI', context:'Inria · ExSitu · 2024',
    title:'Can a musician see what the camera recognised?',
    story:'Five of the seven musicians I interviewed used visual cues when adjusting effects. In Tune Crafter, I put the waveform and the tracked hand on screen together so a musician can see what the camera recognised.',
    links:[['See Tune Crafter',route('research/tune')],['Interview findings',paperURL('tune',15)]],
    figure:()=>cards.get('tune').querySelector('.study-figure img').cloneNode(true)
  }
};

function cvChoice() {
  const source=document.querySelector('.hero-ctas .cv-choice');
  if(!source) return ''; // A page cached before the menu existed.
  const choice=source.cloneNode(true);
  choice.open=false;
  choice.querySelector('summary').removeAttribute('class');
  return choice;
}
// The CV as a sheet of paper: its corner has folded into one of the birds in the background.
function cvSheet() {
  const choice=cvChoice(), summary=choice && choice.querySelector('summary');
  if(!summary) return choice;
  const name=summary.textContent.replace('▾','').trim();
  summary.className='cv-sheet';summary.title=name;summary.setAttribute('aria-label',name);
  summary.innerHTML='<svg width="58" height="58" viewBox="0 0 50 50" aria-hidden="true"><path class="sheet" d="M4 8H24L36 20V48H4Z"/><path class="fold" d="M24 8V20H36Z"/>'+
    '<text x="20" y="35">CV</text><path class="lines" d="M10 40H30M10 44H23"/>'+
    '<g class="sheet-bird"><path transform="translate(41 9) rotate(-32) scale(1.75)" d="M4.2 0Q1.6-1.3-2.8-6.2Q-2.5-2.4-.8-.6L-3.8 0L-.8.6Q-2.5 2.4-2.8 6.2Q1.6 1.3 4.2 0Z"/></g></svg>';
  return choice;
}

function introduction(key) {
  if(key==='bio') {
    const about=node('div','deck-about'), profile=node('div','deck-profile');
    profile.append(aboutRoles,document.querySelector('.hero-photos').cloneNode(true),
      node('p','deck-bio',tr('I’ve built software for millions of phones and a musical instrument you play with a gesture. Both made me wonder how much a tool should do for you and how much it should leave in your hands.')));
    about.append(deskEntry,profile,linksFrom('.hero-ctas > a:not([href$="desk.html"])'),document.querySelector('.pub-top').cloneNode(true));
    about.querySelector('.deck-links').children[0].after(cvChoice());
    for(const a of all('.deck-links a',about)) {
      if(a.hash==='#tune-crafter') a.href=route('research/tune');
      if(a.hash==='#contact') a.href=route('contact');
      if(a.hash==='#coursework') a.href='/?view=vertical#coursework';
    }
    return about;
  }
  const intro=node('div','deck-intro');
  const links=node('div','intro-actions');
  const research=document.querySelector('.hero-ctas a[href$="#questions"]').cloneNode(true);
  research.className='intro-research';
  links.append(cvSheet(),link(tr('Code & demos'),route('code')),link(tr('Get in touch'),route('contact')));
  const resources=node('div','intro-resources');
  resources.append(links,placeMarks());
  // Research ends the last sentence. The final word stays with it, so the button never starts a line alone.
  const words=text('.hero-desc span'), space=words.lastIndexOf(' ');
  const cut=words.length-space<16?space+1:words.length-4, ending=node('span','intro-ending',words.slice(cut));
  ending.append(research);
  const note=node('p','intro-note',words.slice(0,cut));
  note.append(ending);
  intro.append(note,resources);

  const nav=node('nav','work-nav');
  nav.setAttribute('aria-label',tr('Selected work'));
  const example=Object.hasOwn(samples,key)?key:'evals';
  for(const [id,item] of Object.entries(samples)) {
    const a=link(item.label,'#main/'+id);
    if(id===example) a.setAttribute('aria-current','true');
    nav.append(a);
  }
  const sample=samples[example];
  const story=node('article','work-story'), copy=node('div','work-copy'), figure=node('div','work-figure');
  const details=node('div','work-links');
  for(const [name,path] of sample.links) details.append(link(name+' →',path));
  copy.append(node('p','deck-date',sample.context),node('h2','',sample.title),node('p','',sample.story),details);
  const illustration=sample.figure();
  if(typeof illustration==='string') figure.innerHTML=illustration;
  else figure.append(illustration);
  story.append(copy,figure);
  intro.append(nav,story);
  return intro;
}

function chapterContent(id,key,entryKey) {
  if(id==='questions') return researchQuestions();
  if(id==='research') return currentProject ? projectDetail(currentProject,tab) : projectIndex();
  if(id==='main') return introduction(key);
  if(id==='highlights') return summaryList(all('.highlight'),item=>{
    const el=node('div','deck-entry');
    el.append(node('span','deck-date',text('.highlight-year',item)),item.querySelector('p').cloneNode(true));return el;
  });
  if(id==='code') {
    const group=node('div','deck-code');
    group.append(linksFrom('.work-samples a:not([hidden]),.github-toggle > a'));
    group.append(summaryList(all('.repo-card'),item=>{
      const el=entry(text('.repo-lang',item),text('.repo-name',item),text('.repo-desc',item));
      const repository=item.matches('a[href]')?item:item.querySelector('a.repo-name');
      if(repository) el.querySelector('h2').replaceChildren(link(text('.repo-name',item),repository.getAttribute('href')));
      const reports=linksFrom('a.repo-report',item);if(reports.childElementCount) el.append(reports);
      return el;
    }));return group;
  }
  if(id==='publications') return summaryList(all('.pub-item'),item=>entry(text('.pub-year',item),text('h3',item),[text('.pub-venue',item),text('.pub-brief',item)].filter(Boolean).join('. '),linksFrom('a',item)));
  if(id==='writing') {
    const group=node('div','deck-writing'), items=all('.writing-item',shelf.el);
    if(items.length>=MIN_COVERS&&coverFlowOn(shelf.id)) {
      const start=Number(entryKey)-1;
      group.append(buildCoverFlow(writingEntries(shelf.el),items[start]?start:0,shelf.title.toLowerCase()));return group;
    }
    group.append(node('p','deck-bio',shelf.hint));
    const guide=document.querySelector('.writing-guide');
    if(guide&&shelf.el===document.querySelector('.writing-shelf')) group.prepend(guide.cloneNode(true));
    if(shelf.id==='about') for(const [cls,value] of [['deck-verse',text('.writing-epigraph blockquote p')],['deck-credit',text('.writing-epigraph figcaption')],['',text('.writing-why')]]) if(value) group.append(node('p',cls,value));
    group.append(summaryList(items,item=>{
      const el=entry(text('.pub-year',item),text('h4',item),text('.pub-brief',item),linksFrom('.pub-content > a',item));
      el.classList.add('deck-writing-'+shelf.id);
      const songs=text('.tape-tracks summary',item);
      if(songs) el.querySelector('.deck-links').before(node('p','deck-credit',songs+'. Switch on Cover Flow to play them.'));
      const verse=lines(item.querySelector('.writing-verse')), credit=text('.writing-credit',item);
      if(verse) el.querySelector('h2').after(node('p','deck-verse',verse));
      const rest=item.querySelector('.poem-rest');
      if(rest) el.querySelector('.deck-verse').after(rest.cloneNode(true));
      if(credit) el.querySelector('.deck-links').before(node('p','deck-credit',credit));
      const thumb=item.querySelector('.writing-thumb');
      if(thumb) {el.classList.add('deck-has-thumb');el.append(thumb.cloneNode());}
      return el;
    }));
    return group;
  }
  if(id==='education'||id==='cv') {const list=summaryList(all('#'+id+' .timeline-item'),item=>{
    const el=entry(text('.timeline-date',item),text('.timeline-role',item),[text('.timeline-org',item),text('.project-desc',item)].filter(Boolean).join('. '),linksFrom('.program-link',item));
    for(const media of all('.project-gallery',item)) el.append(media.cloneNode(true));
    return el;
  });
    const map=document.querySelector('#'+id+' .work-map');
    if(map) {const copy=map.cloneNode(true);copy.classList.remove('reveal');list.prepend(copy);}
    return list;
  }
  if(id==='skills') return summaryList(all('.skill-group'),item=>{
    const heading=text('h3',item), names=all('.skill-tag',item).map(el=>el.textContent.trim());
    if(heading==='Spoken Languages') return entry('',heading,names.join(' · '));
    const el=entry('',heading), row=node('ul','deck-marks');
    for(const name of names.flatMap(n=>n==='C/C++'?['C','C++']:[n])) {
      const li=node('li');
      if(languageMarks[name]) li.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">'+languageMarks[name]+'</svg>';
      li.append(node('span','',name));row.append(li);
    }
    el.append(row);return el;
  });
  const group=node('div','deck-contact');
  group.append(node('p','deck-bio',text('.contact-desc')),contactForm,
    linksFrom('.contact-links a'),node('p','deck-date',text('.footer-text')));
  return group;
}
function sectionIndex() {return chapters.findIndex(([id])=>id===current);}
function updateControls() {
  const i=sectionIndex(), keys=Array.from(cards.keys()), detailIndex=keys.indexOf(currentProject);
  previous.disabled=page===0 && i===0 && location.hash!=='#main/bio';
  next.disabled=page===pages-1 && i===chapters.length-1;
  const context=currentProject?tr('Project')+' '+(detailIndex+1)+'/'+keys.length:tr('Section')+' '+(i+1)+'/'+chapters.length;
  counter.textContent=context+(pages>1?' · '+tr('Page')+' '+(page+1)+'/'+pages:'');
  progress.max=chapters.length;progress.value=i+1;
}
// Keep fractional column widths so the left edge stays aligned on later pages.
function pageStep() {return frame.getBoundingClientRect().width+24;}
function layout() {
  if(!frame.clientWidth || !frame.clientHeight) return;
  flow.classList.remove('deck-tight','deck-paged');
  flow.style.transform='';
  // A live form must scroll normally, never split across paged columns mid-field.
  if(flow.querySelector('.deck-intro,.deck-about,.project-videos,.project-gallery,.deck-questions,.mit-map,.paper-list,.coverflow,.deck-contact')) {page=0;pages=1;updateControls();return;}
  // Publications and the writing shelves keep their briefs and page instead of shrinking to titles; so do
  // Skills on wide screens, where the marks would vanish in the title list.
  if(current!=='publications' && current!=='writing' && !(current==='skills' && innerWidth>=900) && flow.scrollHeight>frame.clientHeight+1) flow.classList.add('deck-tight');
  if(flow.scrollHeight>frame.clientHeight+1) flow.classList.add('deck-paged');
  const step=pageStep();
  pages=Math.max(1,Math.ceil((flow.scrollWidth+24-1)/step));
  page=Math.min(page,pages-1);
  if(page) flow.style.transform='translateX('+(-page*step)+'px)';
  updateControls();
}
// Each tip points to a live control. Paged lists and compact layouts expose different controls.
function sectionTips() {
  const item='.deck-entry-link', arrows='.deck-arrows';
  const paper=['.deck-links a[href*="paper.html"]',tr('Open the paper here to read it in your browser.')];
  const paired=tr('Try the paired test. Should the AI answer or ask for more information?');
  const list=['.deck-back',tr('Go back to the section overview.')];
  if(currentProject) return [
    ['.deck-tabs [data-view="notes"]',tr('Open Notes for the story behind this project.')],
    ['.deck-tabs [data-view="how"]',tr('See how the project works, step by step.')],
    ['.deck-tabs [data-view="references"]',tr('Follow the references to the original research.')],list
  ];
  if(entryIndex>=0) return [
    paper,['.deck-entry .deck-links a:not([href*="paper.html"])',tr('Follow this link to the original material.')],
    [arrows,tr('Use these arrows to move between entries.')],list
  ];
  switch(current) {
    case 'main':
      if(!back.hidden) return [['.deck-about .cv-choice',tr('Open my CV for a summary of my work and education.')],list];
      return [
        ['.work-nav a[href="#main/music"]',tr('Choose HCI to see how interviews with musicians shaped Tune Crafter.')],
        ['.work-links a[href$="#example"]',paired],
        ['.intro-actions a[href$="#code"]',tr('Try the demos or explore the source code.')],
        ['.layout-switch',tr('Switch to Vertical to read the portfolio as one continuous page.')]
      ];
    case 'highlights': return [
      [item,tr('Open a highlight to read the result in full.')],
      ['.deck-entry strong',tr('Each highlight pairs a finding with the numbers behind it.')],
      ['.portfolio-nav [data-view="mosaic"]',tr('Browse projects, poems and music by their covers in Mosaic.')]
    ];
    case 'research': return [
      ['.deck-project-list a',tr('Choose a project to open its case study.')],
      ['.portfolio-nav [data-view="design"]',tr('Visit Design for sketches, prototypes and finished work.')]
    ];
    case 'code': return [
      ['.deck-code > .deck-links a[href$="#example"]',paired],
      [item+', .deck-code h2 a',tr('Choose a repository to explore the code.')],
      ['.portfolio-nav [data-view="lab"]',tr('Open Labs for interactive experiments.')]
    ];
    case 'publications': return [
      ['.paper-list summary',tr('Expand a title to see the summary and reading links.')],
      paper,['.paper-switch',tr('Switch between short summaries and a list of titles.')]
    ];
    case 'education': return [
      [item,tr('Open a degree to see what I studied and where.')],
      ['.deck-links a',tr('Follow the programme link for course details.')],
      ['.deck-entry h2',tr('Compare the subjects I studied across universities.')]
    ];
    case 'cv': return [
      ['.work-map figcaption',tr('The largest dots mark the places where I worked.')],
      [item,tr('Open a role to see what I built there.')],
      ['.deck-entry h2',tr('Follow the timeline to see how my roles changed.')]
    ];
    case 'skills': return [
      [item,tr('Open a group to see the tools I use together.')],
      ['.deck-marks li',tr('Look for the tools I use for programming, machine learning and design.')],
      ['.portfolio-nav [data-view="lab"]',tr('Open Labs for interactive experiments.')]
    ];
    case 'questions':
      if(!back.hidden) return [
        ['.mit-branch .mit-lead',tr('Choose a research group to explore its papers.')],
        ['.mit-actions [data-path="note"]',tr('Write your own question and save it with the sources you choose.')],list
      ];
      return [
        ['.research-aim summary',tr('Open a question to see how I would test it.')],
        ['.mit-link',tr('Explore connections between research groups at the MIT Media Lab.')]
      ];
    case 'writing': return [
      ['.deck-shelves [data-shelf="poems"]',tr('Start with a poem, then try a different shelf.')],
      ['.deck-shelves [data-shelf="mixtapes"]',tr('Browse the mixtapes for music to read along to.')],
      ['.coverflow-toggle',tr('Switch between covers and a reading list.')]
    ];
    case 'contact': return [
      [frame.clientHeight<180?'label[for="contact-message"]':'#contact-message',tr('Tell me what you are working on and how I can help.')],
      ['.deck-contact a[href^="mailto:"]',tr('Prefer email? Open a draft in your email app.')]
    ];
  }
}

// Keep the guide in the same order, language and destination as the live navigation.
function portfolioGuide() {
  const descriptions={
    classic:tr('Read by section. Select Square again to scroll in Vertical.'),
    lab:tr('Run experiments and edit Python code.'),
    design:tr('See sketches become working prototypes.'),
    mosaic:tr('Browse projects, poems and music by cover.'),
    private:tr('For admissions reviewers with an access code.')
  };
  const guide=node('nav','tour-views');
  guide.setAttribute('aria-labelledby','tour-heading');
  for(const item of all('.portfolio-nav a[data-view]',header)) {
    const row=link('',item.href);
    row.append(node('strong','',item.textContent.trim()),node('span','',descriptions[item.dataset.view]));
    guide.append(row);
  }
  return guide;
}
const help=node('button','tour-open'), tour=node('div','tour');
help.append(node('span','','?'));
help.type='button';
help.title=tr('Explore the portfolio');
help.setAttribute('aria-label',help.title);
tour.popover='auto';
tour.setAttribute('role','dialog');
tour.setAttribute('aria-labelledby','tour-heading');
tour.setAttribute('aria-describedby','tour-tip');
tour.innerHTML=`
  <div class="tour-spot" aria-hidden="true"></div>
  <svg class="tour-arrow" viewBox="0 0 28 32" aria-hidden="true">
    <path d="M22 31Q5 24 7 3M1 10L7 3L14 10"/>
  </svg>
  <div class="tour-card">
    <div class="tour-row"><strong id="tour-heading"></strong><button class="tour-close" type="button">×</button></div>
    <div id="tour-tip" aria-live="polite" aria-atomic="true"></div>
    <div class="tour-row"><span class="tour-count"></span><button class="tour-back" type="button"></button>
      <button class="tour-next" type="button" autofocus></button></div>
  </div>`;
const spot=tour.querySelector('.tour-spot'), tip=tour.querySelector('#tour-tip');
const dismiss=tour.querySelector('.tour-close'), prior=tour.querySelector('.tour-back'), advance=tour.querySelector('.tour-next');
dismiss.setAttribute('aria-label',tr('Close tips'));
prior.textContent=tr('Previous');
help.popoverTargetElement=tour;
if('showPopover' in tour) {
  header.querySelector('.header-tools').append(help);
  shell.append(tour);
}
let tips=[], step=0, tourFrame, tourActive=false;
function tipTarget(selector) {
  const bounds=frame.getBoundingClientRect();
  return all(selector,shell).find(el=>{
    const r=el.getBoundingClientRect();
    return r.width && r.height && (!flow.contains(el) || (r.left>=bounds.left-2 && r.left<bounds.right));
  });
}
function positionTip() {
  if(!tourActive) return;
  const target=tipTarget(tips[step][0]);
  if(!target) return tour.hidePopover();
  const r=target.getBoundingClientRect();
  // Never point at unrelated content if the reader scrolls past the highlighted control.
  if(flow.contains(target)) {
    const bounds=frame.getBoundingClientRect(), viewport=shell.querySelector('.deck-page').getBoundingClientRect();
    const middle=r.top+r.height/2;
    if(middle<Math.max(bounds.top,viewport.top) || middle>Math.min(bounds.bottom,viewport.bottom)) return tour.hidePopover();
  }
  const padding=4, margin=12, gap=42;
  const below=innerHeight-r.bottom, above=r.top;
  const flipped=above>below;
  const center=r.left+r.width/2;
  const left=Math.max(margin,Math.min(innerWidth-tour.offsetWidth-margin,center-tour.offsetWidth/2));
  tour.classList.toggle('tour-above',flipped);
  tour.style.setProperty('--arrow-x',Math.max(12,Math.min(tour.offsetWidth-24,center-left))+'px');
  tour.style.setProperty('--room',Math.max(84,Math.max(above,below)-gap-margin)+'px');
  tour.style.left=left+'px';
  tour.style.top=(flipped?r.top-gap-tour.offsetHeight:r.bottom+gap)+'px';
  Object.assign(spot.style,{transform:`translate(${r.left-padding}px,${r.top-padding}px)`,
    width:r.width+2*padding+'px',height:r.height+2*padding+'px'});
  tour.style.opacity='';
}
function scheduleTip() {
  cancelAnimationFrame(tourFrame);
  tourFrame=requestAnimationFrame(positionTip);
}
function showTip(index) {
  step=index;
  const [selector,message]=tips[step];
  const target=tipTarget(selector);
  if(!target) return tour.hidePopover();
  target.scrollIntoView({block:'nearest',inline:'nearest',behavior:'instant'});
  const overview=selector==='.portfolio-nav';
  if(tip.contains(document.activeElement)) advance.focus({preventScroll:true});
  tour.classList.toggle('tour-overview',overview);
  tour.querySelector('#tour-heading').textContent=overview?help.title:chapters[sectionIndex()][1];
  tip.replaceChildren(message);
  tour.querySelector('.tour-count').textContent=(step+1)+' / '+tips.length;
  if(!step && document.activeElement===prior) advance.focus();
  prior.hidden=!step;
  advance.textContent=overview?tr('Section tips')+' →':step===tips.length-1?tr('Done'):tr('Next');
  tip.parentElement.scrollTop=0;
  scheduleTip();
}
tour.addEventListener('beforetoggle',event=>{
  tourActive=event.newState==='open';
  if(tourActive) {
    // Wait for the open popover to have a measured size before its first paint.
    tour.style.opacity='0';
    tips=sectionTips().filter(([selector])=>tipTarget(selector));
    if(!tips.length) tips.push(['.deck-arrows',tr('Use these arrows to turn the page or move to the next section.')]);
    tips.unshift(['.portfolio-nav',portfolioGuide()]);
    showTip(0);
    shell.addEventListener('scroll',scheduleTip,{capture:true,passive:true});
    addEventListener('resize',scheduleTip);
  } else {
    shell.removeEventListener('scroll',scheduleTip,true);
    removeEventListener('resize',scheduleTip);
  }
});
function closeTips() {tour.hidePopover();help.focus({preventScroll:true});}
dismiss.onclick=closeTips;
prior.onclick=()=>showTip(step-1);
advance.onclick=()=>step===tips.length-1?closeTips():showTip(step+1);
tour.addEventListener('focusout',event=>{
  if(event.relatedTarget && event.relatedTarget!==help && !tour.contains(event.relatedTarget)) tour.hidePopover();
});

function render(focus,startPage=0) {
  if(tourActive) tour.hidePopover();
  const raw=location.hash.slice(1);
  const [section,key,sub]= (raw==='tune-crafter'?'research/tune':raw).split('/');
  current=chapters.some(([id])=>id===section)?section:'main';
  let entryKey=key;
  if(current==='writing') {const known=shelves.find(s=>s.id===key);shelf=known||shelves[0];entryKey=known?sub:key;}
  base=current==='writing'?'writing/'+shelf.id:current;
  currentProject=current==='research'&&cards.has(key)?key:'';
  if(currentProject) lastProject=currentProject;
  tab=currentProject&&['notes','how','references'].includes(sub)?sub:'';
  clearTimeout(previewTimer);previewTab=null;
  closePicker();page=startPage;
  for(const a of rail.querySelectorAll('a')) {
    if(a.hash==='#'+current) a.setAttribute('aria-current','page');else a.removeAttribute('aria-current');
  }
  const openGroup=rail.querySelector('details[open]');
  if(openGroup&&!openGroup.querySelector('[aria-current]')) openGroup.open=false;
  const label=chapters[sectionIndex()][1], bio=current==='main'&&key==='bio';
  const home=current==='main'&&!bio;
  shell.classList.toggle('deck-home',home);
  pointDoor(bio);
  if(languages) languages.hidden=!home;
  const mit=current==='questions'&&key==='mit';
  let content=mit?mediaMap(sub):chapterContent(current,key,entryKey);
  const entries=all('.deck-entry',content);entryCount=entries.length;
  entryIndex=entryKey&&/^\d+$/.test(entryKey)&&entries[Number(entryKey)-1]?Number(entryKey)-1:-1;
  const entryTitle=el=>text('h2,strong',el);
  if(home) title.replaceChildren(...document.querySelector('.hero-headline').cloneNode(true).childNodes);
  else if(mit) title.textContent='MIT Media Lab';
  else title.textContent=currentProject?text('.project-title',cards.get(currentProject)):entryIndex>=0?entryTitle(entries[entryIndex]):bio?tr('About me'):current==='contact'?text('.contact-headline'):label;
  compactLabel.hidden=current!=='publications'||entryIndex>=0;
  if(entryIndex>=0) content=entries[entryIndex];
  else if(!compactLabel.hidden&&compactPapers.checked) content=compactPublications(entries);
  else entries.forEach((el,i)=>{
    const a=link(entryTitle(el),route(base+'/'+(i+1)));
    a.className='deck-entry-link';el.classList.add('deck-index-entry');el.prepend(a);
  });
  back.hidden=!(mit||currentProject||entryIndex>=0||bio);back.href=route(base);
  back.textContent=currentProject?'← All projects':'← '+(current==='writing'?shelf.title:label);
  tabs.hidden=!currentProject;
  if(currentProject) for(const a of tabs.children) {
    const need={how:'.how-panel',references:'.research-refs'}[a.dataset.view];
    a.hidden=!!need&&!cards.get(currentProject).querySelector(need);
    const view=a.dataset.view;a.href=route('research/'+currentProject+(view?'/'+view:''));
    if(view===tab)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current');
  }
  shelfTabs.hidden=!(current==='writing'&&entryIndex<0&&!bio);
  if(!shelfTabs.hidden) {
    for(const a of shelfTabs.children) {if(a.dataset.shelf===shelf.id) a.setAttribute('aria-current','page');else a.removeAttribute('aria-current');}
    if(all('.writing-item',shelf.el).length>=MIN_COVERS) title.append(toggleButton(shelf.id,()=>render(false)));
  }
  shell.dataset.chapter=current;
  flow.replaceChildren(content);flow.scrollTop=0;
  if(!home||!key) shell.querySelector('.deck-page').scrollTop=0;
  layout();
  if(focus) {
    const selected=key&&flow.querySelector('.work-nav [aria-current]');
    (selected||title).focus({preventScroll:true});
    if(selected) selected.scrollIntoView({block:'nearest'});
  }
}
function go(path) {location.hash=path;}
flow.addEventListener('focusin',event=>{
  if(pages===1) return;
  const offset=event.target.getBoundingClientRect().left-frame.getBoundingClientRect().left;
  const target=Math.max(0,Math.min(pages-1,page+Math.floor((offset+5)/pageStep())));
  if(page!==target) {page=target;layout();}
});
function turnPage(direction) {
  const target=page+direction;
  if(target<0||target>=pages) return false;
  page=target;layout();title.focus({preventScroll:true});return true;
}
function move(direction) {
  if(turnPage(direction)) return;
  if(location.hash==='#main/bio'&&direction<0) {go('main');return;}
  if(entryIndex>=0) {
    const i=entryIndex+direction;
    go(i<0||i>=entryCount?base:base+'/'+(i+1));return;
  }
  if(currentProject) {
    const keys=Array.from(cards.keys()), i=keys.indexOf(currentProject)+direction;
    go(i<0?'research':i>=keys.length?'code':'research/'+keys[i]);return;
  }
  if(current==='writing') {
    const s=shelves[shelves.indexOf(shelf)+direction];
    if(s) {go('writing/'+s.id);return;}
  }
  const dest=chapters[sectionIndex()+direction];if(dest) go(dest[0]);
}
previous.onclick=()=>move(-1);next.onclick=()=>move(1);

// Keep scrolling within Publications. Only the deck controls can cross sections.
function pagingPublications() {
  return current==='publications' && entryIndex<0 && pages>1 && !tourActive;
}
function dominantDelta(x,y) {return Math.abs(x)>Math.abs(y)?x:y;}
const gestureThreshold=40;
let wheelDistance=0, wheelTimer, swipeStart;
frame.addEventListener('wheel',event=>{
  if(!pagingPublications()||event.ctrlKey||event.metaKey||event.defaultPrevented) return;
  const delta=dominantDelta(event.deltaX,event.deltaY);
  const unit=event.deltaMode===1?16:event.deltaMode===2?frame.clientHeight:1;
  // A trackpad keeps sending momentum events after the fingers lift.
  clearTimeout(wheelTimer);
  wheelTimer=setTimeout(()=>{wheelDistance=0;},160);
  if(delta*wheelDistance<0) wheelDistance=0;
  if(Math.abs(wheelDistance)>=gestureThreshold) return;
  wheelDistance+=delta*unit;
  if(Math.abs(wheelDistance)>=gestureThreshold) turnPage(Math.sign(wheelDistance));
},{passive:true});
frame.addEventListener('touchstart',event=>{
  swipeStart=pagingPublications()&&event.touches.length===1?event.touches[0]:null;
},{passive:true});
frame.addEventListener('touchend',event=>{
  const start=swipeStart, end=event.changedTouches[0];
  swipeStart=null;
  if(!start||!pagingPublications()||event.defaultPrevented||!getSelection().isCollapsed) return;
  const distance=dominantDelta(start.clientX-end.clientX,start.clientY-end.clientY);
  if(Math.abs(distance)>=gestureThreshold) turnPage(Math.sign(distance));
},{passive:true});
addEventListener('keydown',event=>{
  if(event.defaultPrevented||event.altKey||event.metaKey||event.ctrlKey||event.shiftKey) return;
  if(tourActive) {
    if(event.key==='Escape') {event.preventDefault();closeTips();return;}
    if(event.key==='ArrowRight' && step+1<tips.length) showTip(step+1);
    if(event.key==='ArrowLeft' && step) showTip(step-1);
    if(['ArrowLeft','ArrowRight'].includes(event.key)) event.preventDefault();
    return;
  }
  if(event.target.closest('select,input,textarea,video,.project-gallery,#flock-dock,.portfolio-nav')) return;
  if(event.key==='Escape'&&rail.contains(event.target)) {
    const group=rail.querySelector('details[open]');
    if(picker.getAttribute('aria-expanded')==='true') {closePicker();picker.focus();}
    else if(group) {group.open=false;group.querySelector('summary').focus();}
    return;
  }
  if(pagingPublications()&&(event.key==='ArrowDown'||event.key==='ArrowUp')) {
    event.preventDefault();turnPage(event.key==='ArrowDown'?1:-1);
  }
  if(event.key==='ArrowRight'||event.key==='ArrowLeft') {event.preventDefault();move(event.key==='ArrowRight'?1:-1);}
  if(event.key==='Escape'&&currentProject) {
    event.preventDefault();clearTimeout(previewTimer);
    if(previewTab!==null) {previewTab=null;showProjectTab(tab);}
    else go(tab?'research/'+currentProject:'research');
  }
});
addEventListener('hashchange',()=>render(true));
document.body.append(shell);
document.documentElement.classList.add('classic-active');
render(false);
new ResizeObserver(layout).observe(frame);
document.fonts?.ready.then(layout);
