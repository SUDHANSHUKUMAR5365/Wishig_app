// Run from the repository root with Playwright available via NODE_PATH.
// All browser traffic is intercepted. Only generated data and local build files are used.
const { chromium } = require('playwright');
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const origin = 'http://localhost:3456', root = path.resolve('frontend/build');
const out = process.argv[2] || 'output/celebration-smoke';
const fallback = process.argv.includes('--no-webgl');
const wait = ms => new Promise(resolve => setTimeout(resolve,ms));
const user = { name:'Test', premium_active:true, role:'user' };
const event = { id:'demo', person_name:'Mira', event_date:new Date().toISOString(),
  created_at:new Date().toISOString(), memory_theme:'polaroid', occasion_type:'birthday', photos:[{url:'/landing/cake-preview.jpg',width:390,height:860}],
  special_note:'A letter for Mira', games_config:{balloon_pop:{enabled:true,settings:{target_score:1}}} };
fs.mkdirSync(out,{recursive:true});

(async () => {
  const browser = await chromium.launch({channel:'chrome',args:['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream',fallback?'--disable-webgl':'--enable-unsafe-swiftshader']});
  try {
    const page = await browser.newPage({viewport:{width:320,height:620},serviceWorkers:'block'});
    page.setDefaultTimeout(15000);
    const errors = [];
    page.on('pageerror',error => {errors.push(error.message);console.error(error.message);});
    let uploads = 0, saved, slow = false;
    await page.route('**/*',async route => {
      const request = route.request(), url = new URL(request.url()), q = url.pathname;
      if(q.includes('/api/') || url.hostname==='api.cloudinary.com'){
        const respond = (json,status=200) => route.fulfill({status,json,headers:{'Access-Control-Allow-Origin':'*'}});
        if(request.method()==='OPTIONS')return respond({});
        if(q.endsWith('/auth/me'))return respond(user);
        if(q.endsWith('/login') || q.endsWith('/register'))return respond({user,token:'fixture'});
        if(q.endsWith('/expired/entrance'))return respond({},410);
        if(q.endsWith('/entrance'))return respond({locked:true,memory_theme:'polaroid'});
        if(q.endsWith('/open'))return request.postDataJSON().pin==='0123'?respond({event}):respond({},403);
        if(q.endsWith('/events')){
          if(request.method()==='GET')return respond([event]);
          saved=request.postDataJSON();
          return respond(event);
        }
        if(q.endsWith('/signature'))return respond({cloud_name:'demo'});
        if(q.endsWith('/upload')){
          const id=++uploads;
          if(id===1)return respond({},503);
          if(id===2)return respond({},400);
          await wait(200);
          return respond({secure_url:origin+'/landing/cake-preview.jpg?'+id,width:390,height:860});
        }
        if(q.endsWith('/publication-window'))return respond({quote:'fixture',expires_at:event.created_at});
        return respond(q.endsWith('/notifications')?[]:{});
      }
      if(url.origin!==origin)return route.abort();
      if(slow && /\.gz$|\.js$/.test(q))await wait(250);
      const file=path.resolve(root,'.'+q);
      return route.fulfill({path:file.startsWith(root+path.sep)&&fs.existsSync(file)&&fs.statSync(file).isFile()?file:root+'/index.html'});
    });
    await page.addInitScript(()=>{
      window.framesQA=[];
      const draw=WebGL2RenderingContext.prototype.drawElements;
      WebGL2RenderingContext.prototype.drawElements=function(...args){
        if(this.canvas.closest('.cake-set,.cake-preview'))window.drawn=true;
        return draw.apply(this,args);
      };
      function frame(t){
        const scene=document.querySelector('.cake-set,.cake-preview');
        if(scene)framesQA.push([Math.round(t),!!scene.querySelector('.pastry-proof'),!!window.drawn,scene.clientHeight]);
        requestAnimationFrame(frame);
      }
      requestAnimationFrame(frame);
    });
    const shot = name => page.screenshot({path:path.join(out,name+'.jpg'),quality:78});
    const click = label => page.getByRole('button',{name:label,exact:true}).first().click();
    const cdp=await page.context().newCDPSession(page);
    for(const mode of fallback?['fallback']:['cold','repeat','slow']){
      slow=mode==='slow';
      await cdp.send('Emulation.setCPUThrottlingRate',{rate:slow?3:1});
      await page.goto(origin+'/celebrate/demo');
      await page.locator('.object-hit').click();
      await page.locator('#entrance-pin').fill('0123');
      await click('Unlock celebration');
      await shot(mode+'-entrance');
      await click('Make a wish');
      await page.locator('.cake-set').waitFor();
      await shot(mode+'-first');
      await page.getByText('Blow out candles',{exact:true}).waitFor();
      await wait(600);
      await shot(mode+'-ready');
      if(mode==='repeat'){
        await page.setViewportSize({width:844,height:390});
        await wait(300);
        await shot('landscape');
        await page.setViewportSize({width:320,height:620});
      }
      const frames = await page.evaluate(()=>framesQA);
      fs.writeFileSync(path.join(out,mode+'.json'),JSON.stringify(frames));
      assert.equal(frames.some(f=>f[1]),fallback);
      assert.equal(frames.some(f=>f[2]),!fallback);
      console.log(mode,frames.length,'frames, heights',Array.from(new Set(frames.map(f=>f[3]))));
      await click('Blow out candles');
      await click('Cut the cake');
      await page.getByText('Continue celebration',{exact:true}).waitFor();
      if(mode==='slow'){
        await page.emulateMedia({reducedMotion:'reduce'});
        await click('Continue celebration');
        await page.getByLabel('Pop balloon 1',{exact:true}).click();
        await page.getByLabel('Birthday wish input').fill('A quiet morning');
        const response = page.waitForRequest(r=>r.url().endsWith('/responses'));
        await page.getByRole('button',{name:/Make My Wish/}).click();
        assert.equal((await response).postDataJSON().wish,'A quiet morning');
        await click('Open album for Mira');
        await click('Finish album');
        await page.getByText('A letter for Mira').waitFor();
        await click('Continue');
        await page.getByText('Replay Celebration').waitFor();
        await page.emulateMedia({reducedMotion:'no-preference'});
      }
    }
    if(!fallback){
      slow=false;
      await cdp.send('Emulation.setCPUThrottlingRate',{rate:1});
      await page.goto(origin+'/celebrate/expired');
      await page.getByText(/no longer available online/).waitFor();
      for(const register of [true,false]){
        await page.goto(origin+'/login'+(register?'?mode=register':''));
        if(register)await page.getByLabel('Full name').fill('Fixture');
        await page.getByLabel('Email',{exact:true}).fill('test@gmail.com');
        await page.getByLabel('Password',{exact:true}).fill('fixture-password');
        await page.locator('form button[type=submit]').click();
        await page.getByTestId('qr-event-demo').waitFor();
        if(register)await page.evaluate(()=>localStorage.clear());
      }
      await wait(4000);
      const widths = [320,360,375,390,412,430,768,1024,1440,1920];
      async function checkWidths() {
        for(const width of widths){
          await page.setViewportSize({width,height:620});
          await page.evaluate(()=>new Promise(requestAnimationFrame));
          assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,'overflow at '+width);
        }
        await page.setViewportSize({width:320,height:620});
      }
      await checkWidths();
      await shot('dashboard');
      await page.getByTestId('qr-event-demo').click();
      await page.locator('#qr-code').waitFor();
      await wait(300);
      await shot('qr');
      const pendingDownload=page.waitForEvent('download');
      await page.getByTestId('download-qr-btn').click();
      const download=await pendingDownload;
      assert.equal(await download.failure(),null);
      assert.match(download.suggestedFilename(),/\.png$/);
      await page.goto(origin+'/create');
      await page.getByTestId('person-name-input').fill('Mira');
      await click('Photos');
      await page.getByTestId('photo-upload-input').setInputFiles(Array(3).fill(path.join(root,'landing/cake-preview.jpg')));
      await click('Retry photo 2');
      await page.getByText('Uploading photos',{exact:true}).waitFor({state:'hidden'});
      assert.equal(uploads,5);
      await click('Move photo 1 later');
      await click('Remove photo 3');
      const order=await page.locator('img[alt^="Photo "]').evaluateAll(images=>images.map(img=>img.src));
      await checkWidths();
      await click('Message');
      await page.getByTestId('special-note-input').fill('Happy birthday!');
      await click('Record');
      await page.getByText('Recording',{exact:true}).waitFor();
      await wait(650);
      await click('Stop recording');
      await page.waitForFunction(()=>document.querySelector('audio[aria-label="Voice letter preview"]')?.readyState>=1);
      await click('Attach voice letter');
      await page.getByText('Voice message uploaded!',{exact:true}).waitFor();
      await click('Memory Theme');
      await page.locator('button[aria-pressed]').first().click();
      await click('Colors');
      await page.getByRole('tab',{name:'3D cake'}).click();
      await page.waitForFunction(()=>window.drawn);
      assert.equal(await page.evaluate(()=>framesQA.some(f=>f[1])),false);
      await shot('editor');
      await click('Typography');
      await page.getByTestId('create-event-btn').click();
      await page.getByText('Share this QR code or link').waitFor();
      assert.deepEqual(saved.photos.map(p=>p.url),order);
      assert.equal(saved.photos.length,2);
      assert.equal(saved.person_name,'Mira');
      assert.ok(saved.voice_message_url);
      assert.equal(saved.special_note,'Happy birthday!');
      console.log('Mock authentication, QR, creation, interruption, retry, reorder, removal and editor passed');
    }
    assert.deepEqual(errors,[]);
  } finally {await browser.close();}
})();
