import { useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';

export function useVoiceDraft() {
  const session = useRef(null);
  const [state, setState] = useState('');
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState('');
  useEffect(() => {
    if (!file) { setPreview(''); return; }
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  function release() {
    const current = session.current;
    session.current = null;
    clearTimeout(current?.timeout);
    current?.stream?.getTracks().forEach(track => track.stop());
  }
  useEffect(() => release, []);
  function stop() {
    const recorder = session.current?.recorder;
    if (recorder?.state === 'recording') recorder.stop();
  }
  async function start() {
    if (session.current) return;
    const current = {};
    session.current = current;
    setState('Requesting microphone access');
    const fail = () => {
      if (session.current !== current) return;
      release();
      setState('');
      toast.error('Recording unavailable. Check microphone access or choose an audio file.');
    };
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio:true });
      if (session.current !== current) {
        stream.getTracks().forEach(track => track.stop());
        return;
      }
      current.stream = stream;
      const recorder = new MediaRecorder(stream);
      current.recorder = recorder;
      const parts = [];
      recorder.ondataavailable = e => { if (e.data.size) parts.push(e.data); };
      recorder.onerror = fail;
      recorder.onstop = () => {
        if (session.current !== current) return;
        if (!parts.length) { fail(); return; }
        const type = parts[0].type || recorder.mimeType;
        const ext = type.includes('mp4') ? 'm4a' : type.includes('ogg') ? 'ogg' : 'webm';
        setFile(new File(parts, 'message.' + ext, { type }));
        release();
        setState('');
      };
      recorder.start();
      current.timeout = setTimeout(stop, 180000);
      setState('Recording');
    } catch { fail(); }
  }
  return { start, stop, state, file, setFile, preview, discard() { release(); setState(''); setFile(null); } };
}
