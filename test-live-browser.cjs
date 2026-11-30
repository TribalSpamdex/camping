// Browser test using the real downloaded OSM snapshot, no mocked stop records.
const fs=require('fs'),path=require('path'),http=require('http'),assert=require('node:assert/strict'),{chromium}=require('playwright');
(async()=>{const server=http.createServer((req,res)=>{const file=path.join(process.cwd(),req.url.split('?')[0]);try{const p=fs.statSync(file).isDirectory()?path.join(file,'index.html'):file;res.setHeader('Content-Type',p.endsWith('.js')?'application/javascript':p.endsWith('.json')?'application/json':'text/html');res.end(fs.readFileSync(p));}catch{res.statusCode=404;res.end();}});await new Promise(r=>server.listen(0,'127.0.0.1',r));const browser=await chromium.launch({...(process.env.ROAM_CHROME?{executablePath:process.env.ROAM_CHROME}:{}),headless:true,args:['--no-sandbox']});try{
 const c=await browser.newContext({viewport:{width:393,height:852},isMobile:true,hasTouch:true,serviceWorkers:'block'});
 await c.route(/^https:/,r=>r.abort());
 const baseline={settings:{home:'Barnstaple',lat:51.08,lon:-4.06,mpg:32,fuel:1.5,tank:65,height:2,length:4.9,width:1.85,stopRadius:30,selfContained:false},filters:{start:'2026-12-04',end:'2026-12-06',budget:150,maxDistance:200,fridayMax:120,nightly:25,accommodationBudget:50,accommodation:'free',query:'',mode:'all'},saved:[],stops:[],visited:[],history:[],supplies:[]};
 await c.addInitScript(x=>localStorage.setItem('roamCampervanV01',JSON.stringify(x)),baseline);
 const p=await c.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(90000);
 await p.goto('http://127.0.0.1:'+server.address().port);const start=Date.now();
 await p.getByRole('button',{name:'Find my trips →',exact:true}).click();
 await p.waitForFunction(()=>state.search&&!state.search.loading);
 const cards=p.locator('[onclick^="roamOpenDraft"]');await cards.first().waitFor();
 const count=await cards.count(),all=await p.evaluate(()=>[...document.querySelectorAll('[onclick^="roamOpenDraft"]')].map(el=>{const id=el.getAttribute('onclick').match(/d\d+/)[0];return {id,label:el.textContent,plan:roamDraft(id)}}));
 for(const {plan,label} of all){assert.ok(plan.draft);assert.equal(plan.plan.length,2);assert.ok(plan.plan.every(n=>n.stop));if(plan.paidFallback)assert.ok(label.includes('Paid alternative'));else assert.ok(plan.plan.every(n=>!n.stop.requiredPurchase));for(const n of plan.plan)if(n.stop.requiredPurchase){assert.ok(plan.paidFallback);assert.notEqual(n.mode,'free');}assert.ok(plan.plan.every(n=>n.stop.cost===null||n.stop.cost===0||plan.paidFallback));for(const n of plan.plan)if(n.mode==='free')assert.notEqual(n.stop.kind,'Campsite');assert.ok(plan.dayMiles[0]<=120.01);assert.ok(!plan.cost.over);for(const n of plan.plan)if(n.stop.kind==='Campsite')assert.notEqual(n.stop.cost,0);}
 const searchMs=Date.now()-start;
 await cards.first().click();assert.ok((await p.locator('#app').innerText()).includes('Draft itinerary — overnight permission'));assert.equal(await p.locator('.day').count(),3);await p.locator('.day .night-picker summary').first().click();assert.ok(await p.locator('.day .night-picker').first().getByRole('heading',{name:'Free stopovers',exact:true}).isVisible());assert.ok(await p.locator('.day .night-picker').first().getByRole('heading',{name:'Campsites',exact:true}).isVisible());
 const first=await p.evaluate(()=>roamPlan(detail));assert.ok(first.draft&&first.plan.every(n=>n.stop));
 assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);assert.deepEqual(errors,[]);
 fs.writeFileSync('evidence/live-discovery-browser.log',JSON.stringify({data:'real OSM mirror; external routing and fuel requests deliberately blocked',settings:baseline,shownDraftCards:count,confirmed:await p.evaluate(()=>state.search.ids.length),searchMs,example:first.plan.map(n=>({date:n.date,name:n.stop.name,reportedCost:n.stop.cost,evidence:n.stop.evidence})),browserErrors:errors},null,2));
 console.log(fs.readFileSync('evidence/live-discovery-browser.log','utf8'));await c.close();
}finally{await browser.close();server.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
