const shelf = document.querySelector('.biz .reading .shelf');
if (shelf) {
  const books = [...shelf.querySelectorAll('button')], threads = books.map(b => document.getElementById(b.getAttribute('aria-controls')));
  threads[0].parentNode.classList.add('js');
  const pull = (i, focus) => { books.forEach((b, k) => { b.setAttribute('aria-selected', k === i); b.tabIndex = k === i ? 0 : -1; threads[k].hidden = k !== i; }); if (focus) { books[i].focus({ preventScroll: true }); const b = books[i]; shelf.scrollTo({ left: b.offsetLeft - shelf.clientWidth / 2 + b.offsetWidth / 2, behavior: 'smooth' }); } };
  books.forEach((b, i) => { b.addEventListener('click', () => pull(i, true)); b.addEventListener('keydown', e => { const go = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: books.length - 1 }[e.key]; if (go !== undefined) { e.preventDefault(); pull((go + books.length) % books.length, true); } }); });
  pull(1);
}
const hall = document.querySelector('.biz .students .hall');
if (hall) {
  const people = [...hall.querySelectorAll('.p')], buttons = [...hall.querySelectorAll('.traits button')], count = hall.querySelector('.count');
  const light = b => { const on = new Set(b.dataset.seats.split(',').map(Number)); people.forEach(p => p.classList.toggle('on', on.has(+p.dataset.n))); buttons.forEach(x => x.setAttribute('aria-pressed', x === b)); count.querySelector('b').textContent = `${on.size} of 30`; count.querySelector('span').textContent = b.querySelector('span').textContent.toLowerCase(); };
  buttons.forEach(b => b.addEventListener('click', () => light(b))); light(buttons.find(b => b.getAttribute('aria-pressed') === 'true') || buttons[0]);
}
