import {useState} from 'react';

export default function CelebrationDownload({event,token,wish,owner=false}) {
  const [busy,setBusy]=useState(false),[message,setMessage]=useState(''),[rights,setRights]=useState(false);
  async function download(){
    if(busy)return;
    setBusy(true);setMessage('Preparing the offline player and media…');
    let writable,directory,name,objectUrl;
    try{
      let picked;
      if(window.showSaveFilePicker)picked=await window.showSaveFilePicker({suggestedName:'Celebration.zip',types:[{description:'Celebration ZIP',accept:{'application/zip':['.zip']}}]});
      const response=await fetch(process.env.REACT_APP_BACKEND_URL+'/api/events/'+event.id+'/download',{
        method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+token},
        body:JSON.stringify({wish:wish||'',confirm_media:owner&&rights})});
      if(!response.ok)throw Error((await response.json()).detail || 'Download failed.');
      let file=picked;
      if(!file && navigator.storage?.getDirectory){
        directory=await navigator.storage.getDirectory();
        name='celebration-export-'+Date.now()+'.zip';
        for await(const old of directory.keys()){
          const stamp=/^celebration-export-(\d+)\.zip$/.exec(old);
          if(stamp && Date.now()-Number(stamp[1])>86400000)await directory.removeEntry(old);
        }
        file=await directory.getFileHandle(name,{create:true});
      }
      let blob;
      if(file && response.body){
        writable=await file.createWritable();
        const reader=response.body.getReader(),total=Number(response.headers.get('content-length'));let bytes=0;
        for(;;){const {done,value}=await reader.read();if(done)break;await writable.write(value);bytes+=value.length;
          setMessage(total?'Downloading '+Math.round(bytes/total*100)+'%':'Downloading '+Math.ceil(bytes/1048576)+' MB');}
        await writable.close();writable=null;
        if(!picked)blob=await file.getFile();
      }else{setMessage('Downloading ZIP…');blob=await response.blob();}
      if(blob){
        objectUrl=URL.createObjectURL(blob);const link=document.createElement('a');link.href=objectUrl;link.download='Celebration.zip';link.click();
      }
      setMessage('Extract the ZIP, then open index.html to play offline.');
    }catch(e){setMessage(e.name==='AbortError'?'Download cancelled.':e.message || 'Download failed. Please try again.');}
    finally{
      if(writable)await writable.abort().catch(()=>{});
      setTimeout(()=>{if(objectUrl)URL.revokeObjectURL(objectUrl);if(directory&&name)directory.removeEntry(name).catch(()=>{});},60000);
      setBusy(false);
    }
  }
  return <div className="my-3 space-y-2 text-sm">
    {owner&&!event.download_policy?.media_rights && <label className="flex gap-2"><input type="checkbox" checked={rights} onChange={e=>setRights(e.target.checked)}/>I can redistribute the uploaded media in my copy.</label>}
    <button type="button" disabled={busy} className="btn-gold px-4 py-2 rounded-lg" onClick={download}>Download Celebration</button>
    <p className="text-xs">Anyone with the ZIP can open it. The online PIN does not protect the offline copy.</p>
    {message&&<p role="status">{message}</p>}
  </div>;
}
