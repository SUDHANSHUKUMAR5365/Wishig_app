const {launch,setup,origin,demo,sleep,camera,assert}=require('./guide-capture.cjs');
(async()=>{
 const b=await launch();
 try{
   const {page,errors,click}=await setup(b,{motion:true,width:390,height:844,theme:'gift'});
   await page.goto(origin+'/celebrate/'+demo.id);
   await page.locator('.object-hit').waitFor();
   const finish=await camera(page,'phase2');
   await page.reload();
   await page.locator('.object-hit').waitFor();await sleep(1500);
   await page.mouse.move(64,256,{steps:18});await sleep(650);
   await page.mouse.move(334,600,{steps:35});await sleep(1100);
   await page.locator('.object-hit').click();
   await page.getByText('Open your message').waitFor();await sleep(1550);
   await click('Open your message');await sleep(2800);
   await page.goto(origin+'/');await sleep(1700);
   await page.getByRole('button',{name:'Sign In',exact:true}).click();
   await page.waitForURL('**/login');await sleep(1700);await finish(-1);
   assert.deepEqual(errors,[]);console.log('Recorded');
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
