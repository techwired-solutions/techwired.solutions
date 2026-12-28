const frame = document.querySelector('.edit-frame, .converter-frame');
const header = document.querySelector('body > header');
const intro = document.querySelector('main > .intro');

function fitWorkspace() {
  const top = frame.getBoundingClientRect().top + window.scrollY;
  const available = document.documentElement.clientHeight - top - 8;
  frame.style.setProperty('--available-workspace', Math.floor(available) + 'px');
}

const observer = new ResizeObserver(fitWorkspace);
observer.observe(header);
observer.observe(intro);
window.addEventListener('resize', fitWorkspace);
fitWorkspace();
