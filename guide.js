const sections = [
  ['main','About'], ['selected','Selected work'], ['cv','Experience'],
  ['research','All projects'], ['publications','Publications'], ['education','Education'],
  ['coursework','AI & HPC coursework'], ['skills','Skills'], ['contact','Contact']
];
const featured = ['tune','cockpit','gpu','samsung'];
const groups = [
  // Within a group, rows follow this order: strongest work first.
  ['AI & systems', ['detector','gamma','mining','dream']],
  ['HCI & design', ['nomads','bmw','naviband','emoplay','codesign','rangoli','situated','vr','flora','design','nightscape']],
  ['Courses & student life', ['aicompass','cityevents','teachme','eitlife']],
  ['Other projects', []]
];
const byId = id => document.getElementById(id);
const selected = document.createElement('section');
selected.id = 'selected';
selected.innerHTML = '<div class="section-inner"><div class="section-header">' +
  '<span class="section-number"></span><h2 class="section-title">Selected work</h2></div></div>';
byId('main').after(selected, byId('cv'));
byId('coursework').classList.add('cinema');
byId('education').after(byId('coursework'));
document.querySelector('.skip-link').href = '#main';
document.querySelector('#research .section-title').textContent = 'All projects';

function projectRow(card) {
  const row = document.createElement('details');
  row.className = 'guide-row';
  const summary = document.createElement('summary');
  const src = card.querySelector('img')?.getAttribute('src') ||
    (card.querySelector('.cover-bmw') && '/images/bmw-braking.jpg');
  // Rows without a picture keep the same slot, so titles stay aligned.
  const image = src ? new Image() : document.createElement('span');
  image.className = 'guide-thumb';
  if (src) {
    image.alt = '';
    image.loading = 'lazy';
    image.src = src;
  }
  summary.append(image);
  for (const name of ['title','year','desc']) {
    const span = document.createElement('span');
    span.className = 'guide-' + name;
    span.textContent = card.querySelector('.project-' + name)?.textContent.trim() || (name === 'year' ? '—' : '');
    summary.append(span);
  }
  // The original reveal threshold can exceed the viewport for a long open card.
  card.classList.remove('reveal');
  row.append(summary, card);
  for (const video of card.querySelectorAll('video')) {
    const source = video.getAttribute('src');
    function syncVideo() {
      if (row.open) video.src = source;
      else {
        video.pause();
        video.removeAttribute('src');
        video.load();
      }
    }
    syncVideo();
    row.addEventListener('toggle', syncVideo);
  }
  return row;
}

const grid = document.querySelector('#research .projects-grid');
const lists = groups.map(([name,keys]) => ({name, keys, rows:[]}));
for (const card of grid.querySelectorAll(':scope > article')) {
  const key = card.querySelector('.source-note')?.dataset.project;
  const row = projectRow(card);
  if (featured.includes(key)) selected.firstElementChild.append(row);
  else {
    const group = lists.find(list => list.keys.includes(key)) || lists.at(-1);
    group.rows[group.keys.includes(key) ? group.keys.indexOf(key) : group.rows.length] = row;
  }
}
for (const {name,rows} of lists) {
  if (!rows.some(Boolean)) continue;
  const heading = document.createElement('h3');
  heading.textContent = name;
  grid.append(heading, ...rows.filter(Boolean));
}

const nav = document.createElement('nav');
nav.className = 'guide-nav';
nav.setAttribute('aria-label', 'Sections');
const picker = document.createElement('select');
picker.setAttribute('aria-label', 'Section');
nav.append(picker);
const entries = sections.map(([id,label], index) => {
  const section = byId(id);
  const number = section.querySelector('.section-number');
  if (number) number.textContent = String(index + 1).padStart(2,'0');
  const link = document.createElement('a');
  link.href = '#' + id;
  link.textContent = label;
  nav.append(link);
  picker.add(new Option(label,id));
  return {section, link};
});
byId('main').before(nav);
picker.addEventListener('change', () => {
  if (location.hash === '#' + picker.value) byId(picker.value).scrollIntoView();
  else location.hash = picker.value;
});

function updateSection() {
  const line = document.querySelector('header.nav').offsetHeight + picker.offsetHeight + 32;
  let current = entries[0];
  for (const entry of entries) {
    if (entry.section.getBoundingClientRect().top <= line) current = entry;
  }
  if (scrollY + innerHeight >= document.documentElement.scrollHeight - 2) current = entries.at(-1);
  if (current.link.hasAttribute('aria-current')) return;
  nav.querySelector('[aria-current]')?.removeAttribute('aria-current');
  current.link.setAttribute('aria-current','location');
  picker.value = current.section.id;
}

// Open before the existing smooth-scroll handler measures its destination.
document.addEventListener('click', event => {
  const link = event.target.closest('a[href^="#"]');
  const row = link && byId(link.hash.slice(1))?.closest('.guide-row');
  if (!row) return;
  row.open = true;
  // Smooth-scroll handler preventDefaults and never sets the hash; keep deep links shareable.
  if (location.hash !== link.hash) history.pushState(null, '', link.hash);
}, true);
function followHash() {
  const target = location.hash === '#whats-new' ? byId('main') : byId(location.hash.slice(1));
  const row = target?.closest('.guide-row');
  if (row) row.open = true;
  target?.scrollIntoView();
}
addEventListener('hashchange', followHash);
addEventListener('scroll', updateSection, {passive:true});
addEventListener('resize', updateSection);
new ResizeObserver(updateSection).observe(document.body);
// Hide/rail CSS stays inert until the DOM transform is done (classic-active pattern).
document.documentElement.classList.add('guide-active');
const settle = () => { followHash(); updateSection(); };
requestAnimationFrame(settle);
addEventListener('load', settle);
