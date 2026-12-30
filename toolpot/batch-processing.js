import { createZip, planZipDownloads } from './converter-zip.js?v=split-1';

export function mountBatch({ input, submit, status, output, onChange, process, name }) {
  const panel = document.createElement('section');
  panel.className = 'upload-batch';
  panel.setAttribute('aria-label', 'Batch files');
  panel.hidden = true;
  output.closest('article').append(panel);
  const drop = input.closest('.drop');
  const thumbnails = document.createElement('span');
  thumbnails.className = 'batch-thumbnails';
  thumbnails.hidden = true;
  drop.append(thumbnails);
  const prompt = drop.querySelector('#prompt, #before-empty');
  const feedback = output.querySelector('span');
  let archiveUrl;
  let resetArchiveControl;
  let preparing = false;
  let revision = 0;
  let items = [];
  let busy = false;

  function invalidateArchive() {
    revision++;
    if (archiveUrl) URL.revokeObjectURL(archiveUrl);
    archiveUrl = undefined;
    resetArchiveControl = undefined;
  }

  function renderSources() {
    thumbnails.hidden = !items.length;
    prompt.hidden = !!items.length;
    thumbnails.replaceChildren();
    for (const item of items.slice(0, 8)) {
      const tile = document.createElement('span');
      tile.className = 'batch-thumb';
      tile.title = item.file.name;
      if (item.source) {
        const image = document.createElement('img');
        image.src = item.source;
        image.alt = item.file.name;
        image.onerror = () => image.replaceWith(document.createTextNode('Image'));
        tile.append(image);
      } else {
        tile.textContent = 'PDF';
      }
      thumbnails.append(tile);
    }
    if (items.length > 8) {
      const more = document.createElement('span');
      more.className = 'batch-thumb';
      more.textContent = '+' + (items.length - 8);
      thumbnails.append(more);
    }
  }

  function render() {
    panel.hidden = !items.length;
    panel.replaceChildren();
    for (const item of items) {
      const row = document.createElement('div');
      const label = document.createElement('span');
      label.textContent = item.file.name + (item.message ? ' · ' + item.message : '');
      row.append(label);
      if (item.result) {
        const link = document.createElement('a');
        link.textContent = 'Download';
        link.href = item.url;
        link.download = item.result.name;
        link.dataset.toolpotDownload = item.result.tool;
        link.dataset.outputFormat = item.result.format;
        row.append(link);
      }
      const remove = document.createElement('button');
      remove.type = 'button';
      remove.textContent = '×';
      remove.setAttribute('aria-label', 'Remove ' + item.file.name);
      remove.disabled = busy;
      remove.onclick = () => {
        invalidateArchive();
        if (item.source) URL.revokeObjectURL(item.source);
        if (item.url) URL.revokeObjectURL(item.url);
        items = items.filter(entry => entry !== item);
        renderSources();
        render();
        onChange(items.map(entry => entry.file));
      };
      row.append(remove);
      panel.append(row);
    }
    const results = items.flatMap(item => item.result ? [item.result] : []);
    if (busy || results.length < 2) return;
    const { parts, excluded } = planZipDownloads(results);
    const controls = document.createElement('section');
    controls.className = 'batch-archives';
    if (parts.length > 1 || excluded) {
      const hint = document.createElement('p');
      hint.className = 'hint';
      const split = parts.length > 1 ? 'Batch split into ' + parts.length + ' ZIPs. Download each part.' : '';
      const skipped = excluded ? excluded + ' oversized files must be downloaded individually below.' : '';
      hint.textContent = [split, skipped].filter(Boolean).join(' ');
      controls.append(hint);
    }
    for (const [index, part] of parts.entries()) {
      const partNumber = parts.length > 1 ? 'Part ' + (index + 1) + ' of ' + parts.length : '';
      const label = partNumber ? 'Download ZIP · ' + partNumber : excluded ? 'Download ZIP' : 'Download All (ZIP)';
      const link = document.createElement('a');
      link.className = 'primary';
      link.download = name + (partNumber ? '-part-' + (index + 1) : '') + '.zip';
      link.dataset.toolpotDownload = part[0].tool;
      link.dataset.outputFormat = 'zip';
      link.textContent = partNumber ? 'Save ZIP · ' + partNumber : 'Save ZIP';
      link.hidden = true;
      const zip = document.createElement('button');
      zip.type = 'button';
      zip.textContent = label;
      zip.className = 'primary';
      zip.onclick = async () => {
        if (preparing) return;
        preparing = zip.disabled = true;
        const current = revision;
        const previousUrl = archiveUrl;
        resetArchiveControl?.();
        resetArchiveControl = undefined;
        archiveUrl = undefined;
        if (previousUrl) setTimeout(() => URL.revokeObjectURL(previousUrl), 60000);
        zip.textContent = 'Preparing ZIP…';
        try {
          const blob = await createZip(part);
          if (current !== revision || !link.isConnected) return;
          archiveUrl = URL.createObjectURL(blob);
          link.href = archiveUrl;
          link.hidden = false;
          zip.hidden = true;
          resetArchiveControl = () => {
            link.hidden = true;
            link.removeAttribute('href');
            zip.hidden = false;
          };
          link.click();
        } catch (error) {
          if (current === revision) status.textContent = error.message;
        } finally {
          preparing = zip.disabled = false;
          zip.textContent = label;
        }
      };
      controls.append(zip, link);
    }
    panel.prepend(controls);
  }

  return {
    get active() { return items.length > 0; },
    add(files) {
      invalidateArchive();
      for (const file of files) {
        const pdf = file.type === 'application/pdf' || /\.pdf$/i.test(file.name);
        items.push({ file, source: pdf ? undefined : URL.createObjectURL(file) });
      }
      renderSources();
      render();
      onChange(items.map(item => item.file));
    },
    async run() {
      if (busy) return;
      invalidateArchive();
      busy = input.disabled = submit.disabled = true;
      output.setAttribute('aria-busy', 'true');
      for (const item of items) {
        if (item.url) URL.revokeObjectURL(item.url);
        item.result = item.url = undefined;
        item.message = '';
      }
      try {
        for (const [index, item] of items.entries()) {
          const progress = 'File ' + (index + 1) + ' of ' + items.length;
          feedback.textContent = 'Processing ' + (index + 1) + ' of ' + items.length + '…';
          status.textContent = progress + ' · ' + item.file.name;
          item.message = 'Processing…';
          render();
          try {
            item.result = await process(item.file, message => {
              status.textContent = progress + ' · ' + message;
            });
            item.url = URL.createObjectURL(item.result.blob);
            item.message = 'Ready';
          } catch (error) {
            item.message = error.message;
          }
        }
        const count = items.filter(item => item.result).length;
        status.textContent = count + ' of ' + items.length + ' files ready.';
      } finally {
        feedback.textContent = 'Batch downloads appear below';
        busy = input.disabled = submit.disabled = false;
        output.setAttribute('aria-busy', 'false');
        render();
      }
    }
  };
}
