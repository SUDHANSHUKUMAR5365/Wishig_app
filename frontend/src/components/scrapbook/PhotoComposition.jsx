import {createContext,useContext,useEffect,useLayoutEffect,useRef,useState} from 'react';

import {arrangeScene} from './composeAlbum';

export const CaptionStyle=createContext(undefined);

function responsiveSources(url) {
  const cloud = /^(https:\/\/res\.cloudinary\.com\/[^/]+\/image\/upload\/)(v\d+\/.+)$/.exec(url);
  return cloud && [480,800,1200,1680,2048].map(w => cloud[1]+'c_limit,w_'+w+',f_webp,q_auto/'+cloud[2]+' '+w+'w').join(', ');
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
      if (sources) { link.imageSrcset=sources; link.imageSizes='(max-width:768px) 96vw, 80vw'; }
      link.href=url;
      document.head.appendChild(link);
      return link;
    });
    return ()=>links.forEach(link=>link.remove());
  },[scene]);
}

function Sticker({photo,index,priority,box,onRatio}) {
  const captionStyle=useContext(CaptionStyle);
  const [failed,setFailed]=useState(false);
  const cutout=Boolean(photo.sticker_url && !photo.keep_original && !failed);
  let url=cutout?photo.sticker_url:photo.display_url||photo.url;
  // Earlier Cloudinary derivatives kept the full transparent upload canvas.
  if(cutout && !photo.sticker_width && /^https:\/\/res\.cloudinary\.com\//.test(url))
    url=url.replace('/image/upload/','/image/upload/e_trim:0/');
  return <span className={'photo-sticker '+(cutout?'cutout':'framed')} data-photo-index={index}
    style={{left:box.x,top:box.y,width:box.w,height:box.h,rotate:box.angle+'deg'}}>
    <img src={url} srcSet={responsiveSources(url)||undefined} sizes={Math.ceil(box.w)+'px'}
      alt={photo.caption||'Memory '+(index+1)} draggable={false} loading={priority?'eager':'lazy'} decoding="async"
      onLoad={e=>onRatio(e.currentTarget.naturalWidth/e.currentTarget.naturalHeight)}
      onError={cutout?()=>setFailed(true):undefined}/>
    {photo.caption && <span className="sticker-caption" style={captionStyle}>{photo.caption}</span>}
  </span>;
}

export function AlbumPhoto({photo:scene,priority}) {
  const el=useRef(null);
  const [size,setSize]=useState({w:320,h:440});
  const [natural,setNatural]=useState({});
  useLayoutEffect(()=>{
    const node=el.current,leaf=node.closest('.journal-leaf');
    function measure(){
      const viewport=window.visualViewport?.height||window.innerHeight;
      const w=node.clientWidth;
      if(!w)return;
      const h=leaf?Math.max(140,leaf.clientHeight-64):Math.max(220,viewport*(w<600?.72:.77));
      setSize(s=>s.w===w&&s.h===h?s:{w,h});
    }
    measure();const observer=new ResizeObserver(measure);observer.observe(node);if(leaf)observer.observe(leaf);
    window.visualViewport?.addEventListener('resize',measure);window.addEventListener('resize',measure);
    return ()=>{observer.disconnect();window.visualViewport?.removeEventListener('resize',measure);window.removeEventListener('resize',measure);};
  },[]);
  const ratios=scene.items.map(({photo:p,index})=>natural[index]||
    ((!p.keep_original&&p.sticker_url&&p.sticker_width/p.sticker_height)||p.width/p.height||1));
  const layout=arrangeScene(scene,size.w,size.h,ratios,scene.items.map(({photo:p})=>p.caption?.length||0));
  return <span ref={el} className={'photo-composition count-'+scene.items.length} data-shape={ratios[0]<.9?'portrait':'wide'}
    data-scene-start={scene.items[0].index} style={{height:layout.height}}>
    {scene.items.map((item,i)=><Sticker key={item.index+'-'+item.photo.url} {...item} priority={priority} box={layout.boxes[i]}
      onRatio={ratio=>setNatural(v=>v[item.index]===ratio?v:{...v,[item.index]:ratio})}/>)}
  </span>;
}
