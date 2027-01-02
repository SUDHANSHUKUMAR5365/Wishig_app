// Each role uses local fixtures. Never follow external links or contact live services.
const {launch,setup,origin,fs,demo,sleep}=require('./guide-capture.cjs');
const folder='docs/reviews/phase-one';
fs.mkdirSync(folder,{recursive:true});
const inventory='button,a[href],summary,input[type=checkbox],input[type=radio],[role=button],[role=tab],[role=switch],[role=combobox],select';
async function audit(b,width,role){
 const {page,context,errors}=await setup(b,{width,height:width===390?844:920,signed:role!=='guest',admin:role==='admin',free:role==='free'});
 page.setDefaultTimeout(2000);
 page.on('dialog',d=>d.dismiss());
 await page.addInitScript(()=>{window.open=url=>{window.lastExternal=url;return null;};});
 const base=['/','/login','/settings','/how-to-create','/missing','/keepsake','/celebrate/'+demo.id];
 const privatePaths=['/dashboard','/profile','/support','/premium','/create'];
 const paths=role==='free'?['/premium']:role==='guest'?base:role==='admin'?['/admin','/settings']:[...privatePaths,...base];
 const results=[];
 const find=()=>page.locator(inventory);
 async function scan(){
  return find().evaluateAll(nodes=>nodes.map((e,index)=>{
    const r=e.getBoundingClientRect();
    if(!r.width||!r.height||getComputedStyle(e).visibility==='hidden')return null;
    const name=e.getAttribute('aria-label')||e.innerText?.trim()||e.textContent?.trim()||e.title||e.dataset.testid||e.closest('label')?.innerText||e.getAttribute('href')||e.querySelector('svg')?.getAttribute('class')||e.tagName;
    return {index,name:name.replace(/\s+/g,' ').slice(0,70),disabled:!!e.disabled,tag:e.tagName};
  }).filter(Boolean));
 }
 for(const path of paths){
  async function reset(){
   await page.goto(origin+path);await page.waitForTimeout(550);
   await page.locator('button,a,summary').first().waitFor({state:'attached',timeout:6000}).catch(()=>{});
   await sleep(170);
  }
  await reset();
  const controls=await scan();
  console.log(width,role,path,controls.length);
  for(const ctrl of controls){
   const row={width,role,path,name:ctrl.name,result:'',cause:'',fix:''};results.push(row);
   if(ctrl.disabled){row.result='Disabled';row.cause='Initial state';continue;}

   try{
    if(ctrl.name==='Settings'&&ctrl.tag==='BUTTON'){
      await page.getByTestId('global-settings').click();await page.getByRole('dialog').waitFor();
      await page.keyboard.press('Escape');await sleep(300);row.result='Panel opened';continue;
    }
    let current=await scan();
    if(!current.some(x=>x.index===ctrl.index&&x.name===ctrl.name)){
     await reset();current=await scan();
    }
    let c=current.find(x=>x.index===ctrl.index&&x.name===ctrl.name)||current.find(x=>x.name===ctrl.name);
    if(!c&&path==='/how-to-create'){
      await page.getByRole('button',{name:'WHAT',exact:true}).click();await sleep(120);
      current=await scan();c=current.find(x=>x.name===ctrl.name);
    }
    if(!c)throw Error('Control changed during page load');
    const node=find().nth(c.index);
    const parent=node.locator('xpath=ancestor::details[1]');
    if(ctrl.tag!=='SUMMARY'&&await parent.count()&&!await parent.evaluate(e=>e.open))await parent.locator('summary').first().click();
    const before=page.url(),count=errors.length;
    if(c.tag==='SELECT')await node.selectOption({index:1});
    else await node.click({timeout:2200});
    await sleep(110);
    if(errors.length>count)throw Error(errors.at(-1));
    row.result='Clicked';
    if(ctrl.name==='Extend'){await reset();}
    else if(page.url()!==before){row.result='Opened '+new URL(page.url()).pathname;await reset();}
    else if(await page.locator('[role=dialog]:visible,[role=listbox]:visible,[role=menu]:visible').count()){
      row.result='Opened overlay';await page.keyboard.press('Escape');await sleep(250);
    }

   }catch(e){
    row.result='Review';row.cause=e.message.replace(/\x1b\[[0-9;]*m/g,'').slice(0,230);
    console.log(ctrl.name,row.cause.slice(0,60));await reset();
   }
  }
  fs.writeFileSync(folder+'/'+role+'-'+width+'.json',JSON.stringify(results,null,2));
 }
 console.log('finished',width,role,results.length,errors);await context.close();
}
(async()=>{const b=await launch();try{for(const role of (process.env.AUDIT_ROLE?[process.env.AUDIT_ROLE]:['admin','free','guest','user']))await Promise.all([390,1440].map(w=>audit(b,w,role)));}finally{await b.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
