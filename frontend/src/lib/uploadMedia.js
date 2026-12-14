import axios from 'axios';

export const MEDIA_LIMITS = {
  photos: 10 * 1024 * 1024,
  videos: 100 * 1024 * 1024,
  songs: 50 * 1024 * 1024,
  voice: 50 * 1024 * 1024,
  game_assets: 10 * 1024 * 1024,
};

export function recommendedUploadConcurrency(connection=typeof navigator!=='undefined'?navigator.connection:null,device=typeof navigator!=='undefined'?navigator:null) {
  if(connection?.saveData||/^(slow-2g|2g)$/.test(connection?.effectiveType||''))return 1;
  if(connection?.effectiveType==='3g'||(Number.isFinite(device?.deviceMemory)&&device.deviceMemory<=2))return 2;
  return 3;
}

const ACCEPTED = {
  photos: ['image/jpeg', 'image/png', 'image/webp', 'image/avif', 'image/heic', 'image/heif'],
  videos: ['video/mp4', 'video/quicktime', 'video/webm', 'video/x-m4v'],
  songs: ['audio/mpeg', 'audio/mp4', 'audio/aac', 'audio/wav', 'audio/x-wav', 'audio/ogg', 'audio/flac', 'audio/webm'],
  voice: ['audio/mpeg', 'audio/mp4', 'audio/aac', 'audio/wav', 'audio/x-wav', 'audio/ogg', 'audio/webm'],
  game_assets: ['image/jpeg', 'image/png', 'image/webp', 'image/avif'],
};

export function validateMediaFile(file, folder) {
  if (!file) throw new Error('Choose a file to upload.');
  if (file.size <= 0) throw new Error('This file is empty. Choose another file.');
  const limit = MEDIA_LIMITS[folder];
  if (!limit) throw new Error('This file type cannot be uploaded here.');
  if (file.size > limit) throw new Error(`${file.name} is larger than the ${Math.round(limit / 1024 / 1024)} MB limit.`);
  const accepted = ACCEPTED[folder] || [];
  if (file.type && !accepted.includes(file.type.toLowerCase())) throw new Error(`The ${file.type} format is not supported for ${folder}.`);
}

/** Prepare only the duplicate sticker request; the retained Cloudinary original is never recompressed. */
export async function prepareStickerInput(file, maxEdge=1680) {
  if (!file?.type?.startsWith('image/') || typeof createImageBitmap !== 'function') return file;
  if(file.size<=1_500_000)return file;
  const started=performance.now();
  let bitmap;
  try {
    bitmap=await createImageBitmap(file,{imageOrientation:'from-image'});
    const ratio=Math.min(1,maxEdge/Math.max(bitmap.width,bitmap.height));
    const width=Math.max(1,Math.round(bitmap.width*ratio)),height=Math.max(1,Math.round(bitmap.height*ratio));
    if(width===bitmap.width&&height===bitmap.height&&file.size<=3_000_000)return file;
    let blob;
    if(typeof OffscreenCanvas==='function'){
      const canvas=new OffscreenCanvas(width,height),context=canvas.getContext('2d',{alpha:true});
      context.drawImage(bitmap,0,0,width,height);
      blob=await canvas.convertToBlob({type:'image/webp',quality:.92});
    }else{
      const canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;
      const context=canvas.getContext('2d',{alpha:true});context.drawImage(bitmap,0,0,width,height);
      blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/webp',.92));
    }
    if(!blob||blob.size>=file.size)return file;
    const name=file.name.replace(/\.[^.]+$/,'')+'.webp';
    const prepared=new File([blob],name,{type:'image/webp',lastModified:file.lastModified});
    return Object.assign(prepared,{preparationMs:Math.round(performance.now()-started),sourceBytes:file.size});
  }catch{return file;}finally{bitmap?.close?.();}
}

const allowedFormats = {
  photos: 'jpg,jpeg,png,webp,avif,heic,heif',
  videos: 'mp4,mov,webm,m4v',
  songs: 'mp3,m4a,aac,wav,ogg,flac,webm',
  voice: 'mp3,m4a,aac,wav,ogg,webm',
  game_assets: 'jpg,jpeg,png,webp,avif',
};

/** Upload directly to Cloudinary and report byte-level progress without buffering or base64 conversion. */
export async function uploadMediaDirect({file, folder, scope, token, signal, onProgress}) {
  validateMediaFile(file, folder);
  const startedAt = performance.now();
  const {data: signature} = await axios.get(`${process.env.REACT_APP_BACKEND_URL}/api/upload/signature`, {
    params: {folder, scope},
    headers: {Authorization: `Bearer ${token}`},
    signal,
  });
  const signedAt = performance.now();
  const resourceType = ['videos', 'songs', 'voice'].includes(folder) ? 'video' : 'image';
  const endpoint=`https://api.cloudinary.com/v1_1/${signature.cloud_name}/${resourceType}/upload`;
  const chunkSize=20*1024*1024,chunked=folder==='videos'&&file.size>chunkSize;
  const uploadId=chunked?(crypto.randomUUID?.()||`${Date.now()}-${Math.random()}`):null;
  const uploadStartedAt=performance.now();let bytesSentAt=null;
  const sendChunk=async(start,end)=>{
    const form=new FormData(),payload=chunked?file.slice(start,end+1,file.type):file;
    form.append('file',payload,file.name);
    form.append('api_key',signature.api_key);form.append('timestamp',signature.timestamp);
    form.append('signature',signature.signature);form.append('folder',signature.folder);
    if(signature.allowed_formats)form.append('allowed_formats',signature.allowed_formats);
    return axios.post(endpoint,form,{
      signal,
      ...(chunked?{headers:{'X-Unique-Upload-Id':uploadId,'Content-Range':`bytes ${start}-${end}/${file.size}`}}:{}),
      onUploadProgress:event=>{
        const current=chunked?Math.min(end-start+1,event.loaded):event.loaded;
        const loaded=chunked?start+current:current,total=chunked?file.size:(event.total||file.size);
        if(end===file.size-1&&event.total&&event.loaded>=event.total)bytesSentAt=performance.now();
        onProgress?.(Math.min(99,Math.round(loaded/total*100)),loaded,total);
      },
    });
  };
  let data;
  if(chunked){
    for(let start=0;start<file.size;start+=chunkSize){
      const end=Math.min(file.size,start+chunkSize)-1;
      const response=await sendChunk(start,end);data=response.data;
      if(end<file.size-1&&data.done===true)throw new Error('The video upload ended before its final chunk.');
    }
    if(!data?.done)throw new Error('Cloudinary did not finish processing the complete video upload.');
  }else data=(await sendChunk(0,file.size-1)).data;
  const uploadedAt = performance.now();
  onProgress?.(100, data.bytes || file.size, data.bytes || file.size);
  return {
    url: data.secure_url,
    public_id: data.public_id,
    resource_type: data.resource_type,
    format: data.format,
    bytes: data.bytes || file.size,
    width: data.width,
    height: data.height,
    duration: data.duration,
    // Only call the transfer duration measured if the browser emitted a final
    // progress event. Otherwise report it as unavailable instead of including
    // Cloudinary's processing/response time in the transfer measurement.
    timings: {signatureMs: Math.round(signedAt - startedAt), uploadRequestMs:bytesSentAt?Math.round(bytesSentAt-uploadStartedAt):null,responseAfterUploadMs:bytesSentAt?Math.round(uploadedAt-bytesSentAt):null,chunked},
  };
}

export function mediaErrorMessage(error) {
  if (!navigator.onLine) return 'You appear to be offline. Reconnect, then retry this file.';
  if (error?.response?.status === 413) return 'This file is too large. Choose a smaller file and try again.';
  if (error?.response?.status === 415) return 'This file format is not supported.';
  if (error?.response?.status === 403) return error.response.data?.detail || 'Your plan does not allow this upload.';
  if (error?.name === 'CanceledError' || error?.code === 'ERR_CANCELED') return 'Upload canceled.';
  return error?.response?.data?.error?.message || error?.response?.data?.detail || 'Upload interrupted. Your other files are safe; retry this one.';
}

export function cloudinaryThumbnailURL(url, edge=480) {
  if(typeof url!=='string')return url;
  const match=/^(https:\/\/res\.cloudinary\.com\/[^/]+\/image\/upload\/)(v\d+\/.+)$/.exec(url);
  return match?`${match[1]}c_limit,w_${edge},h_${edge},f_auto,q_auto/${match[2]}`:url;
}
