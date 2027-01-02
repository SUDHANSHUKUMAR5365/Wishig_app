import {useEffect,useRef} from 'react';
import {useMotionPreference} from './useMotionPreference';

const motifs={gift:'foil',letters:'petal',diary:'leaf',universe:'star',museum:'ember',film:'dust',cinematic:'dust',movie:'ticket',polaroid:'paper'};
const fraction=i=>((i*137.508)%360)/360;
export function Atmosphere({theme}){
  const reduced=useMotionPreference(), ref=useRef();
  useEffect(()=>{
    const layer=ref.current;
    if(!layer||!window.IntersectionObserver)return;
    const observer=new IntersectionObserver(([entry])=>{layer.dataset.paused=String(!entry.isIntersecting);});
    observer.observe(layer);
    return ()=>observer.disconnect();
  },[reduced]);
  if(reduced)return null;
  const count=navigator.hardwareConcurrency<=4||navigator.connection?.saveData?10:24;
  return <div aria-hidden="true" ref={ref} className="atmosphere" data-theme={theme} data-motif={motifs[theme]||'paper'}>
    <div className="light-wash"/>
    <div className="motes">{Array.from({length:count},(_,i)=>{
      const t=fraction(i+1);
      return <i key={i} style={{left:(i%2?99-t*36:1+t*36)+'%',top:fraction(3*i+1)*98+'%',
        '--size':(.45+t*.75),'--delay':(-19*fraction(7*i+1))+'s','--period':(8+10*t)+'s'}}/>;
    })}</div>
  </div>;
}

// A stamped border around the invitation, kept clear of the tap target.
export function Inlay(){
  return <div className="inlay-frame" aria-hidden="true">
    {[0,1,2,3].map(i=><svg key={i} viewBox="0 0 120 120" fill="none" stroke="currentColor" strokeWidth=".9">
      <path d="M0 103V51Q0 36 15 36C27 36 36 27 36 15Q36 0 51 0H103M3 88V55Q3 40 16 40Q40 40 40 16Q40 3 55 3H88"/>
      <path d="M1 31Q27 31 31 1Q5 4 1 31ZM4 28L25 6M41 9Q65 14 71 4M9 41Q14 65 4 71"/>
      <path fill="currentColor" stroke="none" d="M46 46l3 9 9 3-9 2-3 10-3-10-9-2 9-3zM16 2Q4 4 2 16Q13 14 16 2M18 39Q33 30 38 21Q36 37 18 39"/>
      <circle cx="30" cy="30" r="2.5"/><circle cx="1" cy="110" r="1"/><circle cx="110" cy="1" r="1"/>
    </svg>)}
  </div>;
}
