const {test}=require('node:test'),A=require('node:assert/strict'),fs=require('fs'),vm=require('vm'),E=require('../roam-engine'),F=require('../flexible-parkups')(E),O=require('../overnight-options')(E,F),R=require('../on-road')(E);
const point={lat:51.1,lon:-4.1},s={mpg:30,fuel:1.5,stopRadius:30,height:2,width:1.9,length:5,weight:3000,selfContained:true},f={start:'2026-12-04',end:'2026-12-06',fridayMax:100,maxDistance:300,nightly:25,accommodationBudget:80};
const row=(id,n=0,extra={})=>({...point,id,name:id,lat:point.lat+n*.004,cost:0,evidence:'official',kind:'Overnight parking',tags:{},...extra});
const primary=row('primary'),second=row('second',8),plan=[{date:f.start,mode:'free',stop:primary},{date:'2026-12-05',mode:'free',stop:second}];
const request=extra=>O.backups({rows:[row('a',1),row('b',2),row('c',3),row('d',4)],origin:point,target:point,night:plan[0],plan,filters:f,settings:s,...extra});
test('source-backed free nights now have three distinct nearby backups without moving other nights',()=>{
 const before=structuredClone(plan),x=request();A.equal(x.length,3);A.ok(x.every(x=>E.nightCharge(x)===0));A.deepEqual(plan,before);
 A.equal(request({rows:[second,primary,row('duplicate',.1),row('one',1),row('alias',1.01)]}).length,1);
});
test('paid and campsite backups follow the selected night mode and price cap',()=>{
 const p=plan.map((n,i)=>i? n:{...n,mode:'campsite',stop:row('camp',0,{cost:20,kind:'Campsite'})}),rows=[row('free',1),row('paid',2,{cost:15}),row('camp-fit',3,{cost:22,kind:'Campsite'}),row('camp-too-high',4,{cost:30,kind:'Campsite'})];
 A.deepEqual(request({rows,night:p[0],plan:p}).map(x=>x.id),['camp-fit']);A.deepEqual(request({rows}).map(x=>x.id),['free']);
});
test('strict budget rejects unknown permission or prices and cumulative accommodation overrun',()=>{
 const lead=row('report',2,{evidence:'community',reportedOvernight:true}),p=plan.map((n,i)=>i? n:{...n,mode:'any',stop:row('paid',0,{cost:20})});
 A.equal(request({rows:[lead],filters:{...f,strictBudget:true}}).length,0);
 A.equal(request({rows:[row('expensive',1,{cost:22})],plan:p,night:p[0],filters:{...f,accommodationBudget:21}}).length,0);
});
test('prohibitions, winter closures, size limits and actual no-return windows exclude backups',()=>{
 const a=row('a',1,{noReturnHours:168}),recent={...a,stayHistory:[{id:'event',date:'2026-12-03',paid:0}],visited:true};
 A.equal(request({rows:[a],recentStays:[recent]}).length,0);
 A.equal(request({rows:[row('closed',1,{closedMonths:[12]}),row('low',2,{tags:{maxheight:'1.8'}}),row('banned',3,{permission:'Not permitted'})]}).length,0);
 A.equal(request({blocked:[row('a',1),row('b',2),row('c',3),row('d',4)]}).length,0);
});
test('whole-route rejection and missing local coverage return fewer options instead of distant filler',()=>{
 A.equal(request({accept:()=>false}).length,0);A.equal(request({rows:[row('far',100)]}).length,0);
 A.equal(request({rows:[row('only',1)]}).length,1);A.equal(request({night:{...plan[0],stop:null}}).length,0);
});
test('possible park-ups remain unknown-cost backups and are excluded from strict mode and paid nights',()=>{
 const possible=[row('possible',1,{cost:null,strictFree:false,status:'layby_tariff_unknown',parkingFeeReported:null,evidence:'lead'})];
 const x=request({rows:[],possible});A.equal(x.length,1);A.equal(x[0].cost,null);A.equal(x[0].flexible,true);
 A.equal(request({rows:[],possible,filters:{...f,strictBudget:true}}).length,0);
 A.equal(request({rows:[],possible,night:{...plan[0],mode:'campsite'}}).length,0);
 A.equal(request({rows:[],possible,possibleBlocked:[possible[0]]}).length,0);
});
test('facilities distinguish unknown from unavailable and apply seasonal opening to the chosen date',()=>{
 const x={facilityStatus:{toilets:{status:'yes',closedMonths:[12],note:'Summer only'},showers:'no',water:'yes'}};
 A.deepEqual(O.facilities(x,'2026-12-05').map(x=>x.status),['no','no','yes','unknown','unknown']);A.equal(O.facilities(x,'2026-06-05')[0].status,'yes');
 A.ok(!O.savedDetails({},f.start).facilitySummary);
});
const review=JSON.parse(fs.readFileSync('scripts/overnight-review-1.1.49.json')),data=JSON.parse(fs.readFileSync('overnight-verified.json')),byId=id=>data.stops.find(x=>x.id===id);
test('review adds fifteen independently sourced stops and both runtime mirrors agree',()=>{
 A.equal(review.records.length,15);A.ok(data.stops.length>=224);A.equal(new Set(data.stops.map(x=>x.id)).size,data.stops.length);
 const ctx={};vm.createContext(ctx);vm.runInContext(fs.readFileSync('overnight-verified.js','utf8')+';globalThis.data=ROAM_STOPS',ctx);A.deepEqual(JSON.parse(JSON.stringify(ctx.data)),data);
 for(const x of review.records){A.ok(x.website.startsWith('https://'));A.ok(x.locationSource.startsWith('https://'));A.ok(x.coordinatePrecision);A.ok(x.accessNote);A.notEqual(x.cost,0);}
});
test('operator campsite permission with unknown quote is usable only as a provisional paid option',()=>{
 const x=E.pricedStop(byId('review-portesham'),f.start);A.equal(E.evidence(x),false);A.equal(E.nightCharge(x),null);A.equal(E.draftEligible(x,s,f.start,'campsite',25,true),true);A.equal(E.draftEligible(x,s,f.start,'free',25,true),false);
 const b=E.pricedStop(byId('review-bagwell'),f.start);A.equal(b.guide.min,27.5);A.equal(E.nightCharge(b),null);A.ok(!E.publishedGuide(b,'2027-06-01'));
 A.equal(E.fits(byId('review-woodlands-devils-bridge'),s,f.start),false);
});
test('operator navigation points avoid organisation headquarters and postcode-only routing',()=>{
 A.equal(byId('review-fls-back-o-bennachie').lat,57.309933454);A.equal(O.navigationTarget(byId('review-portesham')),'Portesham Dairy Farm Campsite');
 A.equal(byId('review-aberystwyth-rfc').lat,52.41019);A.equal(byId('review-aberystwyth-rfc').lon,-4.07385);
});
test('selected backup set and public facility/direction details survive offline restore and sharing',()=>{
 const stop=byId('review-portesham'),p={plan:[{date:f.start,mode:'campsite',stop,alternatives:[row('unselected',1)],backupOptions:[byId('review-bagwell')]}],mi:50,cost:{subtotal:20,unknown:['overnight quote']},dayMiles:[20,30],dayMinutes:[30,50]};
 const x=R.snapshot({...point,id:'test',name:'Trip'},{...f,end:'2026-12-05'},p,[]),restored=R.restore(x);A.equal(restored.days[0].backups.length,1);A.equal(restored.days[0].backups[0].name,'Bagwell Farm Touring Park');
 A.ok(restored.days[0].overnight.facilitySummary.includes('Showers: available'));A.ok(R.text(restored).includes('500 yards'));
 A.ok(R.navigation(restored.days[0].overnight).includes('destination=Portesham%20Dairy%20Farm%20Campsite'));A.equal(restored.days[0].overnight.cost,null);
});
test('saved backup selection updates adjacent legs, preserves other nights and removes stale timings',()=>{
 const p={plan:[{date:f.start,mode:'free',stop:primary,backupOptions:[row('backup',3)]},{date:'2026-12-05',mode:'free',stop:second}],mi:30,cost:{subtotal:10,unknown:[],extra:[]},dayMiles:[10,10,10],dayMinutes:[15,15,15],timingNotes:['old0','old1','old2']};
 const x=R.snapshot({...point,id:'trip',name:'Trip'},f,p,[null,point,point]),y=R.useBackup(x,0,0,point,s);
 A.equal(y.days[0].overnight.name,'backup');A.deepEqual(y.days[1].overnight,x.days[1].overnight);A.equal(y.days[2].timing,'old2');A.ok(!y.days[0].timing&&!y.days[1].timing);A.equal(x.days[0].overnight.name,'primary');A.equal(y.edit.kind,'backup');A.ok(R.restore(y));
});
