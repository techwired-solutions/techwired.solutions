import './analytics.js?v=downloads-1';

const form = document.querySelector('#editor');
const isRemoval = form.dataset.mode === 'background';
const fileInput = form.elements.photo;
const before = document.querySelector('#before');
const after = document.querySelector('#after');
const status = document.querySelector('#status');
const download = document.querySelector('#download');
download.dataset.toolpotDownload = isRemoval ? 'background_remover' : 'image_enhancer';
download.dataset.outputFormat = 'png';
const drop = document.querySelector('#editor-drop');
const clear = document.querySelector('#editor-clear');
const fileName = document.querySelector('#editor-file');
const beforeEmpty = document.querySelector('#before-empty');
const afterEmpty = document.querySelector('#after-empty');
const output = document.querySelector('#editor-output');
const removalMode = form.elements.removalMode;
const tolerance = form.elements.tolerance;
if (removalMode) {
  removalMode.addEventListener('change', () => {
    document.querySelector('#tolerance-field').hidden = removalMode.value !== 'solid';
  });
}
let selection = 0;
let inputURL;
let outputURL;
let image;
let brush;
let exportVersion = 0;

function clearBrush() {
  exportVersion++;
  brush?.dispose();
  brush = undefined;
  download.removeAttribute('aria-disabled');
}

function invalidateCutout() {
  exportVersion++;
  if (outputURL) URL.revokeObjectURL(outputURL);
  outputURL = undefined;
  download.setAttribute('aria-disabled', 'true');
  download.removeAttribute('href');
  status.textContent = 'Updating PNG…';
}

async function saveCutout() {
  const version = ++exportVersion;
  try {
    const blob = await brush.exportPng();
    if (version !== exportVersion) return;
    if (!blob) throw new Error('Could not generate the PNG. Try another brush stroke to retry.');
    if (outputURL) URL.revokeObjectURL(outputURL);
    outputURL = URL.createObjectURL(blob);
    download.href = outputURL;
    download.download = 'transparent.png';
    download.hidden = false;
    download.removeAttribute('aria-disabled');
    status.textContent = 'PNG ready to download.';
  } catch (error) {
    if (version === exportVersion) status.textContent = error.message;
  }
}

async function selectFile(file) {
  if (fileInput.disabled) return;
  const current = ++selection;
  clearBrush();
  const submit = form.querySelector('[type=submit]');
  submit.disabled = true;
  image?.close();
  image = null;
  if (inputURL) URL.revokeObjectURL(inputURL);
  if (outputURL) URL.revokeObjectURL(outputURL);
  before.hidden = after.hidden = download.hidden = clear.hidden = true;
  beforeEmpty.hidden = afterEmpty.hidden = false;
  fileName.textContent = status.textContent = '';
  afterEmpty.textContent = 'Your result will appear here';
  if (!file) return;
  if (file.size > 30e6) {
    status.textContent = 'Choose an image under 30 MB.';
    return;
  }
  try {
    const decoded = await createImageBitmap(file);
    if (current !== selection) { decoded.close(); return; }
    image = decoded;
    inputURL = URL.createObjectURL(file);
    before.src = inputURL;
    before.hidden = clear.hidden = false;
    beforeEmpty.hidden = true;
    fileName.textContent = file.name + ' · ' + decoded.width + ' × ' + decoded.height + ' px';
    submit.disabled = false;
    status.textContent = 'Image ready.';
  } catch {
    if (current === selection) status.textContent = 'This browser could not read that image.';
  }
}

fileInput.addEventListener('change', () => {
  selectFile(fileInput.files[0]);
  fileInput.value = '';
});
clear.addEventListener('click', () => selectFile());
drop.addEventListener('dragover', event => {
  event.preventDefault();
  if (!fileInput.disabled) drop.classList.add('is-over');
});
drop.addEventListener('dragleave', () => drop.classList.remove('is-over'));
drop.addEventListener('drop', event => {
  event.preventDefault();
  drop.classList.remove('is-over');
  selectFile(event.dataTransfer.files[0]);
});

function solidColorMask(image, width, height, tolerance) {
  const scale = Math.min(1, 1280 / Math.max(width, height));
  const mask = document.createElement('canvas');
  mask.width = width = Math.max(1, Math.round(width * scale));
  mask.height = height = Math.max(1, Math.round(height * scale));
  const ctx = mask.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(image, 0, 0, width, height);
  const frame = ctx.getImageData(0, 0, width, height);
  const rgba = frame.data;
  const corners = [0, width - 1, width * (height - 1), width * height - 1];
  const best = corners.reduce((selected, corner) => {
    const agreement = sample => corners.filter(other => {
      const offset = 4 * sample;
      const comparison = 4 * other;
      return Math.hypot(...[0, 1, 2].map(channel => rgba[offset + channel] - rgba[comparison + channel])) <= tolerance;
    }).length;
    return agreement(corner) > agreement(selected) ? corner : selected;
  });
  const [red, green, blue] = rgba.subarray(best * 4, best * 4 + 3);
  const visited = new Uint8Array(width * height);
  const queue = new Uint32Array(width * height);
  const threshold = tolerance * tolerance;
  let tail = 0;
  function visit(position) {
    if (visited[position]) return;
    visited[position] = 1;
    const offset = position * 4;
    const distance = (rgba[offset] - red) ** 2 + (rgba[offset + 1] - green) ** 2 + (rgba[offset + 2] - blue) ** 2;
    if (distance <= threshold || rgba[offset + 3] === 0) {
      queue[tail++] = position;
      rgba[offset + 3] = 0;
    }
  }
  for (let x = 0; x < width; x++) {
    visit(x);
    visit(width * (height - 1) + x);
  }
  for (let y = 0; y < height; y++) {
    visit(y * width);
    visit(y * width + width - 1);
  }
  for (let head = 0; head < tail; head++) {
    const p = queue[head];
    const x = p % width;
    if (x) visit(p - 1);
    if (x + 1 < width) visit(p + 1);
    if (p >= width) visit(p - width);
    if (p + width < width * height) visit(p + width);
  }
  for (let index = 3; index < rgba.length; index += 4) rgba[index] = 255;
  for (let index = 0; index < tail; index++) rgba[queue[index] * 4 + 3] = 0;
  ctx.putImageData(frame, 0, 0);
  return mask;
}

async function sharpenImage(ctx, width, height) {
  if (width < 3 || height < 3) return;
  const pixels = ctx.getImageData(0, 0, width, height);
  const { data } = pixels;
  const stride = width * 4;
  // Keep two original scanlines so already-sharpened pixels do not affect their neighbors.
  let previous = data.slice(0, stride);
  let current = new Uint8ClampedArray(stride);
  for (let y = 1; y < height - 1; y++) {
    const start = y * stride;
    current.set(data.subarray(start, start + stride));
    const next = data.subarray(start + stride, start + 2 * stride);
    for (let x = 4; x < stride - 4; x += 4) {
      if (
        current[x + 3] !== 255 || current[x - 1] !== 255 ||
        current[x + 7] !== 255 || previous[x + 3] !== 255 || next[x + 3] !== 255
      ) continue;
      // Estimate the edge from green, then apply the same capped correction to RGB.
      const detail = current[x + 1] - (
        current[x - 3] + current[x + 5] + previous[x + 1] + next[x + 1]
      ) / 4;
      if (Math.abs(detail) < 3) continue;
      const change = Math.max(-14, Math.min(14, detail * .42));
      data[start + x] = current[x] + change;
      data[start + x + 1] = current[x + 1] + change;
      data[start + x + 2] = current[x + 2] + change;
    }
    [previous, current] = [current, previous];
    if (y % 128 === 0) await new Promise(resolve => setTimeout(resolve, 0));
  }
  ctx.putImageData(pixels, 0, 0);
}

form.addEventListener('submit', async event => {
  event.preventDefault();
  if (!image || fileInput.disabled) return;
  const submit = form.querySelector('[type=submit]');
  submit.disabled = fileInput.disabled = clear.disabled = true;
  if (removalMode) removalMode.disabled = tolerance.disabled = true;
  clearBrush();
  output.setAttribute('aria-busy', 'true');
  after.hidden = download.hidden = true;
  afterEmpty.hidden = false;
  afterEmpty.textContent = isRemoval ? 'Processing image…' : 'Scaling and sharpening to 4K…';
  try {
    const longestEdge = Math.max(image.width, image.height);
    const factor = (isRemoval ? Math.min(2800, longestEdge) : 3840) / longestEdge;
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(image.width * factor));
    canvas.height = Math.max(1, Math.round(image.height * factor));
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) throw new Error('Image processing is unavailable in this browser.');
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
    if (isRemoval) {
      let mask;
      if (removalMode?.value === 'auto') {
        afterEmpty.textContent = 'Preparing automatic detection…';
        const { createSubjectMask } = await import('./subject-mask.js?v=refine-1');
        mask = await createSubjectMask(image, canvas.width, canvas.height, message => {
          afterEmpty.textContent = message;
          status.textContent = message;
        });
      } else {
        mask = solidColorMask(image, canvas.width, canvas.height, Number(tolerance.value));
      }
      const { mountMaskBrush } = await import('./mask-brush.js?v=subject-fit-1');
      afterEmpty.hidden = true;
      brush = mountMaskBrush({
        preview: document.querySelector('#brush-preview'),
        controls: document.querySelector('#brush-controls'),
        source: canvas,
        mask,
        onEdit: invalidateCutout,
        onChange: saveCutout
      });
      invalidateCutout();
      await saveCutout();
      return;
    }
    await sharpenImage(ctx, canvas.width, canvas.height);
    const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
    if (!blob) throw new Error('Could not generate the image.');
    if (outputURL) URL.revokeObjectURL(outputURL);
    outputURL = URL.createObjectURL(blob);
    after.src = download.href = outputURL;
    download.download = 'enhanced-4k.png';
    after.hidden = download.hidden = false;
    afterEmpty.hidden = true;
    status.textContent = canvas.width + ' × ' + canvas.height + ' px · PNG ready to download.';
    canvas.width = canvas.height = 0;
  } catch (error) {
    status.textContent = error.message;
    afterEmpty.textContent = 'Your result will appear here';
  } finally {
    submit.disabled = fileInput.disabled = clear.disabled = false;
    if (removalMode) removalMode.disabled = tolerance.disabled = false;
    output.setAttribute('aria-busy', 'false');
  }
});
