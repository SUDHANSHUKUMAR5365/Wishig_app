import {getTheme} from './themes';
import {memoryThemes} from './memoryThemes';

export const colorLabels = {primary:'Primary', secondary:'Secondary', accent:'Accent', background:'Background', heading:'Headings', text:'Message text', decoration:'Decorations', button:'Buttons', border:'Borders', frosting:'Frosting', candle:'Candles', particle:'Particles', lighting:'Spotlight'};
export const cakeDesigns = {diary:'botanical',letters:'rose',polaroid:'berry',gift:'ribbon',museum:'gilded',universe:'celestial',film:'chocolate',movie:'gala',cinematic:'noir'};
const finishes={
  diary:['#f2ddbb','porcelain'],letters:['#eab0a9','porcelain'],polaroid:['#ffd8c7','glass'],
  gift:['#e5b2bc','porcelain'],museum:['#f2dfba','brass'],universe:['#a69ac7','glass'],
  film:['#88573e','brass'],movie:['#794353','brass'],cinematic:['#62413a','brass'],
};
export function resolveCelebration(event={}) {
  const experience=event?.memory_theme || 'polaroid';
  const preset=getTheme(event?.theme && event.theme!=='auto'?event.theme:memoryThemes[experience]?.colors[0]);
  const input=event?.color_overrides || {};
  const base={...preset.colors,...input};
  const colors={heading:base.primary,decoration:base.secondary,button:base.primary,border:base.secondary,
    frosting:(finishes[experience] || finishes.polaroid)[0],candle:base.secondary,particle:base.accent,lighting:'#ffeac9',...base};
  return {...preset,colors};
}
export function resolveCake(event,colors) {
  return {design:cakeDesigns[event.memory_theme] || 'berry', color:colors.primary, candles:5, stand:(finishes[event.memory_theme] || finishes.polaroid)[1],
    decoration:'signature', cut:'serve', message:'', font:'', music:true,sound:true,...Object.fromEntries(Object.entries(event.cake || {}).filter(([,v])=>v!==null))};
}
