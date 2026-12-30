// 2099. Each object has a position in the illustration (percent), a label,
// a title, a link and a small preview. The four section links live in home.html.
import { all, one, calm } from './pieces.js';

const objects = {
  research: [
    [16, 29, 'Poster', 'Which References Survive?', 'Read the paper', '/paper.html?id=search', '/reader-pages/search/1.jpg'],
    [59, 78, 'Paper', 'Asking for What Is Already There', 'Read the paper', '/paper.html?id=sources', '/reader-pages/sources/1.jpg'],
    [91, 23, 'Presentation', 'Tune Crafter', 'Read my thesis', '/paper.html?id=tune', '/images/gallery/tune-crafter-02.jpg'],
  ],
  labs: [
    [36, 56, 'Gesture', 'Control music by hand', 'Try Tune Crafter', '/Tune-Crafter/', '/images/gallery/tune-crafter-02.jpg'],
    [66, 35, 'Face', 'EmoPlay', 'Teach it with faces', '/case/face-emotion-detector.html#loop', '/images/case/emoplay-teach.jpg'],
    [13, 59, 'Flock', 'Steer a flock of birds', 'Run the simulation', '/boids.html', '/images/case/flock.jpg'],
    [14, 75, 'Car', 'When do drivers brake?', 'Read the simulator study', '/paper.html?id=braking', '/images/project/bmw-simulator-setup.jpg'],
    [87, 60, 'Waveform', 'From faders to gestures', 'Read my thesis', '/paper.html?id=tune', '/images/gallery/tune-crafter-03.jpg'],
    [12, 25, 'Assistant', 'Talk to my work', 'Ask a question', '/talk.html', '/images/shubhankar-profile.jpg'],
  ],
  design: [
    [57, 29, 'Prototype', 'NaviBand', 'See the paper prototype', '/design.html#naviband', '/images/case/nb-arrow.jpg'],
    [17, 15, 'Sketches', 'Interactive sketches', 'Try the sketches', '/design.html#sketches', '/images/case/nb-sketch.jpg'],
    [20, 42, 'Printer', 'Rangoli', 'See the 3D prints', '/design.html#rangoli', '/images/rangoli-print.jpg'],
    [49, 92, 'Pencil', 'Rounded Tool', 'See the drawing tool', '/design.html#tool', '/images/gallery/rounded-tool-02.jpg'],
    [83, 66, 'XR', 'Cardboard VR', 'Explore the virtual worlds', '/design.html#cardboard', '/images/gallery/vr-apollo-cover.jpg'],
  ],
  mosaic: [
    [75.7, 42.4, 'Vinyl', 'My songs', 'Show my tracks', '#in-music', 'record'],
    [10.6, 46, 'Books', 'My bookshelf', 'Browse the books', '/classic.html?view=mosaic#mosaic-books', '/images/writing/book-worlds-i-see.jpg'],
    [20, 66, 'Photos', 'Places I’ve worked and studied', 'Explore the photos', '/classic.html?view=mosaic#mosaic-experience', '/images/gallery/graduation-01.jpg'],
    [45, 61, 'Notebook', 'My poems', 'Read the poems', '#in-poetry', 'notebook'],
    [38, 77.5, 'Piano', 'My XR desk', 'Step into my room', '/desk.html', 'keys'],
  ],
};

const rooms = all('#rooms .room'), dialog = document.querySelector('#room-viewer');
const find = selector => one(selector, dialog);
const markers = find('.markers'), picker = find('.picker'), scene = find('.scene img'), item = find('.item');
const target = find('.detail a'), section = find('footer a'), close = find('.close');
let index = 0, selected, opener;

function preview(media, label) {
  if (media.startsWith('/')) {
    const image = new Image();
    image.src = media;
    image.alt = '';
    image.className = label.toLowerCase();
    return image;
  }
  const object = document.createElement('div');
  object.className = media;
  if (media === 'keys') {
    for (let k = 0; k < 14; k++) {
      const key = document.createElement('span');
      if (![2, 6].includes(k % 7)) key.dataset.black = '';
      object.append(key);
    }
  }
  if (media === 'notebook') object.textContent = '“';
  return object;
}

function pick(i) {
  if (selected === i) return;
  selected = i;
  const [, , label, title, action, path, media] = objects[rooms[index].dataset.room][i];
  for (const group of [markers, picker]) {
    all('button', group).forEach((button, n) => button.setAttribute('aria-pressed', n === i));
  }
  item.replaceChildren(preview(media, label));
  find('.detail h3').textContent = title;
  target.textContent = action + (path.startsWith('#') ? ' ↓' : ' ↗');
  target.href = path;
  // Lift the preview from the chosen object, including when picked by name.
  item.getAnimations().forEach(animation => animation.cancel());
  if (calm.matches) return;
  const from = markers.children[i].getBoundingClientRect(), to = item.getBoundingClientRect();
  const x = from.x + (from.width - to.width) / 2 - to.x;
  const y = from.y + (from.height - to.height) / 2 - to.y;
  item.animate([
    {opacity: .2, transform: `translate(${x}px, ${y}px) scale(.26) rotate(-8deg)`},
    {opacity: 1, transform: 'none'}
  ], {duration: 340, easing: 'cubic-bezier(.18,.75,.19,1)'});
}

function visit(n) {
  index = (n + rooms.length) % rooms.length;
  selected = null;
  const room = rooms[index], key = room.dataset.room, name = one('span', room).textContent;
  const picture = one('img', room);
  scene.alt = picture.alt;
  scene.src = '/home/rooms/' + key + '.webp';
  section.href = one('a', room).href;
  section.textContent = 'Open ' + name + ' ↗';
  find('#room-title').textContent = name;
  markers.replaceChildren();
  picker.replaceChildren();
  objects[key].forEach(([x, y, label], i) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = label;
    button.onclick = () => pick(i);
    picker.append(button);
    const marker = document.createElement('button'), tip = document.createElement('span');
    marker.type = 'button';
    marker.setAttribute('aria-label', 'Pick up ' + label.toLowerCase());
    marker.style.left = x + '%';
    marker.style.top = y + '%';
    marker.onclick = () => pick(i);
    tip.textContent = label;
    marker.append(tip);
    markers.append(marker);
  });
  if (!dialog.open) dialog.showModal();
  dialog.scrollTop = 0;
  pick(0);
}

rooms.forEach((room, i) => {
  one('button', room).onclick = event => {
    opener = event.currentTarget;
    visit(i);
  };
});
close.onclick = () => dialog.close();
target.addEventListener('click', event => {
  if (!target.hash.startsWith('#in-') || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  opener = document.querySelector(target.hash);
  dialog.close();
});
find('.next').onclick = () => visit(index + 1);
find('.prev').onclick = () => visit(index - 1);
dialog.addEventListener('close', () => opener.focus({preventScroll: true}));
dialog.addEventListener('click', event => { if (event.target === dialog) dialog.close(); });
dialog.addEventListener('keydown', event => {
  if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
  event.preventDefault();
  visit(index + (event.key === 'ArrowLeft' ? -1 : 1));
  close.focus({preventScroll: true});
});
