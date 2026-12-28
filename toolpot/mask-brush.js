function placement(width, height, photo, zoom) {
  const scale = Math.max(width / photo.width, height / photo.height) * zoom;
  const imageWidth = photo.width * scale;
  const imageHeight = photo.height * scale;
  return { imageWidth, imageHeight, cropX: Math.max(0, imageWidth - width), cropY: Math.max(0, imageHeight - height) };
}

function drawCutout(canvas, source, mask, background, color, photo, settings, subject) {
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.imageSmoothingQuality = 'high';
  const width = canvas.width * subject.zoom;
  const height = canvas.height * subject.zoom;
  const x = (canvas.width - width) / 2 + canvas.width * subject.x / 200;
  const y = (canvas.height - height) / 2 + canvas.height * subject.y / 200;
  ctx.drawImage(source, x, y, width, height);
  ctx.globalCompositeOperation = 'destination-in';
  ctx.drawImage(mask, x, y, width, height);
  ctx.globalCompositeOperation = 'destination-over';
  if (background === 'white' || background === 'color') {
    ctx.fillStyle = background === 'white' ? '#fff' : color;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  } else if (background === 'image' && photo) {
    const { imageWidth, imageHeight, cropX, cropY } = placement(canvas.width, canvas.height, photo, settings.zoom);
    const x = cropX * (settings.x - 100) / 200;
    const y = cropY * (settings.y - 100) / 200;
    ctx.drawImage(photo, x, y, imageWidth, imageHeight);
  }
  ctx.globalCompositeOperation = 'source-over';
}

export function mountMaskBrush({ preview, controls, source, mask, onChange, onEdit }) {
  const tools = [...controls.querySelectorAll('[data-brush]')];
  const size = controls.querySelector('#brush-size');
  const undo = controls.querySelector('#brush-undo');
  const zoomIn = controls.querySelector('#brush-zoom-in');
  const zoomOut = controls.querySelector('#brush-zoom-out');
  const zoomReset = controls.querySelector('#brush-zoom-reset');
  const backdrop = controls.querySelector('#backdrop');
  const color = controls.querySelector('#backdrop-color');
  const picker = controls.querySelector('#backdrop-file');
  const backdropStatus = controls.querySelector('#backdrop-status');
  const positionControls = controls.querySelector('#backdrop-position');
  const photoZoom = controls.querySelector('#backdrop-zoom');
  const photoX = controls.querySelector('#backdrop-x');
  const photoY = controls.querySelector('#backdrop-y');
  const zoomValue = controls.querySelector('#backdrop-zoom-value');
  const resetBackground = controls.querySelector('#backdrop-reset');
  const settings = { zoom: 1, x: 0, y: 0 };
  const subject = { zoom: 1, x: 0, y: 0 };
  const subjectZoom = controls.querySelector('#subject-zoom');
  const subjectX = controls.querySelector('#subject-x');
  const subjectY = controls.querySelector('#subject-y');
  const subjectZoomValue = controls.querySelector('#subject-zoom-value');
  let photo;
  let photoVersion = 0;
  let colorTimer;
  const ctx = mask.getContext('2d');
  const previous = document.createElement('canvas');
  previous.width = mask.width;
  previous.height = mask.height;
  const previousCtx = previous.getContext('2d');
  let mode = 'erase';
  const zoomLevels = [1, 1.5, 2, 3, 4];
  let zoomIndex = 0;
  let panX = 0;
  let panY = 0;
  let panning;
  let pointer;
  let last;
  let frame;
  let disposed = false;
  const events = new AbortController();
  const scale = Math.min(1, 960 / Math.max(source.width, source.height));
  preview.width = Math.max(1, Math.round(source.width * scale));
  preview.height = Math.max(1, Math.round(source.height * scale));
  preview.hidden = controls.hidden = false;
  undo.disabled = true;

  function render() {
    frame = undefined;
    if (!disposed) drawCutout(preview, source, mask, backdrop.value, color.value, photo, settings, subject);
  }
  function schedulePreview() {
    frame ??= requestAnimationFrame(render);
  }
  function chooseTool(value) {
    mode = value;
    preview.dataset.mode = value;
    for (const button of tools) button.setAttribute('aria-pressed', String(button.dataset.brush === value));
  }

  function updatePositionControls() {
    positionControls.hidden = backdrop.value !== 'image' || !photo;
    if (positionControls.hidden && mode === 'background') chooseTool('erase');
    photoZoom.value = String(Math.round(settings.zoom * 100));
    zoomValue.textContent = photoZoom.value + '%';
    photoX.value = String(Math.round(settings.x));
    photoY.value = String(Math.round(settings.y));
  }

  function queueBackdropExport() {
    onEdit();
    schedulePreview();
    clearTimeout(colorTimer);
    colorTimer = setTimeout(onChange, 150);
  }

  function syncSubject() {
    subjectZoom.value = String(Math.round(subject.zoom * 100));
    subjectZoomValue.textContent = subjectZoom.value + '%';
    subjectX.value = String(Math.round(subject.x));
    subjectY.value = String(Math.round(subject.y));
  }

  syncSubject();
  for (const field of [subjectZoom, subjectX, subjectY]) {
    field.addEventListener('input', () => {
      subject.zoom = Number(subjectZoom.value) / 100;
      subject.x = Number(subjectX.value);
      subject.y = Number(subjectY.value);
      syncSubject();
      queueBackdropExport();
    }, { signal: events.signal });
  }
  controls.querySelector('#subject-reset').addEventListener('click', () => {
    Object.assign(subject, { zoom: 1, x: 0, y: 0 });
    syncSubject();
    queueBackdropExport();
  }, { signal: events.signal });

  function updateBackdrop() {
    clearTimeout(colorTimer);
    updatePositionControls();
    controls.querySelector('#backdrop-color-field').hidden = backdrop.value !== 'color';
    controls.querySelector('#backdrop-file-field').hidden = backdrop.value !== 'image';
    backdropStatus.textContent = backdrop.value === 'image' && !photo ? 'Choose an image for the background.' : '';
    onEdit();
    schedulePreview();
    onChange();
  }
  backdrop.value = 'transparent';
  updatePositionControls();
  picker.value = '';
  controls.querySelector('#backdrop-color-field').hidden = true;
  controls.querySelector('#backdrop-file-field').hidden = true;
  backdropStatus.textContent = '';
  backdrop.addEventListener('change', updateBackdrop, { signal: events.signal });
  color.addEventListener('input', queueBackdropExport, { signal: events.signal });
  for (const field of [photoZoom, photoX, photoY]) {
    field.addEventListener('input', () => {
      settings.zoom = Number(photoZoom.value) / 100;
      settings.x = Number(photoX.value);
      settings.y = Number(photoY.value);
      updatePositionControls();
      queueBackdropExport();
    }, { signal: events.signal });
  }
  resetBackground.addEventListener('click', () => {
    Object.assign(settings, { zoom: 1, x: 0, y: 0 });
    updateBackdrop();
  }, { signal: events.signal });
  picker.addEventListener('change', async () => {
    const file = picker.files[0];
    picker.value = '';
    if (!file) return;
    const version = ++photoVersion;
    if (file.size > 30e6) {
      backdropStatus.textContent = 'Choose a background image up to 30 MB.';
      return;
    }
    backdropStatus.textContent = 'Opening background image…';
    try {
      const bitmap = await createImageBitmap(file);
      if (disposed || version !== photoVersion) { bitmap.close(); return; }
      photo?.close();
      photo = bitmap;
      Object.assign(settings, { zoom: 1, x: 0, y: 0 });
      updateBackdrop();
      if (backdrop.value === 'image') backdropStatus.textContent = file.name;
    } catch {
      if (!disposed && version === photoVersion) backdropStatus.textContent = 'Could not open that background image.';
    }
  }, { signal: events.signal });

  function updateZoom() {
    const zoom = zoomLevels[zoomIndex];
    const scale = Math.min(preview.clientWidth / mask.width, preview.clientHeight / mask.height) * zoom;
    const limitX = Math.max(0, (mask.width * scale - preview.clientWidth) / 2);
    const limitY = Math.max(0, (mask.height * scale - preview.clientHeight) / 2);
    panX = Math.max(-limitX, Math.min(limitX, panX));
    panY = Math.max(-limitY, Math.min(limitY, panY));
    preview.style.transform = 'translate(' + panX + 'px,' + panY + 'px) scale(' + zoom + ')';
    zoomOut.disabled = zoomIndex === 0;
    zoomIn.disabled = zoomIndex === zoomLevels.length - 1;
    zoomReset.textContent = Math.round(zoom * 100) + '%';
  }
  zoomIn.addEventListener('click', () => { zoomIndex++; updateZoom(); }, { signal: events.signal });
  zoomOut.addEventListener('click', () => { zoomIndex--; updateZoom(); }, { signal: events.signal });
  zoomReset.addEventListener('click', () => { zoomIndex = 0; panX = panY = 0; updateZoom(); }, { signal: events.signal });
  const observer = new ResizeObserver(updateZoom);
  observer.observe(preview.parentElement);
  updateZoom();

  function position(event) {
    const bounds = preview.getBoundingClientRect();
    const scale = Math.min(bounds.width / mask.width, bounds.height / mask.height);
    const x = (event.clientX - bounds.left - (bounds.width - mask.width * scale) / 2) / scale;
    const y = (event.clientY - bounds.top - (bounds.height - mask.height * scale) / 2) / scale;
    const offsetX = mask.width * (1 - subject.zoom + subject.x / 100) / 2;
    const offsetY = mask.height * (1 - subject.zoom + subject.y / 100) / 2;
    return {
      x: (x - offsetX) / subject.zoom,
      y: (y - offsetY) / subject.zoom,
      radius: Number(size.value) / (2 * scale * subject.zoom)
    };
  }
  function dab({ x, y, radius }) {
    const falloff = ctx.createRadialGradient(x, y, radius * .58, x, y, radius);
    falloff.addColorStop(0, '#000');
    falloff.addColorStop(1, 'transparent');
    ctx.globalCompositeOperation = mode === 'erase' ? 'destination-out' : 'source-over';
    ctx.fillStyle = falloff;
    ctx.fillRect(x - radius, y - radius, 2 * radius, 2 * radius);
    ctx.globalCompositeOperation = 'source-over';
  }
  function stroke(point) {
    const dx = point.x - last.x;
    const dy = point.y - last.y;
    const increments = Math.ceil(Math.hypot(dx, dy) / Math.max(1, point.radius * .32));
    for (let step = 1; step <= increments; step++) {
      dab({ x: last.x + dx * step / increments, y: last.y + dy * step / increments, radius: point.radius });
    }
    last = point;
    schedulePreview();
  }
  function finish(event) {
    if (event.pointerId !== pointer) return;
    pointer = undefined;
    if (panning) {
      const layerDrag = panning.background || panning.subject;
      panning = undefined;
      preview.classList.remove('is-panning');
      if (layerDrag) onChange();
      return;
    }
    undo.disabled = false;
    onChange();
  }

  for (const tool of tools) tool.addEventListener('click', () => {
    if (pointer !== undefined) return;
    chooseTool(tool.dataset.brush);
  }, { signal: events.signal });
  preview.dataset.mode = mode;
  for (const button of tools) button.setAttribute('aria-pressed', String(button.dataset.brush === mode));

  preview.addEventListener('pointerdown', event => {
    if (pointer !== undefined || event.button !== 0) return;
    if (mode === 'pan' || mode === 'background' || mode === 'subject') {
      event.preventDefault();
      pointer = event.pointerId;
      preview.setPointerCapture(pointer);
      panning = { x: event.clientX, y: event.clientY, panX, panY, background: mode === 'background', subject: mode === 'subject' };
      if (panning.subject) {
        const bounds = preview.getBoundingClientRect();
        const scale = Math.min(bounds.width / source.width, bounds.height / source.height);
        Object.assign(panning, {
          subjectX: subject.x, subjectY: subject.y,
          width: source.width * scale, height: source.height * scale
        });
        clearTimeout(colorTimer);
        onEdit();
      }
      if (panning.background) {
        const bounds = preview.getBoundingClientRect();
        const scale = Math.min(bounds.width / source.width, bounds.height / source.height);
        const { cropX, cropY } = placement(source.width * scale, source.height * scale, photo, settings.zoom);
        Object.assign(panning, { cropX, cropY, photoX: settings.x, photoY: settings.y });
        clearTimeout(colorTimer);
        onEdit();
      }
      preview.classList.add('is-panning');
      return;
    }
    const point = position(event);
    if (point.x < 0 || point.x >= mask.width || point.y < 0 || point.y >= mask.height) return;
    event.preventDefault();
    previousCtx.clearRect(0, 0, previous.width, previous.height);
    previousCtx.drawImage(mask, 0, 0);
    pointer = event.pointerId;
    preview.setPointerCapture(pointer);
    onEdit();
    last = point;
    dab(point);
    schedulePreview();
  }, { signal: events.signal });
  preview.addEventListener('pointermove', event => {
    if (event.pointerId !== pointer) return;
    if (panning?.subject) {
      subject.x = Math.max(-100, Math.min(100, panning.subjectX + 200 * (event.clientX - panning.x) / panning.width));
      subject.y = Math.max(-100, Math.min(100, panning.subjectY + 200 * (event.clientY - panning.y) / panning.height));
      syncSubject();
      schedulePreview();
    } else if (panning?.background) {
      if (panning.cropX > 0) settings.x = Math.max(-100, Math.min(100, panning.photoX + 200 * (event.clientX - panning.x) / panning.cropX));
      if (panning.cropY > 0) settings.y = Math.max(-100, Math.min(100, panning.photoY + 200 * (event.clientY - panning.y) / panning.cropY));
      updatePositionControls();
      schedulePreview();
    } else if (panning) {
      panX = panning.panX + event.clientX - panning.x;
      panY = panning.panY + event.clientY - panning.y;
      updateZoom();
    } else {
      stroke(position(event));
    }
  }, { signal: events.signal });
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    preview.addEventListener(type, finish, { signal: events.signal });
  }
  undo.addEventListener('click', () => {
    if (pointer !== undefined) return;
    onEdit();
    ctx.clearRect(0, 0, mask.width, mask.height);
    ctx.drawImage(previous, 0, 0);
    undo.disabled = true;
    schedulePreview();
    onChange();
  }, { signal: events.signal });
  render();

  return {
    async exportPng() {
      const canvas = document.createElement('canvas');
      canvas.width = source.width;
      canvas.height = source.height;
      try {
        drawCutout(canvas, source, mask, backdrop.value, color.value, photo, settings, subject);
        return await new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
      } finally {
        canvas.width = canvas.height = 0;
      }
    },
    dispose() {
      disposed = true;
      events.abort();
      observer.disconnect();
      clearTimeout(colorTimer);
      photo?.close();
      preview.style.transform = '';
      preview.classList.remove('is-panning');
      if (frame !== undefined) cancelAnimationFrame(frame);
      for (const canvas of [source, mask, previous]) canvas.width = canvas.height = 0;
      preview.hidden = controls.hidden = true;
    }
  };
}
