import {useMemo,useState} from 'react';
import {useReducedMotion} from 'framer-motion';
import {loadingLocales} from '../lib/loadingMessages';
import {selectLoadingSticker} from '../lib/loadingStickerRegistry';
import './loading-experience.css';

/** One lazily requested sticker per session; a missing SVG falls back to the lightweight loading mark. */
export default function LoadingExperience({theme='',colors=null,progress=null,stage='Getting things ready',message=null,compact=false,onRetry=null,onCancel=null}) {
  const sticker=useMemo(()=>selectLoadingSticker(theme),[theme]);
  const reduced=useReducedMotion();
  const [locale,setLocale]=useState(()=>{try{const value=localStorage.getItem('cqr_loading_language');return loadingLocales.includes(value)?value:'en';}catch{return 'en';}});
  const [reacting,setReacting]=useState(false),[failed,setFailed]=useState(false);
  const defaultMessage=useMemo(()=>sticker.messages[locale]||sticker.messages.en,[locale,sticker]);
  const measurable=Number.isFinite(progress),percent=measurable?Math.max(0,Math.min(100,Math.round(progress))):null;
  return <section className={`loading-experience ${compact?'is-compact':''} ${reduced?'is-reduced':''}`} style={{'--loading-accent':colors?.primary||'#e4c46a','--loading-backdrop':colors?.background||'#0b1020','--loading-progress':measurable?percent/100:0}} data-sticker={sticker.id} data-progress-style={sticker.progressStyle} data-has-progress={measurable}>
    <div className="loading-experience-glow" aria-hidden="true"/>
    <button type="button" className={`loading-sticker-tap ${reacting?'is-reacting':''}`} onClick={()=>{if(reduced||reacting)return;setReacting(true);setTimeout(()=>setReacting(false),700);}} aria-label={`Interact with the ${sticker.id.replaceAll('-',' ')} loading illustration`}>
      {!failed&&<img src={sticker.src} alt="" width="256" height="256" fetchPriority="high" decoding="async" onError={()=>setFailed(true)}/>}
      {failed&&<span className="loading-sticker-fallback" aria-hidden="true"><svg viewBox="0 0 64 64"><path d="m32 4 7 18 19 3-14 13 4 19-16-10-16 10 4-19L6 25l19-3z" fill="var(--loading-accent)" stroke="white" strokeWidth="3" strokeLinejoin="round"/></svg></span>}
    </button>
    <div className="loading-experience-copy"><span className="loading-experience-eyebrow">A LITTLE MOMENT OF MAGIC</span><h1>{stage}</h1><p aria-live="polite">{message||defaultMessage}</p></div>
    <div className="loading-progress-wrap">{measurable?<div className="loading-progress-track" role="progressbar" aria-label={stage} aria-valuemin="0" aria-valuemax="100" aria-valuenow={percent}><i style={{width:`${percent}%`}}/></div>:<div className="loading-indeterminate" role="status" aria-label="Loading"/>}
      <span>{measurable?`${percent}%`:navigator.onLine?'Taking a moment to prepare':'Waiting for your connection'}</span>
    </div>
    {(onRetry||onCancel)&&<div className="loading-actions">{onRetry&&<button type="button" onClick={onRetry}>Try again</button>}{onCancel&&<button type="button" onClick={onCancel}>Cancel</button>}</div>}
    <div className="loading-locale" aria-label="Loading message language">{[['en','EN'],['hi','हिंदी'],['hinglish','Hinglish']].map(([id,label])=><button type="button" key={id} aria-pressed={locale===id} onClick={()=>{setLocale(id);try{localStorage.setItem('cqr_loading_language',id);}catch{}}}>{label}</button>)}</div>
  </section>;
}
