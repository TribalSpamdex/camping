const {test}=require('node:test'),A=require('node:assert/strict'),E=require('../roam-engine'),O=require('../overnight-options')(E);
const p={lat:51.1,lon:-4.1},date='2026-12-05',settings={stopRadius:30,height:2,width:2,length:5},filters={nightly:25,accommodationBudget:100,fridayMax:120,nightFacilities:{[date]:['showers']}};
test('appended accommodation remains traceable, unique and unconfirmed',()=>{
 const raw=require('../overnight-open.json'),review=require('./overnight-expansion-1.1.54.json'),all=new Map(raw.elements.map(r=>['osm-'+r.type+'-'+r.id,r]));
 A.equal(all.size,raw.elements.length);A.equal(review.recordsAdded,143);A.equal(review.records.length,143);
 for(const r of review.records){const source=all.get(r.id);A.ok(source);A.equal(source.lat,r.lat);A.equal(source.lon,r.lon);A.equal(source.sourceUrl,r.source);const x=E.classify(source);A.ok(x);A.equal(x.evidence,'map');A.equal(E.evidence(x),false);A.ok(x.coordinatePrecision);if(x.kind==='Campsite')A.equal(E.match(x,'free',25),false);}
});
test('flexible reported facilities remain provisional and preserve unknown overnight price',()=>{
 const F=require('../flexible-parkups')(E),r={...p,id:'reported',name:'Reported',lat:51.11,cost:null,strictFree:false,status:'layby_tariff_unknown',parkingFeeReported:null,tags:{shower:'yes'}};
 const list=F.nearby([r],p,p,settings,{...filters,start:date,maxDistance:100},false);A.equal(list.length,1);A.equal(list[0].cost,null);A.equal(list[0].facilityStatus.showers.status,'yes');A.match(list[0].facilityStatus.showers.note,/Map-reported/);
});
test('Northern Ireland can form two distinct provisional campsite nights without inventing prices',()=>{
 const access=require('../destination-access'),land=require('../destination-land'),raw=require('../overnight-open.json'),belfast={lat:54.6,lon:-5.93},target={lat:55.195,lon:-6.05};
 const rows=raw.elements.map(E.classify).filter(r=>r&&access.sameRoadArea(belfast,r,land));
 const dates=['2026-12-04','2026-12-05'],f={start:dates[0],end:'2026-12-06',accommodation:'campsite',nightly:25,accommodationBudget:100,fridayMax:120},s={...settings,selfContained:true,mpg:30,fuel:1.5};
 const plan=E.choose(rows,belfast,target,dates,f,s,{},'price-check');A.equal(plan.length,2);A.ok(plan.every(n=>n.stop&&n.stop.kind==='Campsite'));A.notEqual(plan[0].stop.id,plan[1].stop.id);A.ok(plan.every(n=>E.nightCharge(n.stop)===null&&!E.evidence(n.stop)));A.ok(E.budget(E.itineraryMiles(belfast,target,plan),plan,s,f).unknown.some(x=>/overnight/i.test(x)));
 const report=JSON.parse(require('node:fs').readFileSync('evidence/destination-overnight-coverage.json'));A.equal(report.destinations,2305);A.equal(Object.keys(report.countries).length,4);const ni=report.countries['Northern Ireland'];A.ok(ni.withTwoAccommodationLeadsBefore>=5,'council and existing records cover at least five destinations');A.ok(ni.withTwoAccommodationLeads>=66&&ni.withTwoAccommodationLeads<=ni.destinations);A.ok(ni.withTwoAccommodationLeads>ni.withTwoAccommodationLeadsBefore,'the secondary catalogue adds geographic coverage');
});
test('explicit mapped amenities reach mandatory filters without granting permission or free prices',()=>{
 const r=E.classify({type:'node',id:1,...p,tags:{tourism:'camp_site',shower:'yes',toilets:'yes',drinking_water:'yes',fee:'no'}});
 A.equal(E.facilityFits(r,filters,date),true);A.equal(r.facilityStatus.showers.source,'OpenStreetMap');A.match(r.facilityStatus.showers.note,/Map-reported/);A.equal(E.evidence(r),false);A.equal(E.nightCharge(r),null);A.equal(E.match(r,'free',25),false);
 A.equal(E.facilityFits(E.classify({type:'node',id:2,...p,tags:{tourism:'camp_site'}}),filters,date),false);
 A.equal(E.mappedFacilities({shower:'yes',showers:'no'}).showers.status,'no');A.equal(E.mappedFacilities({shower:'seasonal'}).showers.status,'unknown');
});
test('backup radius follows the setting and expands only after nearby choices',()=>{
 const row=(id,n)=>({...p,id,name:id,lat:p.lat+n,cost:0,evidence:'official',kind:'Overnight parking',tags:{}}),primary=row('primary',0),near=row('near',.03),wide=row('wide',.28),far=row('far',.8),night={date,mode:'free',stop:primary};
 const request=extra=>O.backups({rows:[wide,far,near],origin:p,target:p,night,plan:[night],filters:{...filters,nightFacilities:{}},settings,...extra});
 A.deepEqual(request().map(r=>r.id),['near','wide']);A.deepEqual(request({settings:{...settings,stopRadius:15}}).map(r=>r.id),['near']);A.deepEqual(request({accessible:r=>r.id!=='wide'}).map(r=>r.id),['near']);A.deepEqual(request({accept:r=>r.id!=='wide'}).map(r=>r.id),['near']);
});
test('nationwide inventory does not require road-area lookups for distant backup sites',()=>{
 const row=(id,lat)=>({...p,id,name:id,lat,cost:0,evidence:'official',kind:'Overnight parking',tags:{}}),primary=row('primary',p.lat),night={date,mode:'free',stop:primary},seen=[];
 const rows=[...Array.from({length:1000},(_,i)=>row('far-'+i,54+i*.001)),row('near',51.11)];
 const out=O.backups({rows,origin:p,target:p,night,plan:[night],filters:{...filters,nightFacilities:{}},settings,accessible:r=>(seen.push(r.id),true)});A.deepEqual(out.map(r=>r.id),['near']);A.deepEqual(seen,['near']);
});
