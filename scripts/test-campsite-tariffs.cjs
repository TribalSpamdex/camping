const {test}=require('node:test');
const assert=require('node:assert/strict');
const E=require('../roam-engine');
const Road=require('../on-road')(E);
const reviewed=require('../overnight-verified.json').stops;
const stops=require('../overnight-open.json').elements;
const mapped=(id)=>E.classify(stops.find(x=>'osm-'+x.type+'-'+x.id===id));
const site=(id)=>reviewed.find(x=>x.id==='review-'+id);
const nolton=site('nolton-cross-touring');
const s={height:2.8,width:1.9,length:5,weight:3000,mpg:30,fuel:1.5,stopRadius:30};

test('reviewed seasonal guides match the property and the requested night',()=>{
 const braemar=mapped('osm-way-345048762');
 assert.equal(E.pricedStop(braemar,'2027-03-24').guide.min,30);
 assert.equal(E.pricedStop(braemar,'2027-03-25').guide.min,38);
 assert.equal(E.pricedStop(braemar,'2027-11-01').guide,undefined);
 assert.equal(E.publishedGuide({...braemar,lat:55},'2027-03-25'),null);
 assert.equal(E.publishedGuide({...braemar,id:'another-site'},'2027-03-25'),null);
 const previous=E.pricedStop(braemar,'2027-03-25');
 assert.equal(E.pricedStop(previous,'2027-11-01').guide,undefined);
 assert.equal(E.pricedStop(mapped('osm-way-221282687'),'2027-06-01').guide.min,38);
 assert.equal(E.pricedStop(site('tretio-touring'),'2027-07-17').guide.min,47.25);
});

test('published two-person guides stay provisional while a genuine pitch floor constrains budgets',()=>{
 const date='2027-06-10',x=E.pricedStop(nolton,date);
 assert.equal(x.guide.min,26);
 assert.equal(E.budgetNightCost(x),22);
 assert.equal(E.nightCharge(x),null);
 assert.equal(E.match(x,'campsite',30),false);
 assert.equal(E.draftEligible(x,s,date,'campsite',25,true),true);
 assert.equal(E.draftEligible(x,s,date,'campsite',21,true),false);
 assert.equal(E.draftEligible(x,s,date,'free',25,true),false);
 const f={start:date,accommodation:'campsite',nightly:30,accommodationBudget:21,fridayMax:100};
 assert.equal(E.choose([nolton],nolton,nolton,[date],f,s,{},'price-check')[0].stop,null);
 assert.equal(E.choose([nolton],nolton,nolton,[date],{...f,accommodationBudget:22},s,{},'price-check')[0].stop.id,nolton.id);
 const cost=E.budget(0,[{stop:x}],s,{budget:21});
 assert.equal(cost.accommodation,0);
 assert.equal(cost.unpricedFloor,22);
 assert.equal(cost.over,true);
 assert.ok(cost.unknown.some(t=>t.includes('overnight cost')));
 const braemar=E.pricedStop(mapped('osm-way-345048762'),date);
 assert.equal(E.budgetNightCost(braemar),0);
});

test('Dundonald winter rate is date-limited, paid and excluded by required showers',()=>{
 const x=site('dundonald-winter-aire'),date='2027-02-05';
 const f={start:date,accommodation:'campsite',nightly:25,accommodationBudget:25,fridayMax:100};
 assert.equal(E.choose([x],x,x,[date],f,s)[0].stop.cost,22);
 assert.equal(E.choose([x],x,x,['2027-03-11'],f,s)[0].stop,null);
 assert.equal(E.choose([x],x,x,[date],{...f,nightFacilities:{[date]:['showers']}},s)[0].stop,null);
 assert.equal(E.choose([x],x,x,[date],{...f,accommodation:'free'},s)[0].stop,null);
});

test('saved journeys retain the public guide and keep the actual nightly price unknown',()=>{
 const date='2027-06-10',x=E.pricedStop(nolton,date);
 const trip=Road.snapshot(nolton,{start:date,end:'2027-06-11'},{plan:[{date,mode:'campsite',stop:x}],mi:50,dayMiles:[25,25],cost:{subtotal:11,unknown:['overnight cost']}});
 const restored=Road.restore(trip),stop=restored.days[0].overnight;
 assert.equal(stop.cost,null);
 assert.match(Road.guideText(stop),/£26\.00–£31\.00/);
 assert.ok(Road.text(restored).includes(nolton.website));
});
