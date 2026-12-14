import { forwardRef, useEffect, useRef, useState } from 'react';
import HTMLFlipBook from 'react-pageflip';
import { useReducedMotion } from 'framer-motion';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { AlbumPhoto } from './PhotoComposition';
import { art } from './materials';

const Leaf = forwardRef(function Leaf({children}, ref) {
  return <div ref={ref} className="journal-leaf"><div className="leaf-content">{children}</div></div>;
});

export default function Diary({photos, name, onComplete}) {
  const frame = useRef(null);
  const book = useRef(null);
  const [width,setWidth] = useState(0);
  const [page,setPage] = useState(() => window.matchMedia('(max-width: 575px)').matches ? 1 : 0);
  const reduced = useReducedMotion();
  useEffect(() => {
    const el = frame.current;
    const observer = new ResizeObserver(([entry]) => setWidth(Math.floor(entry.contentRect.width)));
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  const spread = !reduced && width >= 840;
  const leafWidth = spread ? Math.floor(width / 2) : width;
  const height = Math.max(240,Math.round(Math.min(leafWidth*(spread?1.18:1.27),window.innerHeight*.78)));
  const leaves = [<Leaf key="title"><div className="leaf-title"><span className="folio">Personal collection</span><h4>Memories<br/>of {name}</h4><img src={art('diary','pressed-flower.png')} alt=""/><span className="hand">For you, always.</span></div></Leaf>,
    ...photos.map((p,i) => <Leaf key={i}><figure className="journal-print">{Math.abs(i+1-page) <= (spread?3:1) && <AlbumPhoto photo={p} priority={i+1<=page+1}/>}<figcaption>{'Leaf ' + String(i+1).padStart(2,'0')}</figcaption></figure><small className="folio leaf-no">{String(i+1).padStart(2,'0')}</small></Leaf>)];
  const last = Math.min(leaves.length - 1,page + (spread ? 1 : 0));
  const turn = direction => {
    const api = book.current?.pageFlip();
    if (!api || reduced) setPage(Math.min(Math.max(0,page+direction),leaves.length-1));
    else if (direction > 0) api.flipNext(); else api.flipPrev();
  };
  return <>
    <div className={'journal-desk ' + (spread ? 'spread' : 'single')}>
      <div className="journal-frame" ref={frame}>
        {width > 0 && (reduced ? <div className="still-leaf" style={{height}}>{leaves[page]}</div> :
          <HTMLFlipBook key={spread + '-' + width} ref={book} width={leafWidth} height={height} size="fixed" usePortrait={!spread}
            startPage={Math.min(page,leaves.length-1)} showCover={false} flippingTime={640} maxShadowOpacity={0.28}
            mobileScrollSupport={false} disableFlipByClick useMouseEvents onFlip={e => setPage(e.data)}>
            {leaves}
          </HTMLFlipBook>)}
      </div>
    </div>
    <div className="album-tools"><button aria-label="Previous page" disabled={!page} onClick={() => turn(-1)}><ChevronLeft/> Previous</button>
      <span className="folio">Page {page+1}{spread && !reduced && last>page ? '–'+(last+1) : ''} / {leaves.length}</span>
      {(reduced ? page : last) < leaves.length-1 ? <button onClick={() => turn(1)}>Turn page <ChevronRight/></button> : <button onClick={onComplete}>Finish album <ChevronRight/></button>}</div>
  </>;
}
