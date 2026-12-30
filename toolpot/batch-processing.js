import { createZip } from './converter-zip.js';

export function mountBatch({ input, submit, status, output, onChange, process, name }) {
  const panel = document.createElement('section');
  panel.className = 'upload-batch';
  panel.setAttribute('aria-label', 'Batch files');
  panel.hidden = true;
  output.closest('article').append(panel);
  let items = [];
  let busy = false;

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
        if (item.url) URL.revokeObjectURL(item.url);
        items = items.filter(entry => entry !== item);
        render();
        onChange(items.map(entry => entry.file));
      };
      row.append(remove);
      panel.append(row);
    }
    const results = items.flatMap(item => item.result ? [item.result] : []);
    if (results.length > 1) {
      const zip = document.createElement('button');
      zip.type = 'button';
      zip.textContent = 'Download All (ZIP)';
      zip.disabled = busy;
      zip.onclick = async () => {
        zip.disabled = true;
        try {
          const url = URL.createObjectURL(await createZip(results));
          const link = document.createElement('a');
          link.href = url;
          link.download = name + '.zip';
          link.click();
          setTimeout(() => URL.revokeObjectURL(url), 60000);
        } catch (error) {
          status.textContent = error.message;
        } finally {
          zip.disabled = false;
        }
      };
      panel.append(zip);
    }
  }

  return {
    get active() { return items.length > 0; },
    add(files) {
      items.push(...Array.from(files, file => ({ file })));
      render();
      onChange(items.map(item => item.file));
    },
    async run() {
      if (busy) return;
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
        busy = input.disabled = submit.disabled = false;
        output.setAttribute('aria-busy', 'false');
        render();
      }
    }
  };
}
