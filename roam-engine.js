function createRoamEngine(){
 const num=v=>v!==null&&v!==undefined&&typeof v!=='boolean'&&(typeof v==='number'||typeof v==='string'&&v.trim()!=='')&&Number.isFinite(Number(v))?Number(v):null;
 const positive=v=>num(v)!==null&&num(v)>0?num(v):null;
 const coord=p=>p&&num(p.lat)!==null&&num(p.lon)!==null&&Math.abs(+p.lat)<=90&&Math.abs(+p.lon)<=180;
 function distance(a,b){if(!coord(a)||!coord(b))return Infinity;const r=Math.PI/180,x=Math.sin((b.lat-a.lat)*r/2)**2+Math.cos(a.lat*r)*Math.cos(b.lat*r)*Math.sin((b.lon-a.lon)*r/2)**2;return 3958.76*2*Math.asin(Math.sqrt(Math.min(1,x)));}
 // Geographic fallback must not draw a road across the Bristol Channel.
 const routes=new Map(),pointKey=p=>Number(p.lat).toFixed(4)+','+Number(p.lon).toFixed(4);
 function setRoute(a,b,mi){if(coord(a)&&coord(b)&&num(mi)!==null&&+mi>=0){if(routes.size>=12000)routes.delete(routes.keys().next().value);routes.set(pointKey(a)+'|'+pointKey(b),+mi);}}
 function road(a,b){if(!coord(a)||!coord(b))return Infinity;const cached=routes.get(pointKey(a)+'|'+pointKey(b));if(cached!==undefined)return cached;
  const cross=(a.lat<51.4&&a.lon< -2.9&&b.lat>51.5&&b.lon< -2.9)||(b.lat<51.4&&b.lon< -2.9&&a.lat>51.5&&a.lon< -2.9);
  const bridge={lat:51.60,lon:-2.62};return (cross?distance(a,bridge)+distance(bridge,b):distance(a,b))*1.27;}
 const validDate=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v))&&new Date(v+'T12:00:00Z').toISOString().slice(0,10)===v;
 function validTrip(f){return validDate(f.start)&&validDate(f.end)&&f.end>=f.start&&(Date.parse(f.end)-Date.parse(f.start))/86400000<=30;}
 function evidence(x){return ['official','personal'].includes(x.evidence)&&!x.conditional&&price(x.cost)!==null;}

 const litres=(mi,mpg)=>num(mi)!==null&&mi>=0&&positive(mpg)?mi/mpg*4.54609:null;
 const price=v=>num(v)!==null&&num(v)>=0?num(v):null;
 const banned=v=>/^(no|private|prohibited|customers_only|customers|members_only|members)$/i.test(String(v||''));
 function parseCharge(v){if(typeof v!=='string')return null;const m=v.trim().match(/^(?:£\s*|GBP\s*)(\d+(?:\.\d{1,2})?)\s*(?:\/\s*(?:night|24\s*h)|per\s+night)$/i)||v.trim().match(/^(\d+(?:\.\d{1,2})?)\s*GBP\s*(?:\/\s*(?:night|24\s*h)|per\s+night)$/i);return m?+m[1]:null;}
 function classify(e){const t=e.tags||{},lat=e.lat??e.center?.lat,lon=e.lon??e.center?.lon;if(!coord({lat,lon})||['access','motor_vehicle','vehicle','motorhome','motorcaravan','overnight','camping:overnight','camping'].some(k=>banned(t[k])))return null;const campsite=['camp_site','caravan_site','camp_pitch'].includes(t.tourism),explicit=['yes','designated'].includes(t.overnight)||['yes','designated'].includes(t['camping:overnight']);if(!campsite&&!explicit)return null;const conditional=['destination','permit','permissive'].includes(t.access)||!!t['access:conditional']||!!t['overnight:conditional']||!!t['motorhome:conditional']||!!t['fee:conditional'];const charge=parseCharge(t.charge||t['fee:amount']);const pub=['pub','restaurant','social_club'].includes(t.amenity);const cost=conditional||pub?null:t.fee==='no'&&!t.charge&&!t['fee:amount']?0:charge!==null&&!(t.fee==='no'&&charge>0)?charge:null;return {id:'osm-'+e.type+'-'+e.id,name:t.name||t['name:en']||(campsite?'Unnamed campsite':'Unnamed overnight parking'),lat:+lat,lon:+lon,kind:campsite?'Campsite':pub?'Pub stopover lead':'Overnight parking',permission:'Map-tagged only; confirm permission, availability and vehicle access',evidence:'map',conditional,cost,source:'OpenStreetMap',website:t.website||t['contact:website']||'',tags:t,facilities:[t.toilets==='yes'?'Toilets tagged':null,t.shower==='yes'||t.showers==='yes'?'Showers tagged':null,t.drinking_water==='yes'?'Water tagged':null,t.sanitary_dump_station==='yes'?'Waste disposal tagged':null].filter(Boolean)};}
 function fits(x,s,date){if(!coord(x)||x.conditional||x.permission==='Not permitted'||x.prohibited)return false;if(x.selfContained&&s.selfContained!==true)return false;if(x.maxWeight&&(!positive(s.weight)||+s.weight>=x.maxWeight))return false;for(const [p,k] of [['height','maxheight'],['width','maxwidth'],['length','maxlength']]){const raw=x.tags?.[k];if(raw!=null&&raw!==''&&raw!=='none'){const m=String(raw).match(/^(\d+(?:\.\d+)?)\s*(?:m)?$/);if(!m||!positive(s[p])||+s[p]>+m[1])return false;}}if(x.closedMonths?.includes(+date?.slice(5,7)))return false;if(x.closedWeekdays?.includes(new Date(date+'T12:00:00Z').getUTCDay()))return false;if(x.requiresConfirmation&&!x.confirmed)return false;if(x.closedJune&&date?.slice(5,7)==='06'&&+date.slice(8,10)<=14)return false;if(x.validUntil&&date>x.validUntil)return false;if(x.validFrom&&date<x.validFrom)return false;if(x.checked&&date&&Date.parse(date)-Date.parse(x.checked)>(x.refreshDays||365)*86400000)return false;return true;}
 function pricedStop(x,date){if(!x.seasonalCost)return x;const m=+date.slice(5,7),value=price(x.seasonalCost[m>=4&&m<=10?'summer':'winter']);return {...x,cost:value};}
 function nightCharge(x){const base=price(x?.cost),purchase=x?.requiredPurchase?price(x.requiredPurchaseCost):0;return base===null||purchase===null?null:base+purchase;}
 function match(x,mode,cap){const charge=nightCharge(x);if(!evidence(x)||charge===null)return false;if(mode==='free')return charge===0&&!x.requiredPurchase;if(mode==='cheap')return charge>0&&charge<=cap;if(mode==='campsite')return x.kind==='Campsite'&&charge<=cap;return charge<=cap;}
 // A bounded beam retains competing earlier-night choices. Greedy selection can
 // consume the only stop suitable for a later, stricter nightly preference.
 function choose(rows,home,d,dates,f,s,overrides={}){
  const cap=price(f.nightly)??price(s.campBudget)??25,total=price(f.accommodationBudget)??Infinity,rad=Math.min(100,positive(s.stopRadius)||30);
  let beam=[{out:[],used:new Set(),spent:0,score:0}];
  for(let i=0;i<dates.length;i++){
   const date=dates[i],mode=f.nightModes?.[date]||f.accommodation||'any',limit=i===0?(price(f.fridayMax)??120):Infinity;
   let next=[];
   for(const path of beam){const prev=i===0?home:d;
    const options=rows.map(x=>pricedStop(x,date)).filter(x=>fits(x,s,date)&&match(x,mode,cap)&&!path.used.has(x.id)&&road(prev,x)<=limit&&road(d,x)<=rad+(i===0?Math.max(0,road(home,d)-limit):0)&&path.spent+nightCharge(x)<=total)
     .map(x=>({x,score:road(prev,x)+road(x,d)-road(prev,d)+distance(d,x)*(i===0?.25:1)+nightCharge(x)*1.1+(x.evidence==='official'?-30:-20)})).sort((a,b)=>a.score-b.score);
    const requested=overrides[date];const choices=requested?options.filter(o=>o.x.id===requested):options.slice(0,8);
    for(const o of choices){next.push({out:[...path.out,{date,mode,stop:o.x,alternatives:options.filter(v=>v.x.id!==o.x.id).slice(0,8).map(v=>v.x)}],used:new Set([...path.used,o.x.id]),spent:path.spent+nightCharge(o.x),score:path.score+o.score});}
    if(!choices.length)next.push({...path,out:[...path.out,{date,mode,stop:null,alternatives:[]}],score:path.score+100000});
   }
   next.sort((a,b)=>a.score-b.score);beam=next.slice(0,40);
  }
  return beam[0]?.out||[];
 }
 function itineraryMiles(home,d,plan){let p=home,mi=0;for(let i=0;i<plan.length;i++){if(i===1){mi+=road(p,d);p=d;}const x=plan[i].stop;if(x){mi+=road(p,x);p=x;}else if(i===0){mi+=road(p,d);p=d;}if(i>=1){mi+=road(p,d);p=d;}}mi+=road(p,d)+road(d,home);return mi;}
 function budget(mi,plan,s,f){const fuelL=litres(mi,s.mpg),unit=positive(s.fuel),fuel=fuelL!==null&&unit!==null?fuelL*unit:null;let accommodation=0,unknownNights=0;for(const n of plan){const charge=nightCharge(n.stop);if(charge===null)unknownNights++;else accommodation+=charge;}const donationSuggested=plan.reduce((a,n)=>a+(price(n.stop?.optionalDonation)??0),0);const extra=['parking','admission','tolls','pubSpend','food','contingency'].map(k=>[k,price(f[k])]);const unknown=extra.filter(([k,v])=>v===null).map(([k])=>k);if(unknownNights)unknown.push(unknownNights+' overnight cost(s)');if(fuel===null)unknown.push('fuel');const subtotal=(fuel??0)+accommodation+extra.reduce((a,[k,v])=>a+(v??0),0);return {fuelL,fuel,accommodation,donationSuggested,extra,unknown,subtotal,over:price(f.budget)!==null&&subtotal>+f.budget};}
 function fuelRange(mi,s){const capacity=positive(s.tank),level=price(s.fuelLevel),reserve=price(s.reserve)??10,need=litres(mi,s.mpg);if(capacity===null||level===null||level>capacity||reserve>=capacity||need===null)return null;return {need,capacity,level,reserve,purchase:Math.max(0,need+reserve-level),firstRange:Math.max(0,level-reserve)*s.mpg/4.54609,fullRange:(capacity-reserve)*s.mpg/4.54609,finalIfNoPurchase:level-need};}
 function stations(feed,home,s,now=Date.now()){const stamp=Date.parse(feed?.source_generated_at);if(!Number.isFinite(stamp)||now-stamp>72*3600000||stamp>now+3600000||!Array.isArray(feed.stations))return [];const grade=s.type==='Diesel'?'B7S':s.petrolGrade==='E5'?'E5':'E10';return feed.stations.flatMap(x=>{const v=x.prices?.[grade],p=positive(v?.pence_per_litre),t=Date.parse(v?.submitted_at),mi=road(home,x);return p&&p>=50&&p<=400&&Number.isFinite(t)&&t<=now+3600000&&now-t<=14*86400000&&!x.site_quiet&&x.location_repaired!=='district_centre'&&mi<=10?[{...x,unit:p/100,submitted:v.submitted_at,mi,grade}]:[];}).sort((a,b)=>a.unit-b.unit||a.mi-b.mi);}
 function bestStation(list,s,amount){if(!positive(amount)||!positive(s.fuel))return null;return list.map(x=>({...x,net:x.unit*amount+litres(x.mi*2,s.mpg)*s.fuel})).filter(x=>Number.isFinite(x.net)).sort((a,b)=>a.net-b.net)[0]||null;}
 // Advisory stations are matched to road geometry when available. A station
 // is never asserted open without an opening-hours feed.
 function routeStations(feed,path,s,totalMi,now=Date.now()){
  if(!Array.isArray(path)||path.length<2)return [];let cumulative=[0];for(let i=1;i<path.length;i++)cumulative.push(cumulative.at(-1)+distance(path[i-1],path[i]));const length=cumulative.at(-1);if(!length)return [];
  const step=Math.max(1,Math.floor(path.length/100)),unique=new Map();
  for(let i=0;i<path.length;i+=step){for(const x of stations(feed,path[i],s,now)){const offset=distance(path[i],x);if(offset>3)continue;const along=cumulative[i]/length*totalMi,old=unique.get(x.id);if(!old||offset<old.offset)unique.set(x.id,{...x,along,offset,detour:offset*2*1.27});}}
  return [...unique.values()].sort((a,b)=>a.along-b.along);
 }
 function fuelSchedule(mi,s,options){const r=fuelRange(mi,s);if(!r)return {stops:[],uncovered:true,reason:'Tank, fuel level or MPG missing'};
  let at=0,level=r.level,stops=[],guard=0;const perMile=litres(1,s.mpg);if(!r.purchase)return {stops,uncovered:false,purchase:0};
  while((mi-at)*perMile>Math.max(0,level-r.reserve)&&guard++<30){const reach=at+Math.max(0,level-r.reserve)/perMile;
   const possible=options.filter(x=>x.along>=at&&x.along+x.detour/2<=reach&&x.along<mi&&x.unit>0&&!stops.some(y=>y.id===x.id));
   if(!possible.length)return {stops,uncovered:true,purchase:stops.reduce((a,x)=>a+x.litres,0),reason:'No reported station located before the reserve range is reached'};
   // Prefer price after accounting for the estimated cost of a detour. Among
   // comparable prices, favour progress to avoid repeated unnecessary stops.
   const target=possible.map(x=>({...x,net:x.unit+litres(x.detour,s.mpg)*x.unit/Math.max(1,r.capacity-level)})).sort((a,b)=>a.net-b.net||b.along-a.along)[0];
   const halfDetour=target.detour/2,used=Math.max(0,target.along-at+halfDetour)*perMile;level=Math.max(0,level-used);const remaining=(mi-target.along+halfDetour)*perMile+r.reserve,qty=Math.max(0,Math.min(r.capacity-level,remaining-level));if(qty<.01)return {stops,uncovered:true,purchase:stops.reduce((a,x)=>a+x.litres,0),reason:'No useful purchase can maintain the fuel reserve'};
   stops.push({...target,litres:qty,cash:qty*target.unit,arrivalFuel:level,hours:'Opening hours unverified; confirm before travelling'});level+=qty-halfDetour*perMile;at=target.along;
  }
  return {stops,uncovered:(mi-at)*perMile>Math.max(0,level-r.reserve)+1e-8,purchase:stops.reduce((a,x)=>a+x.litres,0),cash:stops.reduce((a,x)=>a+x.cash,0)};
 }
 return {num,price,coord,distance,road,setRoute,validTrip,validDate,evidence,pricedStop,litres,classify,parseCharge,fits,nightCharge,match,choose,itineraryMiles,budget,fuelRange,stations,bestStation,routeStations,fuelSchedule};
}
const RoamEngine=createRoamEngine();
if(typeof module!=='undefined')module.exports=RoamEngine;
