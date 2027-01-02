const {launch,setup,camera,sleep,demo,output,origin,media,assert}=require('./guide-capture.cjs');
(async()=>{
 const browser=await launch();
 const {page,click,shot,errors,context}=await setup(browser,{signed:true,motion:true,theme:process.env.CHECK_CREATOR?'gift':'polaroid',...(process.env.CHECK_CREATOR?{width:Number(process.env.CHECK_CREATOR),height:844}:{})});
 const mark=process.env.CHECK_CREATOR?async i=>console.log('Step',i):await camera(page,'how');
 const id=t=>page.getByTestId(t),label=t=>page.getByLabel(t,{exact:true}).first(),loc=s=>page.locator(s).first();
 const step=async(i,t)=>{await mark(i);await click(t);await sleep(540);};
 try{
 await context.grantPermissions(['clipboard-write','clipboard-read'],{origin});
 await page.goto(origin+'/dashboard');await sleep(1300);await id('create-new-btn').click();
 await mark(1);await id('person-name-input').pressSequentially('Mira',{delay:140});await id('occasion-birthday').click();
 await step(2,'Date & Time');await page.getByRole('combobox').first().click();await page.getByRole('option',{name:'14',exact:true}).click();
 await step(3,'Photos');await id('photo-upload-input').setInputFiles([0,1,2].map(i=>media+'/view'+i+'.jpg'));
 await label('Caption for photo 3').waitFor();await sleep(850);
 await mark(4);await click('Move photo 1 later');await label('Caption for photo 1').fill('The long way home');await sleep(550);
 if(await label('Use full photo').count())await label('Use full photo').click();
 await step(5,'Video');await id('video-upload-input').setInputFiles(media+'/coast.mp4');await sleep(1100);
 await step(6,'Message');await click('Record');await sleep(1700);await click('Stop recording');
 await label('Voice letter preview').evaluate(e=>e.play());await sleep(650);await click('Attach voice letter');
 await mark(7);await loc('.story-field textarea').fill(demo.welcome_message);await loc('.story-history summary').click();await click('+ Add moment');
 for(const [i,v] of ['2024','Our first train','Two seats and a map'].entries())await page.locator('.story-history input').nth(i).fill(v);
 await id('special-note-input').fill(demo.special_note);await sleep(620);await id('easter-egg-input').fill(demo.easter_egg_message);
 await mark(8);await page.getByText('Allow recipients to download').locator('..').locator('div').first().click();
 await page.getByText(/I can redistribute/).click();await page.getByText(/Include my uploaded audio/).click();await page.getByPlaceholder('4-digit PIN').fill('4826');await sleep(950);
 await step(9,'Scratch Cards');await page.getByPlaceholder('A moment I remember...').first().fill('Our first holiday');await page.getByPlaceholder('What made it special?').first().fill('We saw the sea from the train.');
 await step(10,'Music');await id('song-upload-input').setInputFiles(media+'/tone.wav');await sleep(1000);
 await step(11,'Memory Theme');await page.locator('button[aria-pressed]').filter({hasText:/Polaroid/i}).first().click();await loc('select:has(option[value=relaxed])').selectOption('cinematic');
 await step(12,'Colors');await loc('.studio-cake-details summary').click();await loc('.studio-cake-fields select').selectOption({index:1});await loc('.studio-cake-fields input[type=number]').fill('5');await page.locator('.studio-cake-fields select').nth(1).selectOption('stars');await sleep(650);
 await mark(13);for(const name of ['3D cake','Opening','Photos']){await page.getByRole('tab',{name,exact:true}).click();await sleep(name==='3D cake'?2300:720);}
 await step(14,'Games');if(!await label('Disable game').count())await label('Enable game').click();await sleep(600);await page.mouse.wheel(0,340);await sleep(600);
 await step(15,'Typography');if(await loc('select').count())await loc('select').selectOption({index:1});await sleep(620);
 await mark(16);await id('create-event-btn').scrollIntoViewIfNeeded();await sleep(800);await id('create-event-btn').click();await page.getByText('Copy Link').waitFor();
 await mark(17);await click('Copy Link');await sleep(500);await click('Go to Dashboard');await id('qr-event-'+demo.id).click();await sleep(650);await id('download-qr-btn').click();
 await mark(18);await page.getByRole('dialog').getByText('Download Celebration').click();await sleep(800);
 const file=page.waitForEvent('download',{timeout:12000});await click('Download ZIP');await (await file).saveAs(output+(process.env.CHECK_CREATOR?'/creator-'+process.env.CHECK_CREATOR+'.zip':'/Owner.zip'));await sleep(950);assert.deepEqual(errors,[]);
 }catch(e){console.log((await page.locator('body').innerText()).slice(-550));await shot('creator-failure');throw e;}
 finally{await mark(-1);await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
