import {useEffect,useRef,useState} from 'react';
import {ArrowLeft,ArrowRight,Maximize2,Pause,Play,RotateCcw,X} from 'lucide-react';
import {useReducedMotion} from 'framer-motion';
import {albumVars} from './scrapbook/materials';
import './story.css';

const ornament={
  diary:'❦', polaroid:'✴', cinematic:'✧', film:'◈', letters:'❦',
  gift:'✧', movie:'✦', universe:'✧', museum:'◆'
};
export function Cover({id,name,theme,onOpen,nameStyle}){
  const reduced=useReducedMotion();
  const [open,setOpen]=useState(false);
  const timer=useRef();
  useEffect(()=>()=>clearTimeout(timer.current),[]);
  const label=name?.trim()||'You';
  return <div className="book-space" style={albumVars(id,theme)}>
    <button type="button" aria-label={'Open album for '+label} data-long={label.length>40||undefined} className={'book book-'+id+(open?' opening':'')} onClick={()=>{
      if(open)return;
      if(reduced){onOpen();return;}
      setOpen(true);
      timer.current=setTimeout(onOpen,425);
    }}>
      <span className="binding" aria-hidden="true"/><span className="inlay" aria-hidden="true"/>
      <span className="foil" aria-hidden="true" data-mark={ornament[id]}/>
      <strong style={{fontFamily:nameStyle?.fontFamily,fontSize:label.length>32?'clamp(19px,6cqw,34px)':label.length>14?'clamp(25px,8cqw,46px)':undefined}}>{label}</strong>
    </button>
  </div>;
}

export function Lightbox({photos,pace,onClose,captionStyle}){
  const [index,select]=useState(0),[play,run]=useState(false),[loaded,show]=useState('');
  const modal=useRef(),touch=useRef();
  const src=i=>photos[i]?.display_url||photos[i]?.url;
  const url=src(index),last=index===photos.length-1;
  useEffect(()=>{const dialog=modal.current;dialog.showModal();return ()=>dialog.close();},[]);
  useEffect(()=>{
    if(!play||loaded!==url)return;
    const timer=setTimeout(()=>last?run(false):select(index+1),({quick:4,relaxed:10}[pace]||7)*1000);
    return ()=>clearTimeout(timer);
  },[play,url,loaded,last,index,pace]);
  function move(delta){run(false);select(i=>Math.max(0,Math.min(photos.length-1,i+delta)));}
  return <dialog className="photo-theatre" ref={modal} aria-label="Slideshow" onCancel={onClose}
    onKeyDown={e=>{if(e.key==='ArrowLeft')move(-1);if(e.key==='ArrowRight')move(1);}}>
    <button aria-label="Close slideshow" onClick={onClose}><X/></button>
    <figure key={index} className="album-print" onTouchStart={e=>{touch.current=e.touches[0].clientX;}} onTouchEnd={e=>{
      const dx=e.changedTouches[0].clientX-touch.current;if(Math.abs(dx)>45)move(dx>0?-1:1);
    }}>
      <img key={url} src={url} alt={photos[index].caption||'Photo '+(index+1)} onLoad={()=>show(url)} onError={()=>run(false)}/>
      {!last && <img hidden src={src(index+1)} alt=""/>}
      <figcaption aria-live="polite" style={captionStyle}>{photos[index].caption}</figcaption>
    </figure>
    <nav>
      <button aria-label="Previous photo" disabled={!index} onClick={()=>move(-1)}><ArrowLeft/></button>
      <button aria-label={play?'Pause slides':'Play slides'} onClick={()=>{if(last&&!play)select(0);run(!play);}}>{play?<Pause/>:<Play/>}</button>
      <span>{index+1} / {photos.length}</span>
      <button aria-label="Replay photos" onClick={()=>{select(0);run(true);}}><RotateCcw/></button>
      <button aria-label="Next photo" disabled={last} onClick={()=>move(1)}><ArrowRight/></button>
      {document.fullscreenEnabled && <button aria-label="Fullscreen" onClick={()=>document.fullscreenElement?document.exitFullscreen():modal.current.requestFullscreen()}><Maximize2/></button>}
    </nav>
  </dialog>;
}

export function StoryPage({children,action,onNext,label}){
  const page=useRef();
  useEffect(()=>{page.current.scrollIntoView({block:'start'});page.current.focus({preventScroll:true});},[]);
  return <section className="story-page" tabIndex={-1} ref={page}>
    {label && <small>{label}</small>}
    {children}
    {action && <button className="story-next" onClick={onNext}>{action}<ArrowRight size={18}/></button>}
  </section>;
}

export function History({entries,onNext}){
  const [i,select]=useState(0);
  const item=entries[i];
  return <StoryPage key={i} label={item.year} action={i===entries.length-1?'Continue':'Next moment'} onNext={()=>i===entries.length-1?onNext():select(i+1)}>
    {item.image_url && <img src={item.image_url} alt=""/>}
    <h2>{item.title}</h2><p>{item.description}</p>
    {i>0 && <button className="story-back" onClick={()=>select(i-1)}>Previous moment</button>}
  </StoryPage>;
}
