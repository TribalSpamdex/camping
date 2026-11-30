const {test}=require('node:test'),assert=require('node:assert/strict'),E=require('../roam-engine'),F=require('../flexible-parkups')(E);
const home={lat:51,lon:-4},settings={stopRadius:30,height:2.8,width:1.9,length:5,weight:3000},filters={start:'2026-12-04',maxDistance:200,fridayMax:120};
const row=(id,lat=51.01,tags={})=>({id,name:id,lat,lon:-4,status:'layby_tariff_unknown',parkingFeeReported:null,cost:null,strictFree:false,tags});
const nights=[{date:'2026-12-04',mode:'free',stop:null},{date:'2026-12-05',mode:'free',stop:null}];
test('scarce Saturday option is preserved by comparing earlier-night choices',()=>{
 const rows=[row('both'),{...row('Friday only',51.05),closedWeekdays:[6]}];
 const p=F.completePlan(rows,nights,home,home,settings,filters);
 assert.deepEqual(p.map(n=>n.stop?.id),['Friday only','both']);
 assert.ok(p.every(n=>n.flexibleAlternatives.every(x=>!p.some(o=>o.date!==n.date&&E.distance(x,o.stop)<.1))));
});
test('pinned choice outside the top 30 is retained and reserved before other nights',()=>{
 const rows=Array.from({length:40},(_,i)=>row('stop-'+i,51.01+i*.004));
 const p=F.completePlan(rows,nights,home,home,settings,filters,{'2026-12-05':'stop-39'});
 assert.equal(p[1].stop.id,'stop-39');assert.ok(p[0].stop);assert.notEqual(p[0].stop.id,p[1].stop.id);
});
test('missing, closed or blocked pins stay unresolved without silent replacement',()=>{
 for(const wanted of ['missing','blocked','closed']){
  const rows=[row('other'),row('blocked',51.03),{...row('closed',51.05),closedWeekdays:[6]}];
  const p=F.completePlan(rows,nights,home,home,settings,filters,{'2026-12-05':wanted},[rows[1]]);
  assert.equal(p[1].stop,null);assert.equal(p[0].stop.id,'other');
 }
});
test('explicit current map prohibitions override free/evidence fields',()=>{
 for(const key of ['access','motor_vehicle','vehicle','motorhome','motorcaravan','motorhome_stopover','overnight','camping:overnight','camping']){
  const r=row(key,51.01,{[key]:'no'});assert.equal(E.fits(r,settings,filters.start),false);assert.equal(F.nearby([r],home,home,settings,filters,false).length,0);
 }
});
test('date changes revalidate pinned choices and dimensions',()=>{
 const rows=[{...row('seasonal'),closedMonths:[1]},row('other',51.03)];
 const january=[{date:'2027-01-01',mode:'free',stop:null}];
 assert.equal(F.completePlan(rows,january,home,home,settings,filters,{'2027-01-01':'seasonal'})[0].stop,null);
 assert.equal(F.completePlan([{...row('low'),tags:{maxheight:'2'}}],nights,home,home,settings,filters,{'2026-12-04':'low'})[0].stop,null);
});
test('weekend presets cover Friday, remaining Saturday/Sunday and following weekend',()=>{
 const cases=[['2026-12-04T18:00:00Z','2026-12-04','2026-12-06','2026-12-11'],['2026-12-05T12:00:00Z','2026-12-05','2026-12-06','2026-12-11'],['2026-12-06T12:00:00Z','2026-12-06','2026-12-06','2026-12-11'],['2026-12-07T12:00:00Z','2026-12-11','2026-12-13','2026-12-18'],['2026-12-31T23:00:00Z','2027-01-01','2027-01-03','2027-01-08'],['2028-02-29T12:00:00Z','2028-03-03','2028-03-05','2028-03-10']];
 for(const [now,start,end,next] of cases){assert.deepEqual(E.weekendDates(0,Date.parse(now)),{start,end});assert.equal(E.weekendDates(1,Date.parse(now)).start,next);}
});
test('weekend calendar uses London across DST and overseas browser timezones',()=>{
 assert.deepEqual(E.weekendDates(0,Date.parse('2027-03-28T23:30:00Z')),{start:'2027-04-02',end:'2027-04-04'});
 assert.deepEqual(E.weekendDates(0,Date.parse('2027-10-31T00:30:00Z')),{start:'2027-10-31',end:'2027-10-31'});
});
