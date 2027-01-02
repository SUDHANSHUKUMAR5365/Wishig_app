const {chromium}=require('playwright');
const {setup,origin,demo,sleep}=require('./guide-capture.cjs');
(async()=>{
 const b=await chromium.connectOverCDP('http://127.0.0.1:9323');
 const {page,click,errors}=await setup(b,{android:true,signed:true,theme:'gift'});
 page.setDefaultTimeout(24000);
 try{
  await page.goto(origin+'/dashboard');await page.getByTestId('global-settings').click();
  await click('Play video');await page.waitForFunction(()=>document.querySelector('video')?.currentTime>.3);
  await page.screenshot({path:'docs/reviews/phase-one/android-guide.jpg'});
  console.log('Android guide playback passed');
  await page.getByRole('button',{name:'Close',exact:true}).click();
  await page.getByTestId('qr-event-'+demo.id).click();
  await page.getByRole('dialog').getByText('Download Celebration').click();
  await click('Download ZIP');await page.getByText('Save ZIP again').waitFor();await sleep(1500);
  console.log('Android ZIP ready',errors);
 }finally{
  console.log((await page.locator('body').innerText()).slice(-340));
  await page.screenshot({path:'docs/reviews/phase-one/android-download.jpg'});
  await b.close();
 }
})().catch(e=>{console.error(e);process.exitCode=1;});
