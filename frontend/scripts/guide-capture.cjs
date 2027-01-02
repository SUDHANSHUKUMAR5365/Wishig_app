// Run from the repository root with Playwright on NODE_PATH and FFMPEG on PATH.
const {chromium}=require('playwright');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
const output=path.resolve('output/phase34'),root=path.resolve('frontend/build'),media=output+'/fixtures';
const demo=JSON.parse(fs.readFileSync(media+'/event.json'));
const origin='http://localhost:3456';
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const guides=require('../src/pages/guide.json');
const user={name:'Alex',id:'fixture',premium_active:true,role:'user'};
async function launch(){
  return chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader','--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream']});
}
async function setup(browser,{offline=false,theme='polaroid',scale,motion=false,width=405,height=720,signed=false,admin=false,android=false,free=false}={}){
  const context=android?browser.contexts()[0]:await browser.newContext({viewport:{width,height},deviceScaleFactor:scale||(motion?2:1),
    reducedMotion:motion?'no-preference':'reduce',serviceWorkers:'block',offline,acceptDownloads:true});
  const page=android?(context.pages().find(p=>p.url().startsWith('file:'))||context.pages()[0]):await context.newPage();
  page.setDefaultTimeout(10000);
  const errors=[];
  page.on('pageerror',e=>{errors.push(e.message);console.log('Page error',e.message);});
  page.on('requestfailed',r=>{if(offline && r.url().startsWith('file:') && !r.failure()?.errorText.includes('ABORTED'))errors.push(r.url().split('/').pop());});
  if(offline){
    page.on('request',r=>{if(/^https?:/.test(r.url()))errors.push('external request');});
  }else{
    const event={...demo,sender_name:"Alex",memory_theme:theme,person_name:theme==='diary'?'आर्या · Ananya Kapoor':'Mira'};
    const account={...user,email:"alex@example.invalid",role:admin?"admin":"user",premium_active:!free};
    if(signed)await page.addInitScript(u=>{if(location.origin!=='http://localhost:3456')return;localStorage.user=JSON.stringify(u);localStorage.token='fixture';},account);
    let n=0;
    await context.route('**/*',async route=>{
      const request=route.request(),url=new URL(request.url()),q=url.pathname;
      const headers={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'*'};
      const send=json=>route.fulfill({headers,json});
      if(request.method()==='OPTIONS')return send({});
      if(q.endsWith('/download')){
        const body=fs.readFileSync(output+(signed&&fs.existsSync(output+'/owner-archives/'+theme+'.zip')?'/owner-archives/':'/archives/')+theme+'.zip');
        return route.fulfill({headers:{...headers,'Content-Type':'application/zip','Content-Disposition':'attachment; filename=Celebration.zip'},body});
      }
      if(q.includes('/api/')||url.hostname==='api.cloudinary.com'){
        if(q.endsWith('/admin/stats'))return send({total_users:1,total_events:1,total_views:0});
        if(q.endsWith('/events'))return send(request.method()==='GET'?[event]:event);
        if(q.endsWith('/entrance'))return send({person_name:event.person_name,sender_name:event.sender_name,memory_theme:theme,theme:event.theme,color_overrides:event.color_overrides});
        if(q.endsWith('/open'))return send({event,grant:'fixture'});
        if(q.endsWith('/me'))return send(account);
        if(/(payment-requests(\/my)?|tickets|feedback|responses)$/.test(q))return send([]);
        if(q.endsWith('/admin/users'))return send([{...user,events:[event],email:'demo@example.invalid'}]);
        if(q.endsWith('/profile'))return send(account);
        if(q.endsWith('/notifications'))return send([]);
        if(q.endsWith('/signature'))return send({cloud_name:'fixture'});
        if(q.endsWith('/upload')){
          const video=q.includes('/video/');
          const file=video?(request.postDataBuffer()?.includes(Buffer.from('coast.mp4'))?'coast.mp4':'voice.wav'):'view'+((n++)%3)+'.jpg';
          return send({secure_url:origin+'/fixtures/'+file,width:960,height:720});
        }
        if(q.endsWith('/sticker'))return send({sticker_url:origin+'/scrapbook/polaroid/keepsake.webp',sticker_width:480,sticker_height:480});
        if(q.endsWith('/publication-window'))return send({quote:'fixture',expires_at:new Date(Date.now()+30*86400000).toISOString()});
        return send({});
      }
      if(url.hostname==='res.cloudinary.com'||q.startsWith('/fixtures/')){
        const filename=path.basename(q);
        return route.fulfill({path:media+'/'+filename});
      }
      if(url.origin!==origin)return q.endsWith('.apk')?route.fulfill({headers:{'Content-Disposition':'attachment; filename=demo.apk'},body:'test'}):route.abort();
      const f=path.resolve(root,'.'+q);
      if(/^\/guides\/(what|how)\.mp4$/.test(q)&&request.headers().range){
        const buffer=fs.readFileSync(f);
        const [a,b]=request.headers().range.slice(6).split('-');
        const start=Number(a),end=b?Number(b):buffer.length-1;
        return route.fulfill({status:206,body:buffer.subarray(start,end+1),headers:{
          'Content-Type':'video/mp4','Accept-Ranges':'bytes','Content-Range':'bytes '+start+'-'+end+'/'+buffer.length}});
      }
      return route.fulfill({path:f.startsWith(root+path.sep)&&fs.existsSync(f)&&fs.statSync(f).isFile()?f:root+'/index.html'});
    });
  }
  const click=async label=>page.getByRole('button',{name:label,exact:typeof label==='string'}).first().click();
  const shot=async name=>{
    await sleep(400);
    const file=output+'/'+name+'.jpg';
    fs.mkdirSync(path.dirname(file),{recursive:true});
    await page.screenshot({path:file,quality:90});
  };
  return {page,context,errors,click,shot};
}
async function camera(page,track){
  const folder=output+'/capture/'+track;
  fs.mkdirSync(folder,{recursive:true});
  const client=await page.context().newCDPSession(page);
  const frames=[];
  let section=0;
  client.on('Page.screencastFrame',({data,sessionId})=>{
    client.send('Page.screencastFrameAck',{sessionId}).catch(()=>{});
    const name='frame'+frames.length+'.jpg';
    frames.push({name,section,at:Date.now()});
    fs.writeFileSync(folder+'/'+name,Buffer.from(data,'base64'));
  });
  await client.send('Page.startScreencast',{format:'jpeg',quality:88,maxWidth:810,maxHeight:1440,everyNthFrame:1});
  await page.addInitScript(()=>document.addEventListener('pointerdown',e=>{
    const ring=document.createElement('i');
    ring.style.cssText='pointer-events:none;position:fixed;z-index:2147483647;border-radius:50%;border:2px solid white;background:#ecbd6580;box-shadow:0 0 0 3px #23160040;width:30px;height:30px;top:'+(e.clientY-15)+'px;left:'+(e.clientX-15)+'px';
    document.body.append(ring);
    ring.animate([{transform:'scale(.5)'},{transform:'scale(1.6)',opacity:0}],{duration:430}).onfinish=()=>ring.remove();
  }));
  return async number=>{
    await sleep(430);
    if(number===-1){
      await client.send('Page.stopScreencast');
      fs.writeFileSync(folder+'/frames.json',JSON.stringify(frames));
      console.log(track,frames.length,'frames');
    }else{section=number;console.log(number,guides[track][number][1]);}
  };
}
const openLocal=(page,theme)=>page.goto(pathToFileURL(output+'/extracted/'+theme+'/index.html').href);
module.exports={launch,setup,camera,sleep,demo,output,media,origin,openLocal,assert,fs};
