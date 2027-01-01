// The film: it plays, without sound, while most of it is on the screen. The chapters jump to a part, and the link leads to the work shown.
const film = document.querySelector('#film'), video = film.querySelector('video'), play = film.querySelector('.play'), link = film.querySelector('.go a');
const chapters = [...film.querySelectorAll('.chapters button')], marks = chapters.map(chapter => chapter.appendChild(document.createElement('i')));
const starts = chapters.map(chapter => Number(chapter.dataset.at)), LENGTH = 60;
const small = matchMedia('(max-width: 700px)'), calm = matchMedia('(prefers-reduced-motion: reduce)');
let wanted = !calm.matches, seen = false, now = -1, painting = 0;

function source() {
  const at = video.currentTime, shape = small.matches ? 'tall' : 'wide';
  video.poster = `/videos/film-${shape}.jpg?v=1`;
  video.src = `/videos/film-${shape}.mp4?v=1`;
  if (at) video.currentTime = at;
  run();
}
function run() {
  if (wanted && seen && !document.hidden) video.play().catch(error => { if (error.name === 'NotAllowedError') { wanted = false; told(); } }); else video.pause();
  told();
}
const told = () => { play.textContent = wanted ? 'Pause' : 'Play'; };
function paint(time = video.currentTime) {
  let current = starts.length - 1; while (current > 0 && starts[current] > time) current--;
  marks.forEach((mark, i) => { mark.style.transform = `scaleX(${i > current ? 0 : Math.min(1, Math.max(0, (time - starts[i]) / ((starts[i + 1] ?? LENGTH) - starts[i])))})`; });
  if (current !== now) {
    now = current;
    chapters.forEach((chapter, i) => { if (i === now) chapter.setAttribute('aria-current', 'true'); else chapter.removeAttribute('aria-current'); });
    link.href = chapters[now].dataset.href; link.textContent = chapters[now].dataset.go;
  }
}
const follow = () => { paint(); painting = video.paused ? 0 : requestAnimationFrame(follow); };
const toggle = () => { wanted = !wanted; run(); };

play.addEventListener('click', toggle);
video.addEventListener('click', toggle);
video.addEventListener('play', () => { if (!painting) follow(); });
video.addEventListener('seeked', () => paint());
// A chapter opens on its picture, just after the dots have arrived. With reduced motion it stays still there.
chapters.forEach((chapter, i) => chapter.addEventListener('click', () => { const at = starts[i] + (wanted ? 0 : 2); video.currentTime = at; paint(at); run(); }));
small.addEventListener('change', source);
document.addEventListener('visibilitychange', run);
new IntersectionObserver(entries => { seen = entries.at(-1).isIntersecting; run(); }, {threshold: .4}).observe(video);
// Nothing of the film is fetched until the reader is near it.
new IntersectionObserver((entries, watch) => { if (entries.some(entry => entry.isIntersecting)) { watch.disconnect(); source(); } }, {rootMargin: '300px'}).observe(video);
told(); paint();
