const {launch,setup,origin,fs,demo,assert,sleep,media}=require('./guide-capture.cjs');
const dir='docs/reviews/phase-one',stage=process.argv[2]||'after';
fs.mkdirSync(dir,{recursive:true});
const paths=['/','/login','/create','/celebrate/'+demo.id,'/dashboard','/admin','/premium','/profile','/how-to-create','/settings','/support','/missing','/keepsake'];
async function check(browser,width,signed){
 const {page,context,errors,click}=await setup(browser,{signed,width,height:width===390?844:920});
 const shot=async name=>{await sleep(380);await page.screenshot({path:dir+'/'+stage+'-'+width+'-'+name+'.jpg',quality:89});};
 try{
 if(!signed){
  await page.goto(origin+'/settings');await sleep(850);await shot('settings');
  console.log(width,'guest settings',new URL(page.url()).pathname);
  await page.goto(origin+'/missing');await sleep(450);await shot('missing');
  await page.goto(origin+'/celebrate/'+demo.id);await page.locator('.object-hit').waitFor();await shot('invitation');
 }
 if(stage==='before')return;
 for(const path of paths){
   await page.goto(origin+path);await sleep(480);
   const btn=page.getByTestId('global-settings');
   await btn.click();await page.getByRole('dialog').getByText('WHAT',{exact:true}).waitFor();
   if(path==='/missing')await page.getByText('Page not found',{exact:true}).waitFor();
   if(path.startsWith('/celebrate/')&&!signed){
     await shot('panel');
     for(const tab of ['WHAT','HOW']){
       await click(tab);await click('Play video');
       await page.waitForFunction(()=>{const v=document.querySelector('[role=dialog] video');return v?.currentTime>.35&&v.textTracks[0]?.cues?.length;});
       console.log(width,tab,'playing with captions');
     }
   }
   await page.keyboard.press('Escape');await btn.waitFor();console.log(width,signed,path,'panel passed');
 }
 if(!signed){
  await page.goto(origin+'/how-to-create');await page.locator('.how-page a[href="/settings"]').click();
  await page.getByRole('heading',{name:'Settings',exact:true}).waitFor();
  assert.equal(await page.getByText('Delete account',{exact:true}).count(),0);
 }
 assert.deepEqual(errors,[]);
 }finally{await context.close();}
}
(async()=>{const browser=await launch();try{for(const width of [390,1440])for(const signed of stage==='before'?[false]:[false,true])await check(browser,width,signed);}finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
