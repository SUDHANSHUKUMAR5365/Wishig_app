import {useRef,useState} from 'react';
import {Link} from 'react-router-dom';
import {ArrowLeft,Play,Image,Gift,Type,Cake,Gamepad2,Film,Mic,Lock,Music,Download,QrCode,Calendar,NotebookPen,Eye,Share2,Palette} from 'lucide-react';
import guide from './guide.json';

const icons=[Gift,Type,Calendar,Image,Image,Film,Mic,NotebookPen,Lock,Gift,Music,Palette,Cake,Eye,Gamepad2,Type,QrCode,Share2,Download];
export default function HowToCreate({embedded=false,offline=false}){
  const prefix=offline?'./guides/':'/guides/';
  const [tab,choose]=useState(()=>{try{return sessionStorage.getItem('guide-tab')==='how'?'how':'what';}catch{return 'what';}});
  const [started,start]=useState(false),[error,fail]=useState(false),[waiting,wait]=useState(false);
  const player=useRef();
  const clip=guide[tab];
  function play(time=0){
    const video=player.current;
    if(error){fail(false);video.load();}
    video.currentTime=time;
    video.play().catch(e=>{if(e.name!=='AbortError')fail(true);});
  }
  return <main className="how-page">
    {!embedded&&<><Link to="/settings"><ArrowLeft size={16}/> Settings</Link>
    <h1>How to Create</h1></>}
    <div className="guide-tabs" aria-label="Choose a guide" role="group">
      {['what','how'].map(key=><button key={key} aria-pressed={key===tab} onClick={()=>{
        if(key===tab)return;
        choose(key);start(false);fail(false);wait(false);try{sessionStorage.setItem('guide-tab',key);}catch{/* Optional preference. */}
      }}>{key.toUpperCase()}</button>)}
    </div>
    <h2>{tab==='what'?'What will I create?':'How do I create it?'}</h2>
    <div className="guide-grid">
      <div className="guide-screen">
        <video key={tab} aria-label={tab==='what'?'Celebration showcase':'Creation tutorial'} ref={player} controls={started} playsInline
          poster={prefix+tab+'.jpg'} preload="none" src={prefix+tab+'.mp4'} onPlaying={()=>{start(true);wait(false);}}
          onWaiting={()=>wait(true)} onCanPlay={()=>wait(false)} onError={()=>{fail(true);wait(false);}} onEnded={()=>start(false)}>
          <track kind="captions" label="English" srcLang="en" src={offline?window.CELEBRATION_ASSETS?.['guides/'+tab+'.vtt']:prefix+tab+'.vtt'} default/>
        </video>
        {(!started||error) && <button aria-label={error?'Retry video':'Play video'} onClick={()=>play()}>{error?'Retry':<Play size={27} fill="currentColor"/>}</button>}
        {waiting&&!error && <span role="status">Loading…</span>}
      </div>
      <div><ol>{clip.map(([time,title,body],i)=>{
        const Icon=tab==='how'?icons[i]:[Gift,Cake,Gamepad2,Image,Film,NotebookPen,Download][i];
        return <li key={title}><button onClick={()=>{play(time);player.current.scrollIntoView({block:'center'});}}>
          <span>{String(i+1).padStart(2,'0')}</span><div><strong>{title}</strong><p>{body}</p></div><Icon size={19}/>
        </button></li>;
      })}</ol>
      {!embedded&&<Link className="btn-gold" to="/create">Create Celebration</Link>}</div>
    </div>
  </main>;
}
