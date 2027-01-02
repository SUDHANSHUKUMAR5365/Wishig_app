import {useId} from 'react';
import {useMotionPreference} from './useMotionPreference';

// Each firework uses one painted SVG trail group. Only the group moves.
function Burst(){
  return <svg className="sky-burst" viewBox="-106 -106 212 212" fill="none">
    {Array.from({length:32},(_,i)=>{
      const length=70+(i*17)%28;
      return <g key={i} transform={'rotate('+i*11.25+')'} opacity={i%2?.65:1}>
        <path d={'M0 -24 Q-2 -51 0 -'+length} stroke={i%3?'currentColor':'#fff3bc'} strokeWidth={i%2?.8:1.4} strokeLinecap="round" strokeDasharray="1 4 4 2 22 3 8 4"/>
        <circle cy={-length-4} r={i%2?1.25:1.8} fill="currentColor"/>
      </g>;
    })}
    <circle r="5" fill="#ffefaf"/>
  </svg>;
}

function Balloon({gold}){
  const id=useId().replace(/[^a-z0-9]/gi,'');
  return <svg className="sky-balloon" viewBox="0 0 86 240">
    <defs><radialGradient id={id} cx=".3" cy=".25" r=".8">
      <stop stopColor={gold?'#fff3c7':'#ffc6bc'}/>
      <stop offset=".32" stopColor={gold?'#f3c267':'#dc807e'}/>
      <stop offset=".82" stopColor={gold?'#965118':'#84273f'}/>
      <stop offset="1" stopColor={gold?'#d49d4a':'#cf7781'}/>
    </radialGradient></defs>
    <path d="M43 107C24 147 76 166 36 236" stroke="#f9d08a" strokeWidth=".85" fill="none"/>
    <path d="M43 103C20 99 3 66 3 43C3 -11 83 -11 83 43C83 66 66 99 43 103L48 110H38Z" fill={'url(#'+id+')'}/>
    <ellipse cx="19" cy="25" rx="5" ry="13" transform="rotate(32 19 25)" fill="#fff" opacity=".58"/>
  </svg>;
}

export default function Fireworks({balloons=false}){
  const reduced=useMotionPreference();
  if(reduced)return null;
  const light=navigator.hardwareConcurrency<=4||navigator.connection?.saveData;
  return <div className="celebration-sky" aria-hidden="true">
    <div>{Array.from({length:light?2:4},(_,i)=><Burst key={i}/>)}</div>
    {balloons&&<div>{Array.from({length:light?2:4},(_,i)=><Balloon gold={i===0||i===3} key={i}/>)}</div>}
  </div>;
}
