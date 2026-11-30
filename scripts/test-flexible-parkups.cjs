const assert=require('node:assert/strict'),fs=require('node:fs'),E=require('../roam-engine.js'),F=require('../flexible-parkups.js')(E);
const r={id:'test',name:'Example',lat:51,lon:-4,status:'layby_map_no_parking_fee',parkingFeeReported:0,cost:null,strictFree:false,tags:{}},home={lat:51.01,lon:-4},d={lat:51.02,lon:-4},s={stopRadius:30,height:2.8,width:1.9,length:5,weight:3000},f={start:'2026-12-04',fridayMax:120,maxDistance:200};
assert.equal(F.validate({schema:1,records:[r]}).length,1);
assert.throws(()=>F.validate({schema:1,records:[r,r]}));assert.throws(()=>F.validate({schema:1,records:[{...r,cost:0}]}));
assert.equal(E.match(r,'free',0),false);assert.equal(E.draftEligible(r,s,f.start,'free',0),false);
assert.equal(F.nearby([r],home,d,s,f,true).length,1);
assert.equal(F.nearby([r],home,d,s,{...f,fridayMax:.01},true).length,0);
assert.equal(F.nearby([r],home,d,s,f,true,[r]).length,0);
assert.equal(F.nearby([{...r,tags:{maxheight:'2'}}],home,d,s,f,true).length,0);
assert.equal(F.nearby([{...r,width:2}],home,d,s,f,true).length,0);
assert.equal(F.nearby([r,{...r,id:'near'}],home,d,s,f,true).length,1);
assert.equal(F.label(r),'Mapped free parking · overnight use unconfirmed');
const rows=F.validate(JSON.parse(fs.readFileSync('flexible-parkups.json')));
const centres=[['North Devon',51.08,-4.06],['Jurassic Coast',50.73,-2.76],['Cornwall',50.55,-4.91],['Pembrokeshire',51.8,-4.95],['North Wales',53.12,-4.12],['Lake District',54.6,-3.14],['Scotland',56.82,-5.1]];
for(const [name,lat,lon] of centres){const d={lat,lon};const a=F.nearby(rows,d,d,s,f,true),b=F.nearby(rows,d,d,s,f,false,a.slice(0,1));assert.ok(a.length>=2,name);assert.ok(b.length>=1,name);assert.ok(!b.some(x=>E.distance(x,a[0])<.1));console.log(name+': '+a.length+' first-night possibilities, '+b.length+' distinct second-night possibilities');}
console.log('PASS flexible discovery unit tests and seven real regional checks; '+rows.length+' potential locations, not verified free accommodation');

const base=[{date:'2026-12-04',mode:'free',stop:null},{date:'2026-12-05',mode:'free',stop:null}];
const fixture=[r,{...r,id:'b',lat:51.05},{...r,id:'c',lat:51.09}];
const draft=F.completePlan(fixture,base,home,d,s,f);
assert.ok(draft.every(n=>n.stop?.flexible&&n.stop.cost===null&&n.stop.evidence==='lead'));
assert.notEqual(draft[0].stop.id,draft[1].stop.id);
assert.equal(E.match(draft[0].stop,'free',0),false);
assert.deepEqual(F.completePlan(fixture,base,home,d,s,{...f,strictBudget:true}),base);
assert.equal(F.completePlan(fixture,[{...base[0],mode:'campsite'},base[1]],home,d,s,f)[0].stop,null);
const known={id:'known',name:'Confirmed fixture',lat:51.05,lon:-4,cost:0,evidence:'official',kind:'Parking'};
const mixed=F.completePlan(fixture,[base[0],{...base[1],stop:known}],home,d,s,f);
assert.equal(mixed[1].stop,known);assert.ok(E.distance(mixed[0].stop,known)>=.1);
const excluded=F.completePlan(fixture,base,home,d,s,f,{},[r]);assert.ok(excluded.every(n=>n.stop?.id!=='test'));
const budget=E.budget(20,draft,{mpg:25,fuel:1.5},f);assert.equal(budget.accommodation,0);assert.ok(budget.unknown.includes('2 overnight cost(s)'));
const chosen=F.completePlan(fixture,base,home,d,s,f,{'2026-12-04':'c'});assert.equal(chosen[0].stop.id,'c');
console.log('PASS flexible completion, strict budget isolation, known-night preservation, blocked sites and unknown-cost accounting');

 // National stress matrix: vary range, vehicle size, night count, and strict budget.
 const profiles=[s,{...s,height:3.5,width:2.5,length:7.5,weight:3500},{...s,height:null,width:null,length:null}];
 let checks=0,fullyResolved=0,unresolved=0;
 for(const [name,lat,lon] of centres)for(const profile of profiles)for(const radius of [5,15,30])for(const count of [1,2,5]){
  const centre={lat,lon},settings={...profile,stopRadius:radius},filters={...f,fridayMax:25,maxDistance:100};
  const nights=Array.from({length:count},(_,i)=>({date:'2026-12-'+String(i+4).padStart(2,'0'),mode:'free',stop:null}));
  const plan=F.completePlan(rows,nights,centre,centre,settings,filters),stops=plan.filter(n=>n.stop).map(n=>n.stop);
  assert.equal(plan.length,count);assert.equal(new Set(stops.map(x=>x.id)).size,stops.length);
  for(let i=0;i<stops.length;i++){const x=stops[i];assert.equal(x.cost,null);assert.equal(E.match(x,'free',0),false);assert.ok(E.road(centre,x)<=radius+.01);assert.ok(E.fits(x,settings,filters.start));for(let j=0;j<i;j++)assert.ok(E.distance(x,stops[j])>=.1);}
  assert.deepEqual(F.completePlan(rows,nights,centre,centre,settings,{...filters,strictBudget:true}),nights);
  const blocked=stops.slice(0,1);const again=F.completePlan(rows,nights,centre,centre,settings,filters,{},blocked);assert.ok(again.every(n=>!n.stop||!blocked.some(x=>E.distance(x,n.stop)<.1)));
  checks++;if(stops.length===count)fullyResolved++;else unresolved++;
 }
 const many=F.nearby(rows,home,home,{...s,stopRadius:100},f,false,[],24);assert.ok(many.length>6&&many.length<=24);
 console.log(JSON.stringify({stressMatrix:checks,fullyResolved,unresolved,strictBudgetIsolation:checks,blockedLocationChecks:checks,expandedResults:many.length}));
 fs.mkdirSync('evidence',{recursive:true});fs.writeFileSync('evidence/flexible-stress.json',JSON.stringify({stressMatrix:checks,fullyResolved,unresolved,strictBudgetIsolation:checks,blockedLocationChecks:checks,expandedResults:many.length},null,2));
