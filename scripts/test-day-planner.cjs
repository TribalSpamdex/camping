const {test}=require('node:test'),A=require('node:assert/strict'),P=require('../day-planner'),E=require('../roam-engine'),R=require('../on-road')(E);
const devon={name:'Devon coast',lat:51.08,lon:-4.06,tags:'coast beach walk'},forest={...devon,name:'Woodland',tags:'forest walk'},fall={...devon,tags:'waterfall walk'};
const winter={date:'2026-12-05',activity:fall,before:60,after:90,last:true,returnTime:'20:00'};
test('UK solar estimates distinguish short winter days from long summer days',()=>{
 const w=P.daylight('2026-12-05',devon),s=P.daylight('2026-06-21',devon);
 A.ok(w.rise>=475&&w.rise<=500);A.ok(w.set>=960&&w.set<=990);
 A.ok(s.rise>=285&&s.rise<=315);A.ok(s.set>=1280&&s.set<=1310);A.ok(s.set-s.rise>w.set-w.rise+450);
});
test('London daylight offset follows the spring and autumn clock changes, independent of host timezone',()=>{
 for(const [a,b,diff] of [['2026-03-28','2026-03-29',60],['2026-10-24','2026-10-25',-60]]){const x=P.daylight(a,devon),y=P.daylight(b,devon);A.ok(Math.abs((y.rise-x.rise)-diff)<5);}
 A.equal(P.daylight('2026-02-30',devon),null);A.equal(P.daylight('2026-12-05',{lat:90,lon:0}),null);
});
test('northern winter daylight and longitude change the usable window',()=>{
 const n=P.daylight('2026-12-21',{lat:58.5,lon:-4.4}),s=P.daylight('2026-12-21',devon);A.ok(n.set-n.rise<s.set-s.rise-90);
 A.ok(P.daylight('2026-12-05',{lat:51,lon:-5}).rise>P.daylight('2026-12-05',{lat:51,lon:1}).rise+20);
});
test('normal day includes travel, allowance and driving breaks before the home deadline',()=>{
 const t=P.schedule(winter);A.equal(t.status,'ready');A.equal(t.start,600);A.equal(t.end,750);A.equal(t.arrival,855);A.equal(t.breaks,15);
 A.ok(t.start>=t.daylight.rise+20);A.ok(t.end<=t.daylight.set-30);
});
test('late winter arrival cannot silently become an after-dark waterfall activity',()=>{
 const t=P.schedule({...winter,before:300,after:30});A.equal(t.status,'adjust');A.ok(t.issues.some(s=>s.includes('dusk')));
 A.equal(P.schedule({...winter,before:300,after:30,activityMinutes:60}).status,'ready');
});
test('earliest daylight, published arrival windows and late home deadlines are accounted for',()=>{
 const early=P.schedule({...winter,activity:devon,before:0,after:0});A.ok(early.start>=early.daylight.rise+20);
 const wait=P.schedule({...winter,last:false,overnight:{arrival:'17:00'}});A.equal(wait.arrival,1020);
 const late=P.schedule({...winter,returnTime:'13:00'});A.equal(late.status,'adjust');A.ok(late.issues.includes('Later than your preferred return time.'));
});
test('departure evening and direct return contain no fabricated activity',()=>{
 const t=P.schedule({date:'2026-12-04',evening:true,departureTime:'21:30',activity:null,before:0,after:60});A.equal(t.start,null);A.equal(t.allowance,0);A.equal(t.status,'adjust');
 const home=P.schedule({date:'2026-12-06',last:true,activity:null,before:0,after:0});A.equal(home.arrival,540);A.equal(home.allowance,0);
});
test('missing legs, invalid dates and invalid travel cannot produce usable times',()=>{
 for(const input of [{...winter,complete:false},{...winter,before:NaN},{...winter,after:-10},{...winter,date:'wrong'}])A.equal(P.schedule(input).status,'incomplete');
 A.equal(P.clock(59.8),'01:00');A.equal(P.clock(1440),'00:00 (+1 day)');A.equal(P.clock(null),'Unknown');
});
test('same weather produces different activity fit without inventing a forecast',()=>{
 const w={temp:10,rain:70,precip:5,wind:20};A.ok(P.weather(forest,w).score>P.weather(devon,w).score+10);A.ok(P.weather(forest,w).score>P.weather(fall,w).score);
 A.equal(P.weather(devon,null),null);A.equal(P.weather(devon,{...w,wind:null}),null);A.equal(P.weather(devon,{...w,rain:101}),null);
 A.ok(P.weather(forest,{...w,wind:30}).reasons.some(s=>s.startsWith('Strong wind')));
 A.ok(P.weather(fall,{...w,precip:15}).reasons.some(s=>s.includes('water levels')));
});
test('optional saved timing survives restore and share; changed-day timing is removed on Skip',()=>{
 const d={...devon,id:'d0'},f={start:'2026-12-05',end:'2026-12-05'},p={plan:[],mi:5,cost:{subtotal:2,unknown:[]},dayMiles:[5],dayMinutes:[10],timingNotes:['09:00 depart · daylight ~08:03–16:11']};
 const x=R.snapshot(d,f,p,[d]);A.equal(R.restore(x).days[0].timing,p.timingNotes[0]);A.ok(R.text(x).includes('daylight ~08:03–16:11'));
 const y=R.amend(x,'skip',0,{...devon,lat:51.1},{mpg:30,fuel:1.5});A.ok(!y.days[0].timing);A.equal(x.days[0].timing,p.timingNotes[0]);
 delete x.days[0].timing;A.ok(!Object.hasOwn(R.restore(x).days[0],'timing'));
});
