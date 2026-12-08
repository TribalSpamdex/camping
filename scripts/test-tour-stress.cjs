// Deterministic route, opening and accommodation stress checks. No live road or booking claims.
const {test}=require('node:test'),A=require('node:assert/strict'),D=require('../destination-discovery'),E=require('../roam-engine'),P=require('../day-planner'),access=require('../destination-access'),land=require('../destination-land'),meta=require('../activity-details.json'),verified=require('../overnight-verified.json'),fs=require('node:fs'),vm=require('node:vm');
const catalogue=Array.from(vm.runInNewContext(fs.readFileSync('index.html','utf8').match(/const DEST=(\[[\s\S]*?\])\.map\(\(d,i\)=>/)[1]),(d,i)=>({id:'d'+i,name:d[0],county:d[1],lat:d[2],lon:d[3],tags:d[4],country:meta.records[i].country,landArea:meta.records[i].landArea}));
const homes=[{country:'England',lat:51.08,lon:-4.06},{country:'Wales',lat:51.48,lon:-3.18},{country:'Scotland',lat:56.12,lon:-3.94},{country:'Northern Ireland',lat:54.60,lon:-5.93}];
const line={road:(a,b)=>Math.abs(a.mi-b.mi),distance:(a,b)=>Math.abs(a.mi-b.mi)};
test('1024 deterministic mileage and driving feasibility cases',()=>{
 let accepted=0,rejected=0;
 for(const days of [2,3,7,14])for(const cap of [100,300,1000,1500])for(const mode of ['upto','around'])for(let k=0;k<32;k++){
  const miles=cap*[.2,.5,.75,.95,1,1.1,0,1.2][k%8],reach=cap*[.1,.25,.45,.3][Math.floor(k/8)],minutes=Array(days).fill(k%3===0?420:90);minutes[0]=k%5===0?250:60;minutes[days-1]=k%7===0?-1:120;
  const f={journeySchema:1,distanceMode:mode,maxDistance:cap,fridayMax:120,drivingHours:6,departureTime:'18:00',returnTime:'20:00'},p={mi:miles,plan:[{}],dayMinutes:minutes};
  const expected=miles>0&&miles<=cap&&(mode==='upto'||(miles>=cap*.75&&reach>=cap*.25))&&minutes.every((m,i)=>m>=0&&m<=(i===0?120/43*60:360)&&m+Math.floor(Math.max(0,m-1)/120)*15<=(i===0?240:i===days-1?480:600));
  const actual=D.tripMatch(p,{mi:reach},{mi:0},f,line);A.equal(actual,expected,JSON.stringify({days,cap,mode,k}));if(actual)accepted++;else rejected++;
 }
 A.equal(accepted+rejected,1024);A.ok(accepted>0&&rejected>0);console.log('Mileage cases:',{accepted,rejected});
});
test('36 catalogue-based touring simulations preserve outward/return progression and connected land areas',()=>{
 let repeated=0,overLimit=0,count=0;
 for(const home of homes){const local=access.eligible(catalogue,home,land),country=local.filter(x=>x.country===home.country);A.ok(country.length>0);
  for(const days of [3,7,14])for(const reach of [45,150,300]){
   const d=country.reduce((best,x)=>Math.abs(E.road(home,x)-reach)<Math.abs(E.road(home,best)-reach)?x:best,country[0]);
   const f={fridayMax:120,departureTime:'18:00',drivingHours:6,interests:['walk','coast']},stages=D.tourActivities(home,d,days,local,E,f),turn=Math.max(1,Math.floor((days-1)/2));A.equal(stages.length,days);A.equal(stages[turn].id,d.id);A.ok(stages.every(x=>access.sameRoadArea(home,x,land)));
   for(let i=1;i<days;i++){const a=E.road(home,stages[i-1]),b=E.road(home,stages[i]);A.ok(i<=turn?b>=a-2.001:b<=a+2.001);if(stages[i].id===stages[i-1].id)repeated++;if(E.road(stages[i-1],stages[i])>258)overLimit++;}
   count++;
  }
 }A.equal(count,36);console.log('Catalogue simulations:',{count,repeatedStages:repeated,overLimitLegs:overLimit,note:'reported, not accepted as feasible itineraries'});
});
test('96 accommodation cases across four nations, two dates, three modes, two van profiles, strict and provisional searches',()=>{
 const mapped=require('../overnight-open.json').elements.map(E.classify).filter(Boolean);let filled=0,missing=0,provisional=0,cases=0;
 for(const home of homes){const local=[...verified.stops,...mapped].filter(x=>E.distance(home,x)<35&&access.sameRoadArea(home,x,land));
  for(const date of ['2026-12-06','2027-06-06'])for(const mode of ['free','cheap','campsite'])for(const selfContained of [true,false])for(const strictBudget of [true,false]){
   const s={height:selfContained?2.8:2,width:2.1,length:6,weight:3400,selfContained,stopRadius:30,mpg:30,fuel:1.5};
   const f={accommodation:mode,nightly:25,accommodationBudget:40,fridayMax:120,strictBudget};
   const next=new Date(Date.parse(date)+86400000).toISOString().slice(0,10),plan=E.choose(local,home,home,[date,next],f,s,{},'price-check');A.equal(plan.length,2);let spent=0;const used=[];
   for(const n of plan){if(!n.stop){missing++;continue;}const x=n.stop;filled++;A.ok(!used.some(y=>y.id===x.id||E.distance(y,x)<.1));used.push(x);A.ok(access.sameRoadArea(home,x,land));const charge=E.nightCharge(x);spent+=E.minimumNightCharge(x);if(!E.evidence(x)){provisional++;A.equal(strictBudget,false);A.ok(E.draftEligible(x,s,n.date,mode,25,true));}else{A.ok(E.fits(x,s,n.date));A.ok(E.match(x,mode,25));}if(mode==='free'){A.equal(charge,0);A.ok(x.kind!=='Campsite');}
   }A.ok(spent<=40);cases++;
  }
 }A.equal(cases,96);A.equal(filled+missing,192);console.log('Accommodation simulations:',{cases,filled,missing,provisional});
});
test('opening hours and walking facts never extrapolate unknown dates or shorten walks',()=>{
 const c=meta.records.find(x=>x.name==='Clovelly'),l=meta.records.find(x=>x.name==='Lydford Gorge'),d=catalogue.find(x=>x.id===c.id);
 A.equal(P.openingOn(c,'2026-12-25').status,'closed');A.equal(P.openingOn(c,'2027-03-01').status,'unknown');A.equal(P.openingOn(l,'2026-12-06').status,'published');A.equal(P.openingOn(l,'2026-12-07').status,'unknown');A.equal(P.openingOn({},'2026-12-06').status,'unknown');
 const base={date:'2026-12-06',activity:d,activityRecord:c,before:0,after:30,activityMinutes:60,last:true,returnTime:'20:00'};
 A.equal(P.schedule(base).start,600);A.equal(P.schedule({...base,date:'2026-12-25'}).openingConflict,true);A.equal(P.schedule({...base,before:420}).openingConflict,true);A.equal(P.schedule({...base,date:'2027-03-01'}).openingStatus,'unknown');A.equal(meta.records.filter(x=>x.durationMinutes).length,17);
 for(const r of meta.records.filter(x=>x.durationMinutes)){A.ok(P.walkAllowance(r)>=r.durationMinutes[1]+30);A.ok(r.guide.startsWith('https://'));}
 const ids=new Set(verified.stops.map(x=>x.id));A.equal(ids.size,verified.stops.length);A.ok(verified.stops.length>=224);
 for(const x of verified.stops.filter(x=>['verified-powys-gravel','verified-powys-old-college'].includes(x.id))){A.equal(E.evidence(x),false);A.equal(E.match(x,'free',0),false);}
});
