const {launch,setup,camera,origin,demo,assert,sleep}=require('./guide-capture.cjs');
(async()=>{
 const b=await launch();
 try{
 const {page,click,errors}=await setup(b,{width:390,height:844});
 const headers={'Access-Control-Allow-Origin':'*'};
 let attempts=0;
 await page.route('**/entrance',async route=>{
   if(route.request().method()!=='GET')return route.fallback();
   if(attempts++===0)return route.fulfill({status:503,headers,json:{}});
   await sleep(Number(process.env.WAKE_MS||32000));await route.fallback();
 });
 await page.route('**/open',r=>r.request().method()==='OPTIONS'?r.fallback():r.fulfill({headers,json:{event:{...demo,song_url:origin+'/fixtures/tone.wav'},grant:'fixture'}}));
 const url=origin+'/celebrate/'+demo.id;
 await page.goto(url);await click('Retry');
 await page.locator('.object-hit').waitFor({timeout:55000});assert.equal(page.url(),url);
 console.log('Retry and delayed response passed',attempts);
 const mark=await camera(page,'phase1');
 await sleep(950);await page.locator('.object-hit').click();await page.getByText('Open your message').waitFor();
 await page.waitForFunction(()=>!document.querySelector('audio')?.paused && document.querySelector('audio')?.currentTime>0);
 await sleep(1000);
 await page.getByTestId('global-settings').click();
 for(const tab of ['WHAT','HOW']){
   await click(tab);await click('Play video');
   await page.waitForFunction(()=>document.querySelector('[role=dialog] video')?.currentTime>1);
   assert.ok(await page.locator('audio').first().evaluate(e=>e.paused));
   await sleep(1500);
 }
 await page.keyboard.press('Escape');
 await page.waitForFunction(()=>document.querySelector('audio')?.paused===false);
 await sleep(650);await click('Open your message');await sleep(1600);await mark(-1);
 assert.deepEqual(errors,[]);console.log('Guide pause and resume passed');
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
