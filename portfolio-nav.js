const portfolioMenu = document.querySelector('.portfolio-nav');
if (portfolioMenu) {
  const trigger = portfolioMenu.querySelector('summary');
  document.addEventListener('pointerdown', event => {
    if (portfolioMenu.open && !portfolioMenu.contains(event.target)) portfolioMenu.open = false;
  });
  portfolioMenu.addEventListener('focusout', event => {
    if (event.relatedTarget && !portfolioMenu.contains(event.relatedTarget)) portfolioMenu.open = false;
  });
  portfolioMenu.addEventListener('keydown', event => {
    if (event.key === 'Escape' && portfolioMenu.open) {
      event.preventDefault();
      portfolioMenu.open = false;
      trigger.focus();
    }
  });
  portfolioMenu.addEventListener('click', event => {
    if (event.target.closest('a')) {
      portfolioMenu.open = false;
      trigger.focus();
    }
  });
}
