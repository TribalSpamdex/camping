const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),E=require('./roam-engine.js');
let n=0;const test=(name,fn)=>{fn();n++;console.log('PASS',name)};
const home={lat:51.08,lon:-4.06},dest={lat:51.2,lon:-4.08},s={mpg:30,fuel:1.5,tank:60,fuelLevel:20,reserve:10,campBudget:20,stopRadius:30,height:2.5,type:'Diesel'},dt='2026-12-04',f={fridayMax:100,nightly:20,accommodationBudget:20,accommodation:'free',budget:100};
const row={type:'way',id:1,...home,tags:{amenity:'parking',overnight:'yes',fee:'no'}};
const free={...E.classify(row),id:'a',evidence:'official'},paid={...free,id:'b',lat:51.19,cost:12,kind:'Campsite'};
test('imperial MPG',()=>assert.equal(E.litres(30,30),4.54609));
test('no invalid MPG',()=>assert.equal(E.litres(30,0),null));
test('parking permission is not sleeping permission',()=>assert.equal(E.classify({...row,tags:{amenity:'parking',motorhome:'yes'}}),null));
test('explicit prohibition wins',()=>assert.equal(E.classify({...row,tags:{...row.tags,vehicle:'no'}}),null));
test('unknown price',()=>assert.equal(E.classify({...row,tags:{overnight:'yes'}}).cost,null));
test('pub fee tag is not free accommodation',()=>assert.equal(E.classify({...row,tags:{...row.tags,amenity:'pub'}}).cost,null));
test('free mode excludes map-only tags',()=>assert.equal(E.match(E.classify(row),'free',20),false));
test('conditional price',()=>assert.equal(E.classify({...row,tags:{...row.tags,'fee:conditional':'yes'}}).cost,null));
test('ambiguous charge',()=>assert.equal(E.parseCharge('£10'),null));
test('exact nightly charge',()=>assert.equal(E.parseCharge('£10/night'),10));
test('vehicle restriction',()=>assert.equal(E.fits({...free,tags:{maxheight:'2'}},s,dt),false));
test('missing vehicle dimension',()=>assert.equal(E.fits({...free,tags:{maxwidth:'2.5'}},s,dt),false));
test('June closure',()=>assert.equal(E.fits({...free,closedJune:true},s,'2027-06-04'),false));
test('expired scheme',()=>assert.equal(E.fits({...free,validUntil:'2026-11-30'},s,dt),false));
test('mixed preference',()=>assert.deepEqual(E.choose([free,paid],home,dest,[dt,'2026-12-05'],{...f,nightModes:{'2026-12-05':'cheap'}},s).map(x=>x.stop?.id),['a','b']));
test('nightly cap',()=>assert.equal(E.choose([paid],home,dest,[dt],{...f,accommodation:'cheap',nightly:5},s)[0].stop,null));
test('first-night cap',()=>assert.equal(E.choose([paid],home,dest,[dt],{...f,accommodation:'cheap',fridayMax:1},s)[0].stop,null));
test('invalid explicit override is rejected',()=>assert.equal(E.choose([free],home,dest,[dt],f,s,{[dt]:'not-present'})[0].stop,null));
test('no repeating same overnight by default',()=>assert.equal(E.choose([free],home,dest,[dt,'2026-12-05'],f,s)[1].stop,null));
test('return mileage',()=>assert.equal(E.itineraryMiles(home,dest,[]),E.road(home,dest)*2));
test('detour cost included',()=>assert.ok(E.itineraryMiles(home,dest,[{stop:{lat:51.1,lon:-4.25}}])>E.road(home,dest)*2));
test('unknown cost visible',()=>assert.ok(E.budget(100,[{stop:null}],s,f).unknown.includes('1 overnight cost(s)')));
test('zero food valid',()=>assert.equal(E.budget(100,[],s,{...f,food:0}).extra.find(x=>x[0]==='food')[1],0));
test('pub spend included',()=>assert.equal(E.budget(0,[],s,{...f,pubSpend:15}).subtotal,15));
test('budget over',()=>assert.equal(E.budget(1000,[],s,f).over,true));
test('no unnecessary fuel purchase',()=>assert.equal(E.fuelRange(30,s).purchase,0));
test('reserve maintained',()=>assert.ok(E.fuelRange(300,s).purchase>0));
test('invalid tank input',()=>assert.equal(E.fuelRange(30,{...s,fuelLevel:99}),null));
const now=Date.parse('2026-11-29T12:00:00Z'),stamp='2026-11-29T10:00:00Z',feed={source_generated_at:stamp,stations:[{...home,id:'a',prices:{B7S:{pence_per_litre:150,submitted_at:stamp}}},{...home,id:'b',prices:{E10:{pence_per_litre:140,submitted_at:stamp}}}]};
test('fuel grade',()=>assert.equal(E.stations(feed,home,s,now).length,1));
test('stale fuel',()=>assert.equal(E.stations(feed,home,s,now+4*86400000).length,0));
test('detour economics',()=>assert.equal(E.bestStation([{id:'a',mi:0,unit:1.5},{id:'b',mi:9,unit:1.49}],s,20).id,'a'));
const html=fs.readFileSync('index.html','utf8'),script=html.match(/<script>\s*([\s\S]+)<\/script>/)[1],version=JSON.parse(fs.readFileSync('version.json')).version;
test('version consistency',()=>{assert.ok(html.includes('Planner V'+version));assert.ok(script.includes("VERSION='"+version+"'"));assert.ok(fs.readFileSync('sw.js','utf8').includes("VERSION='"+version+"'"))});
test('app and worker syntax',()=>{new vm.Script(script);new vm.Script(fs.readFileSync('sw.js','utf8'))});
const nodes={},store={'roamCampervanV01':JSON.stringify({saved:['d0'],visited:[],stops:[],settings:{mpg:35},filters:{start:dt,end:'2026-12-06',budget:200},search:null})};
const ctx={console,structuredClone,Date,Math,JSON,AbortSignal,URL,Response,setTimeout:()=>0,clearTimeout:()=>{},fetch:async()=>{throw Error('offline fixture')},localStorage:{getItem:k=>store[k]||null,setItem:(k,v)=>store[k]=v},document:{addEventListener:()=>{},getElementById:id=>nodes[id]??=( {innerHTML:'',value:''}),querySelectorAll:()=>[]},navigator:{},scrollTo:()=>{},scrollY:0,RoamEngine:E,vehicleMatches:require("./vehicle-lookup.js")};ctx.RoamOnRoad=require('./on-road')(E);ctx.RoamPhotography=require('./photo-renderer');ctx.RoamDiscovery=require('./destination-discovery');ctx.RoamAccess=require('./destination-access');ctx.ROAM_LAND_AREAS=require('./destination-land');ctx.RoamActivities=require('./activity-details');ctx.ROAM_ACTIVITY_DATA=require('./activity-data');ctx.RoamFeedback=require('./trip-feedback');ctx.RoamDayPlanner=require('./day-planner');ctx.RoamOvernight=require('./overnight-options')(E,require('./flexible-parkups')(E));ctx.window=ctx;ctx.queueMicrotask=queueMicrotask;ctx.RoamRoutes={outbound:async()=>false,itinerary:async()=>{throw Error('offline')},coords:p=>p.map(x=>x.lat+','+x.lon).join(';'),status:'offline'};vm.createContext(ctx);vm.runInContext(fs.readFileSync('overnight-verified.js','utf8'),ctx);vm.runInContext(fs.readFileSync('photo-data.js','utf8'),ctx);vm.runInContext(fs.readFileSync('destination-visits.js','utf8'),ctx);
test('offline app boots and preserves prior storage',()=>{vm.runInContext(script,ctx);assert.ok(nodes.app.innerHTML.includes('Less planning'));assert.equal(vm.runInContext('state.saved[0]',ctx),'d0');assert.equal(vm.runInContext('state.settings.mpg',ctx),35)});
test('overnight and cost UI rendered',()=>{assert.ok(nodes.app.innerHTML.includes('Overnight preferences'));assert.ok(nodes.app.innerHTML.includes('Maximum total trip budget'));assert.ok(nodes.app.innerHTML.includes('Required pub spend'))});
test('saved and settings screens render',()=>{vm.runInContext("go('saved')",ctx);assert.ok(nodes.app.innerHTML.includes('Woolacombe'));vm.runInContext("go('settings')",ctx);assert.ok(nodes.app.innerHTML.includes('Check app update'))});
test('day trip includes return',()=>{const h=vm.runInContext("state.filters.end=state.filters.start;dayPlan(findDest('d0'),0,1)",ctx);assert.ok(h.includes('~'+Math.round(E.road(home,{lat:51.171,lon:-4.207})*2)+' miles'))});
test('unknown nights remain visible',()=>{vm.runInContext("state.filters.end='2026-12-06';state.filters.accommodation='free';detail='d0';page='trip';render()",ctx);assert.ok(nodes.app.innerHTML.includes('No suitable stop found'));assert.ok(nodes.app.innerHTML.includes('Incomplete subtotal'))});
test('named destination filter',()=>{assert.equal(vm.runInContext("state.filters.query='Bude';qualifies(findDest('d0'))",ctx),false)});
test('forecast identity requires matching coordinates',()=>{assert.equal(vm.runInContext("forecastPoint(findDest('d0')).id",ctx),'d0');assert.equal(vm.runInContext("forecastPoint({id:'d0',lat:51.755,lon:-3.585}).id",ctx),'forecast:51.7550,-3.5850')});
console.log(n+' tests passed (logic and simulated DOM; not physical iPhone).');

const match=require('./vehicle-lookup.js');const fixture={"makes":[{"name":"Toyota","models":[{"name":"Alphard","yearStart":2002,"yearEnd":2007,"generations":[{"name":"Alphard (2002)","yearStart":2002,"yearEnd":2007,"bodyType":null,"engines":[{"label":"2.4L 4AT FWD (160 HP)","fuelType":"Gasoline","cylinders":4,"displacementCc":2364,"powerHp":160,"torqueNm":221,"transmission":"4-speed automatic","drivetrain":"Front Wheel Drive","zeroToHundredKmhS":null,"topSpeedKmh":null,"fuelEconomyCombinedL100":null,"lengthMm":4841,"widthMm":1806,"heightMm":1935,"wheelbaseMm":2901,"curbWeightKg":1910,"specs":{"ENGINE SPECS / Cylinders":"L4","ENGINE SPECS / Displacement":"2364 cm3 (144 ci)","ENGINE SPECS / Power":"117.7 KW @ 5600 RPM160 HP @ 5600 RPM158 BHP @ 5600 RPM","ENGINE SPECS / Torque":"163 lb-ft @ 4000 RPM221 Nm @ 4000 RPM","ENGINE SPECS / Fuel System":"Multipoint Injection","ENGINE SPECS / Fuel":"Gasoline","ENGINE SPECS / Fuel capacity":"18.5 gallons (70.0 L)","TRANSMISSION SPECS / Drive Type":"Front Wheel Drive","TRANSMISSION SPECS / Gearbox":"4-speed automatic","BRAKES SPECS / Front":"Ventilated Discs","BRAKES SPECS / Rear":"Discs","TIRES SPECS / Tire Size":"205/65 R16","DIMENSIONS / Length":"190.6 in (4841 mm)","DIMENSIONS / Width":"71.1 in (1806 mm)","DIMENSIONS / Height":"76.2 in (1935 mm)","DIMENSIONS / Front/rear Track":"61.8/61 in (1,570/1,549 mm)","DIMENSIONS / Wheelbase":"114.2 in (2901 mm)","DIMENSIONS / Ground Clearance":"6.2 in (157 mm)","WEIGHT SPECS / Unladen Weight":"4211 lbs (1910 kg)"}},{"label":"3.0L 4AT FWD (220 HP)","fuelType":"Gasoline","cylinders":6,"displacementCc":2995,"powerHp":220,"torqueNm":310,"transmission":"4-speed automatic","drivetrain":"Front Wheel Drive","zeroToHundredKmhS":null,"topSpeedKmh":null,"fuelEconomyCombinedL100":null,"lengthMm":4841,"widthMm":1806,"heightMm":1935,"wheelbaseMm":2901,"curbWeightKg":1910,"specs":{"ENGINE SPECS / Cylinders":"V6","ENGINE SPECS / Displacement":"2995 cm3 (183 ci)","ENGINE SPECS / Power":"161.8 KW @ 5800 RPM220 HP @ 5800 RPM217 BHP @ 5800 RPM","ENGINE SPECS / Torque":"229 lb-ft @ 4400 RPM310 Nm @ 4400 RPM","ENGINE SPECS / Fuel System":"Multipoint Injection","ENGINE SPECS / Fuel":"Gasoline","ENGINE SPECS / Fuel capacity":"18.5 gallons (70.0 L)","TRANSMISSION SPECS / Drive Type":"Front Wheel Drive","TRANSMISSION SPECS / Gearbox":"4-speed automatic","BRAKES SPECS / Front":"Ventilated Discs","BRAKES SPECS / Rear":"Discs","TIRES SPECS / Tire Size":"205/65 R16","DIMENSIONS / Length":"190.6 in (4841 mm)","DIMENSIONS / Width":"71.1 in (1806 mm)","DIMENSIONS / Height":"76.2 in (1935 mm)","DIMENSIONS / Front/rear Track":"61.8/61 in (1,570/1,549 mm)","DIMENSIONS / Wheelbase":"114.2 in (2901 mm)","DIMENSIONS / Ground Clearance":"6.2 in (157 mm)","WEIGHT SPECS / Unladen Weight":"4211 lbs (1910 kg)"}},{"label":"2.4L CVT FWD (131 HP)","fuelType":"Hybrid","cylinders":4,"displacementCc":2362,"powerHp":131,"torqueNm":190,"transmission":"CVT","drivetrain":"All Wheel Drive","zeroToHundredKmhS":null,"topSpeedKmh":null,"fuelEconomyCombinedL100":null,"lengthMm":4841,"widthMm":1806,"heightMm":1935,"wheelbaseMm":2901,"curbWeightKg":2000,"specs":{"ENGINE SPECS / Cylinders":"L4","ENGINE SPECS / Displacement":"2362 cm3 (144 ci)","ENGINE SPECS / Power":"96.4 KW @ 5600 RPM131 HP @ 5600 RPM129 BHP @ 5600 RPM","ENGINE SPECS / Torque":"140 lb-ft @ 4000 RPM190 Nm @ 4000 RPM","ENGINE SPECS / Fuel System":"Multipoint Injection","ENGINE SPECS / Fuel":"Hybrid","ENGINE SPECS / Fuel capacity":"18.5 gallons (70.0 L)","TRANSMISSION SPECS / Drive Type":"All Wheel Drive","TRANSMISSION SPECS / Gearbox":"CVT","BRAKES SPECS / Front":"Ventilated Discs","BRAKES SPECS / Rear":"Discs","TIRES SPECS / Tire Size":"205/65 R16","DIMENSIONS / Length":"190.6 in (4841 mm)","DIMENSIONS / Width":"71.1 in (1806 mm)","DIMENSIONS / Height":"76.2 in (1935 mm)","DIMENSIONS / Front/rear Track":"61.8/61 in (1,570/1,549 mm)","DIMENSIONS / Wheelbase":"114.2 in (2901 mm)","DIMENSIONS / Ground Clearance":"6.2 in (157 mm)","WEIGHT SPECS / Unladen Weight":"4409 lbs (2000 kg)"}}]}]}]}]};
assert.equal(match(fixture,'Toyota','Alphard',2003).length,3);assert.equal(match(fixture,'Toyota','Alphard',2003)[0].tank,70);assert.equal(match(fixture,'Toyota','Alphard',2003)[0].mpg,27.4);assert.equal(match(fixture,'Toyota','Alphard',1990).length,0);console.log('4 vehicle lookup assertions passed');

assert.ok(!nodes.app.innerHTML.includes('id="homeLat" type="number"'));vm.runInContext("go('settings')",ctx);assert.ok(nodes.app.innerHTML.includes('placeholder="Enter address or UK postcode"'));assert.ok(nodes.app.innerHTML.includes('type="hidden" id="homeLat"'));vm.runInContext("go('stops')",ctx);assert.ok(nodes.app.innerHTML.includes('id="stopAddress"'));console.log('4 address UI assertions passed');

vm.runInContext("go('settings')",ctx);assert.ok(nodes.app.innerHTML.includes('Update App'));assert.ok(nodes.app.innerHTML.includes('Installed version '+version));assert.equal(vm.runInContext('state.settings.mpg',ctx),35);console.log('3 update UI and retention assertions passed');

vm.runInContext("state.search={ids:[],remaining:[],filters:{...state.filters,strictBudget:true},version:VERSION};go('results')",ctx);assert.ok(nodes.app.innerHTML.includes('No trips match all your limits'));vm.runInContext("state.search.loading=true;render()",ctx);assert.ok(nodes.app.innerHTML.includes('Finding destinations'));console.log('2 search feedback assertions passed');

assert.equal(match(fixture,'Toyota','Alhpard',2003).length,3);assert.ok(nodes.app.innerHTML.includes('Finding destinations'));vm.runInContext("state.settings.home='Barnstaple';state.filters.query='';state.filters.budget=200;state.filters.maxDistance=200;state.filters.mode='all';state.filters.end=state.filters.start;state.search=null",ctx);(async()=>{await vm.runInContext('search()',ctx);assert.ok(vm.runInContext('state.search.ids.length',ctx)>0,'offline search must return destinations');console.log('PASS end-to-end offline search');})().catch(e=>{console.error(e);process.exitCode=1});

assert.ok(match(fixture,'Toyota','Alphard',2003)[0].label.startsWith('2003 Alphard'));assert.equal(typeof ctx.roamFindTrips,'function');

assert.ok(fs.readFileSync('index.html','utf8').includes('p.plan.every(n=>n.stop)'));assert.ok(fs.readFileSync('index.html','utf8').includes('Change overnight stop · free &amp; campsites'));

// Regression: a 157-mile trip must not select a park-up 12 miles from home.
test('long first evening makes meaningful progress towards the destination',()=>{
 const origin={lat:51,lon:-2},target={lat:52.8,lon:-2},mk=(id,lat)=>({id,name:id,lat,lon:-2,evidence:'official',kind:'Overnight parking',cost:0,tags:{}}),nearHome=mk('near-home',51.14),onRoute=mk('on-route',52.18),nearTarget=mk('near-target',52.65),settings={...s,stopRadius:30},filters={...f,fridayMax:120,maxDistance:200};
 assert.equal(E.choose([nearHome,onRoute],origin,target,[dt],filters,settings)[0].stop?.id,'on-route');
 assert.equal(E.choose([nearHome],origin,target,[dt],filters,settings)[0].stop,null);
 assert.equal(E.choose([nearHome,onRoute,nearTarget],origin,target,[dt],{...filters,fridayMax:200},settings)[0].stop?.id,'near-target');
 assert.equal(E.choose([nearHome],origin,target,[dt],{...filters,fridayMax:15},settings)[0].stop?.id,'near-home');
 assert.equal(E.overnightPosition(157,12,145,120,30,true),false);
 assert.equal(E.overnightPosition(157,115,42,120,30,true),true);
 assert.equal(E.overnightPosition(157,130,27,120,30,true),false);
});

test('route discovery accepts meaningful shorter progress without sleeping near home',()=>{assert.equal(E.overnightPosition(157,70,87,120,30,true),true);assert.equal(E.overnightPosition(157,12,145,120,30,true),false);assert.equal(E.overnightPosition(157,130,27,120,30,true),false);const a=E.firstNightAreas({lat:51.08,lon:-4.06},{lat:51.8,lon:-3.6},100);assert.equal(a.length,2);assert.ok(a.every(E.coord));assert.ok(a.every(x=>x.lon>-4.06));});
