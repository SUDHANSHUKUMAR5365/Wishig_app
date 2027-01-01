const {chromium}=require('playwright'),fs=require('fs'),path=require('path')
const out=process.argv[2], root=path.resolve('frontend/build'),origin='http://localhost:3456'
// Supply a synthetic JPEG as argument 3. Browser traffic stays inside the fixture.
const fixture = path.resolve(process.argv[3])
fs.mkdirSync(out,{recursive:true})
const user={name:'Test',premium_active:true},event={id:'demo',person_name:'Mira',memory_theme:'polaroid',occasion_type:'birthday',photos:[]}
const sleep=n=>new Promise(r=>setTimeout(r,n))
;(async()=>{
const b=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{
const p=await b.newPage({viewport:{width:390,height:844},serviceWorkers:'block'})
p.setDefaultTimeout(12000)
p.on('pageerror',e=>console.log(e.message))
let n=0,sigs=0,stickerBytes=0
await p.route('**/*',async r=>{
 const u=new URL(r.request().url()),q=u.pathname
 if(q.includes('/api/')||u.hostname==='api.cloudinary.com'){
 const sig=q.endsWith('signature'),file=q.endsWith('upload')
 if(q.endsWith('/sticker'))stickerBytes+=r.request().postDataBuffer()?.length||0
 if(sig)sigs++
 await sleep(sig?90:file?140:100)
 return r.fulfill({headers:{'Access-Control-Allow-Origin':'*'},json:sig?{cloud_name:'demo'}:file?{secure_url:origin+'/demo.jpg?i='+(++n),width:80,height:80}:q.endsWith('/me')?user:q.endsWith('/entrance')?event:q.endsWith('/open')?{event}:{} })
 }
 if(u.origin!==origin)return r.abort()
 const f=path.join(root,q)
 return r.fulfill({path:q==='/demo.jpg'?fixture:f.startsWith(root+path.sep)&&fs.existsSync(f)&&fs.statSync(f).isFile()?f:root+'/index.html'})
})
await p.addInitScript(()=>{window.framesQA=[];new PerformanceObserver(l=>window.lcp=l.getEntries().at(-1).startTime).observe({type:'largest-contentful-paint',buffered:true})
const draw=WebGL2RenderingContext.prototype.drawElements
WebGL2RenderingContext.prototype.drawElements=function(...args){if(this.canvas.closest('.cake-set'))window.drawn=true;return draw.apply(this,args)}
function tick(t){if(document.querySelector('.cake-set'))framesQA.push([t,!!document.querySelector('.pastry-proof'),!!window.drawn]);requestAnimationFrame(tick)}requestAnimationFrame(tick)})
const shot=name=>p.screenshot({path:out+'/'+name+'.jpg',quality:78})
await p.goto(origin);await sleep(1300);await shot('landing');console.log(await p.evaluate(()=>[performance.timing.loadEventEnd-performance.timing.navigationStart,window.lcp,performance.memory.usedJSHeapSize]))
for(const w of [320,360,375,390,412,430,768,1024,1440,1920]){await p.setViewportSize({width:w,height:844});if(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth))console.log('overflow',w)}
await p.setViewportSize({width:390,height:844})
await p.goto(origin+'/celebrate/demo');await p.locator('.object-hit').click();await p.getByRole('button',{name:'Make a wish'}).click();await p.locator('.cake-set').waitFor();await shot('loading')
await p.getByText('Blow out candles',{exact:true}).waitFor();await sleep(700);await shot('cake')
console.log(await p.evaluate(()=>[framesQA.length,framesQA.filter(x=>x[1]).length,framesQA.find(x=>x[2])?.[0]-framesQA[0][0],framesQA.at(-1)[0]-framesQA[0][0]]))
await p.getByText('Blow out candles',{exact:true}).click();await p.getByText('Cut the cake',{exact:true}).click();await p.getByText('Continue celebration',{exact:true}).click()
await p.evaluate(u=>{localStorage.user=JSON.stringify(u);localStorage.token='fixture'},user)
for(const count of [1,4,10,25]){
await p.goto(origin+'/create')
await p.locator('button').filter({hasText:/^Photos$/}).first().evaluate(e=>e.click())
const input=p.getByTestId('photo-upload-input');await input.waitFor({state:'attached'})
sigs=n=stickerBytes=0
const start=Date.now()
await input.setInputFiles(Array(count).fill(fixture))
await p.locator('img[alt="Photo 1"]').waitFor();const preview=Date.now()-start
const decoded=await p.locator('img[alt="Photo 1"]').evaluate(async img=>{
  const local=img.src.startsWith('blob:')
  await img.decode()
  return local && img.naturalWidth>0
})
const firstDecode=Date.now()-start
await p.getByText('Uploading photos',{exact:true}).waitFor({state:'hidden'})
console.log(count,preview,Date.now()-start,n,sigs,stickerBytes,decoded,firstDecode)
if(count===4)await shot('photos')
}
}finally{await b.close()}
})()
