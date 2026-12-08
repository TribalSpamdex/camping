const {test}=require('node:test'),A=require('node:assert/strict'),D=require('../destination-discovery');
const sample=[25,75,150,220,260,290,310];
test('existing maximum stays a maximum without migration',()=>{const f={maxDistance:300};A.deepEqual(D.distanceIntent(f),{cap:300,min:0,target:null,round:false});A.ok(D.distanceScore(25,f)>D.distanceScore(290,f));A.deepEqual(f,{maxDistance:300});});
test('300-mile trip constrains the whole return journey',()=>{const f=D.parseDistance('Find us a 300-mile trip',{}),valid=sample.filter(mi=>mi<=D.distanceIntent(f).cap).sort((a,b)=>D.distanceGroup(a,f)-D.distanceGroup(b,f)||D.distanceScore(b,f)-D.distanceScore(a,f));A.deepEqual(valid,[150,75,25]);A.equal(D.distanceIntent(f).min,105);A.equal(f.journeySchema,1);});
test('explicit maximum and within semantics retain nearby options',()=>{for(const q of ['up to 300 miles','within 50 miles','under 50 miles']){const f=D.parseDistance(q,{});A.equal(f.distanceMode,'upto');A.ok(D.distanceScore(25,f)>D.distanceScore(150,f));A.equal(D.distanceIntent(f).cap,q.startsWith('up')?300:50);}});
test('explicit round trip measures out and back rather than each way',()=>{const f=D.parseDistance('300 miles round trip to Wales',{});A.equal(f.distanceBasis,'trip');A.equal(D.distanceIntent(f).cap,150);A.equal(D.distanceIntent(f).target,150);});
test('named/activity/weather/surprise queries retain their constraints',()=>{for(const q of ['Dinas Rock','Wales coast','best weather','surprise us']){const f={query:q,maxDistance:50,budget:25,accommodation:'free',fridayMax:20};A.deepEqual(D.parseDistance(q,structuredClone(f)),f);}});
test('target band can change independently without increasing maximum',()=>{A.equal(D.distanceIntent({maxDistance:300,distanceMode:'around',targetBand:.8}).min,240);});

const E=require('../roam-engine');
test('1000-mile trip cannot be padded with local loops, exceed total or daily time',()=>{const f={journeySchema:1,maxDistance:1000,drivingHours:6,fridayMax:120,departureTime:'18:00',returnTime:'20:00'},h={lat:51.08,lon:-4.06},far={lat:55.5,lon:-2};const p={mi:950,plan:[{}],dayMinutes:[120,300,300]};A.equal(D.tripMatch(p,far,h,f,E),true);A.equal(D.tripMatch(p,h,h,f,E),false);A.equal(D.tripMatch({...p,mi:1100},far,h,f,E),false);A.equal(D.tripMatch({...p,dayMinutes:[120,500,300]},far,h,f,E),false);A.equal(D.tripMatch(p,far,h,{...f,returnTime:'12:00'},E),false);});

test('150-mile outward trip rejects an overnight 27 miles from home with a 120-mile evening allowance',()=>{const road=(a,b)=>Math.abs(a.mi-b.mi),E={road},home={mi:0},dest={mi:150},f={fridayMax:120,departureTime:'18:00'};A.equal(D.firstNightFits(home,dest,{mi:27},f,E),false);A.equal(D.firstNightFits(home,dest,{mi:100},f,E),true);A.equal(D.firstNightFits(home,dest,{mi:121},f,E),false);A.equal(D.firstNightWindow(home,dest,f,E).target,108);});
test('late departures and deliberately short evening limits still permit an earlier stop',()=>{const E={road:(a,b)=>Math.abs(a.mi-b.mi)},home={mi:0},dest={mi:150};A.equal(D.firstNightFits(home,dest,{mi:27},{fridayMax:30,departureTime:'18:00'},E),true);A.equal(D.firstNightFits(home,dest,{mi:27},{fridayMax:120,departureTime:'21:00'},E),true);A.equal(D.firstNightFits(home,dest,{mi:70},{fridayMax:120,departureTime:'21:00'},E),false);});
test('first-night progress cannot be manufactured by a detour or driving away from the route',()=>{const home={id:'h'},dest={id:'d'},stop={id:'s'},E={road:(a,b)=>a.id==='h'&&b.id==='d'?150:a.id==='h'?100:150};A.equal(D.firstNightFits(home,dest,stop,{fridayMax:120,departureTime:'18:00'},E),false);});

test('parse money independently from distance, time and duration',()=>{
 for(const query of ['under 150 miles','less than 300 miles','below 75 miles','under 3 hours','under 4 nights']){
  const f={budget:250,strictBudget:false};D.parseBudget(query,f);A.deepEqual(f,{budget:250,strictBudget:false});
 }
 for(const query of ['under £72.50','budget of 72.50','under 72.50 pounds','150-mile trip below £72.50']){
  A.deepEqual(D.parseBudget(query,{}),{budget:72.5,strictBudget:true});
 }
 const f=D.parseBudget('under 150 miles with a budget of £85',{});D.parseDistance('under 150 miles with a budget of £85',f);
 A.equal(f.budget,85);A.equal(f.maxDistance,150);A.equal(f.distanceMode,'upto');
});
test('a surprise order remains stable within the same search and varies between draws',()=>{
 const ids=Array.from({length:50},(_,i)=>'d'+i);
 const order=seed=>D.ranked(ids,id=>D.variety(id,seed));
 A.deepEqual(order(91),order(91));A.notDeepEqual(order(91).slice(0,10),order(312).slice(0,10));
});
