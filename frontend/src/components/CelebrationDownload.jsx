import {useEffect,useRef,useState} from 'react';
import {Download,FileArchive} from 'lucide-react';
import {Dialog,DialogContent,DialogTitle,DialogDescription} from './ui/dialog';
import {art} from './scrapbook/materials';

const invalid='The ZIP is incomplete or damaged. Please retry.';
async function validate(blob,response){
  const length=Number(response.headers.get('content-length'));
  if(blob.size<22 || (length && blob.size!==length)) throw Error(invalid);
  const end=new DataView(await blob.slice(-22).arrayBuffer());
  const first=new DataView(await blob.slice(0,4).arrayBuffer());
  if(first.getUint32(0)!==0x504b0304 || end.getUint32(0)!==0x504b0506 ||
     end.getUint16(10,true)<4 || end.getUint32(12,true)+end.getUint32(16,true)!==blob.size-22)throw Error(invalid);
  const checksum=response.headers.get('X-Archive-SHA256');
  if(checksum && blob.size<=64*1024*1024 && crypto.subtle){
    const bytes=await crypto.subtle.digest('SHA-256',await blob.arrayBuffer());
    if(Array.from(new Uint8Array(bytes),n=>n.toString(16).padStart(2,'0')).join('')!==checksum)throw Error(invalid);
  }
}

export default function CelebrationDownload({event,token,wish,owner=false}){
  const [open,setOpen]=useState(false),[rights,setRights]=useState(false);
  const [status,setStatus]=useState(''),[busy,setBusy]=useState(false),[failed,setFailed]=useState(false);
  const [result,setResult]=useState(null);
  const controller=useRef(null);
  const policy=event.download_policy||{};
  const count=event.photos?.length||0;
  const audio=policy.include_audio && (event.song_url||event.voice_message_url);
  const needsRights=!policy.media_rights && (count || event.video_url || audio || event.custom_background_url ||
    event.timeline?.some(row=>row.image_url) || Object.values(event.games_config||{}).some(g=>g?.settings?.photos?.length || g?.settings?.reward_image));
  useEffect(()=>()=>controller.current?.abort(),[]);
  useEffect(()=>()=>{if(result) setTimeout(()=>URL.revokeObjectURL(result.href),60000);},[result]);
  function close(value){
    if(!value){controller.current?.abort();setStatus('');setResult(null);setFailed(false);}
    setOpen(value);
  }
  async function download(){
    if(controller.current)return;
    const job=new AbortController();
    controller.current=job;
    let timeout=false;
    const timer=setTimeout(()=>{timeout=true;job.abort();},300000);
    setBusy(true);setFailed(false);setStatus('Preparing the player and collecting your memories…');
    try{
      const response=await fetch(process.env.REACT_APP_BACKEND_URL+'/api/events/'+event.id+'/download',{
        method:'POST',signal:job.signal,headers:{'Content-Type':'application/json',Authorization:'Bearer '+token},
        body:JSON.stringify({wish:wish||'',confirm_media:owner&&rights})});
      if(!response.ok){
        const detail=(await response.json().catch(()=>null))?.detail;
        throw Error(typeof detail==='string'?detail:'Could not prepare your keepsake. Check your connection and retry.');
      }
      if(!/^application\/zip\b/i.test(response.headers.get('content-type')||''))throw Error(invalid);
      const total=Number(response.headers.get('content-length'));
      let received=0;
      const reader=response.body?.getReader();
      const stream=reader && new ReadableStream({
        async pull(target){
          const {done,value}=await reader.read();
          if(done){target.close();return;}
          received+=value.byteLength;
          setStatus('Receiving ZIP · '+(total?Math.floor(received*100/total)+'%':(received/1048576).toFixed(1)+' MB'));
          target.enqueue(value);
        },
        cancel(){return reader.cancel();}
      });
      const blob=stream?await new Response(stream,{headers:{'Content-Type':'application/zip'}}).blob():await response.blob();
      setStatus('Checking your archive…');
      await validate(blob,response);
      if(job.signal.aborted)throw new DOMException('Cancelled','AbortError');
      const href=URL.createObjectURL(blob);
      const filename='Celebration-'+event.person_name.replace(/[\\/:*?"<>|]/g,'-').slice(0,64)+'.zip';
      setResult({href,filename});
      const link=document.createElement('a');
      link.href=href;link.download=filename;document.body.append(link);link.click();link.remove();
      setStatus('ZIP ready · '+(blob.size/1048576).toFixed(1)+' MB');
    }catch(error){
      setFailed(true);
      setStatus(timeout?'Preparation timed out. Please retry.':job.signal.aborted?'Cancelled.':error.message);
    }finally{clearTimeout(timer);controller.current=null;setBusy(false);}
  }
  return <>
    <button className="keepsake-trigger" onClick={()=>close(true)}><Download size={17}/>Download Celebration</button>
    <Dialog open={open} onOpenChange={close}><DialogContent className="keepsake-sheet">
      <img src={art(event.memory_theme||'polaroid','preview.webp')} alt=""/>
      <DialogTitle>{event.person_name}’s keepsake</DialogTitle>
      <DialogDescription>Extract the entire ZIP, then open index.html in a desktop browser. No internet required. Phone file previews may block playback.</DialogDescription>
      <p><FileArchive size={18}/> {count} photos{event.video_url?' · Video':''}{audio?' · Audio':''} · {result?'Ready': 'About '+(3+count*3+(audio?5:0)+(event.video_url?30:0))+' MB estimated'}</p>
      <small>Anyone with the files can open them, even after expiry. Your PIN cannot lock or revoke downloaded copies.</small>
      {needsRights && !policy.media_rights && (owner?<label><input type="checkbox" checked={rights} onChange={e=>setRights(e.target.checked)}/> I have permission to include this media.</label>:<p>The creator must enable media sharing first.</p>)}
      <span role="status">{status}</span>
      {result?<a className="btn-gold" href={result.href} download={result.filename}>Save ZIP again</a>:busy?
        <button onClick={()=>controller.current?.abort()}>Cancel</button>:
        <button className="btn-gold" onClick={download} disabled={!!needsRights&&!rights}>{failed?'Retry':'Download ZIP'}</button>}
    </DialogContent></Dialog>
  </>;
}
