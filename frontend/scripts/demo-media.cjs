// Make original travel illustrations and a short silent moving postcard.
const {chromium}=require('playwright');
const {spawnSync}=require('node:child_process');
const fs=require('node:fs');
const folder='output/phase34/fixtures/';
fs.mkdirSync(folder,{recursive:true});
(async()=>{
 const browser=await chromium.launch({channel:'chrome'});
 try{
  const p=await browser.newPage();
  for(let i=0;i<3;i++){
   const jpeg=await p.evaluate(i=>{
    const c=document.createElement('canvas');c.width=960;c.height=720;
    const ctx=c.getContext('2d');
    const sky=ctx.createLinearGradient(0,0,0,720);
    const colors=[['#643960','#ffab72','#ffdfb2','#333e65'],['#79b4cc','#e2dac0','#faebc0','#1e665e'],['#11173d','#675489','#ffa898','#171a35']][i];
    colors.forEach((color,j)=>sky.addColorStop([0,.42,.54,1][j],color));
    ctx.fillStyle=sky;ctx.fillRect(0,0,960,720);
    let seed=342;
    const random=()=>((seed=seed*16807%2147483647)/2147483647);
    ctx.fillStyle='#fff4cf';
    if(i===2)for(let n=0;n<290;n++){ctx.beginPath();ctx.arc(random()*960,random()*350,random()*1.8,0,7);ctx.fill();}
    const sun=[590,330,640][i];
    ctx.beginPath();ctx.arc(sun,190,i===2?40:82,0,7);ctx.fill();
    for(let j=0;j<6;j++){
     ctx.fillStyle=colors[3];ctx.globalAlpha=.18+j*.115;
     ctx.beginPath();ctx.moveTo(0,430);
     for(let x=0;x<965;x+=4)ctx.lineTo(x,240+j*28+Math.sin(x*.011+i+j)*42+Math.sin(x*.025+i-j)*16+random()*6);
     ctx.lineTo(960,430);ctx.fill();
    }
    ctx.globalAlpha=.56;
    for(let n=0;n<1350;n++){
     const x=random()*960,y=430+random()*290;
     ctx.fillStyle=Math.abs(x-sun)<(y-410)*.27*random()+14?'#fff7c5':colors[3]+'55';
     ctx.fillRect(x,y,random()*32,random()*3);
    }
    ctx.fillStyle='#111829';ctx.globalAlpha=.96;
    for(let t=0;t<2;t++){
     const x=[170,770][t],y=550-t*24;
     ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+115,y);ctx.lineTo(x+92,y+15);ctx.lineTo(x+16,y+15);ctx.fill();
     ctx.fillRect(x+48,y-99,3,101);
     ctx.beginPath();ctx.moveTo(x+45,y-95);ctx.lineTo(x+5,y-6);ctx.lineTo(x+45,y-6);ctx.fill();
    }
    return c.toDataURL('image/jpeg',.94).split(',')[1];
   },i);
   fs.writeFileSync(folder+'view'+i+'.jpg',Buffer.from(jpeg,'base64'));
  }
  const run=spawnSync(process.env.FFMPEG||'ffmpeg',['-y','-loglevel','error','-i',folder+'view0.jpg','-vf',"zoompan=z='1+on*0.001':x='iw/2-iw/zoom/2':y='ih/2-ih/zoom/2':d=150:s=960x720:fps=30",'-c:v','libx264','-pix_fmt','yuv420p','-movflags','+faststart',folder+'coast.mp4'],{stdio:'inherit'});
  if(run.status)throw Error('Could not render postcard');
 }finally{await browser.close();}
})();
