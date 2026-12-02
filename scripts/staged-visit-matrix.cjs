/* Offline acceptance evidence for staged destinations. Not live routing,
 * availability, pricing, or complete app search simulation. */
const fs=require('node:fs'),A=require('node:assert/strict'),E=require('../roam-engine'),F=require('../flexible-parkups')(E);
const read=p=>JSON.parse(fs.readFileSync(p,'utf8'));
const destinations=read('scripts/destination-visit-review.json'),curated=read('overnight-verified.json').stops;
const flexible=F.merge(F.validate(read('flexible-parkups.json')),F.validate(read('flexible-rest-supplement.json')));
const exclusions=read('overnight-exclusion-reports.json');
const visitProhibitions=destinations.filter(x=>x.overnight==='prohibited').map(x=>({lat:x.lat,lon:x.lon,name:x.accessName}));
const blocked=[...exclusions,...visitProhibitions,...curated.filter(x=>x.prohibited||x.requiredPurchase||x.hostTermsUnknown||E.nightCharge(x)>0||x.kind==='Campsite')];
const allowed=curated.filter(x=>!visitProhibitions.some(p=>E.distance(p,x)<.15));
const origins=[{name:'Barnstaple',lat:51.08,lon:-4.06},{name:'Bristol',lat:51.4545,lon:-2.5879}];
const profiles=[{name:'compact self-contained',height:2,width:1.9,length:5,weight:3000,selfContained:true},{name:'high roof self-contained',height:2.8,width:2.1,length:6,weight:3400,selfContained:true}];
const start='2026-12-04',date=i=>new Date(Date.parse(start)+86400000*i).toISOString().slice(0,10);
const matrix=[];
for(const d of destinations)for(const home of origins)for(const v of profiles)for(const cap of [60,120,200])for(const count of [1,2,5]){
 const ds=Array.from({length:count},(_,i)=>date(i)),s={...v,stopRadius:30,mpg:30,fuel:1.5};
 const f={start,end:date(count),fridayMax:cap,maxDistance:350,accommodation:'free',nightly:0,accommodationBudget:0,budget:500};
 const strict=E.choose(allowed,home,d,ds,f,s),reported=E.choose(allowed,home,d,ds,f,s,{},true);
 const p=F.completePlan(flexible,reported,home,d,s,f,{},blocked);
 const filled=p.filter(n=>n.stop),sourceBacked=filled.filter(n=>E.evidence(n.stop)),knownFree=filled.filter(n=>E.nightCharge(n.stop)===0),unknown=filled.filter(n=>E.nightCharge(n.stop)===null);
 const nStrict=strict.filter(n=>n.stop).length, nReported=reported.filter(n=>n.stop).length;
 A.equal(p.length,count);A.ok(nStrict<=nReported||nStrict<=filled.length,'review ranking/beam regression');
 A.ok(filled.every((n,i)=>filled.slice(0,i).every(m=>E.distance(m.stop,n.stop)>=.1)));
 A.ok(filled.every(n=>n.stop.kind!=='Campsite'&&!n.stop.requiredPurchase));
 A.ok(filled.every(n=>!visitProhibitions.some(x=>E.distance(x,n.stop)<.10)));
 A.ok(filled.every(n=>E.nightCharge(n.stop)===0||n.stop.flexible&&E.nightCharge(n.stop)===null));
 if(p[0].stop)A.ok(E.road(home,p[0].stop)<=cap+.001);
 const cost=E.budget(E.itineraryMiles(home,d,p),p,s,f);
 if(unknown.length||filled.length<count)A.ok(cost.unknown.some(x=>x.includes('overnight cost')));
 const status=nStrict===count?'source_backed_complete':nReported===count?'reported_free_complete':filled.length===count?'possible_complete_unknown_price':filled.length?'partial':'unresolved';
 matrix.push({id:d.proposedId,place:d.place,origin:home.name,vehicle:v.name,firstEveningCap:cap,nights:count,status,sourceBacked:sourceBacked.length,reportedOrConfirmedFree:knownFree.length,unknownPrice:unknown.length,unfilled:count-filled.length,knownEstimatedSubtotal:Math.round(cost.subtotal*100)/100,unknownCosts:cost.unknown,budgetOver:cost.over,stops:p.map(n=>({date:n.date,id:n.stop?.id??null,price:n.stop?E.nightCharge(n.stop):null,trust:n.stop?.evidence??null,alternatives:(n.flexibleAlternatives??n.alternatives??[]).length}))});
}
const totals={};for(const row of matrix)totals[row.status]=(totals[row.status]||0)+1;
const gaps=matrix.filter(x=>!['source_backed_complete','reported_free_complete'].includes(x.status));
const byPlace=destinations.map(d=>({place:d.place,checks:matrix.filter(x=>x.id===d.proposedId).length,gaps:gaps.filter(x=>x.id===d.proposedId).length})).sort((a,b)=>b.gaps-a.gaps);
fs.mkdirSync('evidence',{recursive:true});
fs.writeFileSync('evidence/staged-visit-matrix.json',JSON.stringify({measurement:'Curated and flexible bundled inventories; geographic road estimates, synthetic profiles and dates, no live routing or booking. No unknown price set to zero. Source-backed refers to existing eligibility rules, not new independent site checks.',totals,byPlace,checks:matrix.length,matrix},null,2)+'\n');
console.log(JSON.stringify({checks:matrix.length,totals,byPlace}));
