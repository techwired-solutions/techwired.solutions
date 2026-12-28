export const isRaw = file => /\.(cr2|cr3|nef|arw|dng|raf|orf|rw2)$/i.test(file.name);

export async function rawBitmap(file) {
  const worker = new Worker(new URL('./raw-worker.js', import.meta.url), { type: 'module' });
  let timer;
  function call(fn, args = [], transfer = []) {
    return new Promise((resolve, reject) => {
      worker.onmessage = ({ data }) => {
        if (data.id !== fn) return;
        clearTimeout(timer);
        if (data.error) reject(new Error(data.error));
        else resolve(data.out);
      };
      worker.onerror = () => { clearTimeout(timer); reject(new Error('RAW decoder could not load.')); };
      timer = setTimeout(() => reject(new Error('RAW decoding timed out.')), 25000);
      worker.postMessage({ id: fn, fn, args }, transfer);
    });
  }

  try {
    const buffer = await file.arrayBuffer();
    await call('open', [new Uint8Array(buffer), { halfSize: true, useCameraWb: true, outputColor: 1, outputBps: 8 }], [buffer]);
    const { width, height, colors, data } = await call('imageData');
    if (!width || !height || width * height > 32e6 || colors !== 3 || data?.length !== width * height * 3) {
      throw new Error('Unsupported RAW output.');
    }
    const image = new ImageData(width, height);
    for (let pixel = 0; pixel < width * height; pixel++) {
      image.data[pixel * 4] = data[pixel * 3];
      image.data[pixel * 4 + 1] = data[pixel * 3 + 1];
      image.data[pixel * 4 + 2] = data[pixel * 3 + 2];
      image.data[pixel * 4 + 3] = 255;
    }
    return await createImageBitmap(image);
  } catch (error) {
    throw new Error('This RAW file could not be decoded. Camera and compression support varies. ' + error.message);
  } finally {
    clearTimeout(timer);
    worker.terminate();
  }
}
