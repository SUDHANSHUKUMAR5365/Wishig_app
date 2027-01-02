import {useEffect,useLayoutEffect,useRef,useState} from 'react';
import {useMotionPreference} from './useMotionPreference';
import {useLocation} from 'react-router-dom';
import './giftMoment.css';
import './motionLayer.css';

function useTapFeedback(sound,reduced){
  const audio=useRef(null);
  useEffect(()=>()=>{audio.current?.close().catch(()=>{});},[]);
  useEffect(()=>{
    function tap(e){
      const target=e.target.closest?.('button,a[href],summary,[role="button"],[role="switch"],input[type="checkbox"],input[type="radio"]');
      if(!target||target.matches(':disabled,[aria-disabled=true]'))return;
      if(!reduced&&target.animate){
        const rect=target.getBoundingClientRect();
        const wave=document.createElement('span');
        wave.className='tap-light';
        wave.setAttribute('aria-hidden','true');
        const x=e.detail?e.clientX-rect.x:rect.width/2;
        const y=e.detail?e.clientY-rect.y:rect.height/2;
        Object.assign(wave.style,{left:rect.x+'px',top:rect.y+'px',width:rect.width+'px',height:rect.height+'px',
          borderRadius:getComputedStyle(target).borderRadius,background:'radial-gradient(circle at '+x+'px '+y+'px,#fff6,#ffe1a322 48%,transparent 75%)'});
        document.body.appendChild(wave);
        const clip=r=>'circle('+r+'px at '+x+'px '+y+'px)';
        const anim=wave.animate([{clipPath:clip(3),opacity:.88},{clipPath:clip(Math.hypot(rect.width,rect.height)),opacity:0}],{duration:400,easing:'ease-out'});
        anim.onfinish=anim.oncancel=()=>wave.remove();
      }
      if(!sound||target.closest('.object-hit,.entrance-caption,.gift-sound')||document.querySelector('.gift-sound[aria-label="Enable sounds"]'))return;
      try{
        // A short filtered noise impulse gives a dry paper tap.
        const ctx=audio.current ||=new AudioContext();
        if(ctx.state==='suspended')ctx.resume().catch(()=>{});
        const buffer=ctx.createBuffer(1,Math.floor(ctx.sampleRate*.045),ctx.sampleRate);
        const samples=buffer.getChannelData(0);
        for(let i=0;i<samples.length;i++)samples[i]=(Math.random()-.5)*.18*Math.exp(-6*i/samples.length);
        const source=ctx.createBufferSource(),filter=ctx.createBiquadFilter();
        filter.frequency.value=1450;source.buffer=buffer;source.connect(filter).connect(ctx.destination);source.start();
      }catch{/* Audio is optional. */}
    }
    document.addEventListener('click',tap,true);
    return ()=>document.removeEventListener('click',tap,true);
  },[sound,reduced]);
}

export function useMotionSettings(){
  const reduced=useMotionPreference();
  const [sound,setSound]=useState(false),[tilt,setTilt]=useState(false),[notice,setNotice]=useState('');
  useTapFeedback(sound,reduced);
  async function changeTilt(){
    setNotice('');
    if(tilt){setTilt(false);return;}
    try{
      const sensor=window.DeviceOrientationEvent;
      if(!sensor||!window.isSecureContext)throw Error();
      if(sensor.requestPermission&&await sensor.requestPermission()!=='granted')throw Error();
      setTilt(true);
    }catch{setNotice('Tilt unavailable. Scroll and pointer effects are still active.');}
  }
  return {tilt,reduced,controls:<>
    <div className="motion-prefs">
      <button type="button" aria-pressed={sound} aria-label="Tap sounds" onClick={()=>setSound(!sound)}>Tap sounds <span>{sound?'On':'Off'}</span></button>
      {!reduced&&window.DeviceOrientationEvent&&<button type="button" aria-pressed={tilt} onClick={changeTilt}>{tilt?'Disable tilt':'Enable tilt'}</button>}
    </div>
    {notice&&<p className="tilt-notice" role="status">{notice}</p>}
  </>};
}

export default function MotionLayer({tilt,reduced}){
  const {pathname}=useLocation();
  const first=useRef(pathname);
  const [transition,setTransition]=useState(null);
  useEffect(()=>{
    if(reduced||!(pathname==='/'||pathname==='/keepsake'||pathname.startsWith('/celebrate/')))return;
    let frame=0,x=0,y=0;
    const root=document.documentElement;
    function paint(){
      frame=0;
      root.style.setProperty('--depth-x',x.toFixed(2)+'px');
      root.style.setProperty('--depth-y',(y-Math.min(22,window.scrollY*.045)).toFixed(2)+'px');
    }
    function schedule(){if(!frame&&!document.hidden)frame=requestAnimationFrame(paint);}
    function move(e){
      if(e.pointerType!=='mouse')return;
      x=(e.clientX/window.innerWidth-.5)*18;y=(e.clientY/window.innerHeight-.5)*16;schedule();
    }
    function orient(e){
      if(e.gamma==null||e.beta==null)return;
      x=Math.max(-10,Math.min(10,e.gamma*.45));y=Math.max(-9,Math.min(9,(e.beta-35)*.35));schedule();
    }
    schedule();
    window.addEventListener('scroll',schedule,{passive:true});
    window.addEventListener('pointermove',move);
    if(tilt)window.addEventListener('deviceorientation',orient);
    return ()=>{
      cancelAnimationFrame(frame);
      window.removeEventListener('scroll',schedule);
      window.removeEventListener('pointermove',move);
      window.removeEventListener('deviceorientation',orient);
      root.style.removeProperty('--depth-x');root.style.removeProperty('--depth-y');
    };
  },[tilt,reduced,pathname]);
  useLayoutEffect(()=>{if(first.current!==pathname){first.current=pathname;setTransition(pathname);}},[pathname]);
  return reduced||!transition?null:<div key={transition} onAnimationEnd={()=>setTransition(null)} aria-hidden="true" className="route-curtain"/>;
}
