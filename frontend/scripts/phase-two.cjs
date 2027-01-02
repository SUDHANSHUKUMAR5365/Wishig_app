const {launch,setup,origin,demo,sleep,camera,assert,fs}=require('./guide-capture.cjs');
const folder='docs/reviews/phase-two',stage=process.argv[2]||'after';
const themes=['gift','letters','universe','polaroid','diary','film','movie','museum','cinematic'];
fs.mkdirSync(folder,{recursive:true});
async function test(b,width){
 const {page,context,click,errors}=await setup(b,{motion:true,width,height:width===390?844:920});
 const shot=async name=>page.screenshot({path:folder+'/'+stage+'-'+width+'-'+name+'.jpg',quality:90,scale:'css'});
 try{
 for(const theme of themes){
   await page.route('**/entrance',r=>r.request().method()==='OPTIONS'?r.fallback():r.fulfill({headers:{'Access-Control-Allow-Origin':'*'},json:{...demo,memory_theme:theme,person_name:'Mira',sender_name:'Alex'}}));
   await page.goto(origin+'/celebrate/'+demo.id);await page.locator('.object-hit').waitFor();
   await page.evaluate(()=>document.fonts.ready);await sleep(1100);await shot(theme);
   if(stage!=='before'){
     const layer=page.locator('.atmosphere').first();
     assert.equal(await layer.getAttribute('data-theme'),theme);
     assert.ok(await layer.evaluate(e=>e.getAnimations({subtree:true}).some(a=>a.playState==='running')));
   }
   await page.unroute('**/entrance');
   console.log(width,theme);
 }
 await page.goto(origin+'/');await sleep(1500);await shot('home');
 if(stage==='before')return;
 await page.getByRole('button',{name:'Sign In',exact:true}).click();await page.waitForURL('**/login');await sleep(900);
 await page.goto(origin+'/celebrate/'+demo.id);await page.locator('.object-hit').waitFor();
 await page.getByTestId('global-settings').click();await click('Tap sounds');
 await click('Enable tilt');await page.keyboard.press('Escape');await sleep(400);
 await page.evaluate(()=>window.dispatchEvent(new DeviceOrientationEvent('deviceorientation',{beta:31,gamma:9})));
 await sleep(460);assert.notEqual(await page.locator('.entrance').evaluate(e=>getComputedStyle(e).getPropertyValue('--depth-x')),'0.00px');
 await page.emulateMedia({reducedMotion:'reduce'});await sleep(300);
 assert.equal(await page.locator('.atmosphere').count(),0);
 assert.deepEqual(errors,[]);console.log(width,'preferences passed');
 }finally{await context.close();}
}
(async()=>{const b=await launch();try{await Promise.all([390,1440].map(w=>test(b,w)));}finally{await b.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
