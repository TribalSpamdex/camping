const assert=require('node:assert/strict'),E=require('../roam-engine'),F=require('../flexible-parkups')(E);
const h={lat:51.08,lon:-4.06},d={lat:51.75,lon:-3.7},a={id:'a',name:'Fixture A',lat:51.71,lon:-3.71,cost:0,evidence:'official',kind:'Parking',tags:{}},b={...a,id:'b',name:'Fixture B',lat:51.72,lon:-3.71};
const dates=['2026-12-04','2026-12-05'],s={stopRadius:30,height:2.8,width:1.9,length:5,weight:3000},f={start:dates[0],end:'2026-12-06',fridayMax:120,maxDistance:200,accommodation:'free',nightly:0,accommodationBudget:0};
E.setRoute(h,d,100);for(const x of [a,b]){E.setRoute(h,x,90);E.setRoute(x,d,10);E.setRoute(d,x,10);}
const p=E.choose([a,b],h,d,dates,f,s,{[dates[1]]:'a'});
assert.equal(p[0].stop?.id,'b');assert.equal(p[1].stop?.id,'a');
const one=E.choose([a],h,d,dates,f,s,{[dates[1]]:'a'});assert.equal(one[0].stop,null);assert.equal(one[1].stop?.id,'a');
const x={id:'osm-node-991',name:'Explicit overnight fixture',lat:51.73,lon:-3.72,evidence:'map',kind:'Overnight parking',cost:null,tags:{overnight:'yes'}};
const mapped=F.fromMappedRows([x]);assert.equal(mapped.length,1);assert.equal(mapped[0].cost,null);assert.equal(mapped[0].strictFree,false);
for(const bad of [{...x,tags:{amenity:'parking'}},{...x,tags:{overnight:'yes',fee:'yes'}},{...x,tags:{overnight:'yes',access:'private'}},{...x,kind:'Campsite'},{...x,tags:{overnight:'yes',opening_hours:'sunrise-sunset'}},{...x,cost:0}])assert.equal(F.fromMappedRows([bad]).length,0);
assert.equal(F.merge(mapped,mapped).length,1);
assert.equal(F.completePlan(mapped,[{date:dates[0],mode:'free',stop:null}],h,d,s,{...f,strictBudget:true})[0].stop,null);
const nearHome={...a,id:'near-home',lat:51.12,lon:-4.03},corridor={...a,id:'corridor',lat:51.6,lon:-3.6};
E.setRoute(h,d,157);E.setRoute(h,nearHome,12);E.setRoute(nearHome,d,145);E.setRoute(d,nearHome,145);E.setRoute(h,corridor,95);E.setRoute(corridor,d,65);E.setRoute(d,corridor,145);
assert.equal(E.choose([nearHome,corridor],h,d,[dates[0]],f,s)[0].stop?.id,'corridor');
assert.equal(E.choose([nearHome,corridor],h,d,[dates[0]],{...f,fridayMax:60},s)[0].stop,null);
const flexCorr={...mapped[0],lat:corridor.lat,lon:corridor.lon};assert.equal(F.nearby([flexCorr],h,d,s,f,true)[0]?.id,flexCorr.id);
console.log('Batch 1 focused regressions passed.');
