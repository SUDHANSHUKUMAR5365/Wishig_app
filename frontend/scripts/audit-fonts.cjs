/*
 * Audit the real fonts rendered by Chromium through DevTools Protocol.
 * Start Chrome with --headless=new --remote-debugging-port=9223 and pass the
 * site URL as the first argument. No Google Fonts network requests are used.
 */
const fs = require('fs');
const path = require('path');
const http = require('http');
const https = require('https');
const {spawnSync} = require('child_process');

const site = process.argv[2] || 'https://celebration-qr-frontend.onrender.com/';
const cdp = process.env.FONT_AUDIT_CDP || 'http://127.0.0.1:9223';
const root = path.resolve(__dirname, '..', '..');
const source = fs.readFileSync(path.join(root, 'frontend/src/lib/fonts.js'), 'utf8');
const entryPattern = /\{\s*id:'([^']+)',\s*name:(["'])(.*?)\2,\s*family:(["'])(.*?)\4,\s*category:'([^']+)',\s*weights:\[([^\]]*)\]/gs;
const fonts = [];
const seen = new Set();
for (const match of source.matchAll(entryPattern)) {
  const [, id, , name, , family, category, weightText] = match;
  if (seen.has(family)) continue;
  seen.add(family);
  fonts.push({id, name, family, category, weights: weightText.match(/\d+/g).map(Number)});
}
const expected = [
  'Dancing Script','Great Vibes','Pacifico','Lobster','Caveat','Cinzel',
  'Special Elite','Courier Prime','Press Start 2P','Orbitron','Poppins',
  'Montserrat','Creepster','Fredoka','Playfair Display',
];
const curated = expected.map(name => fonts.find(font => font.family === name)).filter(Boolean);
const missingCurated = expected.filter(name => !fonts.some(font => font.family === name));
let activeSocket;

function requestJson(url) {
  return new Promise((resolve, reject) => {
    const client = url.startsWith('https:') ? https : http;
    client.get(url, response => {
      let body = '';
      response.setEncoding('utf8');
      response.on('data', chunk => body += chunk);
      response.on('end', () => {
        try { resolve(JSON.parse(body)); } catch (error) { reject(error); }
      });
    }).on('error', reject);
  });
}

async function main() {
  const targets = await requestJson(`${cdp}/json/list`);
  const target = targets.find(item => item.type === 'page' && item.url.startsWith(new URL(site).origin));
  if (!target) throw new Error(`Open ${site} in the Chrome instance at ${cdp} first.`);
  const socket = new WebSocket(target.webSocketDebuggerUrl);
  activeSocket=socket;
  await new Promise((resolve, reject) => {
    socket.addEventListener('open', resolve, {once:true});
    socket.addEventListener('error', reject, {once:true});
  });
  let id = 0;
  const pending = new Map();
  const network = new Map();
  socket.addEventListener('message', event => {
    const message = JSON.parse(event.data);
    if (message.method === 'Network.responseReceived') {
      const response = message.params.response;
      if (response.url.includes('/fonts/')) network.set(response.url, response.status);
    }
    if (message.method === 'Network.loadingFailed') {
      const request = message.params;
      if (request.requestId) network.set(request.requestId, request.errorText || request.blockedReason || 'failed');
    }
    if (message.id && pending.has(message.id)) {
      const item = pending.get(message.id);
      pending.delete(message.id);
      message.error ? item.reject(new Error(message.error.message)) : item.resolve(message.result || {});
    }
  });
  const call = (method, params={}) => new Promise((resolve,reject) => {
    const commandId = ++id;
    pending.set(commandId,{resolve,reject});
    socket.send(JSON.stringify({id:commandId,method,params}));
  });
  const evaluate = async expression => {
    const response = await call('Runtime.evaluate', {
      expression, awaitPromise:true, returnByValue:true, timeout:180000,
    });
    if (response.exceptionDetails) throw new Error(`${response.exceptionDetails.text}: ${response.exceptionDetails.exception?.description || ''} (${response.exceptionDetails.lineNumber}:${response.exceptionDetails.columnNumber})`);
    return response.result?.value;
  };

  await Promise.all(['Page.enable','Runtime.enable','Network.enable','DOM.enable','CSS.enable'].map(method => call(method)));
  await call('Emulation.setDeviceMetricsOverride',{width:1440,height:1200,deviceScaleFactor:1,mobile:false});
  const payload = JSON.stringify({fonts,curated,site});
  const setup = `(async()=>{
    const input=${payload};
    document.title='Celebration QR font audit';
    document.body.innerHTML='<main id="audit"><h1>Font rendering audit</h1><p>Same sample text, independently rendered in each selected typeface.</p><section id="comparison"></section><h2>Complete font registry audit</h2><section id="all-fonts"></section></main>';
    const style=document.createElement('style');
    style.textContent='#audit{font:14px system-ui,sans-serif;color:#f6f1e7;background:#10141f;min-height:100vh;padding:24px}#comparison,#all-fonts{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px}.font-card{background:#1c2638;border:1px solid #526078;border-radius:10px;padding:10px;min-height:86px;overflow:hidden}.font-name{display:block;font-size:15px;line-height:1.2;color:#d0d7e2}.font-sample{display:block;font-size:30px;line-height:1.25;white-space:nowrap}#all-fonts{grid-template-columns:repeat(2,minmax(0,1fr));background:transparent}#all-fonts .font-card{background:transparent;border:0;border-radius:0;padding:2px 0;min-height:76px;overflow:visible}#all-fonts .font-name{font-family:var(--preview-family);color:#f5d888}#all-fonts .font-sample{color:#fff;font-size:30px;line-height:1.25}';
    document.documentElement.style.background='transparent';
    document.body.style.cssText='margin:0;background:transparent';
    document.head.append(style);
    const origin=location.origin;
    const slug=name=>name.toLowerCase().replaceAll("'",'').replaceAll(' ','-');
    const addCard=(font,index,container,kind)=>{
      const card=document.createElement('div');card.className='font-card';card.id=kind+'-'+index;
      const label=document.createElement('span');label.className='font-name';label.textContent=font.name;
      label.style.setProperty('--preview-family','"'+font.family.replaceAll('"','\\"')+'",sans-serif');
      label.style.fontFamily='"'+font.family.replaceAll('"','\\"')+'",sans-serif';
      const sample=document.createElement('span');sample.className='font-sample';sample.id='sample-'+kind+'-'+index;
      sample.textContent=font.category==='hindi'?'जन्मदिन मुबारक हो':'Happy Birthday';
      sample.style.fontFamily='"'+font.family.replaceAll('"','\\"')+'",sans-serif';sample.style.fontWeight='400';
      card.append(label,sample);container.append(card);return sample;
    };
    const curatedBox=document.querySelector('#comparison'),allBox=document.querySelector('#all-fonts');
    const samples=new Map();
    input.curated.forEach((font,index)=>samples.set(font.family,{font,node:addCard(font,index,curatedBox,'curated')}));
    input.fonts.forEach((font,index)=>samples.set(font.family,{font,node:addCard(font,index,allBox,'font')}));
    const loaded=await Promise.all(input.fonts.map(async font=>{
      const url=origin+'/fonts/'+slug(font.family)+'/font.css?audit='+encodeURIComponent(Date.now()+'-'+font.id);
      const link=document.createElement('link');link.rel='stylesheet';link.href=url;
      try {
        await new Promise((resolve,reject)=>{link.onload=resolve;link.onerror=()=>reject(new Error('stylesheet request failed'));document.head.append(link);});
      } catch(error) { return {font,url,cssStatus:'FAIL',reason:error.message,faces:[],check:false}; }
      const sample=font.category==='hindi'?'जन्मदिन मुबारक हो':'Happy Birthday';
      const faces=await document.fonts.load('400 30px "'+font.family.replaceAll('"','\\"')+'"',sample);
      const computed=getComputedStyle(samples.get(font.family).node);
      const cssFaces=Array.from(link.sheet.cssRules).filter(rule=>rule.type===CSSRule.FONT_FACE_RULE).map(rule=>{
        const src=rule.style.src,start=src.indexOf('url(')+4,end=src.indexOf(')',start),relative=src.slice(start,end).replaceAll('"','').replaceAll("'",'');
        return {family:rule.style.fontFamily.replaceAll('"','').replaceAll("'",''),weight:rule.style.fontWeight,style:rule.style.fontStyle,source:src.includes('data:')?'embedded WOFF2 data URL':new URL(relative,url).href};
      });
      const availableWeights=[...new Set(cssFaces.flatMap(face=>{const nums=face.weight.split(' ').map(Number).filter(Number.isFinite);return nums.length>1?font.weights.filter(value=>value>=nums[0]&&value<=nums[1]):nums;}))].sort((a,b)=>a-b);
      const weightChecks=await Promise.all(font.weights.map(async weight=>{
        const loaded=await document.fonts.load(String(weight)+' 30px "'+font.family.replaceAll('"','\\"')+'"',sample);
        return {weight,loaded:loaded.some(face=>face.family.toLowerCase()===font.family.toLowerCase()&&face.status==='loaded')};
      }));
      const unsupportedWeights=font.weights.filter(weight=>!availableWeights.includes(weight));
      return {font,url,cssStatus:'PASS',faces:faces.map(face=>({family:face.family,status:face.status,weight:face.weight,style:face.style})),cssFaces,availableWeights,weightChecks,unsupportedWeights,check:document.fonts.check('400 30px "'+font.family.replaceAll('"','\\"')+'"',sample),computed:{fontFamily:computed.fontFamily,fontWeight:computed.fontWeight,fontStyle:computed.fontStyle,fontSize:computed.fontSize,lineHeight:computed.lineHeight}};
    }));
    await document.fonts.ready;
    window.__fontAudit={loaded,site:input.site,curated:input.curated.map(font=>font.family),missingCurated:${JSON.stringify(missingCurated)}};
    document.body.dataset.fontAuditReady='true';
    return window.__fontAudit;
  })()`;
  const navigate = await evaluate(`location.href`);
  if (navigate !== site && navigate !== site.replace(/\/$/,'')) await call('Page.navigate',{url:site});
  const audit = await evaluate(setup);
  const document = await call('DOM.getDocument',{depth:-1});
  const rootNode = document.root.nodeId;
  const rows=[];
  for (let index=0;index<audit.loaded.length;index++) {
    const result=audit.loaded[index];
    const selector=`#sample-font-${index}`;
    const queried=await call('DOM.querySelector',{nodeId:rootNode,selector});
    let rendered=[];
    if (queried.nodeId) rendered=(await call('CSS.getPlatformFontsForNode',{nodeId:queried.nodeId})).fonts || [];
    const actual=rendered.find(item=>item.isCustomFont);
    const family=result.font.family;
    const pass=result.cssStatus==='PASS' && result.faces.some(face=>face.status==='loaded' && face.family.toLowerCase()===family.toLowerCase()) && result.weightChecks.every(weight=>weight.loaded) && result.unsupportedWeights.length===0 && actual?.isCustomFont===true && rendered.length===1;
    rows.push({
      id:result.font.id,name:result.font.name,family,
      assetUrl:result.url.replace(/\?audit=.*/,''),networkStatus:network.get(result.url) || (result.cssStatus==='PASS'?200:'FAIL'),
      registeredFaces:result.faces,cssFontFaces:result.cssFaces,availableWeights:result.availableWeights,requestedWeights:result.font.weights,weightChecks:result.weightChecks,unsupportedWeights:result.unsupportedWeights,requestedStyle:'normal',
      fontSetCheck:result.check,computed:result.computed,renderedFonts:rendered,
      status:pass?'PASS':'FAIL',reason:pass?'Actual custom font rendered by Chromium':
        `css=${result.cssStatus}; document.fonts.check=${result.check}; rendered=${actual?.familyName || 'fallback/unavailable'}`,
    });
  }
  const comparison=await call('DOM.querySelector',{nodeId:rootNode,selector:'#comparison'});
  const box=await call('DOM.getBoxModel',{nodeId:comparison.nodeId});
  const quad=box.model.border;
  const x=Math.min(quad[0],quad[2],quad[4],quad[6]),y=Math.min(quad[1],quad[3],quad[5],quad[7]);
  const width=Math.max(quad[0],quad[2],quad[4],quad[6])-x;
  const height=Math.max(quad[1],quad[3],quad[5],quad[7])-y+120;
  const shot=await call('Page.captureScreenshot',{format:'png',captureBeyondViewport:true,clip:{x,y,width,height,scale:1}});
  const out=path.join(root,'docs','reviews','font-audit');
  fs.mkdirSync(out,{recursive:true});
  fs.writeFileSync(path.join(out,'distinct-fonts.png'),Buffer.from(shot.data,'base64'));
  const previewPng=path.join(out,'preview-png');fs.mkdirSync(previewPng,{recursive:true});
  for (let index=0;index<rows.length;index++) {
    const item=await call('DOM.querySelector',{nodeId:rootNode,selector:`#font-${index}`});
    const model=await call('DOM.getBoxModel',{nodeId:item.nodeId});
    const points=model.model.border;
    const px=Math.min(points[0],points[2],points[4],points[6]),py=Math.min(points[1],points[3],points[5],points[7]);
    const pw=Math.max(points[0],points[2],points[4],points[6])-px,ph=Math.max(points[1],points[3],points[5],points[7])-py;
    const image=await call('Page.captureScreenshot',{format:'png',omitBackground:true,captureBeyondViewport:true,clip:{x:px,y:py,width:pw,height:ph,scale:1}});
    fs.writeFileSync(path.join(previewPng,rows[index].id+'.png'),Buffer.from(image.data,'base64'));
  }
  const convert=spawnSync('python',[path.join(root,'frontend','scripts','convert-font-previews.py'),previewPng,path.join(root,'frontend','public','font-previews')],{cwd:root,encoding:'utf8'});
  if (convert.status!==0) throw new Error(convert.stderr||convert.stdout||'Could not convert font previews to WebP.');
  const browser=await call('Browser.getVersion');
  const report={site,generatedAt:new Date().toISOString(),chromeTarget:target.url,browserVersion:browser.product,browserProfile:process.env.FONT_AUDIT_PROFILE||'existing Chromium profile',total:rows.length,passed:rows.filter(row=>row.status==='PASS').length,failed:rows.filter(row=>row.status==='FAIL').length,missingCurated,rows};
  fs.writeFileSync(path.join(out,'report.json'),JSON.stringify(report,null,2));
  const lines=[`# Chromium font rendering audit`,``,`- Site: ${site}`,
    `- Generated: ${report.generatedAt}`,`- Browser: ${report.browserVersion} (${report.browserProfile})`,`- Chromium font check: DevTools Protocol CSS.getPlatformFontsForNode`,
    `- Results: ${report.passed}/${report.total} PASS; ${report.failed} FAIL`,
    `- Curated list missing from registry: ${missingCurated.join(', ') || 'none'}`,'',
    '| Result | ID | Family | CSS response | Registered loaded faces | Rendered browser font |',
    '|---|---|---|---:|---:|---|'];
  for (const row of rows) lines.push(`| ${row.status} | ${row.id} | ${row.family} | ${row.networkStatus} | ${row.registeredFaces.filter(face=>face.status==='loaded').length} | ${row.renderedFonts.map(font=>font.familyName+' ('+font.postScriptName+')').join(', ') || 'fallback/unavailable'} |`);
  lines.push('','The CSS font file is local. Most WOFF2 faces are embedded as `data:` URLs; Creepster uses a local WOFF2 file. The browser platform-font result is the authority for whether a real custom face rendered. See `report.json` for requested/computed properties, exact asset URLs, registered faces, and failure details. Generated transparent WebP previews are saved to `frontend/public/font-previews/`.','');
  fs.rmSync(previewPng,{recursive:true,force:true});
  fs.writeFileSync(path.join(out,'report.md'),lines.join('\n'));
  await call('Page.close');
  socket.close();
  console.log(`Font audit: ${report.passed}/${report.total} PASS, ${report.failed} FAIL`);
  console.log(`Report: ${path.join(out,'report.md')}`);
  console.log(`Comparison screenshot: ${path.join(out,'distinct-fonts.png')}`);
  if (report.failed || missingCurated.length) process.exitCode=1;
}

main().catch(error=>{console.error(error);activeSocket?.close();process.exitCode=1;});
