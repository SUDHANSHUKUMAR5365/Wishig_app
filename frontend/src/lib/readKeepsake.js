import {unzipSync,strFromU8} from 'fflate';
import {memoryThemes} from './memoryThemes';

const types={jpg:'image/jpeg',jpeg:'image/jpeg',png:'image/png',webp:'image/webp',avif:'image/avif',gif:'image/gif',
  mp4:'video/mp4',mov:'video/quicktime',webm:'video/webm',mp3:'audio/mpeg',wav:'audio/wav',ogg:'audio/ogg',m4a:'audio/mp4',flac:'audio/flac',aac:'audio/aac'};
const limit=160*1024*1024;
const bad='This ZIP is incomplete or unsupported. Try a new Celebration QR download.';
export function readKeepsake(bytes){
  // Only read our JSON manifest and stored media. Never execute files from a selected ZIP.
  if(bytes.length>limit)throw Error('For ZIPs over 160 MB, extract and open index.html on a computer.');
  const urls=new Map(),seen=new Set();
  const dispose=()=>urls.forEach(url=>URL.revokeObjectURL(url));
  let size=0;
  try{
    const files=unzipSync(bytes,{filter:entry=>{
      const {name,originalSize,compression}=entry;
      if(name!=='manifest.json'&&!/^media\/\d+\.[a-z0-9]+(?:\.webp)?$/.test(name))return false;
      size+=originalSize;
      if(size>limit||seen.size>512||seen.has(name))throw Error(bad);
      seen.add(name);
      if(name==='manifest.json')return originalSize<=1024*1024;
      return compression===0&&originalSize===entry.size;
    }});
    const {version,event}=JSON.parse(strFromU8(files['manifest.json']),(key,value)=>{
      if(['__proto__','prototype','constructor'].includes(key))throw Error(bad);
      if(typeof value==='string'&&/url\s*\(|@import/i.test(value)&&key!=='special_note')throw Error(bad);
      return value;
    });
    if(version!==2||event.id!=='keepsake'||typeof event.person_name!=='string'||
      (event.memory_theme&&!Object.hasOwn(memoryThemes,event.memory_theme)))throw Error(bad);
    const media=name=>{
      if(typeof name!=='string'||!name.startsWith('media/')||!files[name]?.length)throw Error(bad);
      const type=types[name.split('.').pop()];
      if(!type)throw Error(bad);
      if(!urls.has(name))urls.set(name,URL.createObjectURL(new Blob([files[name]],{type})));
      return urls.get(name);
    };
    const resolve=(item,keys)=>{for(const key of keys)if(item[key])item[key]=media(item[key]);};
    resolve(event,['video_url','song_url','voice_message_url','custom_background_url']);
    for(const photo of event.photos||[])resolve(photo,['url','display_url','sticker_url']);
    for(const row of event.timeline||[])resolve(row,['image_url']);
    for(const game of Object.values(event.games_config||{})){
      const settings=game?.settings;
      if(settings?.photos)settings.photos=settings.photos.map(media);
      if(settings)resolve(settings,['reward_image']);
    }
    return {event,dispose};
  }catch{dispose();throw Error(bad);}
}
