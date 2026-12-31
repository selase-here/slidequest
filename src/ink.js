// Run OCR only when requested. Dispose the worker and model memory when the
// task finishes, the learner cancels, or the editor is closed.
export function scanInk(file, signal, progress) {
  if (!globalThis.Worker || !globalThis.OffscreenCanvas || !globalThis.DecompressionStream)
    throw Error('This browser cannot run the offline handwriting reader. Type your transcription below.');
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(new Blob([assets.inkWorker], { type: 'text/javascript' }));
    let worker, timer;
    const finish = (fn, value) => {
      clearTimeout(timer);
      signal.removeEventListener('abort', cancel);
      worker?.terminate();
      URL.revokeObjectURL(url);
      fn(value);
    };
    const cancel = () => finish(reject, new DOMException('Stopped', 'AbortError'));
    const fail = () =>
      finish(
        reject,
        Error(
          'The offline reader could not read this image. Try a clearer photo or type the words you can see.',
        ),
      );
    try {
      if (signal.aborted) return cancel();
      signal.addEventListener('abort', cancel, { once: true });
      worker = new Worker(url);
      timer = setTimeout(fail, 120000);
      worker.onerror = fail;
      worker.onmessageerror = fail;
      worker.onmessage = ({ data }) => {
        if (data.progress) progress(data.progress, data.count);
        else if (data.result) finish(resolve, data.result);
        else fail();
      };
      worker.postMessage({ pack: assets.ink, file });
    } catch {
      fail();
    }
  });
}

export function samplePhoto() {
  const data = Uint8Array.from(atob(assets.samplePage), (c) => c.charCodeAt(0));
  return new Blob([data], { type: 'image/webp' });
}

// Redraw user photos locally for predictable orientation and size. Metadata
// and the original file name are not stored in the notebook.
export async function preparePhoto(file, rotate = false) {
  if (!file || file.size > 25 * 1024 * 1024) throw Error('Choose a photo smaller than 25 MB.');
  if (!/^(?:image\/(?:jpeg|jpg|webp|png|heic|heif))$/i.test(file.type))
    throw Error('Use a JPEG, PNG, WebP or supported phone photo.');
  let image;
  try {
    image = await createImageBitmap(file);
    const ratio = Math.min(1, 2400 / Math.max(image.width, image.height));
    const w = Math.round(image.width * ratio),
      h = Math.round(image.height * ratio);
    if (!w || !h) throw Error();
    const canvas = document.createElement('canvas');
    canvas.width = rotate ? h : w;
    canvas.height = rotate ? w : h;
    const ctx = canvas.getContext('2d', { alpha: false });
    ctx.fillStyle = 'white';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    if (rotate) {
      ctx.translate(h, 0);
      ctx.rotate(Math.PI / 2);
    }
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(image, 0, 0, w, h);
    return await canvasBlob(canvas);
  } catch {
    throw Error('That picture could not be opened. Try exporting it as JPEG or PNG.');
  } finally {
    image?.close();
  }
}
function canvasBlob(canvas) {
  return new Promise((resolve, reject) =>
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(Error('Could not save the image.'))),
      'image/webp',
      0.94,
    ),
  );
}

export function drawingPad(canvas, onChange) {
  const ctx = canvas.getContext('2d');
  const strokes = [];
  let pointer = null;
  const draw = (points) => {
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#172951';
    ctx.beginPath();
    ctx.moveTo(...points[0]);
    if (points.length === 1) ctx.lineTo(points[0][0] + 0.1, points[0][1]);
    for (let i = 1; i < points.length; i++) ctx.lineTo(...points[i]);
    ctx.stroke();
  };
  const reset = () => {
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    strokes.forEach(draw);
    onChange(strokes.length);
  };
  const point = (e) => {
    const r = canvas.getBoundingClientRect();
    return [
      ((e.clientX - r.left) * canvas.width) / r.width,
      ((e.clientY - r.top) * canvas.height) / r.height,
    ];
  };
  canvas.onpointerdown = (e) => {
    if (pointer !== null || e.button !== 0) return;
    pointer = e.pointerId;
    canvas.setPointerCapture(pointer);
    strokes.push([point(e)]);
    draw(strokes.at(-1));
    onChange(strokes.length);
  };
  canvas.onpointermove = (e) => {
    if (pointer !== e.pointerId) return;
    const line = strokes.at(-1);
    for (const ev of e.getCoalescedEvents?.().length ? e.getCoalescedEvents() : [e]) line.push(point(ev));
    draw(line.slice(-Math.max(2, (e.getCoalescedEvents?.().length || 1) + 1)));
  };
  canvas.onlostpointercapture = canvas.onpointercancel = () => {
    pointer = null;
  };
  reset();
  return {
    undo() {
      pointer = null;
      strokes.pop();
      reset();
    },
    clear() {
      pointer = null;
      strokes.length = 0;
      reset();
    },
    photo: () => canvasBlob(canvas),
  };
}
