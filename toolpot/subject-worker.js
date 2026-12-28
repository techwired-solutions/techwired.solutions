import { env, InferenceSession, Tensor } from 'https://cdn.jsdelivr.net/npm/onnxruntime-web@1.22.0/dist/ort.wasm.min.mjs';

const model = 'https://huggingface.co/edgetools/u2netp/resolve/25dee37ab19c5b6ad64ba6578eba63f1ae07720c/u2netp.onnx';
const side = 320;
const pixels = side * side;
const means = [.485, .456, .406];
const deviations = [.229, .224, .225];
env.wasm.wasmPaths = 'https://cdn.jsdelivr.net/npm/onnxruntime-web@1.22.0/dist/';
env.wasm.numThreads = 1;
let session;

self.onmessage = async ({ data: rgba }) => {
  let image;
  let outputs;
  try {
    if (!session) {
      self.postMessage({ stage: 'Loading the subject model…' });
      session = await InferenceSession.create(model, { executionProviders: ['wasm'] });
    }
    self.postMessage({ stage: 'Detecting the subject…' });
    let peak = 1;
    for (let p = 0; p < pixels; p++) {
      const i = p * 4;
      peak = Math.max(peak, rgba[i], rgba[i + 1], rgba[i + 2]);
    }
    const channels = new Float32Array(3 * pixels);
    for (let c = 0; c < 3; c++) {
      for (let p = 0; p < pixels; p++) {
        channels[c * pixels + p] = (rgba[p * 4 + c] / peak - means[c]) / deviations[c];
      }
    }
    image = new Tensor('float32', channels, [1, 3, side, side]);
    const maskName = session.outputNames[0];
    outputs = await session.run({ [session.inputNames[0]]: image }, [maskName]);
    const scores = outputs[maskName].data;
    if (scores.length !== pixels) throw new Error('Unexpected subject mask dimensions.');
    let low = Infinity;
    let high = -Infinity;
    for (const score of scores) {
      low = Math.min(low, score);
      high = Math.max(high, score);
    }
    if (!Number.isFinite(high) || high - low < .08 || high < .3) {
      self.postMessage({ error: 'No clear subject was detected. Try a photo with a more prominent subject.' });
      return;
    }
    const mask = new Uint8ClampedArray(pixels * 4);
    for (let p = 0; p < pixels; p++) {
      const alpha = (scores[p] - low) / (high - low);
      mask[p * 4 + 3] = (alpha - .035) * 255 / .93;
    }
    self.postMessage({ mask, side }, [mask.buffer]);
  } catch (error) {
    console.error('ToolPot automatic background removal:', error);
    self.postMessage({ error: 'Automatic detection could not finish. Check your connection and retry, or use Solid color for a plain background.' });
  } finally {
    image?.dispose();
    for (const tensor of Object.values(outputs ?? {})) tensor.dispose();
  }
};
