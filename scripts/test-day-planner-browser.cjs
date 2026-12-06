// Browser interactions with explicit forecast fixtures, not live weather/device evidence.
const fs=require('fs'),http=require('http'),path=require('path'),vm=require('vm'),A=require('node:assert/strict'),{chromium,webkit}=require('playwright');
const baseline=vm.runInNewContext('('+fs.readFileSync('scripts/test-on-road-browser.cjs','utf8').match(/const baseline=(.*);/)[1]+')');
(async()=>{
 const server=http.createServer((req,res)=>{const file=path.resolve(new URL(req.url,'http://localhost').pathname.slice(1)||'index.html');if(!file.startsWith(process.cwd()+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile()){res.writeHead(404);return res.end();}res.setHeader('content-type',file.endsWith('.js')?'application/javascript':file.endsWith('.json')?'application/json':file.endsWith('.webp')?'image/webp':'text/html');res.end(fs.readFileSync(file));});await new Promise(r=>server.listen(0,'127.0.0.1',r));const report=[];
 try{for(const [name,type] of [['Chromium',chromium],['WebKit',webkit]]){
  if(process.env.ROAM_DAY_BROWSER&&process.env.ROAM_DAY_BROWSER!==name)continue;
  const browser=await type.launch(name==='Chromium'&&process.env.ROAM_CHROME?{executablePath:process.env.ROAM_CHROME}:{});
  try{const context=await browser.newContext({viewport:{width:393,height:852},isMobile:true,hasTouch:true,serviceWorkers:'block'});
   await context.addInitScript(data=>{if(!localStorage.getItem('roamCampervanV01'))localStorage.setItem('roamCampervanV01',JSON.stringify(data));},baseline);
   let requests=0;await context.route(/^https:/,route=>{
    const url=new URL(route.request().url());if(url.hostname!=='api.open-meteo.com')return route.abort();requests++;
    const lat=url.searchParams.get('latitude').split(',').map(Number),lon=url.searchParams.get('longitude').split(',').map(Number);
    return route.fulfill({json:lat.map((n,i)=>{const bad=Math.abs(n-51.171)<.0001&&Math.abs(lon[i]+4.207)<.0001;return {daily:{time:['2026-12-04','2026-12-05','2026-12-06'],temperature_2m_max:[10,10,10],precipitation_probability_max:[bad?80:10,bad?80:10,bad?80:10],precipitation_sum:[bad?12:0,bad?12:0,bad?12:0],wind_speed_10m_max:[bad?30:5,bad?30:5,bad?30:5],sunshine_duration:[0,0,0]}};})});
   });
   const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(30000);
   const record=test=>{report.push({browser:name,test,status:'PASS'});console.log('PASS',name,test);};
   await page.goto('http://127.0.0.1:'+server.address().port);
   await page.evaluate(()=>{state.search={ids:['d0'],remaining:[],filters:structuredClone(state.filters),version:VERSION};save();openTrip('d0');});
   await page.waitForFunction(()=>document.querySelector('.day .day-timing')&&state.weatherCache.d0?.expiry>Date.now());
   A.ok((await page.locator('.day').nth(1).innerText()).includes('daylight ~'));A.ok((await page.locator('.day').nth(1).innerText()).includes('Windy for coast'));const privateBefore=await page.evaluate(()=>JSON.stringify({stops:state.stops,visited:state.visited,saved:state.saved}));
   const nightsBefore=await page.evaluate(()=>roamPlan('d0').plan.map(n=>n.stop?.id));record('daily daylight estimates and activity-specific forecast concerns are visible');
   await page.locator('.day').nth(1).getByText('Activity timing details',{exact:true}).click();
   A.ok((await page.getByLabel('Time for 2026-12-05 visit').locator('option[value="105"]').innerText()).includes('guide-based allowance'));await page.getByLabel('Time for 2026-12-05 visit').selectOption('105');A.equal(await page.evaluate(()=>roamPlan('d0').timings[1].allowance),105);await page.getByLabel('Time for 2026-12-05 visit').selectOption('480');A.ok((await page.locator('.day').nth(1).innerText()).includes('does not fit before dusk'));
   await page.reload();await page.evaluate(()=>openTrip('d0'));A.equal(await page.evaluate(()=>roamPlan('d0').timings[1].allowance),480);
   await page.locator('.day').nth(1).getByText('Activity timing details',{exact:true}).click();await page.getByLabel('Time for 2026-12-05 visit').selectOption('60');A.equal(await page.evaluate(()=>roamPlan('d0').timings[1].status),'ready');record('visit duration updates dusk checks and persists after reopening');
   await page.locator('.day').nth(1).getByRole('button',{name:'Compare nearby activities',exact:true}).click();await page.locator('.day').nth(1).locator('.weather-alternatives button').first().waitFor();
   A.equal(await page.evaluate(()=>state.activitySelections['d0|2026-12-05']??null),null);A.deepEqual(await page.evaluate(()=>roamPlan('d0').plan.map(n=>n.stop?.id)),nightsBefore);
   await page.locator('.day').nth(1).locator('.weather-alternatives button').first().click();A.ok(await page.evaluate(()=>state.activitySelections['d0|2026-12-05']));A.deepEqual(await page.evaluate(()=>roamPlan('d0').plan.map(n=>n.stop?.id)),nightsBefore);
   await page.getByRole('button',{name:'Undo last plan change',exact:true}).click();A.equal(await page.evaluate(()=>state.activitySelections['d0|2026-12-05']??null),null);record('forecast comparison changes nothing until selected; a chosen alternative keeps nights and supports Undo');
   const invalid=await page.evaluate(()=>{const before=JSON.stringify(state.activitySelections);state.search.filters.returnTime='09:00';roamActivity('d0','2026-12-06','d4');const unchanged=JSON.stringify(state.activitySelections)===before;state.search.filters.returnTime='20:00';return unchanged;});A.ok(invalid);record('activity change that misses the home deadline is rejected');
   await page.evaluate(()=>{window.savedSet=Storage.prototype.setItem;Storage.prototype.setItem=function(){throw Error('full');};roamActivity('d0','2026-12-05','d4');Storage.prototype.setItem=savedSet;});A.equal(await page.evaluate(()=>state.activitySelections['d0|2026-12-05']??null),null);A.deepEqual(await page.evaluate(()=>roamPlan('d0').plan.map(n=>n.stop?.id)),nightsBefore);record('failed activity save retains the prior activity and overnight choices');
   await page.getByRole('button',{name:'Commit to trip',exact:true}).click();await page.getByRole('button',{name:'Confirm & go',exact:true}).click();const saved=await page.evaluate(()=>structuredClone(state.committedJourneys[0]));A.ok(saved.days[1].timing.includes('daylight ~'));A.ok(await page.locator('#committedJourneys .day-timing').count());
   await page.reload();await context.setOffline(true);await page.evaluate(()=>go('saved'));A.deepEqual(await page.evaluate(()=>state.committedJourneys[0]),saved);A.ok(await page.locator('#committedJourneys .day-timing').count());A.ok(await page.evaluate(()=>RoamOnRoad.text(state.committedJourneys[0]).includes('daylight ~')));await context.setOffline(false);record('committed timing survives reload, offline display and text sharing');
   await page.evaluate(()=>{openTrip('d0');for(const w of Object.values(state.weatherCache))w.expiry=1;render();});A.ok(!(await page.locator('.day').nth(1).innerText()).includes('/100 weather fit'));record('expired forecasts do not produce a live suitability score');
   for(const width of [320,393,430]){await page.setViewportSize({width,height:852});A.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));}
   A.equal(await page.evaluate(()=>JSON.stringify({stops:state.stops,visited:state.visited,saved:state.saved})),privateBefore);A.deepEqual(errors,[]);A.ok(requests>0);await page.screenshot({path:'evidence/day-planner-'+name.toLowerCase()+'.png',fullPage:true});record('phone layouts fit and personal data is unchanged');await context.close();
  }finally{await browser.close();}
 }}finally{server.close();fs.mkdirSync('evidence',{recursive:true});fs.writeFileSync('evidence/day-planner-browser.json',JSON.stringify(report,null,2));}
})().catch(e=>{console.error(e);process.exitCode=1;});
