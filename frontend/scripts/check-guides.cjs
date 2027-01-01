const {launch,setup,output,origin,assert,fs,sleep}=require('./guide-capture.cjs');
(async()=>{
 const browser=await launch(),{page,click,errors,shot}=await setup(browser,{signed:true});
 try{
 await page.goto(origin+'/how-to-create');
 await page.locator('.guide-screen').waitFor();
 const results=[];
 for(const width of [320,360,375,390,412,430,768,1024,1440,1920]){
  await page.setViewportSize({width,height:844});await sleep(120);
  const row=await page.evaluate(()=>{
   const find=s=>document.querySelector(s),rect=e=>e.getBoundingClientRect(),radius=s=>parseFloat(getComputedStyle(find(s)).borderTopLeftRadius);
   const btn=find('.guide-tabs button'),range=new Range();range.selectNodeContents(btn);
   const r=rect(btn),text=range.getBoundingClientRect(),p=rect(find('.guide-screen')),b=rect(find('.guide-screen button'));
   return {width:innerWidth,overflow:document.documentElement.scrollWidth-innerWidth,tabHeight:r.height,dx:(r.left+r.right-text.left-text.right)/2,dy:(r.top+r.bottom-text.top-text.bottom)/2,playX:(p.left+p.right-b.left-b.right)/2,playY:(p.top+p.bottom-b.top-b.bottom)/2,tabRadiusGap:radius('.guide-tabs')-radius('.guide-tabs button'),playerRadiusGap:radius('.guide-screen')-radius('video')};
  });
  results.push(row);console.log(width,row.overflow,row.tabHeight,row.dx,row.dy,row.playX,row.playY);
  if([320,390,768,1440].includes(width))await shot('alignment/'+width);
 }
 fs.writeFileSync(output+'/alignment.json',JSON.stringify(results,null,2));
 await page.addScriptTag({path:require.resolve('axe-core/axe.min.js')});
 for(const tab of ['WHAT','HOW']){
  await click(tab);await sleep(400);
  const issues=await page.evaluate(async()=> (await window.axe.run(document.querySelector('main'))).violations.map(v=>[v.id,v.nodes.map(n=>n.target)]));
  console.log(tab,JSON.stringify(issues));
  await click('Play video');
  await page.waitForFunction(()=>document.querySelector('video').currentTime>.5);
  await page.locator('ol button').last().click();
  await page.waitForFunction(t=>document.querySelector('video').currentTime>t,tab==='WHAT'?68:144);
  console.log(await page.locator('video').evaluate(v=>[v.duration,v.videoWidth,v.videoHeight,v.textTracks[0]?.cues?.length]));
  await shot('alignment/'+tab);
 }
 assert.deepEqual(errors,[]);
 }catch(e){await shot('guide-failure');throw e;}finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
