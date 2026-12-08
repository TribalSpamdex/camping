/* Local compiled destination matching and bounded road-table selection. */
(function(root,factory){
 const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.RoamDiscovery=api;
})(typeof globalThis==='object'?globalThis:this,function(){
 'use strict';
 const normal=s=>String(s??'').normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/&/g,' and ').replace(/['’]/g,'').replace(/[^a-z0-9]+/g,' ').trim();
 const has=(s,p)=>!!p&&(' '+s+' ').includes(' '+p+' ');
 const north=new Set(['gwynedd','conwy','anglesey','denbighshire','flintshire','wrexham']);
 const south=new Set(['swansea','pembrokeshire','monmouthshire','cardiff','newport','carmarthenshire','bridgend','vale of glamorgan','rhondda cynon taf','merthyr tydfil','neath port talbot','blaenau gwent','caerphilly','torfaen']);
 const wales=new Set([...north,...south,'powys','ceredigion']);
 const scotland=new Set(['stirling','highland','scottish borders','fife','aberdeenshire','dumfries and galloway','south lanarkshire','north lanarkshire','argyll and bute','moray','angus','perth and kinross','east ayrshire','north ayrshire','south ayrshire','west lothian','east lothian','midlothian','edinburgh','glasgow','aberdeen','dundee','orkney','shetland','western isles','clackmannanshire','falkirk','east dunbartonshire','west dunbartonshire','east renfrewshire','renfrewshire','inverclyde']);
 const ni=new Set(['antrim','armagh','down','fermanagh','londonderry','tyrone','belfast','causeway coast and glens','mid ulster','fermanagh and omagh','newry mourne and down','ards and north down','lisburn and castlereagh','mid and east antrim','antrim and newtownabbey','derry and strabane','armagh banbridge and craigavon']);
 const types={beach:['beach','beaches','sandy bay','sandy bays'],waterfall:['waterfall','waterfalls'],forest:['forest','forests','woodland','woodlands','woods'],coast:['coast','coastal','seaside'],walk:['walk','walks','walking','hike','hikes','hiking','trail','trails'],mountain:['mountain','mountains'],lake:['lake','lakes','loch','lochs'],garden:['garden','gardens'],wildlife:['wildlife'],quiet:['quiet'],countryside:['countryside']};
 const country=c=>wales.has(c)?'wales':scotland.has(c)?'scotland':ni.has(c)?'northern ireland':'england';
 function index(catalogue){
  const rows=catalogue.map(d=>({id:d.id,name:normal(d.name),county:normal(d.county),country:normal(d.country||country(normal(d.county))),lat:+d.lat,tags:new Set(String(d.tags||'').split(/\s+/))}));
  const byId=new Map(rows.map(d=>[d.id,d])),counties=[...new Set(rows.map(d=>d.county))].sort((a,b)=>b.length-a.length);
  const names=rows.filter(d=>d.name.length>3).sort((a,b)=>b.name.length-a.name.length);
  let last=null,predicate=null;
  function compile(query){
   const q=normal(query);if(last===q)return predicate;
   let rest=q;const named=new Set();
   for(const d of names)if(has(rest,d.name)){named.add(d.id);rest=(' '+rest+' ').replace(' '+d.name+' ',' ').trim();}
   const countries=['wales','scotland','england','northern ireland'].filter(c=>has(rest,c));
   const requested=counties.filter(c=>has(rest,c));
   const nw=has(rest,'north wales'),sw=has(rest,'south wales'),mw=has(rest,'mid wales')||has(rest,'central wales');
   const nd=has(rest,'north devon'),sd=has(rest,'south devon'),jurassic=has(rest,'jurassic coast');
   const tags=Object.entries(types).filter(([,words])=>words.some(w=>has(rest,w))).map(([tag])=>tag),any=has(rest,'or');
   predicate=d=>{const r=byId.get(d.id);if(!r)return false;
    if(named.size&&!named.has(r.id))return false;
    if(countries.length&&!countries.includes(r.country))return false;
    if(requested.length&&!requested.includes(r.county))return false;
    if((nw||sw||mw)&&!(nw&&north.has(r.county)||sw&&(south.has(r.county)||r.county==='powys'&&r.lat<52.1)||mw&&(r.county==='ceredigion'||r.county==='powys'&&r.lat>=52.1)))return false;
    if(nd&&!(r.county==='devon'&&r.lat>=50.9))return false;
    if(sd&&!(r.county==='devon'&&r.lat<50.9))return false;
    if(jurassic&&!(r.county==='dorset'&&r.tags.has('coast')||['beer','exmouth','budleigh salterton'].includes(r.name)))return false;
    return !tags.length||(any?tags.some(t=>r.tags.has(t)):tags.every(t=>r.tags.has(t)));};
   last=q;return predicate;
  }
  return {matches:(d,q)=>compile(q)(d),compile};
 }
 // Provider requests are bounded; unselected destinations remain eligible
 // for geographic-estimate planning. Straight-line distance is a lower bound.
 function routeTargets(home,destinations,stops,distance,limit,maxPoints=94,preferredScore=null){
  const order=items=>items.map(d=>({d,mi:distance(home,d)})).filter(x=>Number.isFinite(x.mi)&&x.mi<=limit+.5).sort((a,b)=>a.mi-b.mi||String(a.d.id).localeCompare(String(b.d.id)));
  const eligible=order(destinations),stopList=order(stops),budget=Math.min(12,Math.floor(maxPoints/5),stopList.length),seen=new Set(),points=[],destIds=new Set(eligible.map(x=>x.d.id));
  function add(p){const key=Number(p.lat).toFixed(4)+','+Number(p.lon).toFixed(4);if(points.length>=maxPoints||seen.has(key))return;seen.add(key);points.push(p);}
  // Touring targets should get the scarce road checks, not just nearby places.
  // Compute priority once per eligible point and retain distance order for ties.
  const ordered=typeof preferredScore==='function'?eligible.map((x,i)=>{const score=preferredScore(x.d);return {...x,i,score:Number.isFinite(score)?score:Infinity};}).sort((a,b)=>(a.score-b.score)||a.i-b.i):eligible;
  ordered.slice(0,maxPoints-budget).forEach(x=>add(x.d));stopList.slice(0,budget).forEach(x=>add(x.d));ordered.forEach(x=>add(x.d));
  return {points,eligible:eligible.length,selectedDestinations:points.filter(p=>destIds.has(p.id)).length};
 }
 function ranked(items,score){return items.map((item,i)=>({item,i,score:score(item)})).sort((a,b)=>b.score-a.score||a.i-b.i).map(x=>x.item);}

 // Existing saved maxima remain maxima. A target is an explicit preference,
 // with a separate hard cap; distances refer to home -> destination.
 function distanceIntent(f){
  const round=f.distanceBasis==='round'||f.journeySchema===1,cap=Math.max(0,Number(f.maxDistance)||0)/(round?2:1);
  const target=f.distanceMode==='around'?cap:null;
  const ratio=Number(f.targetBand);return {cap,target,min:target===null?0:target*(Number.isFinite(ratio)&&ratio>=.1&&ratio<=1?ratio:.7),round};
 }
 function distanceGroup(mi,f){const d=distanceIntent(f);return d.target!==null&&mi<d.min?1:0;}
 function distanceScore(mi,f){const d=distanceIntent(f);return d.target===null?-mi*.12:-Math.abs(d.target-mi)*.4;}
 // A touring journey must leave the departure area and fit the entire loop.
 function reachMinimum(f){return f.journeySchema===1&&f.distanceMode!=='upto'?Math.max(0,Number(f.maxDistance)||0)*.25:0;}
 function tripMatch(p,d,home,f,E){
  if(f.journeySchema!==1)return true;
  const total=+f.maxDistance,reach=E.road(home,d);
  return Number.isFinite(total)&&total>0&&Number.isFinite(reach)&&Array.isArray(p.plan)&&Array.isArray(p.dayMinutes)&&p.dayMinutes.length>0&&(!p.plan.length||!p.plan[0].stop||firstNightFits(home,d,p.plan[0].stop,f,E))&&Number.isFinite(p.mi)&&p.mi>0&&(f.distanceMode==='upto'||p.mi>=total*.75)&&p.mi<=total+.001&&reach>=reachMinimum(f)&&p.dayMinutes.every((m,i)=>{const first=i===0&&p.plan.length,window=(first?22-timeHours(f.departureTime):i===p.dayMinutes.length-1?timeHours(f.returnTime)-9-3:10)*60,limit=first?+f.fridayMax/43*60:+f.drivingHours*60,breaks=Math.floor(Math.max(0,m-1)/120)*15;return Number.isFinite(m)&&m>=0&&m<=limit+.01&&m+breaks<=window+.01;});
 }
 function timeHours(s){const m=/^(\d{2}):(\d{2})$/.exec(s||'');return m?+m[1]+ +m[2]/60:18;}
 function firstNightWindow(home,d,f,E){
  const hours=Math.max(0,22-timeHours(f.departureTime));let minutes=hours*60;
  // Leave driving breaks within the arrival window, not on top of it.
  let drive=minutes;for(let i=0;i<3;i++)drive=Math.max(0,minutes-Math.floor(Math.max(0,drive-1)/120)*15);
  const limit=Math.min(Math.max(0,+f.fridayMax||0),drive/60*43),base=E.road(home,d),target=Math.min(base*.9,limit*.9),minimum=Math.min(base,limit)>=60?Math.min(base,limit)*.7:0;
  return {base,limit,target,minimum};
 }
 function firstNightFits(home,d,stop,f,E,w=firstNightWindow(home,d,f,E)){
  const to=E.road(home,stop);
  if(!(to<=w.limit+.001&&to>=w.minimum-.001))return false;
  const remaining=E.road(stop,d);
  return w.base-remaining>=w.minimum-.001&&to+remaining-w.base<=Math.min(25,Math.max(5,+f.stopRadius||30));
 }
 function tourActivities(home,d,days,catalogue,E,f){
  if(days===1)return [d];
  const base=E.road(home,d),turn=Math.max(1,Math.floor((days-1)/2)),used=new Set([d.id]),out=[],evening=firstNightWindow(home,d,f,E);
  const interests=new Set(Array.isArray(f.interests)?f.interests:[]),query=String(f.query||'').toLowerCase();
  const points=catalogue.filter(x=>x.id!==d.id).map(x=>({x,h:E.road(home,x),t:E.road(x,d)})).filter(r=>r.h+r.t<=base*1.12+10&&r.h<=base+2&&(!E.distance||E.distance(r.x,d)>=.35));
  const pick=(want,last=false,first=false,returning=false,remainingDays=0,dayIndex=0)=>{
   const previous=out.at(-1),previousH=previous?E.road(home,previous):0,drive=Math.max(1,Number(f.drivingHours)||6)*43;
   const list=[];
   for(const r of points){const x=r.x;if(used.has(x.id)||out.some(y=>E.distance?E.distance(x,y)<.35:x.id===y.id)||(!first&&typeof f.activityAllowed==='function'&&!f.activityAllowed(x,dayIndex)))continue;
    if(first&&!firstNightFits(home,d,x,f,E)||last&&r.h>want+15)continue;
    if(!last&&returning&&r.h>remainingDays*drive+.001)continue;
    if(!first&&!returning&&r.t>(turn-dayIndex)*drive+.001)continue;
    if(previous&&(returning?r.h>previousH+2:r.h<previousH-2))continue;
    const leg=previous?E.road(previous,x):r.h;if(!first&&(leg+(last?r.h:0)>drive+.001))continue;
    const tags=String(x.tags||'').split(/\s+/),affinity=Math.min(12,tags.reduce((n,t)=>n+(query.includes(t)&&t.length>3?6:interests.has(t)?2:0),0));
    const detour=Math.max(0,r.h+r.t-base),zigzag=previous?Math.max(0,leg+Math.abs((returning?0:base)-r.h)-Math.abs((returning?0:base)-previousH)):0;
    list.push({x,score:Math.abs(r.h-want)+detour*3+zigzag*2-affinity});
   }
   list.sort((a,b)=>a.score-b.score||String(a.x.id).localeCompare(String(b.x.id)));
   const x=list[0]?.x||(last?{...home,id:'home',name:'Return home',description:'Travel home',tags:'',home:true}:previous||d);used.add(x.id);return x;
  };
  for(let i=0;i<days;i++){
   if(i===turn){out.push(d);continue;}
   const want=i===0?evening.target:i<turn?evening.target+(base-evening.target)*i/turn:base*(days-i)/(days-turn);
   out.push(pick(i===days-1?Math.min(40,base*.2):want,i===days-1,i===0,i>turn,days-1-i,i));
  }
  return out;
 }
 function parseBudget(query,f){
  const q=String(query||'').toLowerCase();
  const m=q.match(/\b(?:budget(?:\s+of)?\s*[:=]?\s*£?\s*|(?:under|below|less than|up to)\s*£\s*)(\d+(?:\.\d+)?)(?![\d.])/)
   ||q.match(/\b(?:under|below|less than|up to)\s+(\d+(?:\.\d+)?)\s*(?:pounds?|gbp)\b/);
  if(m){f.budget=Number(m[1]);f.strictBudget=true;}
  return f;
 }
 function variety(id,seed){
  let h=(Number(seed)||0)^2166136261;
  for(const ch of String(id))h=Math.imul(h^ch.charCodeAt(0),16777619);
  h=Math.imul(h^(h>>>16),0x45d9f3b);return ((h^(h>>>16))>>>0)/4294967296;
 }
 function parseDistance(query,f){
  const q=String(query||'').toLowerCase(),m=q.match(/(?:(up to|within|under|below|less than|around|about|roughly)\s+)?(\d+(?:\.\d+)?)\s*[- ]?\s*miles?\b/);
  if(!m)return f;const amount=Number(m[2]);if(!(amount>0&&amount<=4000))return f;
  const mode=['up to','within','under','below','less than'].includes(m[1])?'upto':'around';
  f.maxDistance=amount;f.distanceMode=mode;f.distanceBasis='trip';f.journeySchema=1;f.drivingHours=Number(f.drivingHours)||6;if(['within','up to','under','below','less than'].includes(m[1])&&!/trip|journey/.test(q)){f.journeySchema=0;f.distanceBasis='oneway';}return f;
 }
 return {reachMinimum,index,routeTargets,ranked,normal,distanceIntent,distanceGroup,distanceScore,parseDistance,parseBudget,variety,tripMatch,tourActivities,firstNightWindow,firstNightFits};
});
