export async function compress(sourceWidth, sourceHeight, maxWidth, maxHeight, maxBytes, encode) {
  let scale = Math.min(1, maxWidth / sourceWidth, maxHeight / sourceHeight, Math.sqrt(12_000_000 / (sourceWidth * sourceHeight)));
  while (true) {
    const width = Math.max(1, Math.floor(sourceWidth * scale));
    const height = Math.max(1, Math.floor(sourceHeight * scale));
    const high = await encode(width, height, 0.92);
    if (high.size <= maxBytes) return { blob: high, width, height };

    let best = await encode(width, height, 0.55);
    if (best.size <= maxBytes) {
      let lower = 0.55;
      let upper = 0.92;
      for (let pass = 0; pass < 7; pass++) {
        const quality = (lower + upper) / 2;
        const attempt = await encode(width, height, quality);
        if (attempt.size <= maxBytes) {
          best = attempt;
          lower = quality;
        } else {
          upper = quality;
        }
      }
      return { blob: best, width, height };
    }

    if (width === 1 && height === 1) {
      const smallest = await encode(width, height, 0.1);
      if (smallest.size <= maxBytes) return { blob: smallest, width, height };
      throw new Error('This size limit is too small for a JPEG.');
    }
    scale *= 0.8;
  }
}
