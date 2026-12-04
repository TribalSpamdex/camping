// Full catalogue renderer, real local assets, fault and offline/upgrade coverage.
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),A=require('node:assert/strict'),{chromium,webkit}=require('playwright');
const root=process.cwd(),baseline=process.env.ROAM_PHOTO_BASELINE||'/photo-baseline',results=[];
const manifest=JSON.parse(fs.readFileSync('photos/cache-manifest.json')),expectedCount=require('./destination-expansion.json').total;A.equal(Object.keys(JSON.parse(fs.readFileSync('photo-data.json'))).length,114);
const version=JSON.parse(fs.readFileSync('version.json')).version;
let serving=root,failPath=null,corrupt=false,failRequests=0,originOffline=false,disconnected=0;
const server=http.createServer((req,res)=>{if(originOffline){disconnected++;req.socket.destroy();return;}try{
 const rel=new URL(req.url,'http://localhost').pathname.slice(1)||'index.html',file=path.resolve(serving,rel);
 if(!file.startsWith(serving+path.sep)||!fs.statSync(file).isFile())throw Error('Missing');
 if(rel===failPath){failRequests++;res.writeHead(corrupt?200:404,{'Content-Type':'image/webp'});return res.end(corrupt?'not a WebP':'');}
 const type=file.endsWith('.webp')?'image/webp':file.endsWith('.js')?'application/javascript':file.endsWith('.json')?'application/json':file.endsWith('.css')?'text/css':'text/html';
 res.setHeader('Content-Type',type);res.setHeader('Cache-Control','no-store');res.end(fs.readFileSync(file));
}catch{res.writeHead(404);res.end();}});
const record=(browser,test)=>{results.push({browser,test,status:'PASS'});console.log('PASS',browser,test);};
const init={settings:{home:'Barnstaple',lat:51.08,lon:-4.06,mpg:31.4,fuel:1.5},saved:['d3','d6','d13','d91'],visited:[{id:'d6',name:'Lydford Gorge'}],stops:[{name:'Synthetic upgrade stay',lat:51.33,lon:-3.66,roamId:'test-legacy-stay',visited:true,permission:'Previously used, recheck',visitDate:'2026-11-28',stayHistory:[{date:'2026-11-28',paid:0,note:'synthetic'}]}],supplies:[{name:'Synthetic supplies',done:true}],history:[]};
async function fixture(b,opts={}){
 const c=await b.newContext({viewport:{width:393,height:852},...opts});
 await c.route(/^https:/,r=>r.abort());
 await c.addInitScript(state=>{if(!localStorage.getItem('roamCampervanV01'))localStorage.setItem('roamCampervanV01',JSON.stringify(state));},init);
 const p=await c.newPage();p.setDefaultTimeout(20000);
 return [c,p];
}
async function imageReady(p,selector='figure.place-photo img'){
 await p.waitForFunction(s=>{const i=document.querySelector(s);return i&&i.complete&&i.naturalWidth>0;},selector);
}
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const url='http://127.0.0.1:'+server.address().port;
 try{
 for(const [name,engine] of [['Chromium',chromium],['WebKit',webkit]]){
 const browser=await engine.launch();try{
 const [c,p]=await fixture(browser,{serviceWorkers:'block'});
 const errors=[],externalImages=[];p.on('pageerror',e=>errors.push(e.message));p.on('request',r=>{if(r.resourceType()==='image'&&!r.url().startsWith(url))externalImages.push(r.url());});
 await p.goto(url);A.equal(await p.evaluate(()=>DEST.length),expectedCount);
 const all=await p.evaluate(async()=>{
 const host=document.createElement('div');host.style.cssText='position:absolute;left:0;top:0;width:320px';document.body.append(host);
 const output=[];
 for(const d of DEST){
   host.innerHTML=photoMarkup(d);const im=host.querySelector('img');im.loading='eager';
   await new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject(Error('Image timeout '+d.id)),5000);const done=()=>{clearTimeout(timer);resolve()};if(im.complete&&im.naturalWidth)done();else im.addEventListener('load',done,{once:true});});
   output.push({id:d.id,src:im.getAttribute('src'),index:im.parentElement.dataset.photoIndex,alt:im.alt,credit:host.querySelector('figcaption').textContent});
 }
 host.remove();return output;});
 A.equal(all.length,expectedCount);A.ok(all.slice(114).every(x=>x.credit.includes('Representative image')));A.ok(all.every(x=>/^\.\/photos\/[0-9a-f]{24}-card\.webp$/.test(x.src)&&x.index==='0'&&x.alt&&x.credit));A.ok(['d0','d87','d91'].every(id=>{const x=all.find(v=>v.id===id);return x&&!/Representative image|Nearby view/.test(x.credit)})); A.ok(await p.evaluate(()=>Object.values(ROAM_PHOTOS).every(x=>x.precision==='place')));
 record(name,'all '+expectedCount+' rendered local photographs decode with current attribution');
 const visits=await p.evaluate(()=>{const original=state.stops;try{const v=ROAM_VISITS.d110;state.stops=[...original,{name:'Prohibited fixture',lat:v.lat,lon:v.lon,permission:'Permission confirmed at time of visit',cost:0}];const eligible=roamCandidates().some(s=>s.name==='Prohibited fixture');detail='d110';page='trip';const markup=trip();return {eligible,markup,matched:Object.keys(ROAM_VISITS).every(id=>{const d=findDest(id),r=ROAM_VISITS[id];return d&&d.lat===r.lat&&d.lon===r.lon;})};}finally{state.stops=original;detail=null;page='saved';}});A.equal(visits.eligible,false);A.ok(visits.matched);A.match(visits.markup,/overnight parking prohibited/i);A.match(visits.markup,/Current parking rules/);record(name,'visitor sources and no-overnight exclusions are separate from scenic destination and personal storage');
 await p.evaluate(()=>go('saved'));await imageReady(p);
 for(const w of [320,375,393,430,768]){await p.setViewportSize({width:w,height:852});A.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),String(w));}
 await p.setViewportSize({width:393,height:852});await p.screenshot({path:'evidence/photo-saved-'+name+'.png',fullPage:true});record(name,'saved destination photographs fit five mobile/tablet widths');
 const direct=await p.evaluate(()=>ROAM_PHOTOS.d3.card.path);
 for(const bad of [false,true]){
  failPath=direct;corrupt=bad;failRequests=0;
  const [faultContext,faultPage]=await fixture(browser,{serviceWorkers:'block'});
  try{
   await faultPage.goto(url);
   await faultPage.evaluate(()=>{const host=document.createElement('div');host.id='photo-fault-fixture';host.style.cssText='position:fixed;inset:0 auto auto 0;width:220px;background:#142333;z-index:10000';host.innerHTML=photoMarkup(DEST.find(d=>d.id==='d3'));host.querySelector('img').loading='eager';document.body.append(host);});
   const handle=await faultPage.waitForFunction(()=>{const f=document.querySelector('#photo-fault-fixture figure'),i=f?.querySelector('img');if(!f||Number(f.dataset.photoIndex)<1||!i.complete||!i.naturalWidth)return false;const choice=JSON.parse(f.dataset.photoChain)[Number(f.dataset.photoIndex)];return {alt:i.alt,expected:choice.subject,credit:f.querySelector('figcaption').textContent,source:choice.source,src:i.getAttribute('src'),expectedSrc:choice.src};});
   const x=await handle.jsonValue();A.equal(x.src,x.expectedSrc);
   A.ok(failRequests>0,'fault fixture must actually serve a failed image');A.equal(x.alt,x.expected);A.match(x.credit,/Representative image/);
   record(name,bad?'corrupt image switches both photograph and credits':'404 switches both photograph and credits');
  }finally{await faultContext.close();failPath=null;}
 }
 await p.evaluate(()=>{go('saved');const i=document.querySelector('figure.place-photo img');i.remove();RoamPhotography.fail(i);});
 A.deepEqual(externalImages,[]);A.deepEqual(errors,[]);record(name,'no external image requests and detached handler is safe');await c.close();
 // Actual prior release, not a simulated version number.
 if(fs.existsSync(path.join(baseline,'index.html'))){
 serving=baseline;const [u,q]=await fixture(browser,{serviceWorkers:'allow'});
 await q.goto(url);await q.evaluate(()=>navigator.serviceWorker.ready.then(()=>true));
 const priorVersion=JSON.parse(fs.readFileSync(path.join(baseline,'version.json'),'utf8')).version;
 A.ok(priorVersion!==version,'Upgrade fixture must be a genuinely different release');
 A.equal((await q.locator('footer').innerText()).split(' · ')[0],'Roam V'+priorVersion);
 await q.evaluate(()=>go('settings'));serving=root;
 await q.getByRole('button',{name:'Update App',exact:true}).click();
 await q.waitForFunction(v=>document.querySelector('footer')?.textContent.includes('V'+v),version,{timeout:45000});
 A.equal(await q.evaluate(()=>state.settings.mpg),31.4);A.deepEqual(await q.evaluate(()=>state.saved),init.saved);A.equal(await q.evaluate(()=>state.visited[0].id),'d6');A.deepEqual(await q.evaluate(()=>state.stops),init.stops);A.deepEqual(await q.evaluate(()=>state.supplies),init.supplies);A.equal(await q.evaluate(()=>mapPins().length),1);
 await q.evaluate(()=>navigator.serviceWorker.ready.then(()=>true));await q.waitForFunction(()=>!!navigator.serviceWorker.controller);
 await q.evaluate(()=>go('saved'));await imageReady(q);
 const warm=await q.evaluate(async(v)=>{const name='roam-photographs-'+v;const cache=await caches.open(name);return (await cache.keys()).map(x=>new URL(x.url).pathname.slice(1));},version);
 A.ok(manifest.essential.every(x=>warm.includes(x)));A.ok(warm.length<=160);A.ok(warm.reduce((n,k)=>n+manifest.assets[k],0)<=15*1024*1024);
 // A real origin outage, not Playwright WebKit's offline emulation (which can block SW navigation itself).
 originOffline=true;disconnected=0;await q.reload();A.equal((await q.locator('footer').innerText()).split(' · ')[0],'Roam V'+version);await q.evaluate(()=>go('map'));A.equal(await q.evaluate(()=>mapPins().length),1);await q.getByText('Synthetic upgrade stay',{exact:true}).first().waitFor();await q.evaluate(()=>go('saved'));await imageReady(q);
 await q.evaluate(()=>{const d=DEST.find(x=>x.id==='d103');const host=document.createElement('div');host.id='offline-photo-fixture';host.style.cssText='position:fixed;top:0;left:0;width:220px;z-index:10000';host.innerHTML=photoMarkup(d);host.querySelector('img').loading='eager';document.body.append(host);});
 await q.waitForFunction(()=>{const f=document.querySelector('#offline-photo-fixture figure'),i=f?.querySelector('img');return Number(f?.dataset.photoIndex)>0&&i?.complete&&i.naturalWidth>0;});
 const recovered=await q.evaluate(()=>{const f=document.querySelector('#offline-photo-fixture figure'),i=f.querySelector('img'),choice=JSON.parse(f.dataset.photoChain)[Number(f.dataset.photoIndex)];return {alt:i.alt,subject:choice.subject,src:i.getAttribute('src'),credit:f.querySelector('figcaption').textContent,precision:choice.precision,cacheTried:f.dataset.photoCacheTried};});console.log(name,'offline recovery',JSON.stringify(recovered));A.equal(recovered.alt,recovered.subject);A.match(recovered.credit,/Representative image/);A.equal(recovered.precision,'representative');A.ok(disconnected>0,'Origin outage must actually disconnect network requests');originOffline=false;await u.close();
 record(name,'actual '+priorVersion+' → '+version+' upgrade preserves data, caches bounded fallback set and serves unseen offline photographs');
 }
 }finally{serving=root;failPath=null;originOffline=false;await browser.close();}
 }
 }finally{server.close();fs.mkdirSync('evidence',{recursive:true});fs.writeFileSync('evidence/photo-browser.json',JSON.stringify(results,null,2));}
})().catch(e=>{console.error(e);process.exitCode=1;});
