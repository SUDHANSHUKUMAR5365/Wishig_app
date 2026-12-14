import {useCallback,useEffect,useMemo,useRef,useState} from 'react';
import {createPortal} from 'react-dom';
import {Check,Clipboard,Copy,RotateCcw,X} from 'lucide-react';
import {colorSuggestions,hexToRgb,hslToRgb,hsvToHex,rgbToHex,rgbToHsl,rgbToHsv} from '../../lib/colorUtils';
import './color-editor.css';

const recentKey='cqr_recent_colors_v1';
const clamp=(value,min,max)=>Math.max(min,Math.min(max,value));

export default function ColorEditor({label,initialColor,onPreview,onApply,onCancel,onReset}) {
  const original=initialColor||'#D4AF37';
  const [draft,setDraft]=useState(original),[hexText,setHexText]=useState(original),[invalid,setInvalid]=useState(false),[copied,setCopied]=useState(false);
  const [recent,setRecent]=useState(()=>{try{return JSON.parse(localStorage.getItem(recentKey)||'[]')}catch{return []}});
  const wheel=useRef(null),cancelRef=useRef(onCancel),hsv=useMemo(()=>rgbToHsv(hexToRgb(draft)),[draft]);
  cancelRef.current=onCancel;
  const rgb=useMemo(()=>hexToRgb(draft),[draft]),hsl=useMemo(()=>rgbToHsl(rgb),[rgb]);
  const commitDraft=useCallback(next=>{setDraft(next);setHexText(next);setInvalid(false);onPreview(next);},[onPreview]);
  const selectHSV=useCallback(next=>commitDraft(hsvToHex({h:((next.h%360)+360)%360,s:clamp(next.s,0,1),v:clamp(next.v,0,1)})),[commitDraft]);

  useEffect(()=>{
    const prior=document.body.style.overflow;document.body.style.overflow='hidden';
    const escape=event=>{if(event.key==='Escape')cancelRef.current(original);};
    window.addEventListener('keydown',escape);
    return()=>{document.body.style.overflow=prior;window.removeEventListener('keydown',escape);};
  },[original]);

  const moveWheel=useCallback(event=>{
    const bounds=wheel.current?.getBoundingClientRect();if(!bounds)return;
    const x=(event.clientX-bounds.left)/bounds.width-.5,y=(event.clientY-bounds.top)/bounds.height-.5;
    const distance=Math.min(.5,Math.hypot(x,y));
    const angle=(Math.atan2(y,x)*180/Math.PI+90+360)%360;
    selectHSV({...hsv,h:angle,s:distance/.5});
  },[hsv,selectHSV]);
  const handlePointerDown=event=>{event.preventDefault();try{event.currentTarget.setPointerCapture(event.pointerId)}catch{}moveWheel(event);};
  const handleKeyDown=event=>{
    const step=event.shiftKey?12:2;
    if(event.key==='ArrowLeft')selectHSV({...hsv,h:hsv.h-step});
    else if(event.key==='ArrowRight')selectHSV({...hsv,h:hsv.h+step});
    else if(event.key==='ArrowUp')selectHSV({...hsv,s:clamp(hsv.s+.025,0,1)});
    else if(event.key==='ArrowDown')selectHSV({...hsv,s:clamp(hsv.s-.025,0,1)});
    else return;event.preventDefault();
  };
  const updateHex=value=>{
    const text=value.startsWith('#')?value:'#'+value;setHexText(text);
    const parsed=hexToRgb(text);
    if(parsed){const normalized=rgbToHex(parsed);setDraft(normalized);setInvalid(false);onPreview(normalized);}
    else if(text.length>7||!/^[#\da-f]*$/i.test(text)){setInvalid(true);}
    else setInvalid(false);
  };
  const updateRGB=(key,value)=>{
    const number=Number(value);if(value===''||!Number.isFinite(number))return;
    const next={...rgb,[key]:clamp(number,0,255)},hex=rgbToHex(next);commitDraft(hex);
  };
  const updateHSL=(key,value)=>{
    const number=Number(value);if(value===''||!Number.isFinite(number))return;
    const next={...hsl,[key]:clamp(number,0,key==='h'?360:100)},hex=rgbToHex(hslToRgb(next));commitDraft(hex);
  };
  const copy=async()=>{try{await navigator.clipboard.writeText(draft);setCopied(true);setTimeout(()=>setCopied(false),1200)}catch{setHexText(draft)}};
  const paste=async()=>{try{const text=await navigator.clipboard.readText();updateHex(text.trim())}catch{setInvalid(true)}};
  const apply=()=>{
    const next=[draft,...recent.filter(color=>color!==draft)].slice(0,8);setRecent(next);
    try{localStorage.setItem(recentKey,JSON.stringify(next))}catch{}
    onApply(draft);
  };
  const hueColor=hsvToHex({h:hsv.h,s:1,v:1});
  const cursorAngle=(hsv.h-90)*Math.PI/180;
  const cursorLeft=50+hsv.s*50*Math.cos(cursorAngle),cursorTop=50+hsv.s*50*Math.sin(cursorAngle);
  return createPortal(<div className="color-dialog-backdrop" onMouseDown={event=>{if(event.target===event.currentTarget)event.preventDefault()}}>
    <section className="color-editor" data-mode={window.matchMedia?.('(prefers-color-scheme: light)').matches?'light':'dark'} role="dialog" aria-modal="true" aria-labelledby="color-editor-title">
      <header className="color-editor-head"><div><span className="color-kicker">COLOR STUDIO</span><h2 id="color-editor-title">{label}</h2></div><button type="button" className="color-icon-button" onClick={()=>onCancel(original)} aria-label="Cancel color changes"><X/></button></header>
      <div className="color-editor-body">
        <div className="color-wheel-column">
          <div className="color-wheel" ref={wheel} onPointerDown={handlePointerDown} onPointerMove={event=>{if(event.buttons===1)moveWheel(event)}} onKeyDown={handleKeyDown} role="slider" tabIndex="0" aria-label="Hue and saturation" aria-valuetext={`${Math.round(hsv.h)} degrees hue, ${Math.round(hsv.s*100)} percent saturation`}>
            <span className="color-wheel-cursor" style={{left:`${cursorLeft}%`,top:`${cursorTop}%`,background:draft}}/>
          </div>
          <label className="brightness-control"><span>Brightness</span><input aria-label="Brightness" type="range" min="0" max="100" value={Math.round(hsv.v*100)} onChange={event=>selectHSV({...hsv,v:Number(event.target.value)/100})} style={{'--brightness-color':hueColor}}/><b>{Math.round(hsv.v*100)}%</b></label>
          <div className="color-recent-row"><span>Recent</span><div>{recent.length?recent.map(color=><button key={color} type="button" title={color} style={{'--swatch':color}} onClick={()=>commitDraft(color)}/>):<small>Colors you use will appear here</small>}</div></div>
        </div>
        <div className="color-values-column">
          <div className="color-current-preview"><span className="color-preview-now" style={{background:draft}}/><span className="color-preview-before" style={{background:original}}/><div><b>{draft}</b><small>Current <i/> Previous</small></div></div>
          <label className="color-hex-label">HEX<input value={hexText} maxLength="7" spellCheck="false" aria-invalid={invalid} onChange={event=>updateHex(event.target.value)} onBlur={()=>{if(!hexToRgb(hexText)){setHexText(draft);setInvalid(false)}}}/></label>
          {invalid&&<p className="color-error" role="alert">Enter a valid 3 or 6 digit HEX color.</p>}
          <div className="color-number-group"><span>RGB</span>{['r','g','b'].map((key,index)=><label key={key}><i>{key.toUpperCase()}</i><input aria-label={`RGB ${key}`} type="number" min="0" max="255" value={rgb[key]} onChange={event=>updateRGB(key,event.target.value)}/><em style={{background:draft,backgroundImage:`linear-gradient(90deg,${index===0?'#000':draft},${index===0?'#f00':draft})`}}/></label>)}</div>
          <div className="color-number-group"><span>HSL</span>{[['h','H'],['s','S'],['l','L']].map(([key,title])=><label key={key}><i>{title}</i><input aria-label={`HSL ${title}`} type="number" min="0" max={key==='h'?360:100} value={Math.round(hsl[key])} onChange={event=>updateHSL(key,event.target.value)}/></label>)}</div>
          <div className="color-action-row"><button type="button" onClick={copy}>{copied?<Check size={15}/>:<Copy size={15}/>} {copied?'Copied':'Copy'}</button><button type="button" onClick={paste}><Clipboard size={15}/> Paste</button><button type="button" onClick={()=>{const reset=onReset();if(reset)commitDraft(reset)}}><RotateCcw size={15}/> Reset</button></div>
          <div className="color-suggestion-list"><span>Matching shades</span>{colorSuggestions(draft).map(item=><button key={item.label} type="button" title={`Use ${item.label} ${item.color}`} onClick={()=>commitDraft(item.color)}><i style={{background:item.color}}/>{item.label}</button>)}</div>
        </div>
      </div>
      <footer className="color-editor-footer"><button type="button" className="color-cancel" onClick={()=>onCancel(original)}>Cancel</button><button type="button" className="color-apply" disabled={invalid||!hexToRgb(hexText)} onClick={apply}>Apply color</button></footer>
    </section>
  </div>,document.body);
}
