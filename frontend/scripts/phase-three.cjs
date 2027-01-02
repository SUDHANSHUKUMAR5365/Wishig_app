const {launch,setup,origin,demo,sleep,camera,fs,assert}=require('./guide-capture.cjs');
const dir='docs/reviews/phase-three',stage=process.argv[2]||'after';
fs.mkdirSync(dir,{recursive:true});
async function run(browser,width){
 const record=stage==='after'&&width===390,theme='polaroid';
 const {page,context,click,errors}=await setup(browser,{width,height:width===390?844:920,motion:true,scale:1,theme});
 page.setDefaultTimeout(25000);const el=s=>page.locator(s).first();
 const finish=record?await camera(page,'phase3'):async()=>{};
 const snap=async name=>{
   if(!['01-entrance','02-name','03-welcome','05-cake','celebration','album','13-letter','15-end'].includes(name))return;
   await sleep(name==='celebration'?10:950);
   await page.screenshot({path:dir+'/'+stage+'-'+width+'-'+name+'.jpg',quality:92});
   console.log(width,name);
 };
 try{
 await page.goto(origin+'/celebrate/'+demo.id);
 await el('.object-hit').waitFor();await snap('01-entrance');await el('.object-hit').click();
 await page.getByText('Open your message').waitFor();await snap('02-name');await click('Open your message');
 await snap('03-welcome');await click('Listen to your letter');
 await el('audio[aria-label="Voice letter"]').evaluate(e=>e.play());
 await click('Continue to cake');
 await page.getByText(/Blow out candles/).first().waitFor({timeout:30000});await el('.cake-set[data-ready=true]').waitFor({timeout:30000});await sleep(record?1800:500);
 await snap('05-cake');console.log(theme,'fallback',await el('.pastry-proof').count());
 const start=Date.now();
 await click(/Blow out candles/);await page.locator('[data-phase=ready]').waitFor();
 if(stage==='after'){
   assert.ok(Date.now()-start>=950);
   assert.equal(await page.locator('.cake-ceremony h1').innerText(),'Mira');
   assert.ok(await page.locator('.sky-burst').count()>=2);
   assert.ok(await page.locator('.sky-balloon').count()>=2);
 }
 await sleep(1170);await snap('celebration');await click(/Cut the cake/);
 await click(/Continue celebration/);
 const activate=async l=>{await l.scrollIntoViewIfNeeded();await sleep(350);await l.evaluate(e=>e.click());};
 await activate(page.getByRole('button',{name:/Reveal card/}).first());
 await activate(page.getByLabel('Pop balloon 1',{exact:true}));

 await page.getByLabel('Birthday wish input').fill('More adventures by the sea');await click(/Make My Wish/);
 await el('.book').waitFor();await sleep(550);

 await el('.book').click();await el('.album-show').waitFor();


 await click('View slideshow');await el('.photo-theatre img').evaluate(e=>e.decode());await snap('album');assert.ok(await el('.photo-theatre figcaption').innerText());await click('Next photo');await sleep(850);await click('Previous photo');await click('Play slides');await click('Pause slides');
 await click('Replay photos');await click('Close slideshow');
 for(let i=0;i<26;i++){

 const next=el('.album-tools button:last-child');await next.waitFor();
 await next.scrollIntoViewIfNeeded();
 const done=(await next.innerText()).toLowerCase().includes('finish');await next.click();
 if(done)break;
 }
 await click('Next moment');await click('Continue');
 await el('video').evaluate(e=>e.play());await sleep(record?2400:500);await click('Continue');
 await sleep(record?1250:0);await snap('13-letter');await click('Open your surprise');await click('Keep this moment');
 await page.getByText('Replay Celebration').waitFor();await snap('15-end');

 await click('Send a thank-you');await page.locator('.gift-response textarea').fill('Thank you, Alex!');
 const response=page.waitForRequest(r=>r.url().endsWith('/responses')&&r.method()==='POST');
 await click('Send note');assert.equal((await response).postDataJSON().thank_you,'Thank you, Alex!');
 await page.getByText(/Your thank-you was sent/).waitFor();
 await click('Download Celebration');await page.keyboard.press('Escape');
 await click('Replay Celebration');await el('.object-hit').waitFor();
 assert.deepEqual(errors,[]);console.log(width,'PASS');
 }finally{await finish(-1);await context.close();}
}
(async()=>{const b=await launch();try{await Promise.all((process.env.WIDTH?[+process.env.WIDTH]:[390,1440]).map(w=>run(b,w)));}finally{await b.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
