let pdfLib;
export function canvasFor(width, height) {
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.ceil(width));
  canvas.height = Math.max(1, Math.ceil(height));
  return canvas;
}
export function encode(canvas, type, quality = .9) {
  return new Promise((resolve, reject) => canvas.toBlob(blob => {
    if (blob?.type === type) resolve(blob);
    else reject(new Error('This browser could not export that image format.'));
  }, type, quality));
}
export async function pdfLibrary() {
  pdfLib ??= new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = 'https://cdn.jsdelivr.net/npm/pdf-lib@1.17.1/dist/pdf-lib.min.js';
    script.onload = () => resolve(window.PDFLib);
    script.onerror = () => { pdfLib = undefined; reject(new Error('The PDF library could not load.')); };
    document.head.append(script);
  });
  return pdfLib;
}
export async function pdfPages(file, maximum, visit, {
  firstOnly = false, maxPixels = Infinity, signal
} = {}) {
  const base = 'https://cdn.jsdelivr.net/npm/pdfjs-dist@5.4.624/build/';
  const library = await import(base + 'pdf.min.mjs');
  library.GlobalWorkerOptions.workerSrc = base + 'pdf.worker.min.mjs';
  signal?.throwIfAborted();
  const data = await file.arrayBuffer();
  signal?.throwIfAborted();
  const task = library.getDocument({ data, isEvalSupported: false });
  try {
    const doc = await task.promise;
    const total = firstOnly ? 1 : doc.numPages;
    for (let number = 1; number <= total; number++) {
      signal?.throwIfAborted();
      const page = await doc.getPage(number);
      const size = page.getViewport({ scale: 1 });
      const scale = Math.min(2, maximum / Math.max(size.width, size.height), Math.sqrt(maxPixels / (size.width * size.height)));
      const viewport = page.getViewport({ scale });
      const canvas = canvasFor(viewport.width, viewport.height);
      try {
        signal?.throwIfAborted();
        const render = page.render({ canvasContext: canvas.getContext('2d'), viewport });
        const cancelRender = () => render.cancel();
        signal?.addEventListener('abort', cancelRender, { once: true });
        try {
          await render.promise;
        } finally {
          signal?.removeEventListener('abort', cancelRender);
        }
        signal?.throwIfAborted();
        await visit(canvas, number, size, total);
      } finally {
        page.cleanup();
        canvas.width = canvas.height = 0;
      }
    }
  } finally {
    await task.destroy();
  }
}
export function whiteBackground(canvas) {
  const ctx = canvas.getContext('2d');
  ctx.globalCompositeOperation = 'destination-over';
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.globalCompositeOperation = 'source-over';
}
export async function addPdfPage(doc, canvas, width, height, quality) {
  whiteBackground(canvas);
  await embedPdfPage(doc, await encode(canvas, 'image/jpeg', quality), width, height);
}

async function embedPdfPage(doc, jpeg, width, height) {
  const image = await doc.embedJpg(await jpeg.arrayBuffer());
  doc.addPage([width, height]).drawImage(image, { x: 0, y: 0, width, height });
}

export const isPdf = file => file.type === 'application/pdf' || /\.pdf$/i.test(file.name);

export async function previewPdf(file) {
  let preview;
  await pdfPages(file, 840, async canvas => { preview = await encode(canvas, 'image/png'); }, { firstOnly: true });
  return preview;
}

export async function compressPdf(file, strength, { signal, onProgress }) {
  const settings = { light: [1900, .78], balanced: [1450, .62], strong: [1050, .48] };
  const [maxSize, quality] = settings[strength] ?? settings.balanced;
  const constrained = matchMedia('(max-width: 768px), (pointer: coarse)').matches ||
    (navigator.deviceMemory && navigator.deviceMemory <= 4);
  const maxPixels = constrained ? 1_500_000 : 2_500_000;
  const memoryBudget = constrained ? 24_000_000 : 44_000_000;
  const { PDFDocument } = await pdfLibrary();
  signal.throwIfAborted();
  const doc = await PDFDocument.create();
  let bytes = 0;
  let preview;
  let totalPages;
  await pdfPages(file, maxSize, async (canvas, number, size, total) => {
    totalPages = total;
    whiteBackground(canvas);
    const jpeg = await encode(canvas, 'image/jpeg', quality);
    signal.throwIfAborted();
    bytes += jpeg.size;
    if (bytes >= file.size) throw new Error('This setting would make the PDF larger. Keep the original or try stronger compression.');
    // Reserve space for page records and the final serialization, in addition to the retained JPEG data.
    if (bytes + number * 1024 > memoryBudget) {
      throw new Error('This PDF reached the browser memory safeguard. Try Strong compression or split the PDF.');
    }
    await embedPdfPage(doc, jpeg, size.width, size.height);
    if (number === 1) preview = jpeg;
    onProgress(number, total);
    // Give the browser time to paint progress and handle cancellation on long documents.
    if (number % 4 === 0) await new Promise(resolve => setTimeout(resolve, 0));
  }, { maxPixels, signal });
  signal.throwIfAborted();
  onProgress(totalPages, totalPages, true);
  const blob = new Blob([await doc.save({ objectsPerTick: 25 })], { type: 'application/pdf' });
  signal.throwIfAborted();
  if (blob.size >= file.size) throw new Error('This setting would make the PDF larger. Keep the original or try stronger compression.');
  return { blob, preview, totalPages };
}
