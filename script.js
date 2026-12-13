// ===== Mobile navigation menu =====
const menuButton = document.querySelector('.menu-btn');
const navLinks = document.querySelector('#nav-links');

function setMenu(isOpen) {
  navLinks.classList.toggle('open', isOpen);
  menuButton.setAttribute('aria-expanded', isOpen);
  menuButton.textContent = isOpen ? 'Close' : 'Menu';
}

menuButton.addEventListener('click', () => {
  setMenu(!navLinks.classList.contains('open'));
});

// Close the menu after choosing a link, or when pressing Escape
navLinks.querySelectorAll('a').forEach((link) => {
  link.addEventListener('click', () => setMenu(false));
});
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') setMenu(false);
});

// ===== Get Started demo pop-up =====
const demo = document.querySelector('#demo');
const form = document.querySelector('#demo-form');
const message = document.querySelector('#message');

document.querySelectorAll('.open-demo').forEach((button) => {
  button.addEventListener('click', () => {
    form.reset();
    message.textContent = '';
    demo.showModal();
  });
});

document.querySelector('#close-demo').addEventListener('click', () => demo.close());

form.addEventListener('submit', (event) => {
  event.preventDefault(); // stop the page from reloading
  message.textContent = 'Demo complete. Nothing was sent or saved.';
  form.reset();
});

// ===== Footer year =====
document.querySelector('#year').textContent = new Date().getFullYear();