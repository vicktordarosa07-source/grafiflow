// Preserve authentication callbacks and the installed application's entry point.
const url = new URL(window.location.href);
const isAuthCallback = /(?:access_token|refresh_token|error_description|type=recovery)/.test(url.hash) || url.searchParams.has('code');
const isInstalled = window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
if (isAuthCallback || isInstalled) window.location.replace(`/app.html${url.search}${url.hash}`);

document.querySelectorAll('[data-cycle]').forEach((button) => {
  button.addEventListener('click', () => {
    const cycle = button.dataset.cycle;
    document.querySelectorAll('[data-cycle]').forEach((item) => {
      const selected = item.dataset.cycle === cycle;
      item.classList.toggle('active', selected);
      item.setAttribute('aria-pressed', String(selected));
    });
    document.querySelectorAll('.plan-price').forEach((price) => {
      price.hidden = !price.classList.contains(cycle);
    });
  });
});
const yearElement = document.getElementById('year');
if (yearElement) yearElement.textContent = String(new Date().getFullYear());

const menuToggle = document.querySelector('.menu-toggle');
const siteNav = document.getElementById('site-nav');
function closeMenu() {
  if (!menuToggle || !siteNav) return;
  menuToggle.setAttribute('aria-expanded', 'false');
  menuToggle.setAttribute('aria-label', 'Abrir menu');
  siteNav.classList.remove('is-open');
}
menuToggle?.addEventListener('click', () => {
  const opening = menuToggle.getAttribute('aria-expanded') !== 'true';
  menuToggle.setAttribute('aria-expanded', String(opening));
  menuToggle.setAttribute('aria-label', opening ? 'Fechar menu' : 'Abrir menu');
  siteNav.classList.toggle('is-open', opening);
});
siteNav?.querySelectorAll('a').forEach((link) => link.addEventListener('click', closeMenu));
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && menuToggle?.getAttribute('aria-expanded') === 'true') {
    closeMenu();
    menuToggle.focus();
  }
});
document.addEventListener('click', (event) => {
  if (!event.target.closest('.site-header')) closeMenu();
});
