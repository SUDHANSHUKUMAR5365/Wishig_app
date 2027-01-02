const {chromium}=require('playwright');
(async()=>{
 const b=await chromium.connectOverCDP('http://127.0.0.1:9323');
 try{
 const s=await b.newBrowserCDPSession();
 await s.send('Browser.setDownloadBehavior',{behavior:'default',eventsEnabled:true});
 s.on('Browser.downloadProgress',e=>{if(e.state!=='inProgress')console.log(e);});
 const p=b.contexts()[0].pages()[0];
 await p.getByText('Save ZIP again').click({timeout:5000});
 await p.waitForTimeout(4500);
 }finally{await b.close();}
})();
