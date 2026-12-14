export function normalizeHex(value) {
  if (typeof value !== 'string') return null;
  const raw=value.trim().replace(/^#/,'');
  if (/^[\da-f]{3}$/i.test(raw)) return '#'+raw.split('').map(char=>char+char).join('').toUpperCase();
  if (/^[\da-f]{6}$/i.test(raw)) return '#'+raw.toUpperCase();
  return null;
}

export function hexToRgb(hex) {
  const normalized=normalizeHex(hex);if(!normalized)return null;
  const value=parseInt(normalized.slice(1),16);
  return {r:value>>16&255,g:value>>8&255,b:value&255};
}

export function rgbToHex({r,g,b}) {
  return '#'+[r,g,b].map(v=>Math.round(Math.max(0,Math.min(255,v))).toString(16).padStart(2,'0')).join('').toUpperCase();
}

export function rgbToHsv({r,g,b}) {
  r/=255;g/=255;b/=255;
  const max=Math.max(r,g,b),min=Math.min(r,g,b),delta=max-min;
  let h=0;
  if(delta){if(max===r)h=((g-b)/delta)%6;else if(max===g)h=(b-r)/delta+2;else h=(r-g)/delta+4;h*=60;if(h<0)h+=360;}
  return {h,s:max?delta/max:0,v:max};
}

export function hsvToRgb({h,s,v}) {
  const c=v*s,x=c*(1-Math.abs((h/60)%2-1)),m=v-c;
  const parts=h<60?[c,x,0]:h<120?[x,c,0]:h<180?[0,c,x]:h<240?[0,x,c]:h<300?[x,0,c]:[c,0,x];
  return {r:(parts[0]+m)*255,g:(parts[1]+m)*255,b:(parts[2]+m)*255};
}

export function hsvToHex(hsv){return rgbToHex(hsvToRgb(hsv));}

export function rgbToHsl({r,g,b}) {
  r/=255;g/=255;b/=255;
  const max=Math.max(r,g,b),min=Math.min(r,g,b),delta=max-min,l=(max+min)/2;
  let h=0,s=0;
  if(delta){s=delta/(1-Math.abs(2*l-1));if(max===r)h=60*(((g-b)/delta)%6);else if(max===g)h=60*((b-r)/delta+2);else h=60*((r-g)/delta+4);if(h<0)h+=360;}
  return {h,s:s*100,l:l*100};
}

export function hslToRgb({h,s,l}) {
  s/=100;l/=100;
  const c=(1-Math.abs(2*l-1))*s,x=c*(1-Math.abs((h/60)%2-1)),m=l-c/2;
  const parts=h<60?[c,x,0]:h<120?[x,c,0]:h<180?[0,c,x]:h<240?[0,x,c]:h<300?[x,0,c]:[c,0,x];
  return {r:(parts[0]+m)*255,g:(parts[1]+m)*255,b:(parts[2]+m)*255};
}

export function colorSuggestions(hex) {
  const hsv=rgbToHsv(hexToRgb(hex)||{r:212,g:175,b:55});
  const variants=[
    ['Complementary',{...hsv,h:(hsv.h+180)%360}],
    ['Analogous',{...hsv,h:(hsv.h+30)%360}],
    ['Triadic',{...hsv,h:(hsv.h+120)%360}],
    ['Mono shade',{...hsv,v:Math.max(.16,hsv.v*.62)}],
    ['Deep shade',{...hsv,v:Math.max(.2,hsv.v*.68)}],
    ['Soft tint',{...hsv,s:hsv.s*.42,v:Math.min(1,hsv.v*1.1)}],
    ['Light variation',{...hsv,s:hsv.s*.72,v:Math.min(1,hsv.v*1.25)}],
  ];
  return variants.map(([label,color])=>({label,color:hsvToHex(color)}));
}

function luminance(hex){
  return Object.values(hexToRgb(hex)||{r:0,g:0,b:0}).map(value=>{const channel=value/255;return channel<=.04045?channel/12.92:((channel+.055)/1.055)**2.4;}).reduce((sum,value,index)=>sum+value*[.2126,.7152,.0722][index],0);
}
export function contrastRatio(a,b){const values=[luminance(a),luminance(b)].sort((x,y)=>y-x);return (values[0]+.05)/(values[1]+.05);}
