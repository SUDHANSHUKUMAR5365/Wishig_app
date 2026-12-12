import { useEffect, useRef, useState } from 'react';

export default function ScratchCard({ front, back, theme }) {
  const canvas = useRef(null);
  const last = useRef(null);
  const [started, setStarted] = useState(false);
  const [revealed, setRevealed] = useState(false);
  useEffect(() => {
    if (!canvas.current) return;
    const ctx = canvas.current.getContext('2d', { willReadFrequently: true });
    const fill = ctx.createLinearGradient(0, 0, 300, 140);
    fill.addColorStop(0, theme.colors.primary);
    fill.addColorStop(0.55, '#f4e8d6');
    fill.addColorStop(1, theme.colors.secondary);
    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = fill;
    ctx.fillRect(0, 0, 300, 140);
    ctx.globalCompositeOperation = 'destination-out';
  }, [theme]);

  function scratch(event) {
    const el = canvas.current;
    if (!el || !el.hasPointerCapture(event.pointerId)) return;
    const rect = el.getBoundingClientRect();
    const x = (event.clientX - rect.left) * 300 / rect.width;
    const y = (event.clientY - rect.top) * 140 / rect.height;
    const ctx = el.getContext('2d');
    ctx.lineWidth = 36;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(last.current?.x ?? x - 0.1, last.current?.y ?? y);
    ctx.lineTo(x,y);
    ctx.stroke();
    last.current = { x, y };
    const rgba = ctx.getImageData(0,0,300,140).data;
    let clear = 0;
    for (let i = 3; i < rgba.length; i += 64) if (rgba[i] < 32) clear++;
    if (clear > 1050) setRevealed(true);
  }

  return <div className="relative rounded-2xl overflow-hidden border p-4 min-h-32 grid place-items-center text-center break-words" style={{ borderColor: theme.colors.primary, color: theme.colors.text, background: theme.colors.primary + '20' }}>
    <span aria-hidden={!revealed} className="w-full">{back}</span>
    {!revealed && <>
      <canvas ref={canvas} width={300} height={140} className="absolute inset-0 w-full h-full touch-none cursor-crosshair" aria-hidden="true"
        onPointerDown={e => { e.currentTarget.setPointerCapture(e.pointerId); last.current = null; setStarted(true); scratch(e); }}
        onPointerMove={scratch} onLostPointerCapture={() => { last.current = null; }}/>
      {!started && <span className="pointer-events-none absolute inset-0 flex justify-center items-center p-3 font-heading text-base text-slate-950"><span className="bg-white/85 px-2 rounded">{front}</span></span>}
      <button className="sr-only focus:not-sr-only focus:absolute focus:bg-white focus:text-black focus:p-2" onClick={() => setRevealed(true)}>Reveal card: {front}</button>
    </>}
  </div>;
}
