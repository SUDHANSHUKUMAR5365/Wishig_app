import {useEffect,useMemo,useRef,useState} from 'react';
import {Check,ChevronDown,Expand,RotateCcw,Save,Shuffle,Star,X} from 'lucide-react';
import FontPicker from '../FontPicker';
import MemoryScene,{MemoryNote} from '../MemoryScene';
import {CakePreview} from './CakeCeremony';
import ColorEditor from './ColorEditor';
import {art,artBackground} from '../scrapbook/materials';
import {cakeDesigns,resolveCake,resolveCelebration} from '../../lib/celebrationStyle';
import {memoryThemes} from '../../lib/memoryThemes';
import {themes} from '../../lib/themes';
import {colorSuggestions,contrastRatio} from '../../lib/colorUtils';
import './celebration-studio.css';

const savedKey='cqr_saved_palettes_v1',recentKey='cqr_recent_palettes_v1';
const paletteCategories=['Romantic','Pastel','Cinematic','Luxury','Dark','Vibrant','Vintage','Nature','Minimal','Festive','Neon','Royal','Dreamy'];
const basePaletteKeys=['primary','secondary','accent','background','text'];
const paletteWords={
  Romantic:/romance|love|rose|blush|romantic|valentine/i,Pastel:/pastel|blush|lavender|soft|pink|floral|dream/i,
  Cinematic:/cinema|movie|film|noir|premiere|cinematic/i,Luxury:/gold|platinum|champagne|diamond|gilded|royal/i,
  Dark:/dark|midnight|knight|shadow|black|galaxy|space/i,Vibrant:/neon|party|rgb|vibrant|bright|cyber|gaming/i,
  Vintage:/vintage|retro|memory|classic|antique|fell/i,Nature:/garden|leaf|mango|emerald|forest|nature|floral/i,
  Minimal:/minimal|clean|mono|modern|simple/i,Festive:/party|celebration|glitter|festival|birthday/i,
  Neon:/neon|cyber|rgb|electric|space_commander/i,Royal:/royal|king|queen|palace|gilded|platinum/i,
  Dreamy:/dream|universe|galaxy|starlight|violet|moon/i,
};
const paletteGroupFor=id=>paletteCategories.filter(category=>paletteWords[category].test(id));
const colorGroups=[
  {id:'foundation',label:'Palette',fields:[['primary','Primary'],['secondary','Secondary'],['accent','Accent'],['background','Background']]},
  {id:'text',label:'Type',fields:[['heading','Headings'],['text','Messages'],['caption','Captions']]},
  {id:'interface',label:'Details',fields:[['decoration','Decorations'],['button','Buttons'],['border','Borders']]},
  {id:'atmosphere',label:'Atmosphere',fields:[['particle','Particles'],['atmosphere','Atmosphere'],['glow','Glow']]},
  {id:'cake',label:'Cake materials',fields:[['cakeBase','Cake base'],['frosting','Frosting'],['candle','Candles'],['cakeDecoration','Cake decorations'],['cakeStand','Cake stand']]},
  {id:'lighting',label:'Lighting',fields:[['lighting','Spotlight'],['ambientLighting','Ambient lighting']]},
];
const fieldPath=key=>key==='cakeBase'?'cake.color':key==='cakeStand'?'cake.standColor':`color_overrides.${key}`;

function ThemeMiniPreview({event,colors,mode,onReplay,cakeOverride,active=true}){
  const themeId=event.memory_theme||'polaroid',spec=memoryThemes[themeId],samplePhotos=useMemo(()=>event.photos?.length?event.photos:[{url:art(themeId,'preview.webp'),caption:'A moment worth keeping',width:1200,height:800}], [event.photos,themeId]);
  const cake=useMemo(()=>cakeOverride||resolveCake(event,colors),[event,colors,cakeOverride]);
  const headline=event.person_name||'Someone wonderful';
  if(mode==='photos')return active?<MemoryScene key={`${themeId}-${event.photos?.length||0}`} styleId={themeId} theme={{...resolveCelebration(event),colors}} photos={samplePhotos} name={headline} onComplete={()=>{}}/>:<div className="studio-paused-preview">Photo composition pauses while this preview is off screen.</div>;
  if(mode==='messages')return <MemoryNote styleId={themeId} theme={{...resolveCelebration(event),colors}} textStyle={{color:colors.text}}>{event.special_note||'You make every ordinary moment feel extraordinary.'}</MemoryNote>;
  if(mode==='cake')return <div className="studio-cake-stage" key="cake"><CakePreview event={event} colors={colors} cake={cake} active={active}/></div>;
  const opening=mode==='opening',final=mode==='final';
  return <article className={`studio-scene studio-scene-${themeId} ${opening?'is-opening':''} ${final?'is-final':''}`} key={`${themeId}-${mode}`} data-active={active} data-memory-theme={themeId} style={{'--studio-bg':colors.background,'--studio-primary':colors.primary,'--studio-secondary':colors.secondary,'--studio-accent':colors.accent,'--studio-text':colors.text,'--studio-heading':colors.heading,'--studio-button':colors.button,'--studio-decoration':colors.decoration,'--studio-setting':`url("${artBackground(themeId,'setting.webp')}")`,'--studio-material':`url("${artBackground(themeId,'material.webp')}")`,'--studio-keepsake':`url("${artBackground(themeId,'keepsake.webp')}")`}}>
    <div className="studio-scene-backdrop"/>
    <button className="studio-replay-deco" type="button" onClick={onReplay} aria-label="Replay preview animation"><Shuffle size={14}/></button>
    <div className="studio-scene-copy"><span>{opening?'A PRIVATE LITTLE WORLD':final?'WITH LOVE, ALWAYS':spec.name.toUpperCase()}</span><h3>{opening?'A celebration for':final?'The best is yet to come':headline}</h3><p>{opening?'A small moment, made just for you.':final?'Keep every little moment close.':spec.note}</p><span className="studio-sample-cta">{opening?'Open your keepsake':final?'Celebrate again':'Explore memories'} <i/></span></div>
    <div className="studio-art-stage" aria-hidden="true"><img className="studio-keepsake" src={art(themeId,'keepsake.webp')} alt=""/><img className="studio-memory" src={samplePhotos[0]?.url} alt=""/><span className="studio-orbit studio-orbit-one"/><span className="studio-orbit studio-orbit-two"/><i className="studio-scene-star star-a">✦</i><i className="studio-scene-star star-b">✧</i><i className="studio-scene-star star-c">·</i></div>
  </article>;
}

function PaletteCard({palette,selected,onSelect}){
  const c=palette.colors;
  return <button type="button" className={`studio-palette-card ${selected?'is-selected':''}`} onClick={onSelect} aria-pressed={selected}>
    <span className="studio-palette-preview" style={{'--p-bg':c.background,'--p-primary':c.primary,'--p-secondary':c.secondary,'--p-accent':c.accent,'--p-text':c.text}}>
      <i className="palette-surface"/><span className="palette-headline">A day to remember</span><span className="palette-subline">little moments, forever</span><i className="palette-cta">Open memory</i>
    </span>
    <span className="studio-palette-swatches">{[c.primary,c.secondary,c.accent,c.background,c.text].map((color,index)=><i key={index} style={{background:color}}/>)}</span>
    <span className="studio-palette-name">{palette.name}</span>{selected&&<span className="studio-palette-check"><Check size={14}/></span>}
  </button>;
}

export default function CelebrationStudio({event,update}) {
  const resolved=resolveCelebration(event),colors=resolved.colors,cake=resolveCake(event,colors);
  const [editing,setEditing]=useState(null),[liveEdit,setLiveEdit]=useState(null),[showFonts,showFontsPicker]=useState(false),[mode,setMode]=useState('main');
  const [previewOpen,setPreviewOpen]=useState(true),[previewExpanded,setPreviewExpanded]=useState(false),[replayKey,replay]=useState(0);
  const [paletteCategory,setPaletteCategory]=useState('Recommended'),[savedPalettes,setSavedPalettes]=useState(()=>{try{return JSON.parse(localStorage.getItem(savedKey)||'[]')}catch{return []}});
  const [recentPalettes,setRecentPalettes]=useState(()=>{try{return JSON.parse(localStorage.getItem(recentKey)||'[]')}catch{return []}});
  const [saveName,setSaveName]=useState(''),[saveOpen,setSaveOpen]=useState(false);
  const previewRef=useRef(null),[previewVisible,setPreviewVisible]=useState(true);
  useEffect(()=>{
    if(!('IntersectionObserver' in window)||!previewRef.current)return;
    const observer=new IntersectionObserver(([entry])=>setPreviewVisible(entry.isIntersecting),{threshold:.05});
    observer.observe(previewRef.current);return()=>observer.disconnect();
  },[previewOpen]);
  useEffect(()=>{if(!previewExpanded)return;const previous=document.body.style.overflow;document.body.style.overflow='hidden';return()=>{document.body.style.overflow=previous}},[previewExpanded]);
  const presets=useMemo(()=>Object.values(themes),[]);
  const shownPresets=useMemo(()=>{
    if(paletteCategory==='Recommended')return (memoryThemes[event.memory_theme]?.colors||[]).map(id=>themes[id]).filter(Boolean);
    if(paletteCategory==='Saved')return savedPalettes;
    if(paletteCategory==='Recent')return recentPalettes.map(id=>themes[id]||savedPalettes.find(palette=>palette.id===id)).filter(Boolean);
    return presets.filter(palette=>paletteGroupFor(palette.id).includes(paletteCategory));
  },[paletteCategory,event.memory_theme,presets,savedPalettes,recentPalettes]);
  const updatePath=(path,value)=>update(previous=>{
    if(path.startsWith('cake.')){const key=path.slice(5);return {...previous,cake:{...previous.cake,[key]:value}};}
    const key=path.slice('color_overrides.'.length);return {...previous,color_overrides:{...(previous.color_overrides||{}),[key]:value}};
  });
  const resetPath=path=>update(previous=>{
    if(path.startsWith('cake.')){const key=path.slice(5),nextCake={...previous.cake};delete nextCake[key];return {...previous,cake:nextCake};}
    const key=path.slice('color_overrides.'.length),next={...(previous.color_overrides||{})};delete next[key];return {...previous,color_overrides:next};
  });
  const resetValue=key=>{
    const resetEvent={...event,color_overrides:{...(event.color_overrides||{})},cake:{...(event.cake||{})}};
    if(key==='cakeBase')delete resetEvent.cake.color;else if(key==='cakeStand')delete resetEvent.cake.standColor;else delete resetEvent.color_overrides[key];
    const resetColors=resolveCelebration(resetEvent).colors;
    return key==='cakeBase'?resolveCake(resetEvent,resetColors).color:key==='cakeStand'?resolveCake(resetEvent,resetColors).standColor:resetColors[key];
  };
  const resetTheme=()=>update(previous=>{const nextCake={...previous.cake};delete nextCake.color;delete nextCake.standColor;return {...previous,color_overrides:{},cake:nextCake};});
  const applyThemePalette=palette=>{
    if(palette.userPalette){update(previous=>({...previous,color_overrides:{...(previous.color_overrides||{}),...palette.colors}}));}
    else update(previous=>({...previous,theme:palette.id,color_overrides:Object.fromEntries(Object.entries(previous.color_overrides||{}).filter(([key])=>!basePaletteKeys.includes(key)))}));
    const next=[palette.id,...recentPalettes.filter(id=>id!==palette.id)].slice(0,8);setRecentPalettes(next);try{localStorage.setItem(recentKey,JSON.stringify(next))}catch{}
  };
  const savePalette=()=>{
    const name=saveName.trim();if(!name)return;
    const item={id:`custom-${Date.now()}`,name,userPalette:true,colors:Object.fromEntries(basePaletteKeys.map(key=>[key,colors[key]]))};
    const next=[item,...savedPalettes].slice(0,24);setSavedPalettes(next);try{localStorage.setItem(savedKey,JSON.stringify(next))}catch{}
    setPaletteCategory('Saved');setSaveName('');setSaveOpen(false);
  };
  const displayedColors=liveEdit&&!liveEdit.path.startsWith('cake.')?{...colors,[liveEdit.key]:liveEdit.value}:colors;
  const displayedCake=liveEdit?.path==='cake.color'?{...cake,color:liveEdit.value}:liveEdit?.path==='cake.standColor'?{...cake,standColor:liveEdit.value}:cake;
  const customContrast=contrastRatio(displayedColors.heading,displayedColors.background)<4.5||contrastRatio(displayedColors.text,displayedColors.background)<4.5;
  const modeTabs=[['opening','Opening'],['main','Celebration'],['photos','Photos'],['messages','Messages'],['cake','3D cake'],['final','Finale']];
  const preview=<div className="studio-preview-shell" key={replayKey}>
    <div className="studio-preview-toolbar"><div><span>LIVE PREVIEW</span><small>{memoryThemes[event.memory_theme]?.name||'Celebration'}</small></div><div><button type="button" onClick={()=>replay(value=>value+1)} aria-label="Replay preview"><Shuffle size={15}/></button><button type="button" onClick={()=>setPreviewExpanded(true)} aria-label="Expand preview"><Expand size={15}/></button><button className="studio-collapse-preview" type="button" onClick={()=>setPreviewOpen(false)} aria-label="Collapse preview"><X size={15}/></button></div></div>
    <div className="studio-preview-tabs" role="tablist" aria-label="Preview mode">{modeTabs.map(([id,label])=><button type="button" role="tab" aria-selected={mode===id} className={mode===id?'is-active':''} key={id} onClick={()=>setMode(id)}>{label}</button>)}</div>
    <div className={`studio-preview-viewport ${mode==='photos'||mode==='messages'?'is-composition':''}`}><ThemeMiniPreview key={`${mode}-${replayKey}`} event={event} colors={displayedColors} mode={mode} cakeOverride={displayedCake} active={previewVisible||previewExpanded} onReplay={()=>replay(value=>value+1)}/></div>
    {customContrast&&<p className="studio-contrast-warning" role="status">Text contrast may be difficult to read on this background. Choose a lighter or darker color.</p>}
  </div>;
  const previewModes=<div ref={previewRef} className={`studio-preview-dock ${previewOpen?'':'is-collapsed'} ${previewExpanded?'is-expanded':''}`}>
    {previewOpen?preview:<button type="button" className="studio-show-preview" onClick={()=>setPreviewOpen(true)}><Star size={15}/> Show live celebration preview <ChevronDown size={15}/></button>}
  </div>;
  const openedColor=editing?{...editing,current:editing.path==='cake.color'?cake.color:editing.path==='cake.standColor'?cake.standColor||colors.accent:colors[editing.key]}:null;
  const wheelInitial=openedColor?.current||'#D4AF37';
  const selectedPalette=event.theme&&event.theme!=='auto'?event.theme:(memoryThemes[event.memory_theme]?.colors[0]);
  const chooseSuggestion=color=>{
    const next={...event,color_overrides:{...(event.color_overrides||{}),primary:color}};
    update(()=>next);
  };
  const presetHighlight=shownPresets.slice(0,3);

  return <section className="celebration-studio" data-theme-mode={colors.background&&parseInt(colors.background.slice(1,3),16)>205?'light':'dark'}>
    <header className="studio-heading"><div><span className="studio-eyebrow">CELEBRATION DESIGN STUDIO</span><h2>Make it feel like them.</h2><p>Shape the color, atmosphere and details of your celebration.</p></div><button className="studio-reset-all" type="button" onClick={resetTheme}><RotateCcw size={15}/> Reset theme defaults</button></header>
    {previewModes}
    <div className="studio-workspace">
      <div className="studio-palette-section">
        <div className="studio-section-heading"><div><span className="studio-eyebrow">START WITH A PALETTE</span><h3>Choose your atmosphere</h3></div>{recentPalettes.length>0&&<span className="studio-recent-count">{recentPalettes.length} recently used</span>}</div>
        <div className="studio-category-tabs" role="tablist" aria-label="Aesthetic palette categories">{['Recommended',...paletteCategories,...(recentPalettes.length?['Recent']:[]),...(savedPalettes.length?['Saved']:[])].map(category=><button type="button" role="tab" aria-selected={paletteCategory===category} key={category} onClick={()=>setPaletteCategory(category)}>{category}</button>)}</div>
        <div className="studio-palette-grid">{shownPresets.length?shownPresets.map(palette=><PaletteCard key={palette.id} palette={palette} selected={palette.userPalette?false:palette.id===selectedPalette} onSelect={()=>applyThemePalette(palette)}/>):<p className="studio-empty-palettes">No palettes in this style yet.</p>}</div>
        <div className="studio-save-palette">{saveOpen?<form onSubmit={event=>{event.preventDefault();savePalette()}}><input aria-label="Palette name" placeholder="Name your palette" maxLength="32" value={saveName} onChange={event=>setSaveName(event.target.value)}/><button type="submit" disabled={!saveName.trim()}>Save palette</button><button type="button" onClick={()=>setSaveOpen(false)}>Cancel</button></form>:<button type="button" onClick={()=>setSaveOpen(true)}><Save size={15}/> Save my current colors</button>}</div>
      </div>
      <div className="studio-color-section">
        <div className="studio-section-heading"><div><span className="studio-eyebrow">FINE TUNE</span><h3>Your colors</h3></div><button type="button" className="studio-reset-inline" onClick={resetTheme}><RotateCcw size={13}/> Reset all</button></div>
        <div className="studio-color-groups">{colorGroups.map((group,index)=><details key={group.id} className="studio-color-group" open={index===0}>
          <summary><span>{group.label}</span><small>{group.fields.length} colors</small><ChevronDown size={15}/></summary>
          <div className="studio-color-controls">{group.fields.map(([key,label])=>{
            const path=fieldPath(key),value=key==='cakeBase'?cake.color:key==='cakeStand'?cake.standColor:colors[key]||'#D4AF37';
            return <div className="studio-color-control" key={key}><button type="button" className="studio-swatch-button" onClick={()=>setEditing({key,label,path})} aria-label={`Edit ${label} color ${value}`}><i style={{background:value}}/></button><button type="button" className="studio-color-description" onClick={()=>setEditing({key,label,path})}><span>{label}</span><code>{value.toUpperCase()}</code></button><button type="button" className="studio-reset-one" onClick={()=>resetPath(path)} aria-label={`Reset ${label}`}><RotateCcw size={13}/></button></div>;
          })}</div>
        </details>)}</div>
        <div className="studio-suggestions"><div><span className="studio-eyebrow">COLOR HARMONY</span><h4>Pairs for your primary</h4></div><div>{colorSuggestions(colors.primary).map(suggestion=><button type="button" key={suggestion.label} onClick={()=>chooseSuggestion(suggestion.color)} title={`Use ${suggestion.label}`}><i style={{background:suggestion.color}}/><span>{suggestion.label}</span></button>)}</div></div>
        <details className="studio-cake-details"><summary><span>Customize the birthday cake</span><ChevronDown size={15}/></summary><div className="studio-cake-fields">
          <label>Cake design<select value={cake.design} onChange={event=>updatePath('cake.design',event.target.value)}>{Object.values(cakeDesigns).map(value=><option key={value}>{value}</option>)}</select></label>
          <label>Decor style<select value={cake.decoration} onChange={event=>updatePath('cake.decoration',event.target.value)}>{['signature','flowers','berries','chocolate','stars','ribbon'].map(value=><option key={value}>{value}</option>)}</select></label>
          <label>Stand finish<select value={cake.stand} onChange={event=>updatePath('cake.stand',event.target.value)}>{['porcelain','glass','brass'].map(value=><option key={value}>{value}</option>)}</select></label>
          <label>Candles<input type="number" min="1" max="12" value={cake.candles} onChange={event=>updatePath('cake.candles',Math.max(1,Math.min(12,Number(event.target.value))))}/></label>
          <label className="studio-cake-inscription">Inscription<input value={cake.message} maxLength={120} placeholder="Make a wish" onChange={event=>updatePath('cake.message',event.target.value)}/></label>
          <button className="studio-cake-font-button" type="button" onClick={()=>showFontsPicker(!showFonts)}>Message font · {cake.font||'Celebration font'}</button>{showFonts&&<FontPicker value={cake.font} onChange={font=>{updatePath('cake.font',font);showFontsPicker(false)}}/>}
        </div></details>
      </div>
    </div>
    {paletteCategory==='Recommended'&&presetHighlight.length>0&&<p className="studio-theme-note">Curated for {memoryThemes[event.memory_theme]?.name}. You can switch your celebration style above at any time.</p>}
    {previewExpanded&&<div className="studio-expanded-backdrop" role="presentation" onMouseDown={event=>{if(event.target===event.currentTarget)setPreviewExpanded(false)}}><div className="studio-expanded-panel"><header><span>CELEBRATION PREVIEW</span><button type="button" onClick={()=>setPreviewExpanded(false)} aria-label="Close expanded preview"><X/></button></header><div><ThemeMiniPreview event={event} colors={displayedColors} mode={mode} cakeOverride={displayedCake} active onReplay={()=>replay(value=>value+1)}/></div></div></div>}
    {editing&&<ColorEditor label={editing.label} initialColor={wheelInitial} onPreview={value=>setLiveEdit({key:editing.key,path:editing.path,value})} onApply={value=>{if(value===resetValue(editing.key))resetPath(editing.path);else updatePath(editing.path,value);setLiveEdit(null);setEditing(null)}} onCancel={()=>{setLiveEdit(null);setEditing(null)}} onReset={()=>resetValue(editing.key)}/>}
  </section>;
}
