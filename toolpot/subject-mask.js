let worker;

export async function createSubjectMask(image, width, height, onStatus) {
  const sample = document.createElement('canvas');
  sample.width = sample.height = 320;
  const input = sample.getContext('2d', { willReadFrequently: true });
  input.imageSmoothingQuality = 'high';
  input.fillStyle = '#fff';
  input.fillRect(0, 0, 320, 320);
  input.drawImage(image, 0, 0, 320, 320);
  const guide = input.getImageData(0, 0, 320, 320).data;
  const data = guide.slice();
  worker ??= new Worker(new URL('./subject-worker.js?v=refine-1', import.meta.url), { type: 'module' });
  const { mask, side } = await new Promise((resolve, reject) => {
    const retry = 'The subject model could not load. Check your connection and retry, or use Solid color for a plain background.';
    const fail = () => {
      clearTimeout(timer);
      worker.terminate();
      worker = undefined;
      reject(new Error(retry));
    };
    const timer = setTimeout(fail, 90000);
    worker.onerror = fail;
    worker.onmessage = ({ data: message }) => {
      if (message.stage) {
        onStatus(message.stage);
        return;
      }
      clearTimeout(timer);
      if (message.error) reject(new Error(message.error));
      else resolve(message);
    };
    worker.postMessage(data, [data.buffer]);
  });
  onStatus('Refining edges…');
  return refineEdges(mask, side, guide, image, width, height);
}

async function refineEdges(mask, side, guide, image, width, height) {
  const ratio = Math.min(1, 1280 / Math.max(width, height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(width * ratio));
  canvas.height = Math.max(1, Math.round(height * ratio));
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
  const frame = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const { data } = frame;
  const xs = Array.from({ length: canvas.width }, (_, x) => {
    const position = Math.min(side - 1, Math.max(0, (x + .5) * side / canvas.width - .5));
    return [Math.floor(position), position % 1];
  });

  // Refine only mask transitions, favoring nearby samples with matching photo colors.
  for (let y = 0; y < canvas.height; y++) {
    const sy = Math.min(side - 1, Math.max(0, (y + .5) * side / canvas.height - .5));
    const upper = Math.floor(sy) * side;
    const lower = Math.min(side - 1, Math.floor(sy) + 1) * side;
    const fy = sy % 1;
    for (let x = 0; x < canvas.width; x++) {
      const [left, fx] = xs[x];
      const right = Math.min(side - 1, left + 1);
      const a = (upper + left) * 4;
      const b = (upper + right) * 4;
      const c = (lower + left) * 4;
      const d = (lower + right) * 4;
      const offset = (y * canvas.width + x) * 4;
      const alpha = mask[a + 3];
      if (alpha === mask[b + 3] && alpha === mask[c + 3] && alpha === mask[d + 3]) {
        data[offset + 3] = alpha;
        continue;
      }
      const wa = (1 - fy) * (1 - fx);
      const wb = (1 - fy) * fx;
      const wc = fy * (1 - fx);
      const wd = fy * fx;
      const smooth = wa * alpha + wb * mask[b + 3] + wc * mask[c + 3] + wd * mask[d + 3];
      const ga = wa * similarity(data, offset, guide, a);
      const gb = wb * similarity(data, offset, guide, b);
      const gc = wc * similarity(data, offset, guide, c);
      const gd = wd * similarity(data, offset, guide, d);
      const guided = (ga * alpha + gb * mask[b + 3] + gc * mask[c + 3] + gd * mask[d + 3]) / (ga + gb + gc + gd);
      data[offset + 3] = .28 * smooth + .72 * guided;
    }
    if (y % 128 === 0) await new Promise(resolve => setTimeout(resolve, 0));
  }
  ctx.putImageData(frame, 0, 0);
  return canvas;
}

function similarity(data, offset, guide, sample) {
  const red = data[offset] - guide[sample];
  const green = data[offset + 1] - guide[sample + 1];
  const blue = data[offset + 2] - guide[sample + 2];
  return 1200 / (1200 + red * red + green * green + blue * blue);
}
