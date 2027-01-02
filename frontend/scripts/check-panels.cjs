const {launch,setup,demo,origin,assert}=require('./guide-capture.cjs');
const guide=require('../src/pages/guide.json');
async function check(browser,width){
 const {page,click,context,errors}=await setup(browser,{width,height:844,signed:true});
 const echo=(method,defaults)=>r=>r.request().method()===method?r.fulfill({
   headers:{'Access-Control-Allow-Origin':'*'},json:{...defaults,...r.request().postDataJSON()}
 }):r.fallback();
 try{
 await page.route('**/events/'+demo.id,echo('PUT',demo));
 await page.route('**/support/tickets',echo('POST',{id:'test',created_at:new Date().toISOString(),status:'open'}));
 await page.goto(origin+'/dashboard');await page.getByTestId('qr-event-'+demo.id).click();
 await page.getByText('Download permissions').click();
 const boxes=page.getByRole('dialog').getByRole('checkbox');
 assert.equal(await boxes.count(),3);
 for(const box of await boxes.all()){
   await box.click();await page.waitForFunction(el=>!el.checked&&!el.disabled,await box.elementHandle());
   await box.click();await page.waitForFunction(el=>el.checked&&!el.disabled,await box.elementHandle());
 }
 console.log(width,'download permissions');
 await page.goto(origin+'/profile');await page.getByPlaceholder('Your full name').fill('Alex');
 await click('Save Profile');await page.getByText('Profile saved!').waitFor();
 await page.goto(origin+'/support');await click('New Ticket');
 await page.getByPlaceholder('Brief description of your issue').fill('Testing support');
 await page.getByPlaceholder('Describe your issue in detail...').fill('Example private text');
 await click('Submit Ticket');await page.getByText('Testing support').click();
 await page.locator('p').filter({hasText:'Example private text'}).waitFor();
 console.log(width,'profile and tickets');
 await page.goto(origin+'/how-to-create');
 for(const tab of ['what','how']){
   await click(tab.toUpperCase());
   for(const [i,[t]] of guide[tab].entries()){
     await page.locator('.how-page ol button').nth(i).click();
     await page.waitForFunction(t=>{const v=document.querySelector('video');return !v.paused&&Math.abs(v.currentTime-t)<1.5;},t);
   }
   console.log(width,tab,guide[tab].length);
 }
 await page.locator('.how-page a[href="/settings"]').click();
 await page.getByText('Edit profile',{exact:true}).waitFor();
 await click('Delete account');await click('Continue');
 const confirm=page.getByRole('dialog').getByRole('button',{name:'Delete Account',exact:true});
 assert.ok(await confirm.isDisabled());
 await page.getByLabel('Deletion confirmation').fill('Delete Account');
 assert.ok(await confirm.isEnabled());await click('Cancel');
 await click('Log out');await page.getByRole('dialog').getByRole('button',{name:'Log out'}).click();
 await page.waitForURL('**/login');
 console.log(width,'account confirmation and logout');
 assert.deepEqual(errors,[]);
 }finally{await context.close();}
}
(async()=>{const b=await launch();try{await Promise.all([390,1440].map(w=>check(b,w)));}finally{await b.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
