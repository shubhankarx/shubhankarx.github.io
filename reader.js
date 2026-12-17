// Publications open here, on the same page, as page images.
(() => {
  let box, opener;
  const close = () => { if (!box) return; box.remove(); box = null; document.documentElement.classList.remove('reading'); opener?.focus(); };
  const leave = () => history.state?.reader ? history.back() : close();
  // GoatCounter ignores localhost, so a local preview is never counted.
  const logOpen = id => window.goatcounter?.count?.({ path: 'paper-open-' + id, title: 'Opened paper: ' + id, event: true });

  async function open(id, title) {
    const pages = (await (await fetch('/reader-pages/index.json')).json())[id];
    if (!pages || box) return;
    box = document.createElement('div');
    box.className = 'reader'; box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true'); box.setAttribute('aria-label', title);
    box.innerHTML = '<header><strong></strong><span></span><button type="button">Close</button></header><div class="reader-pages" tabindex="0"></div>';
    box.querySelector('strong').textContent = title;
    box.querySelector('span').textContent = pages + ' pages';
    const list = box.querySelector('.reader-pages');
    for (let n = 1; n <= pages; n++) {
      const img = new Image();
      img.loading = 'lazy'; img.draggable = false; img.width = 992; img.height = 1403;
      img.alt = `${title}, page ${n} of ${pages}`; img.src = `/reader-pages/${id}/${n}.jpg`;
      list.append(img);
    }
    box.querySelector('button').onclick = leave;
    box.addEventListener('contextmenu', e => e.preventDefault());
    box.addEventListener('dragstart', e => e.preventDefault());
    document.body.append(box);
    document.documentElement.classList.add('reading');
    history.pushState({ reader: id }, '');
    list.focus();
    logOpen(id);
  }

  // Delegated, so links copied into other site views work too.
  document.addEventListener('click', e => {
    const link = e.target.closest('a[href^="#read-"]');
    if (!link) return;
    e.preventDefault(); e.stopPropagation(); opener = link;
    const id = link.getAttribute('href').slice(6);
    // Copied links lose data-title, so read it from the original.
    open(id, document.querySelector(`a[href="#read-${id}"][data-title]`)?.dataset.title || 'Paper');
  }, true);
  addEventListener('popstate', close);
  addEventListener('keydown', e => {
    if (!box) return;
    if (e.key === 'Escape') leave();
    if ((e.ctrlKey || e.metaKey) && ['s', 'p', 'c', 'a'].includes(e.key.toLowerCase())) e.preventDefault();
  });
})();
