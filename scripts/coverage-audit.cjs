// Offline, actual-snapshot coverage audit. No external requests or private home data.
const fs=require('fs'),vm=require('vm'),cp=require('child_process');
const PIN='54f8d2e37f525ad90a456d47806069ad77a4cec2';
const raw=JSON.parse(fs.readFileSync('overnight-open.json'));
const official=JSON.parse(fs.readFileSync('overnight-verified.json')).stops;
const html=fs.readFileSync('index.html','utf8');
const destinations=vm.runInNewContext('['+html.match(/const DEST=\[([\s\S]*?)\]\.map\(\(d,i\)/)[1]+']').map((d,i)=>({id:'d'+i,name:d[0],county:d[1],lat:d[2],lon:d[3]}));
const home={lat:51.08,lon:-4.06},dates=['2026-12-04','2026-12-05'];
const settings={height:2.1,width:1.9,length:5,weight:3000,selfContained:true,parkingBays:1,stopRadius:30,mpg:30,fuel:1.5};
const filters={start:dates[0],end:'2026-12-06',maxDistance:200,fridayMax:120,nightly:25,accommodationBudget:50,budget:150,accommodation:'free'};
const count=(E,rows)=>({total:rows.length,sourceBackedFree:rows.filter(x=>E.evidence(x)&&E.nightCharge(x)===0).length,sourceBackedPaid:rows.filter(x=>E.evidence(x)&&E.nightCharge(x)>0).length,conditionalTariffFree:rows.filter(x=>x.conditional&&E.nightCharge(x)===0).length,mapReportedFree:rows.filter(x=>x.evidence==='map'&&E.nightCharge(x)===0).length,unknownPrice:rows.filter(x=>E.nightCharge(x)===null).length});
function audit(E){
 const map=raw.elements.map(E.classify).filter(Boolean),rows=[...official,...map].map(x=>E.pricedStop(x,dates[0]));
 const reach=[50,100,150,200,300].map(max=>{
  const local=rows.filter(x=>E.road(home,x)<=max),fit=local.filter(x=>E.fits(x,settings,dates[0]));
  const eligibleDestinations=destinations.filter(d=>E.road(home,d)<=max);
  let complete=0;const examples=[];
  for(const d of eligibleDestinations){const plan=E.choose(official,home,d,dates,{...filters,maxDistance:max},settings);
   if(!plan.every(n=>n.stop))continue;const mi=E.itineraryMiles(home,d,plan),cost=E.budget(mi,plan,settings,filters);
   if(cost.over)continue;complete++;if(examples.length<2)examples.push({destination:d.name,milesEstimate:mi,subtotal:cost.subtotal,unknownCosts:cost.unknown,nights:plan.map(n=>({date:n.date,name:n.stop.name,charge:E.nightCharge(n.stop),source:n.stop.website}))});
  }
  return {destinationLimitMiles:max,firstEveningLimitMiles:filters.fridayMax,eligibleDestinations:eligibleDestinations.length,withinEstimatedRoadReach:count(E,local),afterVehicleDatePermissionChecks:count(E,fit),freeModeEligible:fit.filter(x=>E.match(x,'free',25)).length,firstEveningFreeEligible:fit.filter(x=>E.match(x,'free',25)&&E.road(home,x)<=filters.fridayMax).length,sourceBackedTwoNightFreePlansWithinKnownBudget:complete,examples};
 });
 // County-linked catchments, NOT administrative-boundary counts. Stops may overlap.
 const countyCatchments=[...new Set(destinations.map(d=>d.county))].map(county=>{const ds=destinations.filter(d=>d.county===county&&E.road(home,d)<=300);return {county,destinationCount:ds.length,within30EstimatedRoadMilesOfCatalogueDestination:count(E,rows.filter(x=>ds.some(d=>E.road(d,x)<=30)))};}).filter(x=>x.destinationCount);
 return {upstreamRecords:raw.elements.length,classifiedMapRecords:map.length,rejectedByClassifier:raw.elements.length-map.length,curatedRecords:official.length,nationalEvidenceAndFees:count(E,rows),reach,countyCatchments};
}
const old={module:{exports:{}}};vm.runInNewContext(cp.execFileSync('git',['show',PIN+':roam-engine.js'],{encoding:'utf8'}),old);
const report={baselineCommit:PIN,version:JSON.parse(fs.readFileSync('version.json')).version,snapshotDate:raw.updated,parameters:{homeLabel:'Anonymised Barnstaple town centre',home,dates,settings,filters},measurement:'Offline snapshot. Estimated roads; no verified routing, vacancy or complete total-price acceptance. County catchments overlap and are not county boundaries.',directoryRecords:JSON.parse(fs.readFileSync('vanstops-public.json')).length,before:audit(old.module.exports),after:audit(require('../roam-engine.js'))};
fs.mkdirSync('evidence',{recursive:true});fs.writeFileSync('evidence/coverage-audit.json',JSON.stringify(report,null,2)+'\n');
console.log(JSON.stringify({snapshotDate:report.snapshotDate,raw:report.after.upstreamRecords,classified:report.after.classifiedMapRecords,reach:report.after.reach.map(x=>({miles:x.destinationLimitMiles,free:x.freeModeEligible,firstEveningFree:x.firstEveningFreeEligible,twoNightFree:x.sourceBackedTwoNightFreePlansWithinKnownBudget}))},null,2));
