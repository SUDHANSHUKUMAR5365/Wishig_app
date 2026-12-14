import {useCallback, useEffect, useRef, useState} from 'react';
import {cloudinaryThumbnailURL,mediaErrorMessage, recommendedUploadConcurrency, uploadMediaDirect} from '../lib/uploadMedia';

const fingerprint = ({file, folder}) => [folder, file.name, file.size, file.lastModified].join(':');

/** A small concurrent queue: each Cloudinary upload can be retried or canceled independently. */
export default function useMediaUploadQueue({scope, token, concurrency=recommendedUploadConcurrency()}) {
  const [items, setItems] = useState([]);
  const itemsRef = useRef([]);
  const pending = useRef([]);
  const active = useRef(0);
  const controllers = useRef(new Map());
  const callbacks = useRef(new Map());
  const progressTimes = useRef(new Map());
  const pump = useRef(null);

  const publish = useCallback(next => {
    itemsRef.current = next;
    setItems(next);
  }, []);
  const patch = useCallback((id, changes) => {
    publish(itemsRef.current.map(item => item.id === id ? {...item, ...changes} : item));
  }, [publish]);

  pump.current = () => {
    while (active.current < concurrency && pending.current.length) {
      const id = pending.current.shift();
      const item = itemsRef.current.find(entry => entry.id === id);
      if (!item || item.status !== 'queued') continue;
      active.current += 1;
      const controller = new AbortController();
      controllers.current.set(id, controller);
      const started = performance.now();
      patch(id, {status:'uploading', progress:0, error:null, startedAt:Date.now()});
      uploadMediaDirect({
        file:item.file, folder:item.folder, scope, token, signal:controller.signal,
        onProgress:(progress, loaded, total) => {
          const now=Date.now(),last=progressTimes.current.get(id)||0;
          if(progress<100&&now-last<120)return;
          progressTimes.current.set(id,now);
          patch(id, {progress, loaded, total});
        },
      }).then(result => {
        const elapsedMs = Math.round(performance.now() - started);
        patch(id, {status:'complete', progress:100, result, elapsedMs, file:null,previewUrl:item.kind==='photos'?cloudinaryThumbnailURL(result.url):item.previewUrl});
        const callbacksForItem=callbacks.current.get(id);
        try { callbacksForItem?.onComplete?.(result, item); } catch(error) { console.error('Media upload callback failed',error); }
        if(callbacksForItem)callbacks.current.set(id,{onRemove:callbacksForItem.onRemove});
      }).catch(error => {
        const canceled = controller.signal.aborted;
        patch(id, {status:canceled?'canceled':'failed', error:canceled?null:mediaErrorMessage(error), elapsedMs:Math.round(performance.now()-started)});
      }).finally(() => {
        controllers.current.delete(id);
        active.current = Math.max(0, active.current - 1);
        pump.current?.();
      });
    }
  };

  const enqueue = useCallback(({file, folder, kind=folder, previewUrl=null, mediaId=null, onComplete, onRemove}) => {
    const key = fingerprint({file, folder});
    const duplicate = itemsRef.current.find(item => item.fingerprint === key && item.status !== 'canceled' && item.status !== 'removed');
    if (duplicate) return null;
    const id = `${Date.now()}-${Math.random().toString(36).slice(2,9)}`;
    const item = {id, fingerprint:key, file, folder, kind, name:file.name, size:file.size, previewUrl, mediaId, status:'queued', progress:0, loaded:0, total:file.size};
    publish([...itemsRef.current, item]);
    callbacks.current.set(id, {onComplete, onRemove});
    pending.current.push(id);
    pump.current?.();
    return id;
  }, [publish]);

  const retry = useCallback(id => {
    const item = itemsRef.current.find(entry => entry.id === id);
    const savedFile = item?.file || callbacks.current.get(id)?.file;
    if (!item || item.status !== 'failed' || !savedFile) return false;
    patch(id, {status:'queued', progress:0, loaded:0, error:null});
    pending.current.push(id);
    pump.current?.();
    return true;
  }, [patch]);

  const cancel = useCallback(id => {
    const item = itemsRef.current.find(entry => entry.id === id);
    if (!item || !['queued','uploading','failed'].includes(item.status)) return;
    controllers.current.get(id)?.abort();
    pending.current = pending.current.filter(value => value !== id);
    callbacks.current.get(id)?.onRemove?.(item);
    callbacks.current.delete(id);
    publish(itemsRef.current.filter(entry => entry.id !== id));
  }, [publish]);

  const remove = useCallback(id => {
    const item = itemsRef.current.find(entry => entry.id === id);
    if (!item) return;
    controllers.current.get(id)?.abort();
    pending.current = pending.current.filter(value => value !== id);
    callbacks.current.get(id)?.onRemove?.(item);
    callbacks.current.delete(id);
    publish(itemsRef.current.filter(entry => entry.id !== id));
  }, [publish]);

  useEffect(() => () => {
    controllers.current.forEach(controller => controller.abort());
    controllers.current.clear();
  }, []);

  const totalBytes = items.reduce((sum,item) => sum + item.size, 0);
  const sentBytes = items.reduce((sum,item) => sum + (item.status === 'complete' ? item.size : Math.min(item.size, item.loaded || 0)), 0);
  const activeItems = items.filter(item => ['queued','uploading','failed'].includes(item.status));
  const aggregateProgress = totalBytes ? Math.round(sentBytes / totalBytes * 100) : 0;
  return {items, enqueue, retry, cancel, remove, activeItems, aggregateProgress, pendingCount:items.filter(item=>item.status==='queued').length, uploadingCount:items.filter(item=>item.status==='uploading').length, completedCount:items.filter(item=>item.status==='complete').length};
}
