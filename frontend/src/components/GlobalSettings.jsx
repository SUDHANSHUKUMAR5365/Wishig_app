import MotionLayer,{useMotionSettings} from './MotionLayer';
import {createContext,lazy,Suspense,useContext,useEffect,useRef,useState} from 'react';
import {Link,useLocation} from 'react-router-dom';
import {Settings,ChevronRight} from 'lucide-react';
import {Dialog,DialogContent,DialogDescription,DialogTitle} from './ui/dialog';
import './globalSettings.css';

const Guide=lazy(()=>import('../pages/HowToCreate'));
const SettingsAction=createContext(null);
export function SettingsButton({children,className}){
  const show=useContext(SettingsAction);
  return <button type="button" aria-label="Settings" aria-haspopup="dialog" data-testid="global-settings"
    onClick={show} className={className}>{children||<Settings size={19}/>}</button>;
}

export default function GlobalSettings({children,signed=false,offline=false}){
  const motion=useMotionSettings();
  const {pathname,key}=useLocation();
  const [open,setOpen]=useState(false);
  const root=useRef(null);
  const recipient=offline||pathname==='/keepsake'||pathname.startsWith('/celebrate/');
  const inline=['/dashboard','/admin','/profile'].includes(pathname);
  useEffect(()=>{setOpen(false);},[key]);
  useEffect(()=>{
    if(!open)return;
    // Keep the underlying journey mounted, including its playhead and pause preference.
    const active=new Set();
    const pause=media=>{
      if(media instanceof HTMLMediaElement && root.current?.contains(media) && !media.paused){
        active.add(media);
        media.pause();
      }
    };
    root.current.querySelectorAll('video,audio').forEach(pause);
    const guard=e=>pause(e.target);
    document.addEventListener('play',guard,true);
    return ()=>{
      document.removeEventListener('play',guard,true);
      for(const media of active)if(media.isConnected)media.play().catch(()=>{});
    };
  },[open]);
  return <SettingsAction.Provider value={()=>setOpen(true)}>
    <MotionLayer tilt={motion.tilt} reduced={motion.reduced}/>
    <div ref={root} className="settings-host">{children}</div>
    {!inline&&<SettingsButton className={'settings-launcher'+(recipient?' on-gift':'')+(pathname==='/create'?' on-creator':'')}/>}
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="settings-drawer" data-settings-panel="">
        <div className="settings-heading">
          <DialogTitle>Settings</DialogTitle>
          <DialogDescription>How to create a celebration</DialogDescription>
        </div>
        {!offline&&<Link to={signed?'/settings':'/login'} className="settings-account" onClick={()=>setOpen(false)}>
          {signed?'Account settings':'Sign in for account settings'}<ChevronRight size={17}/>
        </Link>}
        {!offline&&pathname!=='/keepsake'&&<Link to="/keepsake" className="settings-account" onClick={()=>setOpen(false)}>
          Open saved ZIP<ChevronRight size={17}/>
        </Link>}
        {motion.controls}
        <Suspense fallback={<p role="status">Opening the guides…</p>}><Guide embedded offline={offline}/></Suspense>
      </DialogContent>
    </Dialog>
  </SettingsAction.Provider>;
}
