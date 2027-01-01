const {launch,setup,origin,output,fs,sleep,demo,assert}=require('./guide-capture.cjs');
(async()=>{
 const browser=await launch(),results=[];
 try{
 for(const path of ['/','/dashboard','/settings','/create','/dashboard#qr']){
  const {page,context,errors,shot}=await setup(browser,{signed:path!=='/'});
  await page.goto(origin+path);await sleep(950);
  if(path.includes('#'))await page.getByTestId('qr-event-'+demo.id).click();
  for(const width of [320,360,375,390,412,430,768,1024,1440,1920]){
   await page.setViewportSize({width,height:844});await sleep(150);
   const row=await page.evaluate(()=>{
    const controls=[...document.querySelectorAll('a,button,select,input,textarea,[role=button]')].filter(e=>e.getBoundingClientRect().width);
    const inspected=[],small=[];
    for(const el of controls){
     const r=el.getBoundingClientRect(),style=getComputedStyle(el);
     const name=(el.getAttribute('aria-label')||el.innerText||el.getAttribute('data-testid')||el.tagName).trim().slice(0,48);
     if(r.height<40||r.width<40)small.push(name);
     if(!el.matches('button,a')||!style.display.includes('flex')||style.justifyContent!=='center'||style.alignItems!=='center')continue;
     const nodes=Array.from(el.childNodes).filter(n=>n.nodeType===3?n.textContent.trim():n.nodeType===1&&getComputedStyle(n).position!=='absolute');
     const rects=nodes.map(n=>{const range=document.createRange();range.selectNode(n);return n.nodeType===3?range.getBoundingClientRect():n.getBoundingClientRect();}).filter(b=>b.width);
     if(!rects.length)continue;
     const lo=key=>Math.min(...rects.map(b=>b[key])),hi=key=>Math.max(...rects.map(b=>b[key]));
     inspected.push({name,x:(r.left+r.right-lo('left')-hi('right'))/2,y:(r.top+r.bottom-lo('top')-hi('bottom'))/2});
    }
    return {width:innerWidth,overflow:document.documentElement.scrollWidth-innerWidth,count:controls.length,small,inspected};
   });
   results.push({path,...row});if(width===320||width===1440)await shot('layout/'+(path.slice(1)||'landing')+'-'+width);
  }
  assert.deepEqual(errors,[]);await context.close();
 }
 fs.writeFileSync(output+'/controls.json',JSON.stringify(results,null,2));
 const inspected=results.flatMap(r=>r.inspected);
 console.log(results.length,'screens',inspected.length,'centred flex controls',results.filter(r=>r.overflow).map(r=>[r.path,r.width,r.overflow]));
 console.log('Offsets > 2px',Array.from(new Set(inspected.filter(i=>Math.max(Math.abs(i.x),Math.abs(i.y))>2).map(i=>i.name))));
 console.log('Under 40',Array.from(new Set(results.flatMap(r=>r.small))));
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
