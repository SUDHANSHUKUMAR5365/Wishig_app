import { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { memoryThemes } from '@/lib/memoryThemes';
import './MemoryScene.css';

export default function MemoryScene({ styleId, theme, photos = [], video, name, onComplete }) {
  const design = memoryThemes[styleId];
  const media = [...photos, ...(video ? [{ url: video, video: true }] : [])];
  const [index, setIndex] = useState(0);
  const [opened, setOpened] = useState({});
  const [started, setStarted] = useState(false);
  const [finished, setFinished] = useState(false);
  const complete = useRef(onComplete);
  complete.current = onComplete;
  useEffect(() => { if (!media.length) complete.current(); }, [media.length]);
  if (!media.length) return null;
  const item = media[index];
  const number = String(index + 1).padStart(2, '0');
  const sealed = ['letters', 'gift'].includes(styleId) && !opened[index];
  const titleCard = styleId === 'movie' && !started;
  const label = design.unit + ' ' + number;
  return <section className={'memory-scene scene-' + styleId} style={{ '--ink': theme.colors.primary, '--wash': theme.colors.secondary, '--page': theme.colors.background, '--type': theme.colors.text }}>
    <header><span>{design.icon}</span><h3>{design.name}</h3></header>
    {titleCard ? <button type="button" className="premiere" onClick={() => setStarted(true)}><small>A film for</small><strong>{name}</strong><span>▶ Start the movie</span></button> : <>
      <nav className="memory-index" aria-label={design.name + ' collection'}>
        {media.map((entry, i) => (
          <button type="button" key={i} aria-label={design.unit + ' ' + (i+1)}
            aria-current={index === i ? 'step' : undefined} onClick={() => setIndex(i)}>
            {styleId === 'film' && (entry.video ? <span className="frame-preview">▶</span> :
              <img className="frame-preview" src={entry.url} alt="" loading="lazy"/>)}
            {styleId === 'universe' && <span aria-hidden="true">✦ </span>}
            {String(i+1).padStart(2,'0')}
          </button>
        ))}
      </nav>
      <motion.figure key={index} initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
        {sealed ? <button type="button" className="memory-seal" onClick={() => setOpened(prev => ({ ...prev, [index]: true }))}><span>{design.icon}</span>{styleId === 'gift' ? 'Unwrap gift' : 'Open letter'} {number}</button> :
        item.video ? <video controls playsInline muted className="memory-media" src={item.url}/> : <img className="memory-media" src={item.url} alt={item.caption || label}/>}
        <figcaption><small>{label} / {media.length}</small>{!sealed && <><strong>{item.caption || (item.video ? 'Video memory' : '')}</strong><a href={item.url} download target="_blank" rel="noreferrer">Download {item.video ? 'video' : 'photo'}</a></>}</figcaption>
      </motion.figure>
      <footer><button type="button" disabled={!index} onClick={() => setIndex(index-1)}>← Previous</button>
        {index < media.length-1 ? <button type="button" disabled={sealed} onClick={() => setIndex(index+1)}>Next {design.unit.toLowerCase()} →</button> :
        <button type="button" disabled={sealed || finished} onClick={() => { setFinished(true); onComplete(); }}>{finished ? 'Complete' : 'Finish memories'}</button>}</footer>
    </>}
  </section>;
}

export function MemoryNote({ styleId, theme, children }) {
  const design = memoryThemes[styleId];
  return <article className={'memory-note scene-' + styleId} style={{ '--ink': theme.colors.primary, '--wash': theme.colors.secondary, '--type': theme.colors.text, '--page': theme.colors.background }}>
    <h3>{design.icon} {design.note}</h3><p>{children}</p>
  </article>;
}
