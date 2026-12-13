import {createContext,useContext,useEffect, useState} from 'react';

export const CaptionStyle=createContext(undefined);

function responsiveSources(url) {
  const cloud = /^(https:\/\/res\.cloudinary\.com\/[^/]+\/image\/upload\/)(v\d+\/.+)$/.exec(url);
  return cloud && [320,640,960,1440].map(w => cloud[1]+'c_limit,w_'+w+',f_webp,q_auto/'+cloud[2]+' '+w+'w').join(', ');
}

// Warm only the next scene, at the same responsive size used by the visible print.
export function useUpcomingScene(scene) {
  useEffect(()=>{
    if (!scene || navigator.connection?.saveData) return;
    const links=scene.items.map(({photo})=>{
      const url=photo.keep_original ? photo.url : photo.sticker_url || photo.url;
      const link=document.createElement('link');
      link.rel='preload'; link.as='image'; link.fetchPriority='low';
      const sources=responsiveSources(url);
      if (sources) { link.imageSrcset=sources; link.imageSizes='(max-width:600px) 75vw, 570px'; }
      link.href=url;
      document.head.appendChild(link);
      return link;
    });
    return ()=>links.forEach(link=>link.remove());
  },[scene]);
}

function Sticker({photo,index,priority}) {
  const captionStyle=useContext(CaptionStyle);
  const [failed,setFailed] = useState(false);
  const cutout = !!photo.sticker_url && !photo.keep_original && !failed;
  const url = cutout ? photo.sticker_url : photo.display_url || photo.url;
  const srcSet = responsiveSources(url);
  return <span className={'photo-sticker '+(cutout?'cutout':'framed')} data-photo-index={index}>
    <img src={url} srcSet={srcSet || undefined} sizes="(max-width:600px) 75vw, 570px" alt={photo.caption || 'Memory '+(index+1)}
      width={photo.width || undefined} height={photo.height || undefined} draggable={false}
      loading={priority?'eager':'lazy'} decoding="async" onError={cutout?()=>setFailed(true):undefined}/>
    {photo.caption && <span className="sticker-caption" style={captionStyle}>{photo.caption}</span>}
  </span>;
}

export function AlbumPhoto({photo:scene,priority}) {
  const wide = scene.items.filter(({photo})=>photo.width > photo.height*1.14).length;
  const layout = wide === scene.items.length || (scene.items.length===3 && scene.items[0].photo.width>1.2*scene.items[0].photo.height) ? 'panoramas' : 'mixed';
  return <span className={'photo-composition count-'+scene.items.length+' '+layout} data-scene-start={scene.items[0].index}>
    {scene.items.map(item=><Sticker key={item.index+'-'+item.photo.url} {...item} priority={priority}/>)}
  </span>;
}
