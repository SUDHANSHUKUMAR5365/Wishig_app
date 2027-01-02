import Fireworks from '../Fireworks';
import {Component,lazy,Suspense,useCallback,useEffect,useMemo,useRef,useState} from 'react';
import {useMotionPreference} from '../useMotionPreference';
import {fadeMusic,vibrate} from '../GiftMoment';
import {Mic} from 'lucide-react';
import confetti from 'canvas-confetti';
import {loadFonts} from '../../lib/fonts';
import {resolveCake} from '../../lib/celebrationStyle';
import {artBackground} from '../scrapbook/materials';
import './cake.css';

const loadStage=()=>import('./CakeStage');
const Stage=lazy(loadStage);
export function preloadCakeStage(){return loadStage().then(module=>module.preloadCakeModel());}
class RenderBoundary extends Component {
  state={failed:false};
  static getDerivedStateFromError(){return {failed:true};}
  componentDidCatch(){this.props.onError();}
  render(){return this.state.failed?this.props.fallback:this.props.children;}
}
function Illustration({cake,colors,lost,onTap,phase}){
  return <svg className="pastry-proof" viewBox="0 0 360 240" aria-label="Illustrated celebration cake">
    <ellipse cx="180" cy="218" rx="108" ry="8" fill="#211524" opacity=".13"/>
    <path d="M157 181Q175 200 161 207L139 213Q180 224 221 213L199 207Q185 200 203 181" fill="#cda879"/>
    <ellipse cx="180" cy="179" rx="119" ry="18" fill="#f3d4aa"/>
    <path d="M78 113Q180 137 282 113V161Q282 192 180 192T78 161Z" fill={cake.color}/>
    <path d="M78 110Q180 137 282 110V138Q270 132 266 144T249 140Q242 132 231 146T215 140Q199 151 183 144Q155 153 141 142Q123 153 111 139Q95 145 78 130Z" fill={colors.frosting}/>
    <ellipse cx="180" cy="111" rx="102" ry="25" fill={colors.frosting}/>
    {Array.from({length:cake.candles},(_,i)=>{const x=180+(i-(cake.candles-1)/2)*Math.min(20,145/cake.candles),y=101+5*Math.cos(i);
      return <g key={i} onClick={()=>onTap(i)}><rect x={x-3} y={y-27} width="6" height="30" rx="2" fill={colors.candle}/>
      {phase==='breath'&&<path className="proof-smoke" d={`M${x} ${y-29}q-6 -6 0 -12t0 -15`} stroke="#f8e7ca" fill="none" strokeWidth="2"/>}
      {!lost.includes(i)&&<path className="proof-flame" d={`M${x} ${y-29}q-8 -4 1 -16q6 13 -1 16`} fill="#f9ae46"/>}</g>})}
    {(phase==='cut'||phase==='final') && <g className="proof-slice"><ellipse cx="274" cy="195" rx="43" ry="9" fill="#eed8ad"/><path d="m244 152 46 -13 14 11 -52 16z" fill={colors.frosting}/><path d="m252 166 52 -16v26l-52 16z" fill="#ca915f"/><path d="m252 174 52 -16v4l-52 16zm0 9 52 -16v3l-52 16z" fill="#ffedc9"/></g>}
  </svg>;
}
const noop=()=>{};
export function CakePreview({event,colors,cake,active=true}){
  const [failed,fail]=useState(false),onFail=useCallback(()=>fail(true),[]);
  const alt=<Illustration {...{cake,colors}} phase="wish" lost={[]} onTap={noop}/>;
  return <div className="cake-preview" aria-label="Live cake preview" style={{background:colors.background}}>
    {failed?alt:<RenderBoundary fallback={alt} onError={onFail}><Suspense fallback={null}><Stage {...{cake,colors,active}} phase="wish" lost={[]} onReady={noop} onFail={onFail} onTap={noop} still/></Suspense></RenderBoundary>}
    <span style={{fontFamily:cake.font,color:colors.heading}}>{cake.message||event.person_name}</span>
  </div>;
}
function cuttingSound(){
  const Audio=window.AudioContext||window.webkitAudioContext;if(!Audio)return;
  const ctx=new Audio();ctx.resume().then(()=>{
    const b=ctx.createBuffer(1,ctx.sampleRate*.23,ctx.sampleRate),samples=b.getChannelData(0);
    for(let i=0;i<samples.length;i++)samples[i]=(Math.random()-.5)*(1-i/samples.length)**2;
    const src=ctx.createBufferSource(),filter=ctx.createBiquadFilter(),gain=ctx.createGain();
    filter.type='lowpass';filter.frequency.value=1280;gain.gain.value=.17;
    src.buffer=b;src.connect(filter).connect(gain).connect(ctx.destination);src.onended=()=>ctx.close();src.start();
  }).catch(()=>ctx.close());
}
export default function CakeCeremony({muted,event,colors,greeting,audioRef,onComplete,onTitleTap}) {
  const cake=useMemo(()=>resolveCake(event,colors),[event,colors]),still=useMotionPreference();
  const [phase,setPhase]=useState('arrival'),[lost,setLost]=useState([]),[failed,setFailed]=useState(false);
  const [mic,setMic]=useState(''),micRef=useRef(null),start=useRef(null);
  const [ready,setReady]=useState(false),[micPrompt,setMicPrompt]=useState(false);
  const onReady=useCallback(()=>{setReady(true);setPhase(p=>p==='arrival'?'wish':p);},[]);
  const fail=useCallback(()=>{setFailed(true);onReady();},[onReady]);
  useEffect(()=>{if(cake.font)loadFonts([cake.font]);},[cake.font]);
  useEffect(()=>{
    const audio=audioRef.current;
    fadeMusic(audio,cake.music ? .22 : 0);
    return ()=>fadeMusic(audio,.74);
  },[audioRef,cake.music]);
  useEffect(()=>{let t;
    if(phase==='cut')t=setTimeout(()=>setPhase('final'),still?90:cake.cut==='slow'?2200:1220);
    return ()=>clearTimeout(t);},[phase,still,cake.cut,ready]);
  useEffect(()=>{
    if(phase==='wish'&&lost.length===cake.candles)setPhase('breath');
  },[lost,cake.candles,phase]);
  useEffect(()=>{
    if(phase!=='breath')return;
    const timer=setTimeout(()=>{
      setPhase('ready');
      if(cake.music)fadeMusic(audioRef.current,.84,1150);
      if(!still)confetti({particleCount:58,spread:83,origin:{y:.58},colors:[colors.particle,colors.accent,colors.decoration,'#f5cb80'],disableForReducedMotion:true});
    },still?100:1000);
    return ()=>clearTimeout(timer);
  },[phase,still,colors,cake.music,audioRef]);
  const extinguish=()=>setLost(Array.from({length:cake.candles},(_,i)=>i));
  function tap(i){if(phase==='wish')setLost(old=>old.includes(i)?old:[...old,i]);}
  function stopMic(){const m=micRef.current;if(!m)return;micRef.current=null;cancelAnimationFrame(m.frame);m.stream?.getTracks().forEach(t=>t.stop());m.ctx?.close().catch(()=>{});}
  useEffect(()=>()=>stopMic(),[phase]);
  function listen(){if(micRef.current||phase!=='wish')return;setMicPrompt(true);}
  async function startListening(){
    setMicPrompt(false);
    if(micRef.current||phase!=='wish')return;
    const m={};micRef.current=m;
    try{const stream=await navigator.mediaDevices.getUserMedia({audio:true});
      if(micRef.current!==m){stream.getTracks().forEach(t=>t.stop());return;}
      m.stream=stream;m.ctx=new (window.AudioContext||window.webkitAudioContext)();await m.ctx.resume();
      if(micRef.current!==m)return;
      const meter=m.ctx.createAnalyser();meter.fftSize=512;m.ctx.createMediaStreamSource(stream).connect(meter);
      const data=new Uint8Array(512);setMic('Listening… blow gently!');const since=performance.now();let loud=0;
      function sample(){if(micRef.current!==m)return;meter.getByteTimeDomainData(data);const rms=Math.sqrt(data.reduce((a,v)=>a+((v-128)/128)**2,0)/data.length);
        loud=rms>.085?loud+1:0;if(loud>=4){stopMic();extinguish();return;}
        if(performance.now()-since>12000){stopMic();setMic('Try again or tap to blow.');return;}
        m.frame=requestAnimationFrame(sample);}
      sample();
    }catch{stopMic();setMic('Microphone unavailable. Tap a candle or blow them all out.');}
  }
  const cutting=useRef(false);
  function cut(){if(phase!=='ready'||cutting.current)return;cutting.current=true;if(!muted&&cake.sound)cuttingSound();vibrate();setPhase('cut');}
  function reset(){fadeMusic(audioRef.current,cake.music ? .22 : 0);stopMic();setMicPrompt(false);setMic('');cutting.current=false;setLost([]);if(failed){setFailed(false);setReady(false);}setPhase(failed?'arrival':'wish');}
  const alt=<Illustration {...{cake,colors,lost,phase}} onTap={tap}/>;
  const inscription=cake.message || greeting+', '+event.person_name;
  const title=phase==='final'?inscription:phase==='ready'?event.person_name:phase==='breath'?'Hold that wish…':phase==='cut'?'The first slice':'Make a Wish';
  return <section className="cake-ceremony" data-phase={phase} style={{'--setting':'url("'+artBackground(event.memory_theme||'polaroid','setting.webp')+'")',...(['cut','final'].includes(phase)?{'--paper':colors.background,'--ink':colors.heading,'--copy':colors.text,'--metal':colors.accent,'--action':colors.button,'--edge':colors.border}:{}),'--light':colors.lighting}}>
    {phase==='ready' && <Fireworks balloons/>}
    <header><small>{phase==='ready'?greeting:event.person_name}</small><h1 onClick={onTitleTap} style={{fontFamily:cake.font||event.typography?.heading?.fontFamily}}>{title}</h1></header>
    <div className="cake-set" data-ready={ready} onPointerDown={e=>{start.current=[e.clientX,e.clientY]}} onPointerUp={e=>{if(start.current && Math.hypot(e.clientX-start.current[0],e.clientY-start.current[1])>24)cut();start.current=null}} onClick={cut}>
      {!ready && !failed && <div className="candle-wait" role="status"><i/>Lighting the candles…</div>}
      {failed?alt:<RenderBoundary fallback={alt} onError={fail}><Suspense fallback={null}><Stage {...{cake,colors,lost,phase,still}} onTap={tap} onReady={onReady} onFail={fail}/></Suspense></RenderBoundary>}
    </div>
    <footer><div aria-live="polite"><span className="sr-only">{phase==='ready'?greeting+', '+event.person_name:null}</span><p>{phase==='wish'||phase==='arrival'?mic||'Tap a flame or blow them all out.':phase==='ready'?'Swipe across the cake to serve your slice.':phase==='final'?'Your slice is served.':phase==='cut'?'A little sweetness for you.':''}</p></div>
    {(phase==='wish'||phase==='arrival')&&<><button disabled={!ready} onClick={()=>{vibrate();extinguish();}}>Blow out candles</button><button className="quiet" disabled={!ready} onClick={listen}>Use microphone</button></>}
    {micPrompt&&phase==='wish'&&<div className="mic-prompt-overlay" role="dialog" aria-modal="true"><div className="mic-prompt"><div className="mic-prompt-icon"><Mic aria-hidden="true"/></div><h2>Blow out the candles!</h2><p>Tap <strong>Allow</strong> when your browser asks for microphone access, then blow gently into your device.</p><div className="mic-prompt-actions"><button onClick={startListening}>Allow &amp; Start</button><button className="quiet" onClick={()=>setMicPrompt(false)}>Cancel</button></div></div></div>}
    {phase==='ready'&&<button onClick={cut}>Cut the cake</button>}
    {phase==='final'&&<><button onClick={onComplete}>Continue celebration</button><button className="quiet" onClick={reset}>Replay</button></>}
    {phase!=='final'&&<button className="cake-skip" onClick={()=>{stopMic();extinguish();setPhase('final')}}>Skip animation</button>}</footer>
  </section>;
}
