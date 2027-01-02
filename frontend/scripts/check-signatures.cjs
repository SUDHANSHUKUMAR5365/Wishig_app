const {launch,setup,origin,demo,sleep,assert}=require('./guide-capture.cjs');
(async()=>{
 const b=await launch();
 try{
  const effects=new Set();
  for(const theme of ['diary','cinematic','film','letters','polaroid','movie','universe','museum','gift']){
   const {page,context,errors,click}=await setup(b,{motion:true,width:390,height:844,scale:1,theme});
   try{
    const event={...demo,memory_theme:theme,cake:{...demo.cake,music:true},song_url:origin+'/fixtures/tone.wav'};
    await page.route('**/open',r=>r.request().method()==='OPTIONS'?r.fallback():r.fulfill({headers:{'Access-Control-Allow-Origin':'*'},json:{event,grant:'fixture'}}));
    await page.goto(origin+'/celebrate/'+demo.id);
    await page.locator('.object-hit').click();
    const effect=await page.locator('.opening-light').evaluate(el=>getComputedStyle(el).animationName);
    assert.notEqual(effect,'none');effects.add(effect);
    await page.getByText('Open your message').waitFor();
    await page.waitForFunction(()=>{const a=document.querySelector('audio[loop]');return a&&!a.paused&&a.volume>.65;});
    console.log(theme,effect);
    if(theme==='gift'){
      await click('Open your message');await click('Listen to your letter');await click('Continue to cake');
      await page.locator('.cake-set[data-ready=true]').waitFor({timeout:30000});
      await page.waitForFunction(()=>document.querySelector('audio[loop]').volume<.25);
      await click('Blow out candles');await page.locator('[data-phase=breath]').waitFor();
      await page.locator('[data-phase=ready]').waitFor();
      await page.waitForFunction(()=>document.querySelector('audio[loop]').volume>.8);
      await click('Cut the cake');await click('Replay');
      await page.emulateMedia({reducedMotion:'reduce'});await sleep(300);
      await click('Blow out candles');await page.locator('[data-phase=ready]').waitFor();
      assert.equal(await page.locator('.celebration-sky').count(),0);
      console.log('Music swell, replay, reduced sky passed');
    }
    assert.deepEqual(errors,[]);
   }finally{await context.close();}
  }
  assert.equal(effects.size,9);
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
