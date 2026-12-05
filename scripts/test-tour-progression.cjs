const {test}=require('node:test'),A=require('node:assert/strict'),D=require('../destination-discovery'),E=require('../roam-engine'),R=require('../on-road')(E);
const line={road:(a,b)=>Math.abs(a.mi-b.mi),distance:(a,b)=>Math.abs(a.mi-b.mi)},h={id:'home',mi:0},d={id:'turn',mi:250},f={fridayMax:100,departureTime:'18:00',drivingHours:6};
const points=Array.from({length:50},(_,i)=>({id:'p'+i,mi:i*5,name:'Place '+i,tags:i%2?'beach walk':'waterfall walk'}));
test('outward and return stages progress without reversing or repeating nearby places',()=>{
 for(const days of [3,5,7,10]){const stages=D.tourActivities(h,d,days,points,line,f),turn=Math.max(1,Math.floor((days-1)/2));A.equal(stages.length,days);A.equal(stages[turn].id,d.id);for(let i=1;i<days;i++){if(i<=turn)A.ok(stages[i].mi>=stages[i-1].mi-2);else A.ok(stages[i].mi<=stages[i-1].mi+2);}const actual=stages.filter(x=>x.id!=='turn'&&!x.home);A.equal(new Set(actual.map(x=>x.id)).size,actual.length);}
});
test('matching interests can choose a worthwhile stop without introducing a large detour',()=>{
 const near=[{id:'a',mi:35,tags:'walk'},{id:'b',mi:35,tags:'waterfall walk'}],target={id:'turn',mi:150};
 A.equal(D.tourActivities(h,target,3,near,line,{...f,interests:['waterfall']})[2].id,'b');
});
test('a sparse return catalogue goes home rather than returning to the distant destination',()=>{
 const stages=D.tourActivities(h,d,5,[],line,f);A.ok(stages.at(-1).home);A.equal(stages.at(-1).mi,0);A.equal(D.tourActivities(h,d,1,[],line,f)[0].id,d.id);
});
test('the penultimate activity leaves a return leg within the daily driving allowance',()=>{
 const catalogue=Array.from({length:101},(_,i)=>({id:'wide-'+i,mi:i*5,tags:'walk'})),target={id:'turn',mi:500};
 const stages=D.tourActivities(h,target,5,catalogue,line,f);A.ok(stages[3].mi<=6*43);A.ok(line.road(stages[2],stages[3])<=6*43);A.ok(line.road(stages[3],stages[4])+line.road(stages[4],h)<=6*43);
});
test('head-home recalculation retains an offline driving and break note without home coordinates',()=>{
 const home={lat:51.08,lon:-4.06},place={name:'Far stop',lat:55.5,lon:-2},filters={start:'2026-12-05',end:'2026-12-06'},snap=R.snapshot({...place,id:'far'},filters,{plan:[{date:filters.start,mode:'any',stop:{...place,cost:10,evidence:'official'}}],dayMiles:[400,400],dayMinutes:[500,500],mi:800,cost:{subtotal:200,unknown:[],extra:[]}},[place,place]);
 const edited=R.amend(snap,'home',1,home,{mpg:30,fuel:1.5});A.match(edited.days[1].travelNote,/breaks/);A.match(R.text(edited),/Recheck arrival time/);A.equal(R.restore(edited).days[1].travelNote,edited.days[1].travelNote);A.ok(!JSON.stringify(edited).includes('-4.06'));A.equal(snap.days.length,2);
});
