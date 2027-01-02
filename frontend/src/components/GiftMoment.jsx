import {useEffect,useState} from 'react';
import {Mail,Send,Volume2,VolumeX} from 'lucide-react';

export function vibrate(duration=16){
  if(!window.matchMedia('(prefers-reduced-motion: reduce)').matches){
    try{navigator.vibrate?.(duration);}catch{/* Device policy may disable haptics. */}
  }
}

export function SoundSwitch({muted,toggle}){
  return <button type="button" className="gift-sound" aria-label={muted?'Enable sounds':'Mute sounds'} onClick={toggle}>
    {muted?<VolumeX size={18}/>:<Volume2 size={18}/>}
  </button>;
}

export function fadeMusic(track,volume,ms=850){
  if(!track)return;
  cancelAnimationFrame(track.fadeFrame);
  const initial=track.volume, start=performance.now();
  const step=now=>{
    const ratio=Math.min(1,Math.max(0,(now-start)/ms));
    track.volume=initial+(volume-initial)*ratio;
    if(ratio<1)track.fadeFrame=requestAnimationFrame(step);
  };
  track.fadeFrame=requestAnimationFrame(step);
}

export function useGiftAudio(track,url,phase){
  const [muted,mute]=useState(()=>{try{return sessionStorage.getItem('entrance-muted')==='true';}catch{return false;}});
  const toggle=()=>{
    try{sessionStorage.setItem('entrance-muted',String(!muted));}catch{/* Private browsing */}
    mute(!muted);
    if(muted && track.current && phase!=='voiceTimer')track.current.play().catch(()=>{});
  };
  useEffect(()=>{
    const audio=track.current;
    if(!audio||!url)return;
    audio.volume=0;
    audio.play().catch(()=>{/* Manual play remains available. */});
    fadeMusic(audio,.74,1400);
    return ()=>cancelAnimationFrame(audio.fadeFrame);
  },[track,url]);
  useEffect(()=>{
    const audio=track.current;
    if(phase!=='voiceTimer'||!audio)return;
    const resume=!audio.paused;
    audio.pause();
    return ()=>{if(resume)audio.play().catch(()=>{});};
  },[track,phase]);
  return {muted,toggle};
}

export function ThankYou({save,sender}){
  const [note,write]=useState('');
  const [state,set]=useState('closed');
  if(state==='closed')return <button className="gift-reply" onClick={()=>set('open')}><Mail size={17}/>Send a thank-you</button>;
  if(state==='sent')return <p role="status">Your thank-you was sent{sender?' to '+sender:''}.</p>;
  return <form className="gift-response" onSubmit={async e=>{
    e.preventDefault();
    if(!note.trim()||state==='sending')return;
    set('sending');
    try{await save({thank_you:note.trim()});set('sent');vibrate();}
    catch{set('error');}
  }}>
    <label>Your thank-you{sender?' to '+sender:''}
      <textarea autoFocus maxLength={500} rows={3} required disabled={state==='sending'} value={note} onChange={e=>write(e.target.value)}/>
    </label>
    {state==='error'&&<p role="alert">Couldn’t send your note. Please try again.</p>}
    <button className="gift-reply" disabled={!note.trim()||state==='sending'}><Send size={16}/>{state==='sending'?'Sending…':'Send note'}</button>
    <button type="button" disabled={state==='sending'} onClick={()=>set('closed')}>Cancel</button>
  </form>;
}
