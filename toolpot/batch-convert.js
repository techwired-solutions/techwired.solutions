import { trackDownload } from './analytics.js?v=downloads-1';
import { canvasFor, encode, pdfLibrary, pdfPages, whiteBackground, addPdfPage, isPdf } from './pdf-tools.js?v=long-pdf-2';
import { isRaw, rawBitmap } from './raw-image.js';

const form = document.querySelector('#batch');
const picker = form.elements.files;
const format = form.elements.format;
const status = document.querySelector('#status');
const list = document.querySelector('#files');
const result = document.querySelector('#result');
const downloadAll = document.querySelector('#download-all');
const zipStatus = document.querySelector('#zip-status');
const pdfProgress = document.querySelector('#converter-pdf-progress');
const pdfMeter = document.querySelector('#converter-pdf-meter');
const pdfProgressText = document.querySelector('#converter-pdf-text');
const drop = document.querySelector('#batch-drop');
const submit = form.querySelector('[type=submit]');
const formats = { jpeg: 'JPG', png: 'PNG', webp: 'WebP', pdf: 'PDF' };
let items = [];
let downloads = [];
let busy = false;
let zipBusy = false;
let zipEntries = [];

function updateZipButton() {
  downloadAll.hidden = !zipEntries.length;
  downloadAll.disabled = busy || zipBusy;
  downloadAll.textContent = zipBusy ? 'Preparing ZIP…' : 'Download all as ZIP';
}

function clearDownloads() {
  downloads.forEach(URL.revokeObjectURL);
  downloads = [];
  result.replaceChildren();
  zipEntries = [];
  zipStatus.textContent = '';
  pdfProgress.hidden = true;
  updateZipButton();
}

function render() {
  const pdf = items.some(({ file }) => isPdf(file));
  const selection = format.value;
  const allowed = Object.keys(formats).filter(value => !(pdf && value === 'pdf'));
  format.replaceChildren(...allowed.map(value => new Option(formats[value], value)));
  format.value = allowed.includes(selection) ? selection : pdf ? 'png' : 'pdf';
  list.replaceChildren(...items.map(({ file, preview }, index) => {
    const row = document.createElement('li');
    if (preview) {
      const image = new Image();
      image.src = preview;
      image.alt = '';
      image.width = 72;
      image.height = 54;
      row.append(image);
    } else {
      const badge = document.createElement('span');
      badge.className = 'file-badge';
      badge.textContent = isPdf(file) ? 'PDF' : 'RAW';
      row.append(badge);
    }
    const name = document.createElement('span');
    name.textContent = file.name;
    const remove = document.createElement('button');
    remove.type = 'button';
    remove.textContent = '×';
    remove.setAttribute('aria-label', 'Remove ' + file.name);
    remove.addEventListener('click', () => {
      if (busy) return;
      if (preview) URL.revokeObjectURL(preview);
      items.splice(index, 1);
      clearDownloads();
      render();
    });
    row.append(name, remove);
    return row;
  }));
  submit.disabled = busy || !items.length;
}

function appendFiles(files) {
  if (busy) return;
  const incoming = [...files];
  if (!incoming.length) return;
  if (incoming.some(file => !isPdf(file) && !isRaw(file) && !file.type.startsWith('image/') && !/\.(jpe?g|png|webp|gif|bmp|avif)$/i.test(file.name))) {
    status.textContent = 'Choose PDFs or browser-supported images.';
    return;
  }
  if (items.length + incoming.length > 30 || [...items.map(item => item.file), ...incoming].reduce((sum, file) => sum + file.size, 0) > 60e6) {
    status.textContent = 'Choose up to 30 files with a combined size of at most 60 MB.';
    return;
  }
  const wasEmpty = !items.length;
  for (const file of incoming) items.push({ file, preview: isPdf(file) || isRaw(file) ? '' : URL.createObjectURL(file) });
  if (wasEmpty) format.value = incoming.some(isPdf) ? 'png' : 'pdf';
  clearDownloads();
  status.textContent = '';
  render();
}

picker.addEventListener('change', () => {
  appendFiles(picker.files);
  picker.value = '';
});
drop.addEventListener('dragover', event => { event.preventDefault(); drop.classList.add('is-over'); });
drop.addEventListener('dragleave', event => {
  if (!drop.contains(event.relatedTarget)) drop.classList.remove('is-over');
});
drop.addEventListener('drop', event => {
  event.preventDefault();
  drop.classList.remove('is-over');
  appendFiles(event.dataTransfer.files);
});
format.addEventListener('change', clearDownloads);

function setSourcePreview(item, canvas) {
  if (item.preview || !items.includes(item)) return Promise.resolve();
  const factor = Math.min(1, 160 / Math.max(canvas.width, canvas.height));
  const thumb = canvasFor(canvas.width * factor, canvas.height * factor);
  thumb.getContext('2d').drawImage(canvas, 0, 0, thumb.width, thumb.height);
  return encode(thumb, 'image/png').then(blob => {
    if (items.includes(item)) item.preview = URL.createObjectURL(blob);
  }).catch(() => {});
}

async function imageCanvas(item) {
  const { file } = item;
  const image = isRaw(file) ? await rawBitmap(file) : await createImageBitmap(file);
  try {
    const ratio = Math.min(1, 3200 / Math.max(image.width, image.height), (Number(form.elements.maxWidth.value) || 3200) / image.width, (Number(form.elements.maxHeight.value) || 3200) / image.height);
    const canvas = canvasFor(image.width * ratio, image.height * ratio);
    canvas.getContext('2d').drawImage(image, 0, 0, canvas.width, canvas.height);
    await setSourcePreview(item, canvas);
    return canvas;
  } finally { image.close(); }
}
function download(blob, name, thumbnail) {
  const url = URL.createObjectURL(blob);
  downloads.push(url);
  const link = document.createElement('a');
  link.className = 'primary';
  link.href = url;
  link.download = name;
  link.dataset.toolpotDownload = 'converter';
  link.dataset.outputFormat = blob.type.split('/')[1];
  link.textContent = 'Download ' + name;
  const card = document.createElement('article');
  if (thumbnail || blob.type.startsWith('image/')) {
    const preview = new Image();
    const previewUrl = thumbnail ? URL.createObjectURL(thumbnail) : url;
    if (thumbnail) downloads.push(previewUrl);
    preview.src = previewUrl;
    preview.alt = blob.type === 'application/pdf' ? 'Preview of first PDF page' : 'Converted preview of ' + name;
    preview.loading = 'lazy';
    card.append(preview);
  }
  card.append(link);
  result.append(card);
  zipEntries.push({ name, blob });
  updateZipButton();
}

async function pageThumbnail(canvas, maximum) {
  const scale = Math.min(1, maximum / Math.max(canvas.width, canvas.height));
  const thumb = canvasFor(canvas.width * scale, canvas.height * scale);
  try {
    thumb.getContext('2d').drawImage(canvas, 0, 0, thumb.width, thumb.height);
    return await encode(thumb, 'image/jpeg', .78);
  } finally {
    thumb.width = thumb.height = 0;
  }
}

form.addEventListener('submit', async event => {
  event.preventDefault();
  if (busy || !items.length) return;
  busy = true;
  const output = format.value;
  const extension = output === 'jpeg' ? 'jpg' : output;
  const locked = [...form.querySelectorAll('button,input,select')];
  locked.forEach(control => { control.disabled = true; });
  clearDownloads();
  result.setAttribute('aria-busy', 'true');
  status.textContent = 'Converting…';
  let completed = 0;
  let convertedPages = 0;
  let outputBytes = 0;
  const constrained = matchMedia('(max-width: 768px), (pointer: coarse)').matches ||
    (navigator.deviceMemory && navigator.deviceMemory <= 4);
  const outputBudget = (constrained ? 128 : 220) * 1024 * 1024;
  const maxPixels = constrained ? 1_500_000 : 3_000_000;
  const budgetError = new Error('The browser memory safeguard was reached. Completed images are available below. Choose JPG or convert a smaller batch for the remaining pages.');
  function saveImage(blob, name, thumbnail) {
    if (outputBytes + blob.size > outputBudget) throw budgetError;
    outputBytes += blob.size;
    download(blob, name, thumbnail);
  }
  try {
    if (output === 'pdf') {
      const { PDFDocument } = await pdfLibrary();
      const doc = await PDFDocument.create();
      let firstPage;
      for (const item of items) {
        const canvas = await imageCanvas(item);
        const ratio = Math.min(595 / canvas.width, 842 / canvas.height);
        await addPdfPage(doc, canvas, canvas.width * ratio, canvas.height * ratio, .92);
        firstPage ??= await pageThumbnail(canvas, 760);
        canvas.width = canvas.height = 0;
      }
      download(new Blob([await doc.save()], { type: 'application/pdf' }), 'images.pdf', firstPage);
      completed = items.length;
    } else {
      const errors = [];
      for (const item of items) {
        const { file } = item;
        const stem = file.name.replace(/\.[^.]+$/, '');
        try {
          if (isPdf(file)) {
            pdfProgress.hidden = false;
            pdfMeter.removeAttribute('value');
            pdfProgressText.textContent = 'Opening ' + file.name + '…';
            await pdfPages(file, 2700, async (canvas, page, size, total) => {
              if (page === 1) await setSourcePreview(item, canvas);
              if (output === 'jpeg') whiteBackground(canvas);
              const image = await encode(canvas, 'image/' + output);
              if (outputBytes + image.size > outputBudget) throw budgetError;
              const thumbnail = await pageThumbnail(canvas, 320);
              saveImage(image, stem + '-page-' + page + '.' + extension, thumbnail);
              convertedPages++;
              pdfMeter.max = total;
              pdfMeter.value = page;
              pdfProgressText.textContent = file.name + ' · Converted ' + page + ' of ' + total + ' pages';
              if (page % 4 === 0) await new Promise(resolve => setTimeout(resolve, 0));
            }, { maxPixels });
          } else {
            const canvas = await imageCanvas(item);
            if (output === 'jpeg') whiteBackground(canvas);
            try {
              saveImage(await encode(canvas, 'image/' + output), stem + '.' + extension);
            } finally {
              canvas.width = canvas.height = 0;
            }
          }
          completed++;
        } catch (error) {
          errors.push(file.name + ': ' + (error.name === 'PasswordException' ? 'Unlock the PDF first.' : error.message));
          if (error === budgetError) break;
        }
      }
      if (errors.length) throw new Error(errors.join(' '));
    }
    status.textContent = 'Converted ' + completed + ' file(s)' + (convertedPages ? ' · ' + convertedPages + ' PDF pages' : '') + '.';
  } catch (error) {
    status.textContent = error.message;
  } finally {
    busy = false;
    result.setAttribute('aria-busy', 'false');
    locked.forEach(control => { control.disabled = false; });
    updateZipButton();
    render();
  }
});
render();

downloadAll.addEventListener('click', async () => {
  if (busy || zipBusy || !zipEntries.length) return;
  const entries = zipEntries;
  zipBusy = true;
  updateZipButton();
  zipStatus.textContent = 'Preparing the ZIP in your browser…';
  try {
    const { createZip } = await import('./converter-zip.js');
    const blob = await createZip(entries);
    if (entries !== zipEntries) return;
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = 'toolpot-converted.zip';
    document.body.append(anchor);
    anchor.click();
    trackDownload('converter', 'zip', entries.length);
    anchor.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
    zipStatus.textContent = '';
  } catch (error) {
    if (entries === zipEntries) zipStatus.textContent = error.message || 'Could not create the ZIP.';
  } finally {
    zipBusy = false;
    updateZipButton();
  }
});
