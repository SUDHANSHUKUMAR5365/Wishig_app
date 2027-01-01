const {launch,setup,openLocal,assert,sleep}=require('./guide-capture.cjs');
(async()=>{
 const browser=await launch();
 try{for(const count of [0,1,4]){
 const {page,click,shot,context,errors}=await setup(browser,{offline:true,width:320,height:740});
 try{
 await openLocal(page,'edge'+count);await page.locator('.object-hit').click();
 await click('Make a wish');await click(/Skip animation/);await click('Continue celebration');
 await page.getByLabel('Birthday wish input').fill('A summer of sunshine');await click(/Make My Wish/);
 if(count){
 const book=page.locator('.book');await book.waitFor();await sleep(700);await shot('edge/cover'+count);
 const contained=await book.evaluate(b=>{const frame=b.getBoundingClientRect(),text=b.querySelector('strong').getBoundingClientRect();return text.left>=frame.left && text.right<=frame.right && text.top>=frame.top && text.bottom<=frame.bottom;});
 assert.ok(contained);await book.click();
 await click('View slideshow');await click('Play slides');await sleep(450);await click('Pause slides');await click('Close slideshow');
 if(count===1)await click('Open letter 1');else await page.locator('.ticket-button').click();
 for(let n=0;n<count;n++)await page.locator('.album-tools button:last-child').click();
 }
 await click('Continue');await shot('edge/ending'+count);await click('Replay Celebration');await page.locator('.object-hit').waitFor();
 assert.deepEqual(errors,[]);console.log(count,'photos passed');
 }catch(e){console.log((await page.locator('body').innerText()).slice(-300));await shot('edge/failure');throw e;}
 finally{await context.close();}
 }}finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
