import { projectScene } from './project-motion.js';

const chapters = [
  ['main','Introduction'],['highlights','Highlights'],['research','Projects'],
  ['code','Code & demos'],['publications','Publications'],['education','Education'],
  ['cv','Experience'],['skills','Skills'],['contact','Contact']
];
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

const shell=node('div','classic-deck');
shell.innerHTML='<div class="deck-layout"><nav class="deck-chapters" aria-label="Sections"></nav><main class="deck-page" aria-label="Square portfolio">'+
  '<div class="deck-heading"><label class="chapter-picker">Section <select></select></label><a class="deck-back" href="?view=classic#research">← All projects</a><h1 tabindex="-1"></h1><nav class="deck-tabs" aria-label="Project details" hidden></nav></div>'+
  '<div class="deck-window"><div class="deck-flow"></div></div></main></div>'+
  '<div class="deck-status"><span class="deck-counter" aria-live="polite" aria-atomic="true"></span>'+
  '<div class="deck-arrows"><button type="button" aria-label="Previous page">← <span>Previous</span></button><button type="button" aria-label="Next page"><span>Next</span> →</button></div>'+
  '<progress aria-label="Section progress"></progress></div>';
const rail=shell.querySelector('.deck-chapters'), picker=shell.querySelector('select');
const title=shell.querySelector('h1'), back=shell.querySelector('.deck-back');
const frame=shell.querySelector('.deck-window'), flow=shell.querySelector('.deck-flow');
const counter=shell.querySelector('.deck-counter'), progress=shell.querySelector('progress');
const [previous,next]=shell.querySelectorAll('.deck-arrows button');
const header=document.querySelector('header.nav');
shell.prepend(header);
header.querySelector('[aria-current]').removeAttribute('aria-current');
header.querySelector('[data-view="classic"]').setAttribute('aria-current','page');
shell.prepend(document.getElementById('flock-sky'));
shell.querySelector('.deck-status').append(document.getElementById('flock-dock'));
for(const [id,label] of chapters) {
  rail.append(link(label,route(id)));picker.add(new Option(label,id));
}
const skips=document.querySelector('.skip-link');
title.id='classic-heading';skips.href='#classic-heading';
skips.addEventListener('click',event=>{event.preventDefault();title.focus();});
let current='', currentProject='', tab='', page=0, pages=1, entryIndex=-1, entryCount=0;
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
function chapterContent(id) {
  if(id==='research') return currentProject ? projectDetail(currentProject,tab) : projectIndex();
  if(id==='main') {
    const intro=node('div','deck-intro');
    intro.append(document.querySelector('.hero-inner .intro-portrait').cloneNode(true));
    const bio=text('.hero-desc');
    intro.append(node('p','deck-byline',text('.hero-label')),document.querySelector('.pub-top').cloneNode(true),document.querySelector('.hero-photos').cloneNode(true),node('p','deck-bio',bio));
    const brief=node('div','deck-brief');brief.append(node('p','',bio.split('. ')[0]+'.'),link('Full introduction →',route('main/bio')));intro.append(brief);
    const links=linksFrom('.hero-ctas a');
    for(const a of links.children) {
      if(a.hash==='#tune-crafter') a.href=route('research/tune');
      if(a.hash==='#contact') a.href=route('contact');
      if(a.hash==='#coursework') a.href='/?view=vertical#coursework';
    }
    intro.append(links);return intro;
  }
  if(id==='highlights') return summaryList(all('.highlight'),item=>{
    const el=node('div','deck-entry');
    el.append(node('span','deck-date',text('.highlight-year',item)),item.querySelector('p').cloneNode(true));return el;
  });
  if(id==='code') {
    const group=node('div','deck-code');
    group.append(linksFrom('.work-samples a,.github-toggle > a'));
    group.append(summaryList(all('.repo-card'),item=>{
      const el=entry(text('.repo-lang',item),text('.repo-name',item),text('.repo-desc',item));
      const repository=item.matches('a[href]')?item:item.querySelector('a.repo-name');
      if(repository) el.querySelector('h2').replaceChildren(link(text('.repo-name',item),repository.getAttribute('href')));
      const reports=linksFrom('a.repo-report',item);if(reports.childElementCount) el.append(reports);
      return el;
    }));return group;
  }
  if(id==='publications') return summaryList(all('.pub-item'),item=>entry(text('.pub-year',item),text('h3',item),[text('.pub-venue',item),text('.pub-brief',item)].filter(Boolean).join('. '),linksFrom('a',item)));
  if(id==='education'||id==='cv') {const list=summaryList(all('#'+id+' .timeline-item'),item=>{
    const el=entry(text('.timeline-date',item),text('.timeline-role',item),[text('.timeline-org',item),text('.project-desc',item)].filter(Boolean).join('. '));
    for(const media of all('.project-gallery',item)) el.append(media.cloneNode(true));
    return el;
  });
    const map=document.querySelector('#'+id+' .work-map');
    if(map) {const copy=map.cloneNode(true);copy.classList.remove('reveal');list.prepend(copy);}
    return list;
  }
  if(id==='skills') return summaryList(all('.skill-group'),item=>entry('',text('h3',item),all('.skill-tag',item).map(el=>el.textContent.trim()).join(' · ')));
  const group=node('div','deck-contact');
  group.append(node('p','deck-bio',text('.contact-desc')),linksFrom('.contact-links a'),node('p','deck-date',text('.footer-text')));
  return group;
}
function sectionIndex() {return chapters.findIndex(([id])=>id===current);}
function updateControls() {
  const i=sectionIndex(), keys=Array.from(cards.keys()), detailIndex=keys.indexOf(currentProject);
  previous.disabled=page===0 && i===0 && location.hash!=='#main/bio';
  next.disabled=page===pages-1 && i===chapters.length-1;
  const context=currentProject?'Project '+(detailIndex+1)+' of '+keys.length:'Section '+(i+1)+' of '+chapters.length;
  counter.textContent=context+(pages>1?' · Page '+(page+1)+' of '+pages:'');
  progress.max=chapters.length;progress.value=i+1;
}
function layout() {
  if(!frame.clientWidth || !frame.clientHeight) return;
  flow.classList.remove('deck-tight','deck-paged');
  flow.style.transform='';
  if(flow.querySelector('.project-videos,.project-gallery')) {page=0;pages=1;updateControls();return;}
  // Publications keep their briefs and page instead of shrinking to titles.
  if(current!=='publications' && flow.scrollHeight>frame.clientHeight+1) flow.classList.add('deck-tight');
  if(flow.scrollHeight>frame.clientHeight+1) flow.classList.add('deck-paged');
  const step=frame.clientWidth+24;
  pages=Math.max(1,Math.ceil((flow.scrollWidth+24-1)/step));
  page=Math.min(page,pages-1);
  if(page) flow.style.transform='translateX('+(-page*step)+'px)';
  updateControls();
}
function render(focus) {
  const raw=location.hash.slice(1);
  const [section,key,sub]= (raw==='tune-crafter'?'research/tune':raw).split('/');
  current=chapters.some(([id])=>id===section)?section:'main';
  currentProject=current==='research'&&cards.has(key)?key:'';
  if(currentProject) lastProject=currentProject;
  tab=currentProject&&['notes','how','references'].includes(sub)?sub:'';
  clearTimeout(previewTimer);previewTab=null;
  picker.value=current;page=0;
  for(const a of rail.children) {
    if(a.hash==='#'+current) a.setAttribute('aria-current','page');else a.removeAttribute('aria-current');
  }
  const label=chapters[sectionIndex()][1], bio=current==='main'&&key==='bio';
  let content=chapterContent(current);
  const entries=all('.deck-entry',content);entryCount=entries.length;
  entryIndex=key&&/^\d+$/.test(key)&&entries[Number(key)-1]?Number(key)-1:-1;
  const entryTitle=el=>text('h2,strong',el);
  title.textContent=currentProject?text('.project-title',cards.get(currentProject)):entryIndex>=0?entryTitle(entries[entryIndex]):bio?'About my work':current==='main'?text('.hero-headline'):current==='contact'?text('.contact-headline'):label;
  if(entryIndex>=0) content=entries[entryIndex];
  else if(bio) content=node('p','deck-bio',text('.hero-desc'));
  else entries.forEach((el,i)=>{
    const a=link(entryTitle(el),route(current+'/'+(i+1)));
    a.className='deck-entry-link';el.classList.add('deck-index-entry');el.prepend(a);
  });
  back.hidden=!(currentProject||entryIndex>=0||bio);back.href=route(current);
  back.textContent=currentProject?'← All projects':'← '+label;
  tabs.hidden=!currentProject;
  if(currentProject) for(const a of tabs.children) {
    const need={how:'.how-panel',references:'.research-refs'}[a.dataset.view];
    a.hidden=!!need&&!cards.get(currentProject).querySelector(need);
    const view=a.dataset.view;a.href=route('research/'+currentProject+(view?'/'+view:''));
    if(view===tab)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current');
  }
  shell.dataset.chapter=current;
  flow.replaceChildren(content);flow.scrollTop=0;
  layout();if(focus) title.focus({preventScroll:true});
}
function go(path) {location.hash=path;}
flow.addEventListener('focusin',event=>{
  if(pages===1) return;
  const offset=event.target.getBoundingClientRect().left-frame.getBoundingClientRect().left;
  const target=Math.max(0,Math.min(pages-1,page+Math.floor((offset+5)/(frame.clientWidth+24))));
  if(page!==target) {page=target;layout();}
});
function move(direction) {
  const target=page+direction;
  if(target>=0&&target<pages) {page=target;layout();title.focus({preventScroll:true});return;}
  if(location.hash==='#main/bio'&&direction<0) {go('main');return;}
  if(entryIndex>=0) {
    const i=entryIndex+direction;
    go(i<0||i>=entryCount?current:current+'/'+(i+1));return;
  }
  if(currentProject) {
    const keys=Array.from(cards.keys()), i=keys.indexOf(currentProject)+direction;
    go(i<0?'research':i>=keys.length?'code':'research/'+keys[i]);return;
  }
  const dest=chapters[sectionIndex()+direction];if(dest) go(dest[0]);
}
previous.onclick=()=>move(-1);next.onclick=()=>move(1);
picker.onchange=()=>go(picker.value);
addEventListener('keydown',event=>{
  if(event.defaultPrevented||event.altKey||event.metaKey||event.ctrlKey||event.shiftKey||event.target.closest('select,input,textarea,video,.project-gallery,#flock-dock,.portfolio-nav')) return;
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
