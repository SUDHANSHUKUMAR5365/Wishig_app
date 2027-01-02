const {launch,setup,origin,output,sleep,assert}=require('./guide-capture.cjs');
(async()=>{
 const android=process.argv.includes('--android');
 const b=android?await require('playwright').chromium.connectOverCDP('http://127.0.0.1:9323'):await launch();
 try{
 const {page,errors}=await setup(b,{android,width:390,height:844});
 await page.bringToFront();await page.goto(origin+'/keepsake');
 const input=page.locator('input[type=file]');await input.waitFor({state:'attached'});
 if(android){
   const s=await page.context().newCDPSession(page);
   const {root}=await s.send('DOM.getDocument');
   const {nodeId}=await s.send('DOM.querySelector',{nodeId:root.nodeId,selector:'input[type=file]'});
   await s.send('DOM.setFileInputFiles',{nodeId,files:['/sdcard/Download/Celebration-Mira.zip']});
 }else{
   await input.setInputFiles({name:'bad.zip',mimeType:'application/zip',buffer:Buffer.from('invalid')});
   await page.getByRole('alert').waitFor();
   await input.setInputFiles(output+'/archives/polaroid.zip');
 }
 await sleep(2000);console.log((await page.locator('body').innerText()).slice(0,200));
 await page.locator('.object-hit').click({timeout:18000});
 await page.getByText('Open your message').waitFor({timeout:20000});
 await sleep(600);await page.screenshot({path:'docs/reviews/phase-one/'+(android?'android':'desktop')+'-replay.jpg'});
 assert.deepEqual(errors,[]);console.log('Local reader reached message');
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
