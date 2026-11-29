const fs=require('fs'),vm=require('vm'),E=require('./roam-engine.js');
const data=JSON.parse(fs.readFileSync('overnight-open.json')),official=JSON.parse(fs.readFileSync('overnight-verified.json')).stops;
const map=data.elements.map(E.classify).filter(Boolean);
const dest=vm.runInNewContext('['+fs.readFileSync('index.html','utf8').match(/const DEST=\[([\s\S]*?)\]\.map\(\(d,i\)/)[1]+']').map((x,i)=>({id:'d'+i,name:x[0],county:x[1],lat:x[2],lon:x[3]}));
const h={lat:51.08,lon:-4.06},s={stopRadius:65,campBudget:25,height:2.0,length:4.9,width:1.85,selfContained:false,mpg:32,fuel:1.5},dates=['2026-12-04','2026-12-05'],f={maxDistance:200,fridayMax:120,nightly:25,accommodationBudget:50,budget:150,accommodation:'free'};
const eligible=map.filter(x=>E.draftEligible(x,s,dates[0],'free',25)&&E.road(h,x)<=200);
const rows=[...official,...map],plans=[];let priceCheckDrafts=0;
for(const d of dest.filter(x=>E.road(h,x)<=f.maxDistance)){
 const build=mode=>{const dedup=new Map();dates.forEach((date,i)=>E.discover(rows,h,d,date,'free',f,s,{first:i===0,limit:30,draftMode:mode}).forEach(x=>dedup.set(x.id,x)));return E.choose([...official.filter(E.evidence),...dedup.values()],h,d,dates,f,s,{},mode);};let plan=build(true);if(!plan.every(n=>n.stop))plan=build('price-check');
 if(plan.length===2&&plan.every(n=>n.stop)&&plan.some(n=>!E.evidence(n.stop))){const mi=E.itineraryMiles(h,d,plan),cost=E.budget(mi,plan,s,f);if(!cost.over){if(plan.some(n=>E.nightCharge(n.stop)===null))priceCheckDrafts++;plans.push({destination:d.name,stops:plan.map(n=>({name:n.stop.name,evidence:n.stop.evidence,cost:n.stop.cost})),estimatedMiles:Math.round(mi)});}}
}
console.log(JSON.stringify({snapshotDate:data.updated,mapRecords:map.length,reportedFreeOvernightWithin200EstimatedMiles:eligible.length,draftTrips:plans.length,priceCheckDrafts,reportedPriceDrafts:plans.length-priceCheckDrafts,examples:plans.slice(0,5)},null,2));
