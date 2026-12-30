import { mountBatch } from './batch-processing.js?v=3';
import { trackCompression } from './analytics.js?v=downloads-1';
import { compress } from './compress.js';
import { toPixels } from './units.js';
import { isPdf, previewPdf, compressPdf } from './pdf-tools.js?v=long-pdf-1';

const form = document.querySelector('form');
const fields = form.elements;
const status = document.querySelector('#status');
const download = document.querySelector('#download');
const photo = document.querySelector('#photo');
const drop = document.querySelector('#drop');
const original = document.querySelector('#original');
const preview = document.querySelector('#result');
const output = document.querySelector('#output');
const empty = document.querySelector('#empty');
const prompt = document.querySelector('#prompt');
const button = form.querySelector('button[type=submit]');
const info = document.querySelector('#original-info');
const clearFile = document.querySelector('#clear-compress');
const imageSettings = document.querySelector('#image-compression');
const pdfSettings = document.querySelector('#pdf-compression');
let resultPreviewUrl;
const progressBox = document.querySelector('#pdf-progress-box');
const progressBar = document.querySelector('#pdf-progress');
const progressText = document.querySelector('#pdf-progress-text');
const cancelPdf = document.querySelector('#cancel-pdf');
let pdfController;

cancelPdf.addEventListener('click', () => {
  pdfController?.abort();
  cancelPdf.disabled = true;
  progressText.textContent = 'Cancellingâ€¦';
});

function updatePdfProgress(done, total, saving) {
  progressBar.max = total;
  progressBar.value = done;
  progressText.textContent = saving ? 'Saving ' + total + ' pagesâ€¦' : 'Compressed ' + done + ' of ' + total + ' pages';
}

function setMode(pdf) {
  imageSettings.hidden = imageSettings.disabled = pdf;
  pdfSettings.hidden = pdfSettings.disabled = !pdf;
  button.textContent = pdf ? 'Compress PDF' : 'Compress image';
}
let selected;
let originalUrl;
let resultUrl;
let busy = false;
const range = document.querySelector('#size-range');
const presets = [...form.querySelectorAll('[data-kb]')];
let multiplier = Number(fields.sizeUnit.value);
const byteLimit = () => Math.floor(Number(fields.size.value) * Number(fields.sizeUnit.value));

function syncLimit() {
  multiplier = Number(fields.sizeUnit.value);
  fields.size.min = String(1000 / multiplier);
  fields.size.max = String(25000000 / multiplier);
  const kb = byteLimit() / 1000;
  range.value = String(kb || 20);
  range.setAttribute('aria-valuetext', range.value + ' KB');
  for (const preset of presets) preset.setAttribute('aria-pressed', String(Number(preset.dataset.kb) === kb));
}

function selectLimit(kb) {
  fields.sizeUnit.value = kb === 1000 ? '1000000' : '1000';
  fields.size.value = kb === 1000 ? '1' : String(kb);
  syncLimit();
}

fields.size.addEventListener('input', syncLimit);
fields.sizeUnit.addEventListener('change', () => {
  if (fields.size.value) {
    const value = Number(fields.size.value) * multiplier / Number(fields.sizeUnit.value);
    fields.size.value = String(Number(value.toFixed(6)));
  }
  syncLimit();
});
range.addEventListener('input', () => selectLimit(Number(range.value)));
for (const preset of presets) preset.addEventListener('click', () => selectLimit(Number(preset.dataset.kb)));
syncLimit();

function clearResult() {
  preview.hidden = true;
  preview.removeAttribute('src');
  download.hidden = true;
  download.removeAttribute('href');
  if (resultUrl) URL.revokeObjectURL(resultUrl);
  resultUrl = undefined;
  if (resultPreviewUrl) URL.revokeObjectURL(resultPreviewUrl);
  resultPreviewUrl = undefined;
  empty.hidden = false;
  empty.textContent = 'Your compressed preview appears here';
}

async function select(file) {
  if (busy) return;
  selected = undefined;
  busy = true;
  button.disabled = true;
  clearResult();
  original.hidden = true;
  original.removeAttribute('src');
  if (originalUrl) URL.revokeObjectURL(originalUrl);
  originalUrl = undefined;
  clearFile.hidden = true;
  setMode(false);
  prompt.hidden = false;
  info.textContent = '';
  status.textContent = '';
  try {
    if (!file) return;
    if (isPdf(file)) {
      if (file.size > 60e6) throw new Error('Choose a PDF no larger than 60 MB.');
      status.textContent = 'Preparing first-page previewâ€¦';
      originalUrl = URL.createObjectURL(await previewPdf(file));
      info.textContent = file.name + ' Â· ' + file.size.toLocaleString() + ' bytes Â· first page';
      selected = file;
      setMode(true);
      status.textContent = '';
    } else {
    if (file.size > 30_000_000) throw new Error('Choose an image no larger than 30 MB.');
    const bitmap = await createImageBitmap(file).catch(() => {
      throw new Error('Your browser could not open this image. Try JPEG, PNG or WebP.');
    });
    info.textContent = `${file.name} Â· ${bitmap.width} Ã— ${bitmap.height} px Â· ${file.size.toLocaleString()} bytes`;
    bitmap.close();
    selected = file;
    originalUrl = URL.createObjectURL(file);
    }
    clearFile.hidden = false;
    original.src = originalUrl;
    original.hidden = false;
    prompt.hidden = true;
  } catch (error) {
    status.textContent = error.name === 'PasswordException' ? 'Unlock the PDF before compressing it.' : error.message;
  } finally {
    busy = false;
    button.disabled = !selected;
  }
}

async function compressImage(file, widthLimit, heightLimit, limit) {
  if (file.size > 30e6) throw new Error('Choose an image no larger than 30 MB.');
  const bitmap = await createImageBitmap(file).catch(() => {
    throw new Error('Your browser could not open this image. Try JPEG, PNG or WebP.');
  });
  const canvas = document.createElement('canvas');
  try {
    const context = canvas.getContext('2d', { alpha: false });
    if (!context) throw new Error('Image processing is unavailable in this browser.');
    let drawn = false;
    return await compress(bitmap.width, bitmap.height, widthLimit ?? 4096, heightLimit ?? 4096, limit, (width, height, quality) => {
      if (!drawn || canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;
        context.fillStyle = '#fff';
        context.fillRect(0, 0, width, height);
        context.drawImage(bitmap, 0, 0, width, height);
        drawn = true;
      }
      return new Promise((resolve, reject) => {
        canvas.toBlob((blob) => {
          if (blob?.type === 'image/jpeg') resolve(blob);
          else reject(new Error('JPEG encoding is unavailable in this browser.'));
        }, 'image/jpeg', quality);
      });
    });
  } finally {
    bitmap.close();
    canvas.width = canvas.height = 0;
  }
}

let options;
const batch = mountBatch({
  input: photo, submit: button, status, output, name: 'toolpot-compressed',
  onChange(files) {
    const images = files.some(file => !isPdf(file));
    const pdfs = files.some(isPdf);
    imageSettings.hidden = imageSettings.disabled = files.length > 0 && !images;
    pdfSettings.hidden = pdfSettings.disabled = !pdfs;
    button.textContent = files.length ? 'Compress ' + files.length + ' files' : 'Compress image';
    button.disabled = !files.length;
    info.textContent = files.length ? files.length + ' files queued' : '';
    empty.textContent = files.length ? 'Batch downloads appear below' : 'Your compressed preview appears here';
    status.textContent = '';
  },
  async process(file, report) {
    const stem = file.name.replace(/\.[^.]+$/, '');
    if (isPdf(file)) {
      if (file.size > 60e6) throw new Error('Choose a PDF no larger than 60 MB.');
      const { blob } = await compressPdf(file, options.strength, {
        signal: new AbortController().signal,
        onProgress: (done, total, saving) => report(saving ? 'Saving PDF…' : done + ' of ' + total + ' pages')
      });
      return { blob, name: stem + '-compressed.pdf', tool: 'pdf_compressor', format: 'pdf' };
    }
    const { blob } = await compressImage(file, options.width, options.height, options.limit);
    trackCompression();
    return { blob, name: stem + '-compressed.jpg', tool: 'image_compressor', format: 'jpeg' };
  }
});

function acceptFiles(files) {
  if (busy || photo.disabled || !files.length) return;
  if (batch.active) batch.add(files);
  else if (files.length > 1 || selected) {
    const existing = selected;
    select();
    batch.add(existing ? [existing, ...files] : files);
  } else select(files[0]);
}

clearFile.addEventListener('click', () => select());
photo.addEventListener('change', () => {
  acceptFiles(photo.files);
  photo.value = '';
});
drop.addEventListener('dragover', (event) => {
  event.preventDefault();
  drop.classList.add('is-over');
});
drop.addEventListener('dragleave', () => drop.classList.remove('is-over'));
drop.addEventListener('drop', (event) => {
  event.preventDefault();
  drop.classList.remove('is-over');
  acceptFiles(event.dataTransfer.files);
});

function dimension(input) {
  return input.value ? toPixels(Number(input.value), fields.unit.value, Number(fields.dpi.value)) : undefined;
}

function updateDimensions() {
  const physical = fields.unit.value !== 'px';
  document.querySelector('#dpi-field').hidden = !physical;
  fields.dpi.disabled = !physical;
  fields.dpi.required = physical;
  const width = dimension(fields.width);
  const height = dimension(fields.height);
  document.querySelector('#dimensions').textContent = physical && (width || height)
    ? `Pixel limits: ${width || 'Any'} Ã— ${height || 'Any'} px`
    : '';
}
form.addEventListener('input', updateDimensions);

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (busy || photo.disabled || (!selected && !batch.active)) return;
  const pdf = batch.active ? imageSettings.disabled : isPdf(selected);
  const widthLimit = pdf ? undefined : dimension(fields.width);
  const heightLimit = pdf ? undefined : dimension(fields.height);
  if ([widthLimit, heightLimit].some((limit) => limit !== undefined && (limit < 1 || limit > 8192))) {
    status.textContent = 'Enter dimensions that convert to between 1 and 8,192 pixels.';
    return;
  }

  if (batch.active) {
    options = { width: widthLimit, height: heightLimit, limit: byteLimit(), strength: fields.pdfStrength.value };
    await batch.run();
    return;
  }

  clearResult();
  busy = true;
  button.disabled = true;
  photo.disabled = true;
  output.setAttribute('aria-busy', 'true');
  clearFile.disabled = true;
  empty.textContent = status.textContent = pdf ? 'Compressing PDFâ€¦' : 'Compressing imageâ€¦';
  try {
    if (pdf) {
      pdfController = new AbortController();
      progressBar.removeAttribute('value');
      progressBar.removeAttribute('max');
      progressText.textContent = 'Preparing PDFâ€¦';
      progressBox.hidden = false;
      cancelPdf.disabled = false;
      const { blob, preview: firstPage, totalPages } = await compressPdf(selected, fields.pdfStrength.value, {
        signal: pdfController.signal, onProgress: updatePdfProgress
      });
      resultPreviewUrl = URL.createObjectURL(firstPage);
      resultUrl = URL.createObjectURL(blob);
      preview.src = resultPreviewUrl;
      preview.hidden = false;
      empty.hidden = true;
      download.href = resultUrl;
      download.dataset.toolpotDownload = 'pdf_compressor';
      download.dataset.outputFormat = 'pdf';
      download.download = selected.name.replace(/\.pdf$/i, '') + '-compressed.pdf';
      download.textContent = 'Download PDF';
      download.hidden = false;
      const smaller = Math.round((1 - blob.size / selected.size) * 100);
      status.textContent = blob.size.toLocaleString() + ' bytes Â· ' + smaller + '% smaller Â· ' + totalPages + ' pages Â· first-page preview';
      return;
    }
    const result = await compressImage(selected, widthLimit, heightLimit, byteLimit());
    resultUrl = URL.createObjectURL(result.blob);
    preview.src = resultUrl;
    preview.hidden = false;
    empty.hidden = true;
    download.href = resultUrl;
    download.dataset.toolpotDownload = 'image_compressor';
    download.dataset.outputFormat = 'jpeg';
    download.download = 'compressed.jpg';
    download.textContent = 'Download JPEG';
    download.hidden = false;
    status.textContent = `${result.width} Ã— ${result.height} px Â· ${result.blob.size.toLocaleString()} bytes`;
    trackCompression();
  } catch (error) {
    clearResult();
    status.textContent = pdfController?.signal.aborted ? 'PDF compression cancelled.' : error.message;
  } finally {
    progressBox.hidden = true;
    pdfController = undefined;
    output.setAttribute('aria-busy', 'false');
    busy = false;
    button.disabled = false;
    photo.disabled = false;
    clearFile.disabled = false;
  }
});
