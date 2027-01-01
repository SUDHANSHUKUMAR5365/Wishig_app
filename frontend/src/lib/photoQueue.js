import axios from 'axios';

// Only the optional sticker input is resized. Keep the original and its dimensions.
export async function stickerInput(file) {
  if (file.type !== 'image/jpeg' || file.size < 512 * 1024 || !window.createImageBitmap || !window.OffscreenCanvas) return file;
  const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
  try {
    const scale = 1680 / Math.max(bitmap.width, bitmap.height);
    if (scale >= 1) return file;
    const canvas = new OffscreenCanvas(Math.max(1, Math.round(bitmap.width * scale)), Math.max(1, Math.round(bitmap.height * scale)));
    canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const blob = await canvas.convertToBlob({ type: 'image/jpeg', quality: .9 });
    return blob.size < file.size ? blob : file;
  } finally {
    bitmap.close();
  }
}

export async function retryTransient(send, signal) {
  for (let attempt = 0; ; attempt++) {
    if (signal.aborted) throw new Error('Cancelled');
    try {
      return await send();
    } catch (error) {
      const status = error.response?.status;
      if (attempt >= 2 || signal.aborted || !axios.isAxiosError(error) ||
          (status && status < 500 && ![408,429].includes(status))) throw error;
      await new Promise(resolve => setTimeout(resolve, 400 * 2 ** attempt));
    }
  }
}

export function photoQueue(api, token, scope, update) {
  const jobs = new Map(), waiting = [];
  const headers = { Authorization: 'Bearer ' + token };
  let active = 0, signature, expires = 0;
  function authorize() {
    // The existing signature covers the creator's scoped folder and timestamp.
    if (!signature || Date.now() >= expires) {
      expires = Date.now() + 240000;
      signature = axios.get(api + '/upload/signature', {
        params: { folder: 'photos', scope }, headers, timeout: 30000
      }).then(r => r.data).catch(error => { signature = null; throw error; });
    }
    return signature;
  }
  // Release the network slot as soon as the original is saved. Bound sticker work separately.
  // A four-photo selection can finish in one batch on capable devices.
  const fast = (navigator.hardwareConcurrency || 0) >= 8 && (navigator.deviceMemory || 0) >= 8 && !navigator.connection?.saveData;
  const capacity = fast ? 4 : 3;
  let framing = 0;
  const frames = [];
  async function frame(task) {
    if (framing >= (fast ? 3 : 2)) await new Promise(resolve => frames.push(resolve));
    framing++;
    try { return await task(); }
    finally { framing--; frames.shift()?.(); pump(); }
  }
  async function run({ url, file, controller: { signal } }) {
    let released=false;
    const status = value => { if (!signal.aborted) update(url, { pending: value }); };
    status('Uploading');
    try {
      // Decode while the original is in flight. Older browsers can use the server resizer.
      const derivative = stickerInput(file).catch(() => file);
      const original = await retryTransient(async () => {
        const sig = await authorize();
        const form = new FormData();
        form.append('file', file);
        for (const key of ['api_key','timestamp','signature','folder']) form.append(key, sig[key]);
        const response = await axios.post('https://api.cloudinary.com/v1_1/' + sig.cloud_name + '/image/upload', form, {
          signal, timeout: 120000,
          onUploadProgress: ({ loaded, total }) => {
            if (total) status(loaded >= total ? 'Saving' : Math.floor(100 * loaded / total) + '%');
          }
        });
        return response.data;
      }, signal);
      if (signal.aborted) return;
      if (!original.secure_url) throw new Error('Missing photo URL');
      status('Framing');
      released=true;
      finish();
      let metadata = {};
      try {
        metadata=await frame(async()=>{
        if(signal.aborted)return {};
        const data = new FormData();
        data.append('file', await derivative, file.name);
        return (await axios.post(api + '/photos/sticker?scope=' + scope, data, { headers, signal, timeout: 30000 })).data;
        });
      } catch {
        if (signal.aborted) return;
        status('Using original');
      }
      if (!signal.aborted) {
        jobs.delete(url);
        update(url, { ...metadata, url: original.secure_url, width: original.width || metadata.width,
          height: original.height || metadata.height, pending: undefined });
      }
    } catch (error) {
      if ([400,401,403].includes(error.response?.status)) signature = null;
      status('Failed');
    } finally { if (!released) finish(); }
  }
  function finish() { active--; pump(); }
  function pump() {
    while (active < capacity && frames.length < 2 && waiting.length) {
      const job = waiting.shift();
      if (job.controller.signal.aborted) continue;
      active++;
      run(job);
    }
  }
  function cancel(url) {
    jobs.get(url)?.controller.abort();
    jobs.delete(url);
  }
  return {
    add(url, file) {
      cancel(url);
      const job = { url, file, controller: new AbortController() };
      jobs.set(url, job);
      waiting.push(job);
      pump();
    },
    retry(url) {
      const job = jobs.get(url);
      if (job) this.add(url, job.file);
    },
    cancel,
    dispose() { waiting.length = 0; jobs.forEach((_, url) => cancel(url)); }
  };
}

export function thumbnail(url) {
  return url?.replace(/^(https:\/\/res\.cloudinary\.com\/[^/]+\/image\/upload\/)(?=v\d+\/)/, '$1c_limit,w_360,h_360,q_auto,f_auto/');
}
