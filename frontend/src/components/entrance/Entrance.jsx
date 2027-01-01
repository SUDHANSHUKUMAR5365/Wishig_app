import {resolveCelebration} from '@/lib/celebrationStyle';
import {resolveTypography,typographyToStyle} from '@/lib/typography';
import {useEntranceFontPreload} from '@/lib/entranceFonts';
import {useEffect,useRef,useState} from 'react';
import {useReducedMotion} from 'framer-motion';
import {Volume2,VolumeX,ArrowRight} from 'lucide-react';
import axios from 'axios';
import {albumVars,art} from '../scrapbook/materials';
import {classifyEntranceError} from './entranceErrors';
import {entrances,PropContext} from './Props';
import './entrance.css';

const api=process.env.REACT_APP_BACKEND_URL+'/api/events/';
function useFoley(theme) {
  const [muted,setMuted]=useState(()=>{try{return sessionStorage.getItem('entrance-muted')==='true';}catch{return false;}});
  const context=useRef(null), source=useRef(null), cache=useRef(new Map()), sequence=useRef(0);
  useEffect(()=>()=>{sequence.current++;context.current?.close().catch(()=>{});},[]);
  function activate(){
    const AudioEngine=window.AudioContext || window.webkitAudioContext;
    if(muted || !AudioEngine)return;
    try {
      if(!context.current || context.current.state==='closed')context.current=new AudioEngine();
      if(context.current.state==='suspended')context.current.resume().catch(()=>{});
    }catch { /* The object also works when device audio is unavailable. */ }
  }
  async function play(cue) {
    if(muted)return;
    activate();
    const device=context.current, ticket=++sequence.current;
    if(!device)return;
    try {
      if(!cache.current.has(cue)){
        cache.current.set(cue,fetch(art(theme,'entrance/'+cue+'.wav')).then(r=>{
          if(!r.ok)throw Error('Sound unavailable');
          return r.arrayBuffer();
        }).then(bytes=>device.decodeAudioData(bytes)));
      }
      const buffer=await cache.current.get(cue);
      if(ticket!==sequence.current || device.state==='closed')return;
      source.current?.stop();
      const player=device.createBufferSource(), volume=device.createGain();
      volume.gain.value=.48;player.buffer=buffer;player.connect(volume);volume.connect(device.destination);
      source.current=player;player.onended=()=>{player.disconnect();volume.disconnect();};
      player.start();
    }catch {cache.current.delete(cue);}
  }
  function toggle(){
    sequence.current++;source.current?.stop();try{sessionStorage.setItem('entrance-muted',String(!muted));}catch{/* Private file storage may be disabled. */}setMuted(!muted);
  }
  return {muted,toggle,activate,play};
}

function Scene({theme,pose,children}) {
  const reduced=useReducedMotion();
  const Object=entrances[theme].Object;
  return <PropContext.Provider value={{theme,pose,reduced}}><div className="physical-prop"><Object>{children}</Object></div></PropContext.Provider>;
}

export function Entrance({eventId,metadata,onEnter,onPrepare,offline,onExpired}) {
  const theme=entrances[metadata.memory_theme]?metadata.memory_theme:'polaroid';
  const openText=resolveTypography('opening',metadata.typography,theme);
  const pinText=resolveTypography('password',metadata.typography,theme);
  useEntranceFontPreload(openText.fontFamily,pinText.fontFamily);
  const spec=entrances[theme], reduced=useReducedMotion(), audio=useFoley(theme);
  const [pose,setPose]=useState('closed'),[pin,setPin]=useState(''),[error,setError]=useState('');
  const [waiting,setWaiting]=useState(false);
  const busy=useRef(false),timer=useRef(),request=useRef(),field=useRef();
  useEffect(()=>()=>{clearTimeout(timer.current);request.current?.abort();},[]);
  useEffect(()=>{if(pose==='peek')field.current?.focus({preventScroll:true});},[pose]);
  async function unlock(){
    if(busy.current)return;
    onPrepare?.();
    audio.activate();busy.current=true;setWaiting(true);setError('');
    request.current=new AbortController();
    try {
      const {data}=offline?{data:{event:offline}}:await axios.post(api+eventId+'/open',{pin},{signal:request.current.signal,timeout:30000});

      audio.play('open');setPose('open');
      timer.current=setTimeout(()=>onEnter(data),reduced?0:480);
    }catch(e){
      if(axios.isCancel(e))return;
      const failure=classifyEntranceError(e);
      if(failure==='expired'){onExpired?.();return;}
      setWaiting(false);busy.current=false;
      if(failure==='rate-limited'){
        setError('Too many attempts. Try again in a minute.');
      }else if(failure==='incorrect-pin'){
        setPose('reject');audio.play('reject');
        setError(e.response?.status===403?'That PIN didn’t fit. Try again.':e.response?.status===429?'Too many attempts. Try again in a minute.':'Connection interrupted. Try again.');
        setPin('');timer.current=setTimeout(()=>setPose('peek'),reduced?20:460);
      }else setError('Couldn’t open the celebration. Tap to retry.');
    }
  }
  function tap(){
    if(pose!=='closed'||busy.current)return;
    if(metadata.locked){audio.play('touch');setPose('peek');}else unlock();
  }
  const asking=pose==='peek'||pose==='reject';
  return <main className={'entrance entrance-'+theme+' exit-'+spec.exit} data-pose={pose} style={albumVars(theme,resolveCelebration(metadata))}>
    <button className="entrance-sound" onClick={audio.toggle} aria-label={audio.muted?'Enable entrance sounds':'Mute entrance sounds'}>{audio.muted?<VolumeX/>:<Volume2/>}</button>
    <header><h1 style={typographyToStyle(openText)}>{spec.title}</h1></header>
    <div className="object-space">
      <Scene theme={theme} pose={pose}>
        {asking && <form onSubmit={e=>{e.preventDefault();unlock();}} aria-label={spec.label}>
          <label style={typographyToStyle(pinText)} htmlFor="entrance-pin">{spec.label}<span>Celebration PIN</span></label>
          <div className="pin-line"><input id="entrance-pin" ref={field} type="password" inputMode="numeric" maxLength={4} placeholder="· · · ·" required value={pin} onChange={e=>setPin(e.target.value.replace(/\D/g,''))} autoComplete="off" aria-invalid={pose==="reject"} aria-describedby="entrance-message"/>
          <button type="submit" disabled={!pin||waiting||pose==='reject'} aria-label="Unlock celebration"><ArrowRight size={19}/></button></div>
        </form>}
      </Scene>
      {pose==='closed' && <button className="object-hit" onClick={tap} disabled={waiting} aria-label={spec.action}/>}
    </div>
    <p className="entrance-caption" id="entrance-message" aria-live="polite">{error||(asking?metadata.hint:pose==='closed'?spec.action:'')}</p>
  </main>;
}

export function EntranceEnding({styleId,textStyle,palette}) {
  const theme=entrances[styleId]?styleId:'polaroid',spec=entrances[theme];
  const [closed,close]=useState(false),audio=useFoley(theme);
  return <section className={'entrance-ending entrance-'+theme} data-pose={closed?'end':'ready'} style={albumVars(theme,palette)}>
    <h3 style={textStyle}>{closed?spec.closed:spec.ending}</h3>
    <div className="object-space"><Scene theme={theme} pose={closed?'end':'ready'}/>
      {!closed && <button className="object-hit" aria-label={spec.ending} onClick={()=>{audio.play('close');close(true);}}/>}</div>
  </section>;
}
