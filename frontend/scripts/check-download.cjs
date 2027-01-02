const {launch,setup,origin,demo,output,fs,assert,sleep}=require('./guide-capture.cjs');
(async()=>{
 const browser=await launch(),{page,click,errors,shot}=await setup(browser,{signed:true,theme:'gift'});
 try{
 await page.goto(origin+'/dashboard');await page.getByTestId('qr-event-'+demo.id).click();
 await page.getByRole('dialog').getByText('Download Celebration').click();
 const bytes=fs.readFileSync(output+'/owner-archives/gift.zip');
 let downloads=0;page.on('download',()=>downloads++);
 let i=0;
 await page.route('**/events/*/download',async route=>{
  const body=bytes,headers={'Content-Type':'application/zip','Access-Control-Allow-Origin':'*','Access-Control-Expose-Headers':'X-Archive-SHA256'};
  if(route.request().method()==='OPTIONS')return route.fallback();
  switch(i++){
   case 0:return route.fulfill({headers,status:403,json:{detail:'Download denied'}});
   case 1:return route.fulfill({headers:{...headers,'Content-Type':'text/html'},body:'<html>fallback</html>'});
   case 2:return route.fulfill({headers,body:body.subarray(0,-250)});
   case 3:return route.fulfill({headers:{...headers,'X-Archive-SHA256':'0'.repeat(64)},body});
   case 4:await sleep(1600);break;
  }
  return route.fulfill({headers,body});
 });
 await click('Download ZIP');
 for(let i=0;i<4;i++){
  await page.getByRole('button',{name:'Retry'}).waitFor();
  console.log(i,await page.locator('.keepsake-sheet [role=status]').innerText());
  await shot('download/error'+i);
  assert.equal(downloads,0);await click('Retry');
 }
 await click('Cancel');await page.getByText('Cancelled.').waitFor();await sleep(1650);assert.equal(downloads,0);
 const download=page.waitForEvent('download');await click('Retry');await (await download).saveAs(output+'/gift-owner.zip');
 assert.equal(downloads,1);assert.deepEqual(errors,[]);console.log('Cancel, retry, owner save passed');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
