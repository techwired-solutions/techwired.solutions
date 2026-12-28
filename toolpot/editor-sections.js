const controls = document.querySelector('#brush-controls');
const setup = document.querySelector('#editor');
const buttons = [...controls.querySelectorAll('[data-editor-panel]')];
const tabs = controls.querySelector('.editor-modes');
controls.parentElement.prepend(controls);

function openPanel(name) {
  for (const button of buttons) {
    const selected = button.dataset.editorPanel === name;
    button.setAttribute('aria-pressed', String(selected));
    document.getElementById(button.getAttribute('aria-controls')).hidden = !selected;
  }
  if (name === 'setup') return;
  const preferred = name === 'subject' ? 'subject' :
    name === 'background' && !controls.querySelector('#backdrop-position').hidden ? 'background' : 'erase';
  controls.querySelector('[data-brush="' + preferred + '"]').click();
}

for (const button of buttons) {
  button.addEventListener('click', () => openPanel(button.dataset.editorPanel));
}

new MutationObserver(() => {
  if (controls.hidden) {
    setup.hidden = false;
  } else {
    openPanel('refine');
  }
}).observe(controls, { attributes: true, attributeFilter: ['hidden'] });
