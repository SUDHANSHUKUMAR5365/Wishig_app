import { useCallback, useEffect, useRef, useState } from 'react';
import { Play, Pause, Volume2, VolumeX, Download } from 'lucide-react';
import { albumVars } from './materials';

export function Soundtrack({ src, audioRef, videoRef }) {
  const [playing,setPlaying]=useState(false);
  const [muted,setMuted]=useState(false);
  const [duration,setDuration]=useState(0);
  const [time,setTime]=useState(0);
  const [error,setError]=useState('');
  async function toggle() {
    const a=audioRef.current;
    if (!a.paused) { a.pause(); return; }
    if (a.error) a.load();
    try { await a.play(); setError(''); }
    catch { setError('Audio could not play. Tap play to retry.'); }
  }
  return <aside className="album-sound" aria-label="Background music">
    <audio ref={audioRef} src={src} preload="metadata" loop onPlaying={() => {setPlaying(true);setError('');if(videoRef.current && !videoRef.current.paused)videoRef.current.pause();}}
      onPause={() => setPlaying(false)} onVolumeChange={e=>setMuted(e.target.muted)}
      onDurationChange={e=>setDuration(Number.isFinite(e.target.duration)?e.target.duration:0)} onTimeUpdate={e=>setTime(e.target.currentTime)}
      onError={()=>{setPlaying(false);setError('Audio unavailable. Tap play to retry.');}}/>
    <button onClick={toggle} aria-label={playing?'Pause music':'Play music'} data-testid="music-play-btn">{playing?<Pause/>:<Play/>}</button>
    <div><small>Soundtrack</small><input type="range" aria-label="Music position" min="0" max={duration||1} step=".1" value={Math.min(time,duration)} disabled={!duration}
      onChange={e=>{audioRef.current.currentTime=Number(e.target.value);setTime(Number(e.target.value));}}/></div>
    <button aria-label={muted?'Unmute music':'Mute music'} onClick={()=>{audioRef.current.muted=!audioRef.current.muted;}}>{muted?<VolumeX/>:<Volume2/>}</button>
    {error && <span role="status">{error}</span>}
  </aside>;
}

export function VideoMemory({src,styleId,theme,audioRef,videoRef}) {
  const resume=useRef(false);
  const [failed,setFailed]=useState(false);
  const restore=useCallback(()=>{if(resume.current){resume.current=false;audioRef.current?.play().catch(()=>{});}},[audioRef]);
  useEffect(()=>restore,[src,restore]);
  return <section className="album-video" style={albumVars(styleId || 'cinematic',theme)}>
    <h3>Video memory</h3>
    <video ref={videoRef} controls playsInline preload="metadata" src={src}
      onPlay={()=>{const a=audioRef.current;if(a && !a.paused){resume.current=true;a.pause();}}}
      onPause={restore} onEnded={restore} onLoadedMetadata={()=>setFailed(false)} onError={()=>{setFailed(true);restore();}}/>
    {failed && <p role="status">This browser could not play the video. <button onClick={()=>videoRef.current.load()}>Retry</button> or open the original below.</p>}
    <a className="album-link" href={src} target="_blank" rel="noreferrer" download><Download size={16}/> Download video</a>
  </section>;
}
