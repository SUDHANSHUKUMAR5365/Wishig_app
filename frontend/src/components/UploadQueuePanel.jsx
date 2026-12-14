import {Check,FileAudio2,FileVideo2,Image as ImageIcon,LoaderCircle,RotateCw,Trash2,X} from 'lucide-react';
import './upload-queue.css';

const label = status => ({queued:'Waiting for a free upload slot',uploading:'Uploading to secure media storage',complete:'Uploaded',failed:'Upload needs attention',canceled:'Canceled'}[status] || status);
const transferSummary=item=>item.result?.timings?` · ${Math.ceil(item.result.bytes/1048576)} MB · ${Math.max(0.1,item.result.timings.uploadRequestMs/1000).toFixed(1)}s upload`:'';

export default function UploadQueuePanel({items,aggregateProgress,pendingCount,uploadingCount,completedCount,onRetry,onCancel,onRemove,stickerStates={}}) {
  if (!items.length) return null;
  const open = items.some(item => ['queued','uploading','failed'].includes(item.status));
  return <section className="upload-queue" aria-label="Media upload manager" aria-live="polite">
    <header className="upload-queue-header"><div><span className="upload-queue-kicker">YOUR MEDIA</span><strong>{open ? `${uploadingCount} uploading · ${pendingCount} waiting · ${completedCount} ready` : `${completedCount} uploaded`}</strong></div><span className="upload-queue-total">{aggregateProgress}% transferred</span></header>
    <div className="upload-queue-total-track" role="progressbar" aria-label="Combined upload progress" aria-valuemin="0" aria-valuemax="100" aria-valuenow={aggregateProgress}><i style={{width:`${aggregateProgress}%`}}/></div>
    <ul className="upload-queue-items">{items.map(item=>{
      const stickerState=stickerStates[item.mediaId];
      const Icon=item.kind==='videos'?FileVideo2:item.kind==='songs'||item.kind==='voice'?FileAudio2:ImageIcon;
      return <li className={`upload-queue-item is-${item.status}`} key={item.id}>
        <div className="upload-queue-preview">{item.previewUrl&&item.kind==='photos'?<img src={item.previewUrl} alt=""/>:item.previewUrl&&item.kind==='videos'?<video src={item.previewUrl} muted playsInline preload="metadata"/>:<Icon size={20}/>}</div>
        <div className="upload-queue-copy"><strong title={item.name}>{item.name}</strong><span>{item.kind==='photos'&&stickerState==='queued'?'Uploaded · waiting for sticker processing':item.kind==='photos'&&stickerState==='processing'?'Uploaded · preparing a photo sticker':item.kind==='photos'&&stickerState==='ready'?'Uploaded · sticker ready':item.kind==='photos'&&stickerState==='fallback'?'Uploaded · framed photo ready':label(item.status)}{item.status==='complete'&&transferSummary(item)}{item.status==='uploading'&&` · ${item.progress}%`}{item.status==='failed'&&item.error&&` · ${item.error}`}</span>
          {item.status==='uploading'&&<div className="upload-queue-track" role="progressbar" aria-label={`Uploading ${item.name}`} aria-valuemin="0" aria-valuemax="100" aria-valuenow={item.progress}><i style={{width:`${item.progress}%`}}/></div>}
        </div>
        <div className="upload-queue-actions">{item.status==='complete'?<Check size={17} aria-label="Uploaded" className="upload-queue-check"/>:item.status==='failed'?<button type="button" onClick={()=>onRetry(item.id)} aria-label={`Retry ${item.name}`}><RotateCw size={16}/></button>:item.status==='uploading'||item.status==='queued'?<button type="button" onClick={()=>onCancel(item.id)} aria-label={`Cancel ${item.name}`}><X size={16}/></button>:null}<button type="button" onClick={()=>onRemove(item.id)} aria-label={`Remove ${item.name}`}><Trash2 size={15}/></button></div>
      </li>;
    })}</ul>
  </section>;
}
