const {launch,setup,origin,demo,assert,sleep}=require('./guide-capture.cjs');
(async()=>{
 const b=await launch();
 try{
 const {page,click,errors}=await setup(b,{motion:true,width:390,height:844,theme:'letters'});
 await page.addInitScript(()=>{
   window.taps=0;window.requests=0;
   Object.defineProperty(DeviceOrientationEvent,'requestPermission',{value:async()=>{window.requests++;return 'denied';}});
   const start=AudioBufferSourceNode.prototype.start;
   AudioBufferSourceNode.prototype.start=function(...args){window.taps++;return start.apply(this,args);};
 });
 await page.goto(origin+'/celebrate/'+demo.id);
 await page.locator('.object-hit').waitFor();
 const gear=page.getByTestId('global-settings');
 await gear.click();assert.equal(await page.evaluate(()=>window.requests+window.taps),0);
 await click('Tap sounds');await click('Enable tilt');
 await page.getByText(/Tilt unavailable/).waitFor();
 assert.deepEqual(await page.evaluate(()=>[window.requests,window.taps]),[1,1]);
 await page.keyboard.press('Escape');await click('Mute sounds');await gear.click();
 assert.equal(await page.evaluate(()=>window.taps),1);
 await page.keyboard.press('Escape');await sleep(400);
 console.log('Denied sensor, tap audio and mute checks passed');
 await page.goto(origin+'/');
 const pos=()=>page.locator('.invitation figure').evaluate(e=>getComputedStyle(e).translate);
 const initial=await pos();await page.mouse.wheel(0,380);await sleep(800);assert.notEqual(await pos(),initial);
 await page.evaluate(()=>window.scrollTo(0,0));await sleep(650);
 await click('Sign In');await page.locator('.route-curtain').waitFor({state:'attached',timeout:1800});
 await page.locator('.route-curtain').waitFor({state:'detached'});
 await page.waitForURL('**/login');
 console.log('Scroll depth and route curtain passed');
 assert.deepEqual(errors,[]);
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
