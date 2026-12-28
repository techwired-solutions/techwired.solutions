import { trackTool } from '/analytics.js?v=downloads-1';
import { toPixels } from '/units.js';

const form = document.querySelector('form');
const input = form.elements.photo;
const original = document.querySelector('#original');
const preview = document.querySelector('#result');
const download = document.querySelector('#download');
const status = document.querySelector('#status');
const button = form.querySelector('button');
let originalUrl;
let resultUrl;

const fields = form.elements;
const drop = document.querySelector('#drop');
let selected;

function pixelLimit(input) {
  if (!input.value) return undefined;
  return fields.unit
    ? toPixels(Number(input.value), fields.unit.value, Number(fields.dpi.value))
    : Number(input.value);
}

function showPixelLimits() {
  if (!fields.unit) return;
  const physical = fields.unit.value !== 'px';
  document.querySelector('#density').hidden = !physical;
  fields.dpi.disabled = !physical;
  fields.dpi.required = physical;
  const width = pixelLimit(fields.width);
  const height = pixelLimit(fields.height);
  document.querySelector('#pixel-limits').textContent = physical && (width || height)
    ? 'Pixel limits: ' + (width || 'Any') + ' × ' + (height || 'Any') + ' px'
    : '';
}
form.addEventListener('input', showPixelLimits);

function select(file) {
  if (!file || input.disabled) return;
  selected = file;
  if (originalUrl) URL.revokeObjectURL(originalUrl);
  if (resultUrl) URL.revokeObjectURL(resultUrl);
  preview.hidden = true;
  download.hidden = true;
  preview.removeAttribute('src');
  download.removeAttribute('href');
  resultUrl = undefined;
  status.textContent = file.name;
  originalUrl = URL.createObjectURL(file);
  original.src = originalUrl;
  original.hidden = false;
  document.querySelector('#prompt').hidden = true;
  button.disabled = false;
}

input.addEventListener('change', () => {
  select(input.files[0]);
  input.value = '';
});
drop.addEventListener('dragover', (event) => {
  event.preventDefault();
  if (!input.disabled) drop.classList.add('is-over');
});
drop.addEventListener('dragleave', () => drop.classList.remove('is-over'));
drop.addEventListener('drop', (event) => {
  event.preventDefault();
  drop.classList.remove('is-over');
  select(event.dataTransfer.files[0]);
});

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  const photo = selected;
  if (!photo) return;
  button.disabled = true;
  input.disabled = true;
  preview.hidden = true;
  download.hidden = true;
  status.textContent = 'Processing image…';
  let bitmap;
  try {
    if (photo.size > 30_000_000) throw new Error('Choose an image no larger than 30 MB.');
    bitmap = await createImageBitmap(photo).catch(() => {
      throw new Error('Your browser could not open this image.');
    });
    const maxWidth = pixelLimit(fields.width);
    const maxHeight = pixelLimit(fields.height);
    if ([maxWidth, maxHeight].some((limit) => limit !== undefined && (limit < 1 || limit > 8192))) {
      throw new Error('Enter dimensions that convert to between 1 and 8,192 pixels.');
    }
    const scale = Math.min(1, (maxWidth ?? bitmap.width) / bitmap.width,
      (maxHeight ?? bitmap.height) / bitmap.height);
    const width = Math.max(1, Math.floor(bitmap.width * scale));
    const height = Math.max(1, Math.floor(bitmap.height * scale));
    if (width * height > 12_000_000 || Math.max(width, height) > 8192) {
      throw new Error('Set smaller dimensions. The output limit is 12 megapixels and 8,192 pixels per side.');
    }
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Image processing is unavailable in this browser.');
    const format = fields.format.value;
    if (format === 'jpeg') {
      context.fillStyle = '#fff';
      context.fillRect(0, 0, width, height);
    }
    context.drawImage(bitmap, 0, 0, width, height);
    const mime = 'image/' + format;
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, mime, 0.92));
    if (blob?.type !== mime) throw new Error('This browser cannot export the selected format. Try PNG or JPEG.');
    if (resultUrl) URL.revokeObjectURL(resultUrl);
    resultUrl = URL.createObjectURL(blob);
    preview.src = resultUrl;
    preview.hidden = false;
    download.href = resultUrl;
    download.dataset.toolpotDownload = form.dataset.tool;
    download.dataset.outputFormat = format;
    download.download = 'toolpot-image.' + (format === 'jpeg' ? 'jpg' : format);
    download.hidden = false;
    status.textContent = `${width} × ${height} px · ${blob.size.toLocaleString()} bytes`;
    trackTool(form.dataset.tool);
  } catch (error) {
    status.textContent = error.message;
  } finally {
    bitmap?.close();
    input.disabled = false;
    button.disabled = false;
  }
});
