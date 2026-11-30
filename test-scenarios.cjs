// Reproducible realistic search matrix. An actionable empty state is recorded
// as a coverage gap, never counted as a complete-trip success.
const fs=require('fs'),path=require('path'),http=require('http'),assert=require('node:assert/strict'),{chromium}=require('playwright');
const scenarios=[
 {name:'Free-only weekend',accommodation:'free'},
 {name:'Mixed free/cheap weekend',nightModes:{'2026-12-04':'free','2026-12-05':'cheap'}},
 {name:'Beach weekend',query:'beach'},
 {name:'Golden Cap winter regression',query:'Golden Cap'},
 {name:'Cornwall beach weekend',query:'Cornwall beach'},
 {name:'Waterfalls and walking',query:'waterfall walk'},
 {name:'Wales weekend',query:'Wales',maxDistance:350,fridayMax:120},
 {name:'Best weather',mode:'weather'},
 {name:'Surprise Weekend',mode:'surprise'},
 {name:'Strict under GBP100',query:'under £100',strictBudget:true,budget:100},
 {name:'Five-day trip',end:'2026-12-08'},
 {name:'Day trip',end:'2026-12-04'},
 {name:'Strict destination distance',query:'Wales',maxDistance:100},
 {name:'Strict first-evening distance',fridayMax:1},
 {name:'Invalid reversed dates',end:'2026-12-01',invalid:true},
 {name:'Tall converted campervan',settings:{height:3.5,length:7.5,weight:3300}}
];
(async()=>{const server=http.createServer((req,res)=>{let file=path.join(process.cwd(),req.url.split('?')[0]);try{if(fs.statSync(file).isDirectory())file=path.join(file,'index.html');res.setHeader('Content-Type',file.endsWith('.js')?'application/javascript':'text/html');res.end(fs.readFileSync(file));}catch{res.statusCode=404;res.end();}});await new Promise(r=>server.listen(0,'127.0.0.1',r));const b=await chromium.launch({...(process.env.ROAM_CHROME?{executablePath:process.env.ROAM_CHROME}:fs.existsSync('/tmp/roam-headless/chrome-headless-shell-linux64/chrome-headless-shell')?{executablePath:'/tmp/roam-headless/chrome-headless-shell-linux64/chrome-headless-shell'}:{}),args:['--no-sandbox']});const outcomes=[];
try{for(const test of scenarios){console.log('Running scenario:',test.name);const c=await b.newContext({viewport:{width:393,height:852},isMobile:true,hasTouch:true,serviceWorkers:'block'});await c.route(/^https:/,r=>r.abort());await c.addInitScript(t=>localStorage.setItem('roamCampervanV01',JSON.stringify({settings:{home:'Barnstaple',lat:51.08,lon:-4.06,mpg:30,fuel:1.5,tank:70,parkingBays:1,selfContained:true,weight:3000,length:5,height:2.1,width:1.9,...t.settings},filters:{start:'2026-12-04',end:'2026-12-06',budget:250,maxDistance:200,fridayMax:120,query:'',mode:'all',accommodation:'any',...t},saved:[],visited:[],stops:[],supplies:[],history:[]})),test);const p=await c.newPage();p.setDefaultTimeout(10000);const errors=[];p.on('pageerror',e=>errors.push(e.message));await p.goto('http://127.0.0.1:'+server.address().port);await p.getByRole('button',{name:'Find my trips →',exact:true}).click();if(test.invalid){assert.ok((await p.locator('#app').innerText()).includes('Choose valid trip dates'));outcomes.push({scenario:test.name,outcome:'invalid_dates_rejected'});await c.close();continue;}
await p.waitForFunction(()=>state.search&&!state.search.loading&&(document.body.innerText.includes('places to explore')||document.body.innerText.includes('No trips match all your limits')||document.body.innerText.includes('draft trips to explore')),null,{timeout:60000});const data=await p.evaluate(()=>({ids:state.search.ids,drafts:document.querySelectorAll('[onclick^="roamOpenDraft"]').length,filters:state.search.filters,plans:state.search.ids.map(id=>({id,destinationMi:miles(findDest(id)),...roamPlan(id)}))}));assert.equal(new Set(data.ids).size,data.ids.length);for(const plan of data.plans){assert.equal(plan.plan.length,Math.round((Date.parse(data.filters.end)-Date.parse(data.filters.start))/86400000));assert.ok(plan.plan.every(n=>n.stop&&n.stop.cost!==null&&['official','personal'].includes(n.stop.evidence)));assert.ok(plan.destinationMi<=+data.filters.maxDistance);if(data.filters.strictBudget)assert.equal(plan.cost.unknown.length,0);if(plan.dayMiles.length>1)assert.ok(plan.dayMiles[0]<=data.filters.fridayMax+.01);}
assert.deepEqual(errors,[]);outcomes.push({scenario:test.name,outcome:data.ids.length?'complete_priced_nights':data.drafts?'draft_options_only':'coverage_gap_actionable_empty',count:data.ids.length,draftCount:data.drafts,start:data.filters.start,end:data.filters.end,example:data.plans[0]?{id:data.plans[0].id,nights:data.plans[0].plan.map(n=>({date:n.date,name:n.stop.name,cost:n.stop.cost,source:n.stop.website}))}:null});await c.close();}
fs.writeFileSync('evidence/scenario-matrix.json',JSON.stringify(outcomes,null,2));console.log(JSON.stringify(outcomes.map(({scenario,outcome,count})=>({scenario,outcome,count})),null,2));console.log('Complete-trip scenarios:',outcomes.filter(x=>x.outcome==='complete_priced_nights').length,'Draft-only scenarios:',outcomes.filter(x=>x.outcome==='draft_options_only').length,'Coverage gaps:',outcomes.filter(x=>x.outcome==='coverage_gap_actionable_empty').length,'Invalid dates:',outcomes.filter(x=>x.outcome==='invalid_dates_rejected').length);
}catch(e){console.error(e);process.exitCode=1;}finally{await b.close();server.close();}})();
