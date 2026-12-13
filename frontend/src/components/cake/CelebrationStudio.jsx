import {CakePreview} from './CakeCeremony';
import {useState} from 'react';
import FontPicker from '../FontPicker';
import {cakeDesigns,colorLabels,resolveCake,resolveCelebration} from '../../lib/celebrationStyle';

export default function CelebrationStudio({event,update}) {
  const {colors}=resolveCelebration(event), cake=resolveCake(event,colors);
  const [fonts,showFonts]=useState(false),[preview,showPreview]=useState(false);
  function patch(group,key,value){update(prev=>({...prev,[group]:{...prev[group],[key]:value}}));}
  const field=(key,label,options)=><label>{label}<select value={cake[key]} onChange={e=>patch('cake',key,e.target.value)}>{options.map(x=><option key={x}>{x}</option>)}</select></label>;
  return <section className="cake-studio">
    <h3>Celebration palette</h3>
    <div className="palette-proof" style={{background:colors.background,color:colors.text,borderColor:colors.border}}>
      <small style={{color:colors.accent}}>A celebration for</small><strong style={{color:colors.heading}}>{event.person_name || 'Someone special'}</strong>
      <span>Your memories, in your colors.</span><i style={{background:colors.button}}/></div>
    <button type="button" aria-expanded={preview} onClick={()=>showPreview(!preview)}>{preview?'Hide cake preview':'Preview cake'}</button>
    {preview && <CakePreview {...{cake,colors,event}}/>}
    <div className="color-fields">{Object.entries(colorLabels).map(([key,label])=><label key={key}><input type="color" value={colors[key]} onChange={e=>patch('color_overrides',key,e.target.value)}/>{label}</label>)}</div>
    <button type="button" onClick={()=>update(prev=>({...prev,theme:'auto',color_overrides:{}}))}>Reset to theme defaults</button>
    <details><summary>Customize the birthday cake</summary><div className="cake-fields">
    {field('design','Cake design',Object.values(cakeDesigns))}
    {field('decoration','Decoration',['signature','berries','flowers','stars','ribbon','chocolate'])}
    {field('stand','Stand',['porcelain','glass','brass'])}{field('cut','Slice animation',['serve','slow'])}
    <label>Cake color<input type="color" value={cake.color} onChange={e=>patch('cake','color',e.target.value)}/></label>
    <label>Candles<input type="number" min="1" max="12" value={cake.candles} onChange={e=>patch('cake','candles',Math.max(1,Math.min(12,Number(e.target.value))))}/></label>
    <label>Inscription<input value={cake.message} maxLength={120} onChange={e=>patch('cake','message',e.target.value)}/></label>
    <button type="button" onClick={()=>showFonts(!fonts)}>Message font · {cake.font || 'Celebration font'}</button>
    {fonts && <FontPicker value={cake.font} onChange={f=>{patch('cake','font',f);showFonts(false)}}/>}
    {['music','sound'].map(key=><label key={key}><input type="checkbox" checked={cake[key]} onChange={e=>patch('cake',key,e.target.checked)}/>{key==='music'?'Play celebration music':'Cutting sound'}</label>)}</div></details>
  </section>;
}
