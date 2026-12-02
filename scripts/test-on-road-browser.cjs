// GPS and sharing are browser fixtures, not physical-device tests.
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict'),{chromium,webkit}=require('playwright');
const root=process.cwd(),results=[];
const baseline={settings:{home:'PRIVATE DEPARTURE ADDRESS',lat:51.08,lon:-4.06,mpg:30,fuel:1.5,tank:70,height:2.8,width:1.9,length:5,weight:3000,selfContained:true,parkingBays:1,stopRadius:30},filters:{start:'2026-12-04',end:'2026-12-06',maxDistance:200,fridayMax:120,budget:250,accommodation:'free'},saved:['d0'],visited:[],stops:[{name:'First private stop',lat:51.151,lon:-4.19,cost:0,permission:'Permission confirmed at time of visit',notes:'PRIVATE NOTES NEVER SHARED'},{name:'Second private stop',lat:51.18,lon:-4.22,cost:0,permission:'Permission confirmed at time of visit'},{name:'Third private stop',lat:51.20,lon:-4.23,cost:0,permission:'Permission confirmed at time of visit'}],supplies:[],history:[]};
(async()=>{
 const server=http.createServer((req,res)=>{const name=new URL(req.url,'http://localhost').pathname.slice(1)||'index.html',p=path.resolve(root,name);if(!p.startsWith(root+path.sep)||!fs.existsSync(p)||!fs.statSync(p).isFile()){res.writeHead(404);return res.end();}res.setHeader('content-type',p.endsWith('.webp')?'image/webp':p.endsWith('.js')?'application/javascript':p.endsWith('.json')?'application/json':p.endsWith('.css')?'text/css':'text/html');fs.createReadStream(p).pipe(res);});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 try{for(const [name,type] of [['Chromium',chromium],['WebKit',webkit]]){const b=await type.launch();try{
  const c=await b.newContext({viewport:{width:393,height:852},isMobile:true,hasTouch:true,serviceWorkers:'block'});await c.route(/^https:/,r=>r.abort());await c.route('https://cheapfuelnearme.uk/api/v1/stations.json',r=>r.fulfill({status:200,headers:{'access-control-allow-origin':'*'},json:{source_generated_at:new Date().toISOString(),stations:[]}}));
  await c.addInitScript(data=>{if(!localStorage.getItem('roamCampervanV01'))localStorage.setItem('roamCampervanV01',JSON.stringify(data));window.gpsMode='valid';window.gpsCalls=0;Object.defineProperty(navigator,'geolocation',{configurable:true,value:{getCurrentPosition(ok,fail){window.gpsCalls++;setTimeout(()=>window.gpsMode==='denied'?fail({code:1}):ok({coords:{latitude:51.171,longitude:-4.207}}),window.gpsMode==='slow'?400:0);}}});Object.defineProperty(navigator,'share',{configurable:true,value:async data=>{window.sharedTrip=data;}});},baseline);
  const p=await c.newPage(),errors=[];p.on('pageerror',e=>{errors.push(e.message);console.error('PAGE ERROR',e.message);});p.setDefaultTimeout(20000);
  await p.goto('http://127.0.0.1:'+server.address().port);
  const record=test=>{results.push({browser:name,test,status:'PASS'});console.log('PASS',name,test);};
  await p.evaluate(()=>go('stops'));assert.equal(await p.evaluate(()=>gpsCalls),0);await p.getByRole('button',{name:'Find near my location',exact:true}).click();await p.locator('#quickParkResults').getByText('Current GPS location',{exact:true}).waitFor();assert.equal(await p.evaluate(()=>state.settings.home),'PRIVATE DEPARTURE ADDRESS');assert.equal(await p.evaluate(()=>state.settings.lat),51.08);record('explicit GPS lookup does not change departure settings');
  await p.evaluate(()=>{gpsMode='denied';});await p.getByRole('button',{name:'Find near my location',exact:true}).click();await p.locator('#quickParkResults').getByText(/Location unavailable or permission denied/).waitFor();assert.ok(await p.locator('#quickParkQuery').isVisible());record('GPS denial leaves manual location search available');
  await p.evaluate(()=>{gpsMode='slow';});await p.getByRole('button',{name:'Find near my location',exact:true}).click();await p.locator('#quickParkQuery').fill('51.08,-4.06');await p.waitForTimeout(500);assert.equal(await p.locator('#quickParkQuery').inputValue(),'51.08,-4.06');record('late GPS callback cannot overwrite manually typed search');
  await p.evaluate(()=>{RoamCatalogue.nearby=async()=>({rows:[{name:'Fixture toilet',lat:51.09,lon:-4.07}],failedTiles:0});});await p.getByRole('button',{name:'Toilets',exact:true}).click();await p.locator('#quickParkQuery').fill('51.08,-4.06');await p.getByRole('button',{name:'Find toilets',exact:true}).click();await p.locator('#quickParkResults').getByText('Fixture toilet',{exact:true}).waitFor();assert.ok(await p.locator('#quickParkResults').getByRole('link',{name:'Navigate',exact:true}).count());record('facility mode survives manual location edits and offers navigation');
  for(const width of [320,375,393,430,768]){await p.setViewportSize({width,height:852});assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));await p.screenshot({path:'evidence/on-road-'+name.toLowerCase()+'-'+width+'.png',fullPage:true});}await p.setViewportSize({width:393,height:852});record('on-road layout fits five viewport widths');
  await p.evaluate(()=>{state.search={ids:['d0'],remaining:[],filters:structuredClone(state.filters),version:VERSION};openTrip('d0');});
  await p.getByRole('button',{name:'Keep trip offline',exact:true}).click();await p.getByText('Offline itinerary saved. Find it under Saved, even without a signal.',{exact:true}).waitFor();const saved=await p.evaluate(()=>state.roadTrips[0]);assert.equal(saved.days.length,3);assert.ok(saved.days[0].overnight);assert.ok(saved.days[1].overnight);assert.ok(!JSON.stringify(saved).includes('PRIVATE DEPARTURE ADDRESS'));assert.ok(!JSON.stringify(saved).includes('PRIVATE NOTES NEVER SHARED'));record('selected itinerary and alternatives archived without private departure or notes');
  await p.getByRole('button',{name:'Share itinerary',exact:true}).click();await p.waitForFunction(()=>!!window.sharedTrip);const share=await p.evaluate(()=>sharedTrip.text);assert.match(share,/ROAM/);assert.ok(!share.includes('PRIVATE DEPARTURE ADDRESS'));assert.ok(!share.includes('PRIVATE NOTES NEVER SHARED'));record('share sheet receives only the itinerary text');
  const old=await p.evaluate(()=>JSON.stringify(state.overnightSelections));const originalName=saved.days[0].overnight.name;
  await p.getByRole('button',{name:'Find Plan B nearby',exact:true}).first().click();await p.locator('#quickParkResults').getByText(/nearby possibilities/).first().waitFor();assert.equal(await p.evaluate(()=>JSON.stringify(state.overnightSelections)),old);assert.ok(!(await p.locator('#quickParkResults .parkup-report strong').allTextContents()).includes(originalName));assert.equal(await p.locator('#roadRadius').inputValue(),'15');record('Plan B excludes the selected stop without changing the itinerary');await p.getByRole('button',{name:'Return to itinerary',exact:true}).click();await p.getByRole('button',{name:'Keep trip offline',exact:true}).waitFor();assert.equal(await p.evaluate(()=>detail),'d0');record('return from Plan B restores the same trip');
  await p.reload();await p.evaluate(()=>go('saved'));await p.getByText(/Offline itineraries \(1\)/).click();await p.getByText('Woolacombe · 2026-12-04 → 2026-12-06',{exact:true}).click();assert.ok(await p.getByRole('link',{name:'Navigate',exact:true}).count());assert.equal(await p.evaluate(()=>state.roadTrips.length),1);assert.ok(await p.getByText(/Saved 20.*(?:Estimated roads|Road-calculated at save time)/).count());record('offline snapshot survives reload and retains navigation links');

  await p.evaluate(()=>openTrip('d0'));
  await p.getByRole('button',{name:'Commit to trip',exact:true}).click();
  await p.locator('#commitJourneySheet').waitFor();
  assert.ok(await p.locator('#commitJourneySheet').getByText('Woolacombe',{exact:true}).isVisible());
  await p.getByRole('button',{name:'Cancel',exact:true}).click();
  assert.equal(await p.evaluate(()=>state.committedJourneys.length),0);
  await p.getByRole('button',{name:'Commit to trip',exact:true}).click();
  const preserved=await p.evaluate(()=>JSON.stringify({saved:state.saved,stops:state.stops,roadTrips:state.roadTrips,visited:state.visited}));
  await p.evaluate(()=>{window.__originalSet=Storage.prototype.setItem;Storage.prototype.setItem=function(){throw Error('Storage full');};});
  await p.getByRole('button',{name:'Confirm & go',exact:true}).click();
  assert.match(await p.locator('#commitJourneyError').innerText(),/Journey not saved/);
  assert.equal(await p.evaluate(()=>state.committedJourneys.length),0);
  await p.evaluate(()=>{Storage.prototype.setItem=window.__originalSet;delete window.__originalSet;});
  await p.getByRole('button',{name:'Confirm & go',exact:true}).click();
  await p.locator('#committedJourneys').waitFor();
  const committed=await p.evaluate(()=>structuredClone(state.committedJourneys[0]));
  assert.equal(committed.days.length,3);assert.ok(committed.days[0].overnight);assert.ok(committed.days[1].overnight);
  assert.equal(await p.evaluate(()=>state.activeJourneyId),committed.id);
  assert.equal(await p.evaluate(()=>JSON.stringify({saved:state.saved,stops:state.stops,roadTrips:state.roadTrips,visited:state.visited})),preserved);
  await p.evaluate(()=>{state.search.filters.start='2026-12-11';state.search.filters.end='2026-12-12';save();go('explore');});
  await p.getByRole('button',{name:'Resume journey',exact:true}).click();
  assert.deepEqual(await p.evaluate(()=>state.committedJourneys[0]),committed);
  assert.ok(await p.locator('#committedJourneys details[open]').count());
  assert.ok(await p.locator('#committedJourneys').getByRole('link',{name:'Navigate to stop',exact:true}).count());
  await p.reload();await p.evaluate(()=>go('saved'));
  assert.deepEqual(await p.evaluate(()=>state.committedJourneys[0]),committed);
  assert.ok(await p.locator('#committedJourneys details[open]').count());
  await p.evaluate(()=>{state.search.filters.start='2026-12-04';state.search.filters.end='2026-12-06';openTrip('d0');});
  await p.getByRole('button',{name:'Commit to trip',exact:true}).click();
  await p.getByRole('button',{name:'Confirm & go',exact:true}).click();
  assert.equal(await p.evaluate(()=>state.committedJourneys.length),1);
  assert.equal(await p.evaluate(()=>JSON.stringify({saved:state.saved,stops:state.stops,roadTrips:state.roadTrips,visited:state.visited})),preserved);
  record('commit summary, cancellation, storage fault recovery, saved route, reload, deduplication and existing private data');

  assert.deepEqual(errors,[]);record('no uncaught browser errors');await c.close();
 }finally{await b.close();}}}finally{server.close();fs.mkdirSync('evidence',{recursive:true});fs.writeFileSync('evidence/on-road-browser.json',JSON.stringify(results,null,2));}
})().catch(e=>{console.error(e);process.exit(1);});
