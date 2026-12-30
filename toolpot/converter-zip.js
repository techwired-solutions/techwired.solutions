import { Zip, ZipPassThrough } from './vendor/fflate-0.8.2.mjs';

const ZIP_LIMIT = 256 * 1024 * 1024;

export function planZipDownloads(entries) {
  const eligible = entries.filter(({ blob }) => blob.size <= ZIP_LIMIT);
  const parts = [];
  let part = [];
  let bytes = 0;
  for (const entry of eligible) {
    if (bytes + entry.blob.size > ZIP_LIMIT) {
      parts.push(part);
      part = [];
      bytes = 0;
    }
    part.push(entry);
    bytes += entry.blob.size;
  }
  if (part.length) parts.push(part);
  return { parts, excluded: entries.length - eligible.length };
}

function archiveName(name, used) {
  const safe = name.replace(/[\\/:*?"<>|\u0000-\u001f]/g, '_').replace(/^[. ]+/, '') || 'converted';
  const dot = safe.lastIndexOf('.');
  const stem = dot > 0 ? safe.slice(0, dot) : safe;
  const extension = dot > 0 ? safe.slice(dot) : '';
  let result = safe;
  let index = 2;
  while (used.has(result.toLowerCase())) result = stem + ' (' + index++ + ')' + extension;
  used.add(result.toLowerCase());
  return result;
}

export async function createZip(entries) {
  const bytes = entries.reduce((sum, { blob }) => sum + blob.size, 0);
  if (bytes > ZIP_LIMIT) {
    throw new Error('This batch is too large for one ZIP in the browser. Download the files individually or convert a smaller batch.');
  }

  const parts = [];
  const used = new Set();
  let zipError;
  const archive = new Zip((error, chunk) => {
    if (error) zipError = error;
    else parts.push(chunk);
  });
  try {
    for (const { name, blob } of entries) {
      const entry = new ZipPassThrough(archiveName(name, used));
      archive.add(entry);
      const reader = blob.stream().getReader();
      try {
        while (true) {
          const { done, value } = await reader.read();
          entry.push(value ?? new Uint8Array(0), done);
          if (zipError) throw zipError;
          if (done) break;
        }
      } finally {
        reader.releaseLock();
      }
    }
    archive.end();
    if (zipError) throw zipError;
    return new Blob(parts, { type: 'application/zip' });
  } catch (error) {
    archive.terminate();
    throw error;
  }
}
