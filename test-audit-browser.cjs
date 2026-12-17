// Browser reproductions for refresh races and two-version offline shell retention.
const fs=require('fs'),path=require('path'),http=require('http'),assert=require('node:assert/strict');
const {chromium}=require('playwright');
const root=process.cwd(),baseline=path.resolve(root,'../baseline');
const version=JSON.parse(fs.readFileSync('version.json')).version;
let serving=root,generation=0,passed=0,htmlAsset=false;
const record=name=>{passed++;console.log('PASS',name)};
const data={settings:{home:'Barnstaple',lat:51.08,lon:-4.06,mpg:30,fuel:1.5,tank:70,parkingBays:1,selfContained:true,weight:3000,length:5,height:2.1,width:1.9},filters:{start:'2026-12-04',end:'2026-12-06',budget:500,maxDistance:40,fridayMax:120,accommodation:'any'},saved:[],visited:[],stops:[],supplies:[],history:[]};
const server=http.createServer((req,res)=>{let file=path.join(serving,req.url.split('?')[0]);try{if(fs.statSync(file).isDirectory())file=path.join(file,'index.html');if(htmlAsset&&file.endsWith('photo-data.js')){res.setHeader('Content-Type','text/html');res.end('<html>Provider error</html>');return;}res.setHeader('Content-Type',file.endsWith('.css')?'text/css':file.endsWith('.woff')?'font/woff':file.endsWith('.webp')?'image/webp':file.endsWith('.js')?'application/javascript':file.endsWith('.json')?'application/json':'text/html');res.setHeader('Cache-Control','no-store');res.end(fs.readFileSync(file));}catch{res.statusCode=404;res.end();}});
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));const url='http://127.0.0.1:'+server.address().port;
 const browser=await chromium.launch({...(process.env.ROAM_CHROME?{executablePath:process.env.ROAM_CHROME}:{}),headless:true,args:['--no-sandbox']});
 try{
  const context=await browser.newContext({viewport:{width:393,height:852},isMobile:true,hasTouch:true,serviceWorkers:'block'});
  await context.route(/^https:/,r=>r.abort());
  await context.route('**/overnight-open.json',r=>r.fulfill({json:{updated:'2026-11-29T15:06:59Z',elements:Array.from({length:6},(_,i)=>({type:'node',id:99000+i+(generation>=2?100:0),lat:51.12+(generation&&i<2?1-i:i)*.006,lon:-4.1,tags:{name:'Audit overnight '+i,overnight:'yes',fee:'no'}}))}}));
  await context.addInitScript(x=>{if(!localStorage.getItem('roamCampervanV01'))localStorage.setItem('roamCampervanV01',JSON.stringify(x))},data);
  const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto(url);await page.getByLabel('Destination, activity or idea').fill('Woolacombe');await page.getByRole('button',{name:'Find my trips →',exact:true}).click();await page.waitForFunction(()=>state.search&&!state.search.loading);await page.locator('.result').first().click();
  await page.locator('.day > summary').first().click();
  await page.locator('.night-picker > summary').first().click();
  const old=await page.evaluate(()=>roamPlan(detail));
  const row=page.locator('.night-picker').first().locator('.night-choice').filter({has:page.getByRole('button',{name:'Use in draft',exact:true})}).first();
  const name=await row.locator('strong').first().innerText(),handler=await row.getByRole('button',{name:'Use in draft',exact:true}).getAttribute('onclick');
  generation=1;await page.evaluate(()=>roamRefresh());await page.evaluate(fn=>new Function(fn)(),handler);
  const changed=await page.evaluate(()=>roamPlan(detail));assert.equal(changed.plan[0].stop.name,name);record('stale rendered action selects exact named stop after same-count same-timestamp data reorder');
  assert.equal(changed.plan[1].stop.id,old.plan[1].stop.id);record('changing first night preserves the other night');
  assert.equal(changed.draft,true);assert.ok(await page.locator('.night-picker').first().evaluate(el=>el.open));record('provisional choice remains labelled draft and chooser stays open');
  await page.getByRole('button',{name:'Undo last plan change',exact:true}).click();assert.equal((await page.evaluate(()=>roamPlan(detail))).plan[0].stop.id,old.plan[0].stop.id);record('undo restores confirmed plan after provisional swap');
  generation=2;await page.evaluate(()=>roamRefresh());const unchanged=await page.evaluate(()=>JSON.stringify(state.overnightSelections));await page.evaluate(fn=>new Function(fn)(),handler);assert.equal(await page.evaluate(()=>JSON.stringify(state.overnightSelections)),unchanged);assert.ok((await page.locator('#app').innerText()).includes('changed during refresh'));record('removed stable ID is rejected without selecting its replacement row');
  await page.evaluate(()=>{state.search.filters.strictBudget=true});const selected=await page.evaluate(()=>JSON.stringify(state.overnightSelections));await page.evaluate(()=>roamPickNight(detail,'2026-12-04','osm-node-99100'));assert.equal(await page.evaluate(()=>JSON.stringify(state.overnightSelections)),selected);record('strict budget rejects a programmatic provisional choice transactionally');
  for(const width of [320,393,852]){await page.setViewportSize({width,height:852});assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));}record('nightly chooser has no horizontal overflow at 320, 393 and 852 pixels');
  assert.deepEqual(errors,[]);record('refresh-race interactions produce no uncaught browser errors');
  assert.ok(await page.locator('.place-photo img').first().evaluate(img=>{const parent=img.parentElement,choices=JSON.parse(parent.dataset.photoChain);let index=Number(parent.dataset.photoIndex),representative=false;for(let j=index+1;j<choices.length;j++){const before=img.getAttribute('src');img.dispatchEvent(new Event('error'));const choice=choices[j],credit=parent.querySelector('figcaption').textContent;if(Number(parent.dataset.photoIndex)!==j||img.getAttribute('src')===before||img.getAttribute('src')!==choice.src||img.alt!==choice.subject||img.hidden||!credit.includes(choice.subject))return false;if(choice.precision==='representative'){representative=credit.includes('Representative image')&&credit.includes(choice.author);break;}if(choice.illustration)return false;}return representative;}));record('failed detail photo first preserves a smaller exact/locality image, then switches to labelled credited photographic fallback');
  await page.setViewportSize({width:393,height:852});await page.screenshot({path:'evidence/audit-night-picker.png',fullPage:true});await context.close();
  // The baseline directory is created from a pinned git archive locally and in CI.
  assert.ok(fs.existsSync(path.join(baseline,'sw.js')),'Create ../baseline from git archive 54f8d2e before running');
  serving=baseline;const upgrade=await browser.newContext({serviceWorkers:'allow'});await upgrade.route(/^https:/,r=>r.abort());
  const first=await upgrade.newPage();await first.goto(url);await first.evaluate(()=>navigator.serviceWorker.ready);await first.reload();const second=await upgrade.newPage();await second.goto(url);await second.evaluate(()=>navigator.serviceWorker.ready);
  serving=root;await Promise.all([first.evaluate(()=>new Promise(resolve=>navigator.serviceWorker.addEventListener('controllerchange',()=>resolve(true),{once:true}))),first.evaluate(async()=>{await (await navigator.serviceWorker.getRegistration()).update()})]);
  await first.waitForFunction(async v=>(await caches.keys()).includes('roam-shell-'+v),version);const keys=await first.evaluate(()=>caches.keys());assert.ok(keys.includes('roam-shell-1.0.2'));record('upgrade retains immediately previous shell while two old tabs remain open');
  await upgrade.setOffline(true);const oldModule=await second.evaluate(()=>fetch('./roam-engine.js?v=1.0.2').then(r=>r.text()));assert.ok(oldModule.includes('function createRoamEngine'));record('old tab can still fetch its exact old module offline after new worker activation');
  await first.reload();assert.ok((await first.locator('footer').innerText()).includes('V'+version));record('new tab reloads complete new shell offline');await upgrade.close();
  serving=baseline;const bad=await browser.newContext({serviceWorkers:'allow'});await bad.route(/^https:/,r=>r.abort());const bp=await bad.newPage();await bp.goto(url);await bp.evaluate(()=>navigator.serviceWorker.ready);await bp.reload();serving=root;htmlAsset=true;
  await bp.evaluate(async()=>{const reg=await navigator.serviceWorker.getRegistration();await reg.update();if(reg.installing)await new Promise(resolve=>{const worker=reg.installing;worker.addEventListener('statechange',()=>{if(['redundant','activated'].includes(worker.state))resolve(true)})})});
  assert.ok(!(await bp.evaluate(()=>caches.keys())).includes('roam-shell-'+version));assert.ok((await bp.locator('footer').innerText()).includes('V1.0.2'));record('HTTP 200 HTML masquerading as a script rejects update and removes partial cache');await bad.close();htmlAsset=false;
  console.log(passed+' independent browser scenarios passed; controlled data/network fixtures, no physical iPhone.');
 }catch(error){console.error(error);process.exitCode=1;}finally{await browser.close();server.close();}
})();
