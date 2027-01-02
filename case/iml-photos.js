// Label and prediction have separate colours. A matching name and a check mark
// keep the same information available in the portfolio's black-and-white mode.
window.ImlPhotos = (() => {
  // Use the same face drawing as the Smile Shutter on the case page.
  const poses = new Map([
    ['smile', [1, .25]], ['happy', [1, .25]], ['neutral', [0, 0]],
    ['surprise', [0, 1]], ['surprised', [0, 1]], ['angry', [-1, .08]], ['anger', [-1, .08]],
    ['sad', [-.8, 0]], ['fearful', [-.65, .92]], ['disgusted', [-.9, .44]]
  ]);
  function badge(node, name) {
    const key = name.trim().toLowerCase();
    tag(node, key);
    let canvas = node.querySelector('.iml-badge');
    if (!poses.has(key) || !window.ImlFace) { canvas?.remove(); return; }
    if (canvas?.dataset.face === key) return;
    if (!canvas) {
      canvas = document.createElement('canvas');
      canvas.width = canvas.height = 96;
      canvas.className = 'iml-badge';
      canvas.setAttribute('aria-hidden', 'true');
      node.append(canvas);
    }
    canvas.dataset.face = key;
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, 96, 96);
    ImlFace.draw(ctx, 48, 48, 45, ...poses.get(key), { ink: '#151515', pupils: true, lw: 5 });
  }
  function tile() {
    const card = document.createElement('div');
    card.className = 'iml-tile';
    const image = new Image(), label = document.createElement('span'), result = document.createElement('div');
    image.alt = '';
    label.className = 'iml-given';
    result.className = 'iml-guess';
    result.hidden = true;
    card.append(image, label, result);
    return card;
  }
  function tag(node, name) {
    node.dataset.expression = name.trim().toLowerCase();
  }
  function assign(card, name) {
    const label = card.querySelector('.iml-given');
    label.textContent = name;
    tag(label, name);
    badge(card, name);
  }
  function predict(card, name, score) {
    const result = card.querySelector('.iml-guess');
    result.hidden = !name;
    if (!name) return;
    const given = card.querySelector('.iml-given').textContent;
    const match = !given ? '' : given === name ? '✓' : '×';
    tag(result, name);
    const meter = document.createElement('span');
    meter.textContent = match + ' ' + Math.round(score * 100) + '%';
    result.replaceChildren(name, meter);
    result.style.setProperty('--strength', score * 100 + '%');
  }
  return { tile, tag, badge, assign, predict };
})();
