import {useRef,useState} from 'react';
import LoadingExperience from './LoadingExperience';
import {resolveCelebration} from '../lib/celebrationStyle';

export default function CelebrationDownload({event,token,wish,owner=false}) {
  const [busy,setBusy]=useState(false),[message,setMessage]=useState(''),[rights,setRights]=useState(false),[progress,setProgress]=useState(null);
  const controller=useRef(null);
  async function download(){
    if(busy)return;
    setBusy(true);setMessage('Packing the offline keepsake and its media.');setProgress(null);
    controller.current=new AbortController();
    let writable,directory,name,objectUrl;
    try{
      let picked;
      if(window.showSaveFilePicker)picked=await window.showSaveFilePicker({suggestedName:'Celebration.zip',types:[{description:'Celebration ZIP',accept:{'application/zip':['.zip']}}]});
      const response=await fetch(process.env.REACT_APP_BACKEND_URL+'/api/events/'+event.id+'/download',{
        method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+token},signal:controller.current.signal,
        body:JSON.stringify({wish:wish||'',confirm_media:owner&&rights})});
      if(!response.ok)throw Error((await response.json()).detail || 'Download failed.');
      let file=picked;
      if(!file&&navigator.storage?.getDirectory){
        directory=await navigator.storage.getDirectory();name='celebration-export-'+Date.now()+'.zip';
        for await(const old of directory.keys()){
          const stamp=/^celebration-export-(\d+)\.zip$/.exec(old);
          if(stamp&&Date.now()-Number(stamp[1])>86400000)await directory.removeEntry(old);
        }
        file=await directory.getFileHandle(name,{create:true});
      }
      let blob;
      if(response.body){
        if(file)writable=await file.createWritable();
        const reader=response.body.getReader(),total=Number(response.headers.get('content-length'))||0,chunks=[];let bytes=0;
        for(;;){
          const {done,value}=await reader.read();if(done)break;
          if(writable)await writable.write(value);else chunks.push(value);bytes+=value.length;
          setProgress(total?Math.min(99,Math.round(bytes/total*100)):null);
          setMessage(total?'Assembling your keepsake.':`Packing ${Math.ceil(bytes/1048576)} MB so far.`);
        }
        if(writable){await writable.close();writable=null;if(!picked)blob=await file.getFile();}
        else blob=new Blob(chunks,{type:'application/zip'});
        setProgress(100);
      }else blob=await response.blob();
      if(blob){objectUrl=URL.createObjectURL(blob);const link=document.createElement('a');link.href=objectUrl;link.download='Celebration.zip';link.click();}
      setMessage('Extract the ZIP, then open index.html to play offline.');
    }catch(error){setMessage(error.name==='AbortError'?'Download cancelled.':error.message||'Download failed. Please try again.');}
    finally{
      if(writable)await writable.abort().catch(()=>{});
      setTimeout(()=>{if(objectUrl)URL.revokeObjectURL(objectUrl);if(directory&&name)directory.removeEntry(name).catch(()=>{});},60000);
      controller.current=null;setBusy(false);
    }
  }
  const colors=resolveCelebration(event).colors;
  return <div className="my-3 space-y-2 text-sm">
    {owner&&!event.download_policy?.media_rights&&<label className="flex gap-2"><input type="checkbox" checked={rights} onChange={e=>setRights(e.target.checked)}/>I can redistribute the uploaded media in my copy.</label>}
    {busy?<LoadingExperience compact theme={event.memory_theme||''} colors={colors} progress={progress} stage="Packing your offline keepsake" message={message} onCancel={()=>controller.current?.abort()}/>:<button type="button" className="btn-gold px-4 py-2 rounded-lg" onClick={download}>Download Celebration</button>}
    <p className="text-xs">Anyone with the ZIP can open it. The online PIN does not protect the offline copy.</p>
    {message&&!busy&&<p role="status">{message}</p>}
  </div>;
}
