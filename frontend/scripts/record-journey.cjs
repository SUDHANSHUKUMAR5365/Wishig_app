const {launch,setup,camera,sleep,demo,output,origin,openLocal,assert,fs}=require('./guide-capture.cjs');
const record=process.argv.includes('--record');
async function journey(browser,theme,offline){
 const owner=theme.startsWith("owner-"),folder=theme;
 theme=theme.replace(/^owner-/,"");
 const {page,context,errors,click,shot}=await setup(browser,{theme,offline,motion:record,signed:record||owner});
 let server;
 // Large archives exceed the CDP response limit when encoded as base64.
 if(!offline&&theme==='polaroid'&&process.env.DOWNLOADS){
   const filename=output+(owner?'/owner-archives/':'/archives/')+theme+'.zip';
   server=require('http').createServer((req,res)=>{
     res.setHeader('Access-Control-Allow-Origin',origin);
     res.setHeader('Access-Control-Allow-Headers','Authorization, Content-Type');
     if(req.method==='OPTIONS')return res.end();
     res.writeHead(200,{'Content-Type':'application/zip','Content-Length':fs.statSync(filename).size});
     fs.createReadStream(filename).pipe(res);
   });
   await new Promise(r=>server.listen(3456,'localhost',r));
   const url=origin+'/download';
   await page.route(url,r=>r.continue());
   await page.addInitScript(endpoint=>{
     const fetch=window.fetch;
     window.fetch=(url,options)=>String(url).endsWith('/download')?fetch(endpoint,{...options,headers:{}}):fetch(url,options);
   },url);
 }
 const mark=record?await camera(page,'what'):async()=>{};
 const snap=name=>process.env.MATRIX?sleep(25):theme==='polaroid'?shot((offline?'offline/':record?'story/':'online/')+name):sleep(100);
 const el=s=>page.locator(s).first();
 try{
 if(owner&&!offline){
   await page.goto(origin+'/dashboard');await page.getByTestId('qr-event-'+demo.id).click();
   await page.getByRole('dialog').getByText('Download Celebration').click();
   await checkFile();console.log(folder,'download PASS');return;
 }
 async function checkFile(){
   const [saved]=await Promise.all([page.waitForEvent('download',{timeout:60000}),click('Download ZIP')]);
   const expected=output+((owner||record)&&fs.existsSync(output+'/owner-archives/'+theme+'.zip')?'/owner-archives/':'/archives/')+theme+'.zip';
   assert.ok(fs.readFileSync(await saved.path()).equals(fs.readFileSync(expected)));
   if(!process.env.DOWNLOADS)await saved.saveAs(output+'/Browser.zip');
 }
 if(record){
  await page.goto(origin+'/dashboard');
  await page.getByTestId('qr-event-'+demo.id).click();await sleep(1200);
 }
 if(offline)await openLocal(page,process.env.EXTRACTED||folder);else await page.goto(origin+'/celebrate/'+demo.id);
 await el('.object-hit').waitFor();await snap('01-entrance');await el('.object-hit').click();
 await page.getByText('Open your message').waitFor();await snap('02-name');await click('Open your message');
 await snap('03-welcome');await click('Listen to your letter');
 await el('audio[aria-label="Voice letter"]').evaluate(e=>e.play());await snap('04-voice');
 await click('Continue to cake');
 await page.getByText(/Blow out candles/).first().waitFor({timeout:30000});await el('.cake-set[data-ready=true]').waitFor({timeout:30000});await mark(1);await sleep(record?1800:500);
 await snap('05-cake');console.log(theme,'fallback',await el('.pastry-proof').count());
 await click(/Blow out candles/);await click(/Cut the cake/);await snap('06-cut');
 await click(/Continue celebration/);await mark(2);
 const activate=async l=>{await l.scrollIntoViewIfNeeded();await sleep(350);await l.evaluate(e=>e.click());};
 await activate(page.getByRole('button',{name:/Reveal card/}).first());await snap('07-scratch');
 await activate(page.getByLabel('Pop balloon 1',{exact:true}));await snap('08-balloon');
 if(theme==='games')await require('./play-games.cjs')(page,click,shot);
 await page.getByLabel('Birthday wish input').fill('More adventures by the sea');await click(/Make My Wish/);
 await el('.book').waitFor();await mark(3);await sleep(550);
 await snap('09-cover');if(offline&&!owner&&theme!=='games')await shot('covers/'+theme);
 if(offline){
  assert.ok(await page.evaluate(async()=>{await document.fonts.ready;return [...document.fonts].some(f=>f.status==='loaded');}));
  if(theme==='polaroid'&&process.env.MATRIX){
    await page.getByTestId('global-settings').click();
    await click('Play video');await page.waitForFunction(()=>document.querySelector('[role=dialog] video')?.currentTime>.1);
    await page.keyboard.press('Escape');
  }
 }
 await el('.book').click();await el('.album-show').waitFor();
 if(theme==='letters')await click('Open letter 1');
 if(theme==='movie')await el('.ticket-button').click();
 if(record){
 await sleep(850);await click('View slideshow');await sleep(1000);await click('Next photo');await sleep(950);await click('Next photo');await sleep(850);await click('Close slideshow');
 }else{
 await click('View slideshow');await el('.photo-theatre img').evaluate(e=>e.decode());await click('Next photo');await click('Previous photo');await click('Play slides');await click('Pause slides');
 await click('Replay photos');await click('Close slideshow');
 }
 for(let i=0;i<26;i++){
 if(theme==='gift')await el('.parcel').click();
 const next=el('.album-tools button:last-child');await next.waitFor();
 await next.scrollIntoViewIfNeeded();await snap('10-gallery'+i);
 const done=(await next.innerText()).toLowerCase().includes('finish');await next.click();
 if(done)break;
 }
 await mark(4);await click('Next moment');await snap('11-history');await click('Continue');
 await el('video').evaluate(e=>e.play());await sleep(record?2400:500);await snap('12-video');await click('Continue');
 await mark(5);await sleep(record?1250:0);await snap('13-letter');await click('Open your surprise');await snap('14-surprise');await click('Keep this moment');
 await page.getByText('Replay Celebration').waitFor();await mark(6);await snap('15-end');
 if(!offline){
 await click('Download Celebration');await sleep(record?750:50);await checkFile();await snap('16-download');await sleep(record?1050:50);await page.keyboard.press('Escape');
 }
 await click('Replay Celebration');await el('.object-hit').waitFor();
 if(record){await context.unrouteAll();await context.setOffline(true);await openLocal(page,theme);await el('.object-hit').click();await page.getByText('Open your message').waitFor();await sleep(800);}
 assert.deepEqual(errors,[]);console.log(folder,offline?'offline':'online','PASS');
 }catch(e){console.log((await page.locator('body').innerText()).slice(-450));await shot('failure-'+theme);throw e;}
 finally{server?.close();await mark(-1);await context.close();}
}
(async()=>{const browser=await launch();try{
 const themes=process.argv.includes('--all')?fs.readdirSync(output+'/archives').filter(n=>n!=='games.zip').map(n=>n.split('.')[0]):[process.argv[2]&&!process.argv[2].startsWith('--')?process.argv[2]:'polaroid'];
 if(process.env.MATRIX){
   const queue=process.env.THEMES?process.env.THEMES.split(','):themes.flatMap(t=>[t,'owner-'+t]);
   const worker=async()=>{while(queue.length){const t=queue.shift();try{await journey(browser,t,!process.env.DOWNLOADS);}catch(e){console.log(t,'FAILED',e.message.slice(0,300));process.exitCode=1;}}};
   if(process.env.DOWNLOADS)await worker();else await Promise.all([worker(),worker()]);
 }else for(const theme of themes.slice(Number(process.env.FROM||0)))await journey(browser,theme,!(record||process.argv.includes('--online')));
}finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
