import './analytics.js';
import { toPixels } from './units.js';

const form = document.querySelector('form');
form.addEventListener('submit', (event) => {
  event.preventDefault();
  const fields = form.elements;
  const pixels = (value) => toPixels(Number(value), fields.unit.value, Number(fields.dpi.value), Math.round);
  document.querySelector('#answer').textContent = `${pixels(fields.width.value)} × ${pixels(fields.height.value)} pixels`;
});
