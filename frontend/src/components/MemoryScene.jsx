import {Cover,Lightbox} from './StoryBook';
import {CaptionStyle} from './scrapbook/PhotoComposition';
import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { Check, Download } from 'lucide-react';
import { AlbumHeading } from './scrapbook/Album';
import {composeAlbum} from './scrapbook/composeAlbum';
import { albumVars, art } from './scrapbook/materials';
import { memoryThemes } from '@/lib/memoryThemes';

const gallery = name => lazy(() => import('./scrapbook/Galleries').then(module => ({default:module[name]})));
const galleries = {diary:lazy(()=>import('./scrapbook/Diary')), cinematic:gallery('Cinema'), film:gallery('FilmReel'),
  letters:gallery('Letters'), polaroid:gallery('PrintStack'), gift:gallery('Parcel'), movie:gallery('Premiere'),
  universe:gallery('Constellation'), museum:gallery('Museum')};

export default function MemoryScene({styleId,theme,photos=[],name,captionStyle,onComplete,cover=false,pacing,nameStyle}) {
  const [opened,open]=useState(!cover),[view,show]=useState(false);
  const root=useRef(null);
  useEffect(()=>{if(cover && photos.length)root.current?.scrollIntoView({block:'center'});},[cover,opened,photos.length]);
  const [finished,finish]=useState(false);
  const scenes=useMemo(()=>composeAlbum(styleId,photos),[styleId,photos]);
  const complete=useRef(onComplete);
  complete.current=onComplete;
  useEffect(()=>{if(!photos.length)complete.current();},[photos.length]);
  if(!photos.length)return null;
  if(!opened)return <div ref={root}><Cover id={styleId} name={name} nameStyle={nameStyle} theme={theme} onOpen={()=>open(true)}/></div>;
  const Gallery=galleries[styleId];
  const done=()=>{if(!finished){finish(true);complete.current();}};
  return <section ref={root} className={'scrapbook album-'+styleId} style={albumVars(styleId,theme)}>
    <AlbumHeading id={styleId} name={name}/>
    <button type="button" className="album-show" onClick={()=>show(true)}>View slideshow</button>
    {view && <Lightbox photos={photos} pace={pacing} captionStyle={captionStyle} onClose={()=>show(false)}/>}
    <CaptionStyle.Provider value={captionStyle}><Suspense fallback={<p role="status">Opening album…</p>}><Gallery photos={scenes} name={name} finish={done} onComplete={done}/></Suspense></CaptionStyle.Provider>
    <div className="album-end">{finished && <span><Check size={15}/> Album complete</span>}
      <details><summary><Download size={14}/> Download photos</summary>
        {photos.map((p,i)=><a href={p.url} target="_blank" rel="noreferrer" download key={i}>{p.caption || 'Photo '+(i+1)}</a>)}</details></div>
  </section>;
}

export function MemoryNote({styleId,theme,textStyle,children}) {
  return <article className={'scrap-note note-'+styleId} style={albumVars(styleId,theme)}>
    <div className="note-sheet"><img className="note-keepsake" src={art(styleId,'keepsake.webp')} alt=""/>
      <h3>{memoryThemes[styleId].note}</h3><p style={textStyle}>{children}</p></div>
  </article>;
}
