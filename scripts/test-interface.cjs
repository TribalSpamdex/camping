// Local Chromium smoke tests. Run from the repository root with ROAM_CHROME if needed.
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const types={'.css':'text/css','.js':'application/javascript','.woff':'font/woff','.json':'application/json','.webmanifest':'application/manifest+json','.png':'image/png','.webp':'image/webp','.html':'text/html'};
const serve=http.createServer((req,res)=>{
 const f=path.resolve(new URL(req.url,'http://localhost').pathname.slice(1)||'index.html');
 if(!f.startsWith(process.cwd()+path.sep)||!fs.existsSync(f)||!fs.statSync(f).isFile()){res.writeHead(404);res.end();return;}
 res.setHeader('Content-Type',types[path.extname(f)]||'application/octet-stream');fs.createReadStream(f).pipe(res);
});
(async()=>{
 await new Promise(ok=>serve.listen(0,'127.0.0.1',ok));
 const browser=await chromium.launch(process.env.ROAM_CHROME?{executablePath:process.env.ROAM_CHROME}:{});
 try{
 const page=await browser.newPage({viewport:{width:393,height:852},hasTouch:true,isMobile:true,serviceWorkers:'block'});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(12000);
 await page.route(/^https:/,r=>r.abort());
 await page.goto('http://127.0.0.1:'+serve.address().port);
 const go=pg=>page.evaluate(pg=>go(pg),pg);
 const snap=async name=>{if(process.env.ROAM_SCREENSHOTS)await page.screenshot({path:path.join(process.env.ROAM_SCREENSHOTS,name+'.png')});};
 const click=selector=>page.locator(selector).first().click();
 const fold=id=>click('#'+id+'> summary');
 const check=async label=>{
  const bad=await page.evaluate(()=>({w:innerWidth,doc:document.documentElement.scrollWidth,
   overflow:[...document.querySelectorAll('input,button,select,summary,textarea,.ui-list,.panel')].filter(e=>{
    const r=e.getBoundingClientRect();return r.width&&r.height&&(r.x< -1||r.right>innerWidth+1)
   }).map(e=>e.id||e.className||e.textContent.slice(0,10)).slice(0,7)}));
  assert.ok(bad.doc<=bad.w+1&&bad.overflow.length===0,label+' '+JSON.stringify(bad));
 };
 await page.evaluate(()=>document.fonts.ready.then(()=>true));
 assert.ok(await page.evaluate(()=>document.fonts.check('700 16px Inter')&&document.fonts.check('italic 700 64px Barlow')));
 for(const pg of ['explore','settings','shopping','map','stops','saved','results']){
  await go(pg);
  for(const width of [320,375,393,430,768]){
   await page.setViewportSize({width,height:852});await check(pg);
   if(width===393){
    const h=await page.evaluate(()=>document.body.scrollHeight);
    console.log(pg,h);assert.ok(h<=852,pg+' too tall for iPhone 15');
   }
   assert.ok(await page.evaluate(()=>[...document.querySelectorAll('.nav button,.header-btn')].every(b=>b.offsetHeight>=44)));
  }
  await page.setViewportSize({width:393,height:852});
 }
 console.log('PASS Seven screens fit five widths and the default phone height');
 await go('explore');await click('.native-search-action button');
 assert.ok(await page.locator('#home').isVisible());
 await page.fill('#home','51.08, -4.06');
 await fold('vehiclePrefs');await page.fill('#van','Weekend van');
 await fold('fuelPrefs');await page.fill('#mpg','31.5');await snap('fuel');
 await fold('interestPrefs');await click('.interest');await snap('interests');
 await fold('memberPrefs');await click('.membership');await click('.save-prefs button');
 await page.waitForFunction(()=>state.settings.van==='Weekend van');
 await page.reload();await go('settings');
 assert.deepEqual(await page.evaluate(()=>[state.settings.van,state.settings.mpg,state.settings.memberships[0],state.settings.lat]),['Weekend van',31.5,'National Trust',51.08]);
 await fold('fuelPrefs');await page.fill('#tank','0');await fold('interestPrefs');await click('.save-prefs button');
 assert.ok(await page.locator('#fuelPrefs .field-error').isVisible());
 console.log('PASS First departure, saved preferences, collapsed-field validation and reload');
 await go('explore');await click('.native-chips .chip');await page.fill('#query','Woolacombe');
 assert.equal(await page.locator('.native-chips .active').count(),0);
 await fold('dashboardDates');await click('.dashboard-presets .chip');await fold('dashboardJourney');
 assert.equal(await page.locator('.dashboard-fold[open]').count(),1);
 await page.fill('#tripDistance','275');await page.locator('#tripDistance').blur();
 await fold('dashboardOvernight');assert.match(await page.innerText('#dashboardLimits'),/275 mi/);
 await fold('destinationBrowser');await page.fill('#destinationBrowseQuery','Bude');
 await page.waitForFunction(()=>document.querySelector('#destinationBrowseRows').innerText.includes('Bude'));
 await go('explore');await click('.quick-link');assert.ok(await page.locator('#quickParkQuery').isVisible());
 await fold('newStop');await page.fill('#stopName','Harbour & bay');await page.fill('#stopCost','0');
 await click('#newStop button');await fold('myStops');assert.ok((await page.innerText('#myStops')).includes('Harbour & bay'));
 await go('shopping');await page.fill('#newSupply','Folding chairs');await page.press('#newSupply','Enter');
 await click('.shopping-row:last-of-type input');await page.reload();await go('shopping');
 assert.deepEqual(await page.evaluate(()=>state.supplies.at(-1)),{name:'Folding chairs',done:true});
 console.log('PASS Planner controls, destination catalogue, stop creation and packing list');
 await page.setViewportSize({width:320,height:740});
 for(const [pg,selectors] of [['settings','.ui-row'],['explore','.dashboard-fold,#destinationBrowser'],['stops','.stop-menu>details'],['map','main>details']]){
  await go(pg);for(const id of await page.locator(selectors).evaluateAll(els=>els.map(e=>e.id))){
   await fold(id);await check(id);
  }
 }
 console.log('PASS Expanded menus at 320px');
 await page.setViewportSize({width:393,height:852});
 await page.evaluate(()=>{
  state.search={ids:['d0'],remaining:[],cataloguePlanningIds:['d0'],filters:{...state.filters,start:'2026-12-18',end:'2026-12-20',journeySchema:1,drivingHours:6,query:'Woolacombe',strictBudget:true},version:VERSION};
  openTrip('d0');
 });
 await page.waitForSelector('.day > summary');await page.locator('.day > summary').nth(1).click();
 await page.evaluate(()=>render());assert.equal(await page.locator('.day[open]').getAttribute('data-date'),'2026-12-19');
 await page.evaluate(()=>document.querySelector('.day[open]').scrollIntoView({block:'start'}));await snap('day');
 for(const width of [320,375,393,430,768]){await page.setViewportSize({width,height:852});await check('day');}
 assert.deepEqual(errors,[]);console.log('PASS Multi-night itinerary keeps the selected day through redraws without browser errors');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>serve.close());
