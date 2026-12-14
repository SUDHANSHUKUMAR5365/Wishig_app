import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { ArrowLeft, ArrowRight, Play, Pause, X } from 'lucide-react';
import { AlbumPhoto, useUpcomingScene } from './PhotoComposition';
import { art } from './materials';

const Starlight = lazy(() => import('./Starlight'));
const no = i => String(i + 1).padStart(2,'0');
function Step({index, count, setIndex, finish, next='Next', previous='Previous'}) {
  return <div className="album-tools"><button disabled={!index} onClick={()=>setIndex(index-1)}><ArrowLeft/> {previous}</button>
    <span className="folio">{no(index)} / {String(count).padStart(2,'0')}</span>
    {index+1 === count ? <button onClick={finish}>Finish album <ArrowRight/></button> : <button onClick={()=>setIndex(index+1)}>{next} <ArrowRight/></button>}</div>;
}
function Print({photo,index}) {
  return <figure className="mounted-print"><AlbumPhoto photo={photo} index={index} priority/><figcaption className="hand">{'Collection ' + no(index)}</figcaption></figure>;
}

export function Cinema({photos,finish}) {
  const [i,select]=useState(0), [rolling,roll]=useState(false);
  useUpcomingScene(photos[i+1]);
  const reduced=useReducedMotion();
  useEffect(()=>{
    if (!rolling) return;
    const t=setTimeout(()=>{if (i+1<photos.length) select(i+1);else roll(false);},4500);
    return ()=>clearTimeout(t);
  },[i,rolling,photos.length]);
  return <><div className="cinema-house"><div className="projection"><motion.div key={i} initial={reduced?false:{clipPath:'inset(48% 0)'}} animate={{clipPath:'inset(0% 0)'}} transition={{duration:.55}}>
    <AlbumPhoto photo={photos[i]} index={i} priority/></motion.div></div>
    <p className="subtitle">{'Scene '+no(i)}</p></div>
    <button className="album-link" onClick={()=>{if(!rolling && i===photos.length-1)select(0);roll(!rolling);}}>{rolling?<Pause size={16}/>:<Play size={16}/>} {rolling?'Pause projection':'Play slideshow'}</button>
    <Step index={i} count={photos.length} setIndex={select} finish={finish} next="Next scene"/></>;
}

export function FilmReel({photos,finish}) {
  const [i,select]=useState(0);
  useUpcomingScene(photos[i+1]);
  const track=useRef(null);
  const reduced=useReducedMotion();
  const go=n=>track.current.scrollTo({left:track.current.children[n].offsetLeft,behavior:reduced?'instant':'smooth'});
  return <><div className="reel-stock"><div className="reel-track" ref={track} onScroll={e=>{
    const row=e.currentTarget;const step=row.children[1]?.offsetLeft || row.clientWidth;
    select(Math.min(photos.length-1,Math.round(row.scrollLeft/step)));
  }}>{photos.map((p,n)=><figure key={n} className="film-cell">
    <small className="folio">35 mm · {no(n)} A</small>{Math.abs(i-n)<=1 && <AlbumPhoto photo={p} priority={i===n}/>}
    <figcaption>{'Frame '+no(n)}</figcaption></figure>)}</div></div>
    <Step index={i} count={photos.length} setIndex={go} finish={finish} next="Wind film" previous="Rewind"/></>;
}

export function Letters({photos,finish,name}) {
  const reduced=useReducedMotion();
  const [i,select]=useState(null);
  useUpcomingScene(photos[i===null ? 0 : i+1]);
  return <><div className="letter-desk">{i===null && <div className="letter-pile">
    {photos.map((p,n)=><button key={n} className="small-envelope" aria-label={'Open letter '+(n+1)} onClick={()=>select(n)}>
      <span className="folio">Letter {no(n)}</span><span className="hand">For {name}</span><img src={art('letters','keepsake.webp')} alt=""/></button>)}
    </div>}{i!==null && <motion.div className="opened-letter" key={i} initial={reduced?false:{originY:0,rotateX:-75,y:16}} animate={{rotateX:0,y:0}}>
      <button className="letter-close" aria-label="Close letter" onClick={()=>select(null)}><X size={17}/></button><Print photo={photos[i]} index={i}/>
    </motion.div>}</div>{i!==null && <Step index={i} count={photos.length} setIndex={select} finish={finish} next="Read next"/>}</>;
}

export function PrintStack({photos,finish}) {
  const [i,select]=useState(0);
  useUpcomingScene(photos[i+1]);
  return <><div className="print-table"><div className="print-stack">
    <motion.div key={i} drag={photos.length>1?'x':false} dragConstraints={{left:0,right:0}} dragElastic={.32}
      onDragEnd={(_,info)=>{if(Math.abs(info.offset.x)>44)select(Math.min(photos.length-1,Math.max(0,i+(info.offset.x<0?1:-1))));}}
      initial={{opacity:0,x:-7}} animate={{opacity:1,x:0}} transition={{type:'spring',damping:21,stiffness:150}}>
      <Print photo={photos[i]} index={i}/></motion.div></div>
    <img className="stack-sticker" src={art('polaroid','keepsake.webp')} alt=""/></div>
    <Step index={i} count={photos.length} setIndex={select} finish={finish} next="Next print"/></>;
}

export function Parcel({photos,finish}) {
  const reduced=useReducedMotion();
  const [i,select]=useState(0),[opened,open]=useState({});
  useUpcomingScene(photos[opened[i]?i+1:i]);
  return <><div className="parcel-table">{opened[i] ? <motion.div key={'print'+i} initial={reduced?false:{scale:.96,rotate:-1.5}} animate={{scale:1,rotate:0}}><Print photo={photos[i]} index={i}/></motion.div> :
    <button className="parcel" onClick={()=>open(v=>({...v,[i]:true}))}><img src={art('gift','keepsake.webp')} alt=""/><span className="gift-tag"><small className="folio">Parcel {no(i)}</small><strong className="hand">Untie the ribbon</strong></span></button>}</div>
    {opened[i] && <Step index={i} count={photos.length} setIndex={select} finish={finish} next="Next parcel"/>}</>;
}

export function Premiere({photos,name,finish}) {
  const [i,select]=useState(null);
  useUpcomingScene(photos[i===null ? 0 : i+1]);
  const reduced=useReducedMotion();
  return <><div className="movie-stage">{i===null ? <div className="title-bill"><span className="folio">Starring</span>
    <strong>{name}</strong><button className="ticket-button" onClick={()=>select(0)}>Admit one · Begin <Play size={14}/></button></div> :
    <motion.figure key={i} initial={reduced?false:{clipPath:'inset(0 50%)'}} animate={{clipPath:'inset(0 0%)'}} transition={{duration:.65}}>
      <AlbumPhoto photo={photos[i]} index={i} priority/><figcaption>Chapter {no(i)}</figcaption></motion.figure>}</div>
    {i!==null && <><div className="chapter-list">{photos.map((p,n)=><button key={n} aria-current={i===n?'step':undefined} onClick={()=>select(n)}>Act {no(n)}</button>)}</div>
      <Step index={i} count={photos.length} setIndex={select} finish={finish} next="Next act"/></>}</>;
}

export function Constellation({photos,finish}) {
  const [i,select]=useState(0),reduced=useReducedMotion();
  useUpcomingScene(photos[i+1]);
  const start=Math.floor(i/7)*7;
  return <><div className="star-atlas">{!reduced && <Suspense fallback={null}><Starlight/></Suspense>}
    <motion.figure key={i} initial={reduced?false:{scale:.96,rotate:-1}} animate={{scale:1,rotate:0}}>
      <AlbumPhoto photo={photos[i]} index={i} priority/><figcaption>{'Star '+no(i)}</figcaption></motion.figure>
    <nav className="star-path" aria-label="Memory constellation"><svg viewBox="0 0 100 20" preserveAspectRatio="none" aria-hidden="true"><path d="M3 14 L19 4 34 13 50 5 66 15 81 5 96 14"/></svg>
      {photos.slice(start,start+7).map((_,n)=><button key={n} aria-current={i===start+n?'step':undefined} onClick={()=>select(start+n)} aria-label={'Visit star '+(start+n+1)}>{no(start+n)}</button>)}</nav></div>
    <Step index={i} count={photos.length} setIndex={select} finish={finish} next="Next star"/></>;
}

export function Museum({photos,finish}) {
  const [i,select]=useState(0), [exhibit,inspect]=useState(null);
  useUpcomingScene(photos[i+1]);
  const dialog=useRef(null);
  useEffect(()=>{if(exhibit)dialog.current?.showModal();},[exhibit]);
  return <><div className="museum-wall"><div className="museum-room"><AlbumPhoto photo={photos[i]} priority/>
    <div className="museum-labels">{photos[i].items.map(item=><button key={item.index} className="museum-label"
      onClick={()=>inspect(item)} aria-label={'Inspect exhibit '+(item.index+1)}>Fig. {no(item.index)}</button>)}</div></div></div>
    {exhibit && <dialog className="exhibit-dialog" ref={dialog} onClose={()=>inspect(null)}>
      <button aria-label="Close exhibit" onClick={()=>dialog.current.close()}><X/></button>
      <img src={exhibit.photo.url} alt={exhibit.photo.caption || 'Exhibit '+no(exhibit.index)}/></dialog>}
    <Step index={i} count={photos.length} setIndex={select} finish={finish} next="Next room"/></>;
}
