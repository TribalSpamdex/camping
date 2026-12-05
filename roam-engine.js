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
 // For longer trips, use most of the allowed first-evening drive rather than
 // sleeping near home. Short trips and deliberately short evening caps stay flexible.
 function overnightPosition(base,to,near,limit,radius,first){
  if(![base,to,near,radius].every(Number.isFinite))return false;
  if(!first)return near<=radius;
  if(to>limit+.001)return false;
  const target=Math.min(base,limit),progress=base-near;
  if(target>=60&&progress<Math.max(25,target*.45))return false;
  return near<=radius||base>limit&&to>0&&near<base&&Math.max(0,to+near-base)<=Math.min(25,radius);
 }
 // Approximate search centres along the outbound corridor, not overnight locations.
 function firstNightAreas(home,d,limit){
  if(!coord(home)||!coord(d)||!Number.isFinite(+limit)||+limit<40)return [];
  const base=road(home,d);if(base<=+limit||base<60)return [];
  const cross=(home.lat<51.4&&home.lon< -2.9&&d.lat>51.5&&d.lon< -2.9)||(d.lat<51.4&&d.lon< -2.9&&home.lat>51.5&&home.lon< -2.9);
  const points=cross?[home,{lat:51.60,lon:-2.62},d]:[home,d];
  const lengths=points.slice(1).map((p,i)=>distance(points[i],p)),sum=lengths.reduce((a,b)=>a+b,0);
  return [.68,.92].map(fraction=>{let left=sum*Math.min(1,+limit/base*fraction);for(let i=0;i<lengths.length;i++){if(left<=lengths[i]||i===lengths.length-1){const a=points[i],b=points[i+1],t=lengths[i]?Math.min(1,left/lengths[i]):0;return {lat:+a.lat+(b.lat-a.lat)*t,lon:+a.lon+(b.lon-a.lon)*t,name:'First-night search corridor'};}left-=lengths[i];}}).filter(Boolean);
 }
 function overnightProgressPenalty(base,near,limit,first){
  return first?Math.max(0,Math.min(base,limit)-(base-near))*2:0;
 }
 const validDate=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v))&&new Date(v+'T12:00:00Z').toISOString().slice(0,10)===v;
 function validTrip(f){return validDate(f.start)&&validDate(f.end)&&f.end>=f.start&&(Date.parse(f.end)-Date.parse(f.start))/86400000<=30;}
 // Calendar presets use the UK date even when the browser is abroad.
 function weekendDates(offset=0,now=Date.now()){
  const parts=new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/London',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date(now));
  const value=k=>parts.find(p=>p.type===k).value;
  const date=new Date(value('year')+'-'+value('month')+'-'+value('day')+'T12:00:00Z'),day=date.getUTCDay();
  let delta=(5-day+7)%7;
  if(offset===1){if(day>=5||day===0)delta=delta||7;else delta+=7;}
  else if(day===6||day===0)delta=0;
  date.setUTCDate(date.getUTCDate()+delta);const start=date.toISOString().slice(0,10);
  date.setUTCDate(date.getUTCDate()+(7-date.getUTCDay())%7);
  return {start,end:date.toISOString().slice(0,10)};
 }
 function evidence(x){return !!x&&['official','personal'].includes(x.evidence)&&!x.conditional&&nightCharge(x)!==null&&!(x.kind==='Campsite'&&price(x.cost)===0);}

 const litres=(mi,mpg)=>num(mi)!==null&&mi>=0&&positive(mpg)?mi/mpg*4.54609:null;
 const price=v=>num(v)!==null&&num(v)>=0?num(v):null;
 const banned=v=>/^(no|private|prohibited|customers_only|customers|members_only|members)$/i.test(String(v||''));
 function parseCharge(v){if(typeof v!=='string')return null;const m=v.trim().match(/^(?:£\s*|GBP\s*)(\d+(?:\.\d{1,2})?)\s*(?:\/\s*(?:night|24\s*h)|per\s+night)$/i)||v.trim().match(/^(\d+(?:\.\d{1,2})?)\s*GBP\s*(?:\/\s*(?:night|24\s*h)|per\s+night)$/i);return m?+m[1]:null;}
 function mappedFacilities(tags={}){
  const fields={toilets:['toilets'],showers:['shower','showers'],water:['drinking_water'],waste:['sanitary_dump_station']},out={};
  for(const [key,aliases] of Object.entries(fields)){const values=aliases.map(k=>String(tags[k]||'').toLowerCase().trim());const status=values.includes('no')?'no':values.includes('yes')?'yes':'unknown';out[key]={status,source:'OpenStreetMap',note:'Map-reported; confirm current availability with the site'};}
  return out;
 }
 function classify(e){const t=e.tags||{},lat=e.lat??e.center?.lat,lon=e.lon??e.center?.lon;if(!coord({lat,lon})||['access','motor_vehicle','vehicle','motorhome','motorcaravan','motorhome_stopover','overnight','camping:overnight','camping'].some(k=>banned(t[k])))return null;const dedicated=['yes','designated'].includes(t.motorhome_stopover)||t.caravan_site==='motorhome_stopover',campsite=['camp_site','caravan_site','camp_pitch'].includes(t.tourism)&&!dedicated,explicit=dedicated||['yes','designated'].includes(t.overnight)||['yes','designated'].includes(t['camping:overnight']);if(banned(t.motorhome_stopover))return null;if(!campsite&&!explicit)return null;const conditional=['destination','permit','permissive'].includes(t.access)||!!t['access:conditional']||!!t['overnight:conditional']||!!t['motorhome:conditional']||!!t['fee:conditional'];const charge=parseCharge(t.charge||t['fee:amount']);const pub=['pub','restaurant','social_club'].includes(t.amenity);const cost=conditional||pub?null:t.fee==='no'&&explicit&&!campsite&&!t.charge&&!t['fee:amount']?0:charge!==null&&!(t.fee==='no'&&charge>0)?charge:null;return {id:'osm-'+e.type+'-'+e.id,name:t.name||t['name:en']||(campsite?'Unnamed campsite':'Unnamed overnight parking'),lat:+lat,lon:+lon,kind:campsite?'Campsite':pub?'Pub stopover lead':'Overnight parking',permission:'Map-tagged only; confirm permission, availability and vehicle access',evidence:'map',conditional,cost,source:'OpenStreetMap',website:t.website||t['contact:website']||e.sourceUrl||'',coordinatePrecision:e.coordinatePrecision||'Mapped location; confirm the vehicle entrance',tags:t,facilityStatus:mappedFacilities(t),facilities:[t.toilets==='yes'?'Toilets tagged':null,(t.shower==='yes'||t.showers==='yes')&&t.shower!=='no'&&t.showers!=='no'?'Showers tagged':null,t.drinking_water==='yes'?'Water tagged':null,t.sanitary_dump_station==='yes'?'Waste disposal tagged':null].filter(Boolean)};}
 // Conditional access/overnight/fee tags require a separate permission check.
 const restrictedKeys=['access','motor_vehicle','vehicle','motorhome','motorcaravan','motorhome_stopover','overnight','camping:overnight','camping'];
 function uncertainAccess(tags={}){return restrictedKeys.some(k=>banned(tags[k])||/^(permit|destination|permissive)$/i.test(String(tags[k]||''))||!!tags[k+':conditional'])||!!tags['fee:conditional'];}
 function weightFits(tags,s){const raw=tags?.maxweight;if(raw==null||raw===''||raw==='none')return true;const m=String(raw).trim().match(/^(\d+(?:\.\d+)?)\s*(t|tonnes?|kg)?$/i);if(!m||!positive(s.weight))return false;return +s.weight<=+m[1]*(m[2]?.toLowerCase()==='kg'?1:1000);}
 function facilityFits(x,f,date){
  const required=f?.nightFacilities?.[date];if(!Array.isArray(required)||!required.length)return true;
  return required.every(key=>{if(!['toilets','showers','water'].includes(key))return false;const v=x?.facilityStatus?.[key],r=typeof v==='string'?{status:v}:v;return r?.status==='yes'&&!r.closedMonths?.includes(+date.slice(5,7));});
 }
 function fits(x,s,date){if(!coord(x)||x.conditional||x.permission==='Not permitted'||x.prohibited||uncertainAccess(x.tags||{})||!weightFits(x.tags,s))return false;if(x.selfContained&&s.selfContained!==true)return false;if(x.maxWeight&&(!positive(s.weight)||+s.weight>=x.maxWeight))return false;for(const [p,k] of [['height','maxheight'],['width','maxwidth'],['length','maxlength']]){const raw=x.tags?.[k];if(raw!=null&&raw!==''&&raw!=='none'){const m=String(raw).match(/^(\d+(?:\.\d+)?)\s*(?:m)?$/);if(!m||!positive(s[p])||+s[p]>+m[1])return false;}}if(x.closedMonths?.includes(+date?.slice(5,7)))return false;if(x.closedWeekdays?.includes(new Date(date+'T12:00:00Z').getUTCDay()))return false;if(x.requiresConfirmation&&!x.confirmed)return false;if(x.closedJune&&date?.slice(5,7)==='06'&&+date.slice(8,10)<=14)return false;if(x.validUntil&&date>x.validUntil)return false;if(x.validFrom&&date<x.validFrom)return false;if(x.checked&&date&&Date.parse(date)-Date.parse(x.checked)>(x.refreshDays||365)*86400000)return false;return true;}
 function pricedStop(x,date){const guide=publishedGuide(x,date);if(guide||x.guide)x={...x,guide:guide||undefined};if(!x.seasonalCost)return x;const m=+date.slice(5,7),start=x.seasonalCost.startMonth??4,end=x.seasonalCost.endMonth??10,summer=start<=end?m>=start&&m<=end:m>=start||m<=end,value=price(x.seasonalCost[summer?'summer':'winter']);return {...x,cost:value};}
 function nightCharge(x){const base=price(x?.cost),purchase=x?.requiredPurchase?price(x.requiredPurchaseCost):0;return base===null||purchase===null||(x?.kind==='Campsite'&&base===0)?null:base+purchase;}
 function budgetNightCost(x){return nightCharge(x)??positive(x?.guide?.floor)??0;}
 function match(x,mode,cap){const charge=nightCharge(x);if(!evidence(x)||charge===null)return false;if(mode==='free')return x.kind!=='Campsite'&&charge===0&&!x.requiredPurchase&&!x.hostTermsUnknown&&x.tags?.fee!=='yes';if(mode==='cheap')return charge>0&&charge<=cap;if(mode==='campsite')return x.kind==='Campsite'&&charge<=cap;return charge<=cap;}
 // A bounded beam retains competing earlier-night choices. Greedy selection can
 // consume the only stop suitable for a later, stricter nightly preference.
 function choose(rows,home,d,dates,f,s,overrides={},allowDraft=false){
  const cap=price(f.nightly)??price(s.campBudget)??25,total=price(f.accommodationBudget)??Infinity,rad=Math.min(100,positive(s.stopRadius)||30);
  let beam=[{out:[],used:new Set(),spent:0,score:0}];
  for(let i=0;i<dates.length;i++){
   const date=dates[i],mode=f.nightModes?.[date]||f.accommodation||'any',limit=i===0?(price(f.fridayMax)??120):Infinity;
   // Eligibility, pricing and geographic scoring do not depend on a beam path.
   // Calculate them once per night, then apply only distinctness and cumulative budget.
   const prev=i===0?home:d,homeToDest=road(home,d),prevToDest=road(prev,d);
   const ranked=[];
   for(const raw of rows){
    const x=pricedStop(raw,date);
    if(!facilityFits(x,f,date))continue;
    if(!((fits(x,s,date)&&match(x,mode,cap))||(allowDraft&&draftEligible(x,s,date,mode,cap,allowDraft==='price-check'))))continue;
    const to=road(prev,x),from=road(x,d),near=i===0?from:road(d,x),charge=nightCharge(x);
    if(!overnightPosition(homeToDest,to,near,limit,rad,i===0))continue;
    ranked.push({x,minimumCost:budgetNightCost(x),score:to+from-prevToDest+distance(d,x)*(i===0?.25:1) +overnightProgressPenalty(homeToDest,near,limit,i===0)+(charge??positive(x.guide?.min)??0)*1.1+(evidence(x)?-30:45)+(charge===null?100:0)});
   }
   ranked.sort((a,b)=>a.score-b.score);
   const futureIds=new Set(dates.slice(i+1).map(dt=>overrides[dt]).filter(Boolean));
   const reserved=rows.filter(x=>futureIds.has(x.id));
   let next=[];
   for(const path of beam){
    const options=ranked.filter(({x,minimumCost})=>!path.used.has(x.id)&&!path.out.some(n=>n.stop&&distance(n.stop,x)<.1)&&path.spent+minimumCost<=total+.001);
    const requested=overrides[date];const choices=requested?options.filter(o=>o.x.id===requested):options.filter(o=>!reserved.some(x=>x.id===o.x.id||distance(x,o.x)<.1)).slice(0,8);
    for(const o of choices){next.push({out:[...path.out,{date,mode,stop:o.x,alternatives:options.filter(v=>v.x.id!==o.x.id).slice(0,8).map(v=>v.x)}],used:new Set([...path.used,o.x.id]),spent:path.spent+o.minimumCost,score:path.score+o.score});}
    if(!choices.length)next.push({...path,out:[...path.out,{date,mode,stop:null,alternatives:[]}],score:path.score+100000});
   }
   next.sort((a,b)=>a.score-b.score);beam=next.slice(0,40);
  }
  return beam[0]?.out||[];
 }
 // Pure route cache validation and day totals. Invalid data never masquerades as verified.
 function validRoute(route,points,key,now=Date.now()){
  const finite=x=>typeof x==='number'&&Number.isFinite(x)&&x>=0;
  return !!route&&route.key===key&&finite(route.updated)&&route.updated<=now+300000&&now-route.updated<7*86400000&&finite(route.mi)&&finite(route.minutes)&&Array.isArray(route.legs)&&route.legs.length===points.length-1&&route.legs.every(l=>l&&finite(l.mi)&&finite(l.minutes))&&Array.isArray(route.geometry)&&route.geometry.length>=2&&route.geometry.length<=100000&&route.geometry.every(coord);
 }
 function routeDayTotals(points,dayEnds,route,key,now=Date.now()){
  const fresh=validRoute(route,points,key,now),dayMiles=[],dayMinutes=[];let edge=0;
  for(const end of dayEnds){let mi=0,mins=0;while(edge<end){const leg=fresh?route.legs[edge]:null,n=leg?.mi??road(points[edge],points[edge+1]);mi+=n;mins+=leg?.minutes??n/43*60;edge++;}dayMiles.push(mi);dayMinutes.push(mins);}
  return {fresh,dayMiles,dayMinutes,mi:dayMiles.reduce((a,b)=>a+b,0),geometry:fresh?route.geometry:null};
 }
 function cardSummary(p){const nights=p.plan.length,filled=p.plan.filter(n=>n.stop).length;return {nights,filled,partial:filled<nights,checks:p.plan.filter(n=>n.stop&&!evidence(n.stop)).length,unknown:p.cost.unknown.length>0};}
 function itineraryMiles(home,d,plan){let p=home,mi=0;for(let i=0;i<plan.length;i++){if(i===1){mi+=road(p,d);p=d;}const x=plan[i].stop;if(x){mi+=road(p,x);p=x;}else if(i===0){mi+=road(p,d);p=d;}if(i>=1){mi+=road(p,d);p=d;}}mi+=road(p,d)+road(d,home);return mi;}
 function budget(mi,plan,s,f){const fuelL=litres(mi,s.mpg),unit=positive(s.fuel),fuel=fuelL!==null&&unit!==null?fuelL*unit:null;let accommodation=0,unknownNights=0,guideMin=0,guideMax=0,guideNights=0,guideOpenEnded=false,unpricedFloor=0;for(const n of plan){const charge=nightCharge(n.stop);if(charge===null){unknownNights++;unpricedFloor+=budgetNightCost(n.stop);const g=n.stop?.guide;if(positive(g?.min)){guideMin+=g.min;guideMax+=g.max??g.min;if(price(g.max)===null||g.max<g.min)guideOpenEnded=true;guideNights++;}}else accommodation+=charge;}const donationSuggested=plan.reduce((a,n)=>a+(price(n.stop?.optionalDonation)??0),0);const extra=['parking','admission','tolls','pubSpend','food','contingency'].map(k=>[k,price(f[k])]);const unknown=extra.filter(([k,v])=>v===null).map(([k])=>k);if(unknownNights)unknown.push(unknownNights+' overnight cost(s)');const provisional=plan.filter(n=>n.stop&&!evidence(n.stop)).length;if(provisional)unknown.push(provisional+' overnight permission/price check(s)');if(fuel===null)unknown.push('fuel');const subtotal=(fuel??0)+accommodation+extra.reduce((a,[k,v])=>a+(v??0),0);return {fuelL,fuel,accommodation,guideMin,guideMax,guideNights,guideOpenEnded,donationSuggested,extra,unknown,subtotal,unpricedFloor,over:(price(f.budget)!==null&&subtotal+unpricedFloor>+f.budget+.001)||(price(f.accommodationBudget)!==null&&accommodation+unpricedFloor>+f.accommodationBudget+.001)};}
 function fuelRange(mi,s){const capacity=positive(s.tank),level=price(s.fuelLevel),reserve=price(s.reserve)??10,need=litres(mi,s.mpg);if(capacity===null||level===null||level>capacity||reserve>=capacity||need===null)return null;return {need,capacity,level,reserve,purchase:Math.max(0,need+reserve-level),firstRange:Math.max(0,level-reserve)*s.mpg/4.54609,fullRange:(capacity-reserve)*s.mpg/4.54609,finalIfNoPurchase:level-need};}

 // Operator-published guides: exact name plus regional bounds, never live quotes.
 const tariffGuides=[
 {names:['long hazel park','long hazel caravan park'],bounds:[50.9,51.2,-2.8,-2.4],url:'https://www.longhazelpark.co.uk/caravan-park-somerset-campsite',bands:[['2026-11-30','2026-12-31',30,38],['2027-01-01','2027-05-31',31,39],['2027-06-01','2027-09-30',32,40],['2027-10-01','2027-12-31',31,39]],basis:'Two adults, one motorhome, standard to super hardstanding; adults only; extras separate.'},
 {names:['moorview touring park','moor view touring park','moorview park','moor view'],bounds:[50.2,50.55,-4.1,-3.6],url:'https://www.moorviewtouringpark.co.uk/tariff',bands:[['2026-10-01','2026-12-31',29,38],['2027-01-01','2027-03-25',29,38],['2027-10-01','2027-12-31',29,38]],basis:'Two adults, one vehicle, small to super pitch; adults only; extras separate.'},
 {names:['cofton holidays','cofton holiday park','cofton country holidays'],bounds:[50.55,50.7,-3.6,-3.35],url:'https://coftonholidays.co.uk/motorhome-campsite-in-devon/',from:32,basis:'Advertised starting price; electricity and date-specific quote may vary.'},
 {names:['south lytchett manor','south lytchett manor caravan and camping park','south lytchett manor caravan park'],bounds:[50.65,50.85,-2.15,-1.9],url:'https://southlytchettmanor.co.uk/accommodation-types/camper-vans/',bands:[['2026-03-01','2026-12-31',28,56]],basis:'Published seasonal pitch range for two adults; confirm exact season and extras.'},
 {names:['golden cap holiday park','golden cap caravan park'],bounds:[50.70,50.79,-2.98,-2.75],url:'https://wdlh.co.uk/holiday-parks/golden-cap/motorhomes-touring-caravans/',basis:'Hard-base pitches open all year; date-specific booking quote required.'},
 {names:['highlands end holiday park','highlands end caravan park'],bounds:[50.70,50.79,-2.98,-2.65],url:'https://wdlh.co.uk/holiday-parks/highlands-end/motorhome-touring-pitches/',basis:'Gravel/hard-base pitches open all year; date-specific booking quote required.'},
 {names:['portesham dairy farm campsite','portesham dairy farm','portesham dairy farm caravan park'],bounds:[50.6,50.75,-2.7,-2.5],url:'https://www.porteshamdairyfarm.co.uk/touring-camping',basis:'All-year touring pitches; date-specific quote required.'}
 ];
  // Reviewed nightly guides are keyed by inventory ID and checked against location.
  // Each band is [first night, last night, guide low, guide high, optional mandatory pitch floor].
  const reviewedTariffGuides=new Map([
   ["osm-way-345048762",{"lat":57.001993,"lon":-3.395713,"url":"https://www.braemarcaravanpark.co.uk/campervans-and-motorhomes/","basis":"Two people on hardstanding. Metered electricity is extra.","bands":[["2026-12-01","2026-12-23",30,37],["2026-12-24","2027-01-05",38,45],["2027-01-06","2027-03-24",30,37],["2027-03-25","2027-04-02",38,45],["2027-04-03","2027-06-30",34,41],["2027-07-01","2027-09-07",38,45],["2027-09-08","2027-09-30",34,41],["2027-10-01","2027-10-31",30,37]]}],
   ["osm-way-221282687",{"lat":55.19446,"lon":-6.51525,"url":"https://www.ballynesscaravanpark.com/touring-caravans/","basis":"Two adults on a serviced touring pitch. Check opening dates and any extras.","bands":[["2027-01-01","2027-12-31",38,38]]}],
   ["osm-way-335753719",{"lat":54.591773,"lon":-3.109648,"url":"https://castleriggfarm.com/tariff/","basis":"Van hook-up pitch. Additional guests can cost extra.","bands":[["2026-12-05","2026-12-17",33.5,33.5],["2026-12-18","2026-12-31",38,38]]}],
   ["osm-way-442089102",{"lat":50.72447,"lon":-3.10829,"url":"https://leacroft.com/PDF%20Forms/2027%20PDFs/2027%20tariff-web.pdf","basis":"Pitch plus two people aged five or over. Other extras are separate.","bands":[["2027-03-25","2027-04-03",35,35,25],["2027-04-04","2027-04-29",29,29,19],["2027-04-30","2027-05-02",35,35,25],["2027-05-03","2027-05-27",29,29,19],["2027-05-28","2027-06-05",35,35,25],["2027-06-06","2027-07-01",29,29,19],["2027-07-02","2027-08-29",35,35,25],["2027-08-30","2027-10-09",29,29,19]]}],
   ["review-tretio-touring",{"lat":51.87842,"lon":-5.26365,"url":"https://www.tretio.com/camping-touring-seasonal-pitches/","basis":"Electric pitch for up to four people. Ask about the solo rate and motorhome pitch availability.","bands":[["2027-03-01","2027-03-19",28.35,28.35],["2027-03-20","2027-04-10",38.85,38.85],["2027-04-11","2027-05-28",28.35,28.35],["2027-05-29","2027-06-05",47.25,47.25],["2027-06-06","2027-07-16",28.35,28.35],["2027-07-17","2027-08-31",47.25,47.25],["2027-09-01","2027-10-31",28.35,28.35]]}],
   ["review-nolton-cross-touring",{"lat":51.81511,"lon":-5.08017,"url":"https://www.noltoncross-holidays.co.uk/our-tariffs/","basis":"Standard pitch for two, with optional £5 electric hook-up. Published solo rate can be lower.","bands":[["2027-03-01","2027-03-25",20,25,16],["2027-03-26","2027-07-16",26,31,22],["2027-07-17","2027-08-30",31,36,27],["2027-08-31","2027-10-29",26,31,22],["2027-10-30","2027-11-30",20,25,16]]}]
  ]);
 // Full forecast coverage always precedes missing/partial forecasts within the same itinerary class.
 function compareWeather(a,b){const av=num(a),bv=num(b);return av===null?(bv===null?0:1):bv===null?-1:bv-av;}
 function publishedGuide(x,date){
  if(x?.kind==='Campsite'&&coord(x)&&validDate(date)){
   const record=reviewedTariffGuides.get(x.id);
   if(record&&distance(record,x)<.35){
    const band=record.bands.find(([start,end])=>date>=start&&date<=end);
    if(!band)return null;
    const [,,,max,floor]=band;
    return {min:band[2],max,basis:record.basis,source:record.url,checked:'2026-12-05',...(floor?{floor}:{})};
   }
  }
  const g=x?.publishedPrice;if(g&&validDate(date)&&(!g.from||date>=g.from)&&(!g.until||date<=g.until)&&positive(g.min)&&(!g.max||price(g.max)>=g.min))return {min:+g.min,max:price(g.max),basis:String(g.basis||'Published guide; quote required'),source:x.website,checked:x.checked};if(x?.kind!=='Campsite'||!coord(x)||!validDate(date))return null;const n=normalizeName(x.name),r=tariffGuides.find(g=>g.names.includes(n)&&x.lat>=g.bounds[0]&&x.lat<=g.bounds[1]&&x.lon>=g.bounds[2]&&x.lon<=g.bounds[3]);if(!r)return null;const band=r.bands?.find(b=>date>=b[0]&&date<=b[1]);return {source:r.url,checked:'2026-11-30',basis:r.basis,min:band?.[2]??(date<='2027-02-28'?r.from??null:null),max:band?.[3]??null};}
 function ukDay(v){const t=typeof v==='number'?v:Date.parse(v);if(!Number.isFinite(t))return '';return new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/London',year:'numeric',month:'2-digit',day:'2-digit'}).format(t);}
 function freshFuel(feed,now=Date.now()){const stamp=Date.parse(feed?.source_generated_at);return Number.isFinite(stamp)&&stamp<=now+300000&&ukDay(stamp)===ukDay(now)&&Array.isArray(feed.stations);}
 function fuelBasis(feed,home,s,now=Date.now()){if(s.manualFuel)return {unit:positive(s.fuel),type:'manual',asOf:null};const nearby=stations(feed,home,s,now);return nearby.length?{unit:nearby[0].unit,type:'today',asOf:feed.source_generated_at,station:nearby[0].name||nearby[0].brand||'Nearby station',lastChange:nearby[0].submitted}:{unit:positive(s.fuel),type:'fallback',asOf:null};}

 function stations(feed,home,s,now=Date.now()){if(!freshFuel(feed,now))return [];const grade=s.type==='Diesel'?'B7S':s.petrolGrade==='E5'?'E5':'E10';return feed.stations.flatMap(x=>{const v=x.prices?.[grade],p=positive(v?.pence_per_litre),t=Date.parse(v?.submitted_at),mi=road(home,x);return p&&p>=50&&p<=400&&Number.isFinite(t)&&t<=Date.parse(feed.source_generated_at)+300000&&now-t<=14*86400000&&!x.site_quiet&&x.location_repaired!=='district_centre'&&mi<=10?[{...x,unit:p/100,submitted:v.submitted_at,mi,grade}]:[];}).sort((a,b)=>a.unit-b.unit||a.mi-b.mi);}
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

 // Discovery is deliberately separate from evidence()/choose(). A map fee tag
 // or a directory headline never establishes permission or an actual tariff.
 const cleanName=v=>String(v??'').replace(/&amp;/gi,'&').replace(/&#39;|&apos;/gi,"'").replace(/&quot;/gi,'"').replace(/\s+/g,' ').trim().slice(0,180);
 const normalizeName=v=>cleanName(v).normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
 function directoryFeed(raw){
  if(!Array.isArray(raw)||raw.length>10000)throw Error('Invalid VanStops feed');
  const found=new Map();
  for(const x of raw){if(!x||typeof x!=='object')continue;const id=String(x.id??''),name=cleanName(x.name);if(!/^\d{1,12}$/.test(id)||!name)continue;
   const expected='https://vanstops.uk/map-of-uk-campervan-sites/?markerid='+id;
   if(x.marker_link!==expected)continue;
   found.set(id,{id:'vanstops-'+id,name,website:expected,source:'VanStops.uk',evidence:'directory',cost:null,lat:null,lon:null,categoryCode:String(x.region??'').slice(0,30),freeHint:/\bfree\b/i.test(name)});
  }
  if(!found.size)throw Error('No valid VanStops records');
  return [...found.values()];
 }
 function discoverable(x,s,date){
  if(!coord(x)||x.prohibited||x.permission==='Not permitted'||x.evidence==='personal'||(x.evidence==='official'&&evidence(x)))return false;
  const t=x.tags||{};if(['access','motor_vehicle','vehicle','motorhome','motorcaravan','motorhome_stopover','overnight','camping:overnight','camping'].some(k=>banned(t[k])))return false;
  if(x.validFrom&&date<x.validFrom||x.validUntil&&date>x.validUntil)return false;
  if(x.closedMonths?.includes(+date.slice(5,7))||x.closedWeekdays?.includes(new Date(date+'T12:00:00Z').getUTCDay()))return false;
  if(x.maxWeight&&positive(s.weight)&&+s.weight>=x.maxWeight)return false;
  for(const [p,k] of [['height','maxheight'],['width','maxwidth'],['length','maxlength']]){const m=String(t[k]??'').match(/^(\d+(?:\.\d+)?)\s*(?:m)?$/);if(m&&positive(s[p])&&+s[p]>+m[1])return false;}
  return true;
 }
 function discover(rows,origin,d,date,mode,f,s,{first=false,limit=12,draftMode=false}={}){
  if(!coord(origin)||!coord(d)||!validDate(date))return [];
  const radius=Math.min(100,positive(s.stopRadius)||30),maxFirst=price(f.fridayMax)??120,cap=price(f.nightly)??price(s.campBudget)??25,base=road(origin,d),maxDist=price(f.maxDistance)??Infinity;
  if(base>maxDist+.01)return [];
  const found=[];
  for(const raw of rows){const x=pricedStop(raw,date);if(!coord(x)||(first?distance(origin,x)>maxFirst:distance(d,x)>radius))continue;if(!facilityFits(x,f,date)||!discoverable(x,s,date))continue;if(draftMode&&!draftEligible(x,s,date,mode,cap,draftMode==='price-check'))continue;
   const charge=nightCharge(x),tags=x.tags||{},freeTag=charge===0&&!x.requiredPurchase,explicit=['yes','designated'].includes(tags.overnight)||['yes','designated'].includes(tags['camping:overnight'])||['yes','designated'].includes(tags.motorhome_stopover)||tags.caravan_site==='motorhome_stopover';
   if(mode==='free'&&(x.kind==='Campsite'||x.requiredPurchase||charge!==0||tags.fee==='yes'))continue;
   if(charge!==null&&charge>cap)continue;
   if(mode==='campsite'&&x.kind!=='Campsite')continue;
   if(budgetNightCost(x)>cap)continue;
   
   const to=road(origin,x),near=road(d,x);
   if(first&&to>maxFirst+.01)continue;
   const detour=Math.max(0,to+road(x,d)-base);
   if(!overnightPosition(base,first?to:near,near,maxFirst,radius,first))continue;
   const score=(freeTag?0:charge===null?28:15)+(explicit?0:15)+(x.conditional?12:0)+(first?detour+overnightProgressPenalty(base,near,maxFirst,true):near);
   found.push({...x,freeTag,explicit,near,fromHome:to,detour,score,chargeHint:charge,verified:false});
  }
  found.sort((a,b)=>a.score-b.score||a.id.localeCompare(b.id));
  const unique=[],capUnique=Math.max(1,Math.min(30,limit));for(const x of found){if(unique.some(y=>y.id===x.id||(draftMode&&distance(x,y)<.10)||(normalizeName(x.name)===normalizeName(y.name)&&distance(x,y)<.15)))continue;unique.push(x);if(unique.length>=capUnique)break;}
  return unique;
 }
 // Only distinctive names can cross-reference a directory listing. Never infer
 // coordinates or permission from the directory's opaque category/region code.

 // Drafts require an explicitly overnight-related record and a reported price.
 // Ordinary day parking is never promoted to a sleeping recommendation.
 function draftEligible(x,s,date,mode,cap,allowUnknown=false){
  if(!x||evidence(x)||x.prohibited||!discoverable(x,s,date)||x.requiredPurchase&&price(x.requiredPurchaseCost)===null&&!x.directHost)return false;
  const t=x.tags||{},explicit=['yes','designated'].includes(t.overnight)||['yes','designated'].includes(t['camping:overnight'])||['yes','designated'].includes(t.motorhome_stopover)||t.caravan_site==='motorhome_stopover';if(mode==='free'&&(x.kind==='Campsite'||x.requiredPurchase||x.hostTermsUnknown||nightCharge(x)!==0||t.fee==='yes'))return false;
  const community=x.evidence==='community'&&x.reportedOvernight===true;
  const operatorCampsite=x.evidence==='official'&&x.kind==='Campsite'&&x.overnightPermission===true&&!x.conditional;const host=x.evidence==='official'&&x.directHost===true&&!x.hostTermsUnknown&&!x.conditional&&['any','cheap'].includes(mode);const powys=x.evidence==='official'&&x.conditional&&/^verified-powys-/.test(x.id)&&x.source==='Powys County Council';
  if(!(operatorCampsite||host||community||powys||(x.evidence==='map'&&!x.conditional&&(explicit||x.kind==='Campsite'))))return false;if(t.caravans==='no'&&t.motorhome!=='yes'&&t.motorcaravan!=='yes')return false;
  if(!fits({...x,conditional:false,requiresConfirmation:false},s,date))return false;
  if(x.requiresConfirmation&&!powys&&!community)return false;
  const charge=nightCharge(x);if(charge===null)return budgetNightCost(x)<=cap&&allowUnknown&&(!x.requiredPurchase||host)&&(mode!=='free'||t.fee!=='yes')&&(mode!=='campsite'||x.kind==='Campsite')&&!/^Unnamed/.test(x.name||'');
  if(mode==='free')return charge===0&&!x.requiredPurchase&&t.fee!=='yes'&&(!community&&!powys?explicit&&x.kind!=='Campsite':true);
  if(mode==='cheap')return charge>0&&charge<=cap;
  if(mode==='campsite')return x.kind==='Campsite'&&charge<=cap;
  return charge<=cap;
 }


 // Private imports are reports, never verified permission. Ignore imported trust
 // flags, tariffs, URLs and any embedded markup. The user declares the file category.

 // CSV header format: name,lat,lon. Garmin format: longitude,latitude,name.
 // Do not infer free status from the filename or descriptions.
 function parseWaypointCsv(raw){
  if(typeof raw!=='string'||raw.length>4000000)throw Error('Invalid or oversized CSV');
  raw=raw.replace(/^\uFEFF/,'');const rows=[];let row=[],cell='',quoted=false;
  for(let i=0;i<raw.length;i++){const c=raw[i];if(quoted){if(c==='"'&&raw[i+1]==='"'){cell+='"';i++;}else if(c==='"')quoted=false;else cell+=c;}else if(c==='"'&&!cell)quoted=true;else if(c===','){row.push(cell);cell='';}else if(c==='\n'||c==='\r'){if(c==='\r'&&raw[i+1]==='\n')i++;row.push(cell);if(row.some(x=>x.trim()))rows.push(row);row=[];cell='';}else cell+=c;}
  if(quoted)throw Error('Unclosed CSV quote');row.push(cell);if(row.some(x=>x.trim()))rows.push(row);
  if(!rows.length)throw Error('Empty CSV');const h=rows[0].map(x=>x.trim().toLowerCase()),lat=h.findIndex(x=>['lat','latitude'].includes(x)),lon=h.findIndex(x=>['lon','lng','longitude'].includes(x)),name=h.findIndex(x=>['name','title','label'].includes(x));
  if(lat>=0&&lon>=0&&name>=0)return rows.slice(1).map(r=>({name:r[name],lat:r[lat],lon:r[lon]}));
  if(num(rows[0][0])===null||num(rows[0][1])===null)throw Error('CSV needs name, latitude and longitude headers, or Garmin longitude,latitude,name rows');
  return rows.map(r=>({lon:r[0],lat:r[1],name:r[2]}));
 }
 function importReports(input,category,source){
  if(!Array.isArray(input)||input.length>2500||!['lead','overnight','free'].includes(category))throw Error('Import up to 2,500 named waypoints at a time');
  source=cleanName(source).slice(0,80);if(!source)throw Error('Enter the source of this file');
  const seen=new Map();
  for(const x of input){if(!x||typeof x!=='object'||!coord(x)||x.lat<49||x.lat>61||x.lon<-9||x.lon>3)continue;const name=cleanName(x.name);if(!name)continue;const lat=Math.round(+x.lat*100000)/100000,lon=Math.round(+x.lon*100000)/100000,id='import-'+lat.toFixed(5)+','+lon.toFixed(5);if(seen.has(id))continue;
   seen.set(id,{id,name,lat,lon,source,category,kind:'Imported stopover report',cost:category==='free'?0:null,reportedOvernight:category!=='lead',permission:'Imported report; check current signs, owner permission and cost',evidence:category==='lead'?'lead':'community',tags:{},facilities:[]});
  }
  if(!seen.size)throw Error('No valid named UK waypoints');return [...seen.values()];
 }


 // All visible complete trips must satisfy each original free night, regardless
 // of whether a later selection, cached result or draft planning mode is used.
 // A partial itinerary may omit a night, but may never substitute a paid or unknown stop for a free night.
 function freeNightsCompatible(plan,dates,f){return freeNightsMatch(plan,dates.filter(date=>plan.some(n=>n.date===date&&n.stop)),f);}
 function freeNightsMatch(plan,dates,f){
  return dates.every(date=>{if((f.nightModes?.[date]||f.accommodation||'any')!=='free')return true;const n=plan.find(x=>x.date===date),x=n?.stop;return !!x&&n.mode==='free'&&x.kind!=='Campsite'&&!x.requiredPurchase&&!x.hostTermsUnknown&&x.tags?.fee!=='yes'&&nightCharge(x)===0;});
 }

 // Three genuinely free fallback locations for a reported free night.
 // Keep all other nights fixed. No tariff or sleeping permission is inferred.
 function freeBackups(rows,home,d,night,plan,f,s){
  const primary=night?.stop,date=night?.date;
  if(!primary||evidence(primary)||nightCharge(primary)!==0||primary.kind==='Campsite'||primary.requiredPurchase||primary.hostTermsUnknown||primary.tags?.fee==='yes'||!validDate(date)||!coord(home)||!coord(d))return [];
  const first=plan[0]?.date===date,limit=first?(price(f.fridayMax)??120):Infinity,rad=Math.min(100,positive(s.stopRadius)||30),base=road(home,d),cap=price(f.nightly)??price(s.campBudget)??25;
  const used=plan.filter(n=>n.date!==date&&n.stop).map(n=>n.stop).concat(primary);
  const eligible=[];
  for(const raw of rows){
   const x=pricedStop(raw,date);
   if(!coord(x)||used.some(y=>y.id===x.id||distance(y,x)<.1))continue;
   if(!((fits(x,s,date)&&match(x,'free',cap))||draftEligible(x,s,date,'free',cap)))continue;
   const to=road(first?home:d,x),near=road(d,x);
   if(!overnightPosition(base,to,near,limit,rad,first))continue;
   eligible.push(x);
  }
  eligible.sort((a,b)=>Number(evidence(b))-Number(evidence(a))||distance(primary,a)-distance(primary,b)||String(a.id).localeCompare(String(b.id)));
  const out=[];for(const x of eligible){if(out.some(y=>y.id===x.id||distance(x,y)<.1))continue;out.push(x);if(out.length===3)break;}
  return out;
 }

 // Personal verification records a real permission check, not just a map tag
 // or a successful night without being challenged. Never upgrades shared evidence.
 function confirmFreeStop(x,s,date,proof,previous=[]){
  if(!validDate(date)||!coord(x)||!draftEligible(x,s,date,'free',0))throw Error('This is not an eligible reported-free overnight stop');
  proof=String(proof??'').trim().slice(0,1000);if(proof.length<8)throw Error('Record how you checked that overnight stays are allowed and free');
  const nearby=previous.filter(y=>coord(y)&&distance(x,y)<.1);
  if(nearby.some(y=>y.permission==='Not permitted'||y.prohibited))throw Error('A saved restriction conflicts with this location; review your saved stop first');
  const old=nearby.find(y=>sameStayPlace(y,x)&&y.roamId&&y.permission==='Permission confirmed at time of visit')||nearby.find(y=>sameStayPlace(y,x)&&y.permission!=='Not permitted');
  const roamId=old?.roamId||'personal-confirmed-'+Number(x.lat).toFixed(5)+','+Number(x.lon).toFixed(5);
  const tags={};for(const k of ['maxheight','maxwidth','maxlength'])if(x.tags?.[k]!=null)tags[k]=x.tags[k];
  const record={...(old&&hasActualStay(old)?{stayHistory:stayEvents(old),visited:true,visitDate:old.visitDate,lastPaid:old.lastPaid,sourceStopId:old.sourceStopId,precision:old.precision,postcode:old.postcode}:{}),name:x.name,lat:+x.lat,lon:+x.lon,roamId,cost:0,permission:'Permission confirmed at time of visit',notes:[old?.notes,proof].filter(Boolean).filter((v,i,a)=>a.indexOf(v)===i).join('\n'),added:old?.added||date,checked:date,refreshDays:365,verificationMethod:'Personal overnight permission and zero-charge check',verificationNotes:proof,originalSource:x.source||'Overnight report',originalId:x.id,originalWebsite:x.website||'',kind:'Saved stop',tags,facilities:Array.isArray(x.facilities)?x.facilities.slice(0,20):[]};
  for(const k of ['selfContained','maxWeight','closedMonths','closedWeekdays','closedJune','validFrom','validUntil','maxNights','noReturnHours','arrival','leave','bbq','optionalDonation'])if(x[k]!=null)record[k]=x[k];
  return {record,stops:[record,...previous.filter(y=>y!==old&&y.roamId!==roamId)]};
 }

 // Private history is not current permission, price, or proximity alone.
 function sameStayPlace(a,b){
  if(!coord(a)||!coord(b))return false;
  const ids=x=>[x.id,x.roamId,x.sourceStopId,x.placeId].filter(v=>typeof v==='string'&&v.length);
  if(ids(a).some(v=>ids(b).includes(v))&&distance(a,b)<.25)return true;
  const name=x=>normalizeName(x.name).replace(/\bapproximate\b/g,'').trim();
  return !!name(a)&&name(a)===name(b)&&distance(a,b)<.1;
 }
 function hasActualStay(x){return !!x&&!x.historyDeleted&&(x.visited===true||!!x.visitDate||!!x.stayHistory?.length||x.permission==='Previously used, recheck');}
 function stayEvents(x){
  if(!x||x.historyDeleted)return [];
  const a=Array.isArray(x.stayHistory)?x.stayHistory.slice():[];
  if(hasActualStay(x)&&!a.length)a.push({date:validDate(x.visitDate)?x.visitDate:'',paid:price(x.lastPaid??(String(x.roamId||'').startsWith('personal-history-')?x.cost:null)),note:'',id:'legacy'});
  return a;
 }
 function historyPins(stops){
  const out=[];
  for(let index=0;index<stops.length;index++){
   const x=stops[index];if(!coord(x)||!hasActualStay(x))continue;
   const events=stayEvents(x),date=events.map(v=>v.date).filter(validDate).sort().at(-1)||'';
   if(out.some(v=>sameStayPlace(v,x)))continue;
   out.push({id:x.roamId||'history:'+normalizeName(x.name)+':'+pointKey(x),name:cleanName(x.name)||'Saved stay',lat:+x.lat,lon:+x.lon,category:'history',visited:true,date,visitCount:events.length,lastPaid:price(events.find(v=>v.date===date)?.paid),notes:String(x.notes||''),precision:x.precision||(/postcode centre/i.test(x.notes||'')?'Approximate • postcode centre':/likely match|likely lay-by/i.test(x.notes||'')?'Tentative location':'location reference'),postcode:x.postcode||'',index});
  }
  return out;
 }
 function mergePrivateHistory(input,previous,today){
  if(!Array.isArray(input)||!input.length||input.length>1000||!validDate(today))throw Error('Select a JSON list of 1 to 1,000 personal stays');
  const stops=previous.slice(),rows=[];let added=0,merged=0,duplicates=0,invalid=0;
  for(let i=0;i<input.length;i++){
   const x=input[i],name=cleanName(x?.name);
   if(!x||!name||!coord(x)||x.lat<49||x.lat>61||x.lon<-9||x.lon>3||x.visitDate&&!validDate(x.visitDate)||x.visitDate>today){invalid++;rows.push({name:name||'Unnamed row '+(i+1),status:'Needs coordinates/date review'});continue;}
   const date=x.visitDate||'',paid=price(x.cost),note=String(x.notes||'').slice(0,2000),precision=x.precision||(/postcode centre/i.test(note)?'postcode centre':/likely match|likely lay-by/i.test(note)?'tentative location':'location reference');
   const index=stops.findIndex(y=>sameStayPlace(y,x)),old=stops[index],events=old?stayEvents(old):[];
   const existing=events.find(v=>v.date===date);
   const next=existing?events:events.concat({id:'import:'+date,date,paid,note});
   const newNotes=[old?.notes,note].filter(Boolean).filter((v,i,a)=>a.indexOf(v)===i).join('\n');
   const current={...(old||{name,lat:+x.lat,lon:+x.lon,roamId:'personal-history-'+normalizeName(name)+'-'+pointKey(x),added:today,cost:null,tags:{},permission:'Unverified',historyOnly:true}),visited:true,historyDeleted:false,stayHistory:next,visitDate:next.map(v=>v.date).filter(validDate).sort().at(-1)||'',precision:old?.precision||precision,postcode:old?.postcode||String(x.postcode||'').slice(0,12),notes:newNotes};
   if(!old){current.lastPaid=paid;stops.unshift(current);added++;rows.push({name,status:'New place',precision});}
   else if(!existing||!hasActualStay(old)){stops[index]=current;merged++;rows.push({name,status:'Add visit to existing place',precision});}
   else{if(!old.precision||!old.postcode&&current.postcode){stops[index]={...old,precision:current.precision,postcode:current.postcode};}duplicates++;rows.push({name,status:'Already recorded',precision});}
  }
  return {stops,added,merged,duplicates,invalid,rows};
 }
 function removeHistoryEvent(previous,index,eventIndex){
  const old=previous[index],events=stayEvents(old);
  if(!old||!Number.isInteger(eventIndex)||!events[eventIndex])throw Error('Stay not found');
  const next=events.filter((_,i)=>i!==eventIndex),stops=previous.slice();
  stops[index]={...old,stayHistory:next,historyDeleted:!next.length,visited:!!next.length,visitDate:next.map(v=>v.date).filter(validDate).sort().at(-1)||'',lastPaid:price(next.slice().sort((a,b)=>b.date.localeCompare(a.date))[0]?.paid)};
  return stops;
 }

 // Local personal map and historical import. A visit alone is not permission.
 function personalPins(stops,visited,destinations,today){
  const out=[],seen=new Set();
  for(const x of stops){if(!coord(x))continue;const key='stop:'+pointKey(x);if(seen.has(key))continue;seen.add(key);
   const known=x.permission==='Permission confirmed at time of visit'&&validDate(x.checked)&&validDate(today)&&x.checked<=today&&Date.parse(today)-Date.parse(x.checked)<=(x.refreshDays||365)*86400000;
   const category=x.permission==='Not permitted'?'restricted':known&&price(x.cost)===0?'free':known&&price(x.cost)>0?'paid':'saved';
   out.push({id:key,name:cleanName(x.name)||'Saved stop',lat:+x.lat,lon:+x.lon,category,visited:x.visited===true||x.permission==='Previously used, recheck'||x.permission==='Permission confirmed at time of visit',date:x.visitDate||x.checked||x.added||'',cost:price(x.cost),lastPaid:price(x.lastPaid),visitCount:Array.isArray(x.stayHistory)?x.stayHistory.length:0,notes:String(x.notes||'').slice(0,1000)});
  }
  for(const v of visited){const x=destinations.find(d=>d.id===v.id);if(!coord(x)||seen.has('destination:'+x.id))continue;seen.add('destination:'+x.id);out.push({id:'destination:'+x.id,name:x.name,lat:+x.lat,lon:+x.lon,category:'destination',visited:true,date:v.date||'',destId:x.id});}
  return out;
 }
 // Actual stays are separate from permission checks and current tariffs.
 function recordStay(location,previous,input,today){
  if(!Array.isArray(previous)||!validDate(today)||!coord(location)||location.lat<49||location.lat>61||location.lon<-9||location.lon>3||!cleanName(location.name))throw Error('A valid UK location is required');
  const date=input?.date;if(!validDate(date)||date>today)throw Error('Enter an actual stay date, not a future date');
  const raw=input?.paid,paid=raw==null||String(raw).trim()===''?null:price(raw);
  if(raw!=null&&String(raw).trim()!==''&&(paid===null||paid>10000))throw Error('Enter an amount from £0 to £10,000, or leave blank');
  const note=String(input?.note||'').trim().slice(0,1000),name=cleanName(location.name);
  const index=previous.findIndex(x=>sameStayPlace(x,location)),old=index<0?null:previous[index];
  const dates=old?stayEvents(old):[];
  const entries=dates.slice();
  const key=typeof input?.eventId==='string'&&/^stay:[a-zA-Z0-9:-]{1,100}$/.test(input.eventId)?input.eventId:'stay:'+date;
  const same=entries.findIndex(v=>v.id===key),dated=entries.findIndex(v=>v.date===date);
  const event={id:key,date,paid,note};
  if(same>=0)entries[same]=event;else if(dated>=0&&!input?.repeat)entries[dated]={...event,id:entries[dated].id||key};else entries.push(event);
  const stayHistory=entries.sort((a,b)=>b.date.localeCompare(a.date));
  // Preserve any existing restriction, verification, source and tariff. A
  // historical amount paid is not a new permission or price verification.
  const restricted=location.prohibited||location.permission==='Not permitted';
  const type=location.kind==='Campsite'||old?.stayKind==='Campsite'?'Campsite':'Saved stop';
  const permission=restricted?'Not permitted':old?.permission||'Previously used, recheck';
  const sourceStopId=typeof location.id==='string'?location.id.slice(0,160):undefined;
  const latest=stayHistory[0];
  const r={...(old||{name,lat:+location.lat,lon:+location.lon,roamId:'personal-stay-'+normalizeName(name)+'-'+pointKey(location),added:today,cost:null,notes:'',tags:location.tags||{},historyOnly:true}),
   permission,visited:true,historyDeleted:false,visitDate:latest.date,stayHistory,stayKind:type,lastPaid:latest.paid,sourceStopId:old?.sourceStopId||sourceStopId};
  if(old?.permission==='Permission confirmed at time of visit'&&validDate(old.checked)&&latest.date>=old.checked&&latest.paid!==null&&price(old.cost)!==null&&latest.paid!==price(old.cost)){r.previousTariffCheck={cost:old.cost,checked:old.checked,notes:old.verificationNotes||''};r.cost=null;if(r.permission!=='Not permitted')r.permission='Previously used, recheck';}
  if(location.requiredPurchase)r.requiredPurchase=true;
  if(location.hostTermsUnknown)r.hostTermsUnknown=true;
  const stops=previous.slice();if(index<0)stops.unshift(r);else stops[index]=r;
  return {stops,record:r,added:index<0};
 }

 function importStayHistory(input,previous,today){
  if(!Array.isArray(input)||!input.length||input.length>1000||!validDate(today))throw Error('Select a JSON list of 1 to 1,000 personal stays');
  let stops=previous.slice(),added=0,skipped=0;
  for(const x of input){
   if(!x||!coord(x)||x.lat<49||x.lat>61||x.lon<-9||x.lon>3||!cleanName(x.name)){skipped++;continue;}
   if(stops.some(y=>coord(y)&&distance(x,y)<.1)){skipped++;continue;}
   const visitDate=validDate(x.visitDate)&&x.visitDate<=today?x.visitDate:'',checked=validDate(x.checked)&&x.checked<=today?x.checked:'',proof=String(x.verificationNotes||'').trim().slice(0,1000),cost=price(x.cost);
   const verified=x.permissionConfirmed===true&&!!checked&&proof.length>=8&&cost!==null;
   stops.unshift({name:cleanName(x.name),lat:+x.lat,lon:+x.lon,roamId:'personal-history-'+Number(x.lat).toFixed(5)+','+Number(x.lon).toFixed(5),visited:true,visitDate,added:today,cost,permission:verified?'Permission confirmed at time of visit':'Previously used, recheck',notes:[String(x.notes||'').trim().slice(0,1000),proof].filter(Boolean).join('\n'),...(verified?{checked,refreshDays:365,verificationMethod:'Personal historical permission and tariff check',verificationNotes:proof}:{}),tags:{}});
   added++;
  }
  return {stops,added,skipped};
 }


 // Choose geographically distinct areas and rotate past already checked areas.
 function nextRegionalAreas(places,visited,radiusMiles=30){
  const rad=Math.min(45,Math.max(10,positive(radiusMiles)||30)),selected=[];
  for(const p of places){if(!coord(p)||[...visited,...selected].some(q=>distance(q,p)<rad*.7))continue;selected.push(p);if(selected.length===4)break;}
  return selected;
 }

 // A national scan is independent of the large campsite feed. Never infer
 // overnight permission merely from fee=no or motorhome=yes.

 // Accept only complete national overnight snapshots, never generic parking.
 function validateNationalSnapshot(raw){
  if(!raw||!Array.isArray(raw.elements)||!Number.isFinite(Date.parse(raw.updated))||Date.parse(raw.updated)>Date.now()+86400000||!raw.elements.length||raw.elements.length>20000||raw.remark)throw Error('Invalid national overnight snapshot');
  const explicit=raw.elements.filter(el=>{const t=el?.tags||{};return ['yes','designated'].includes(t.motorhome_stopover)||t.caravan_site==='motorhome_stopover'||['yes','designated'].includes(t.overnight)||['yes','designated'].includes(t['camping:overnight']);});
  const rows=regionalRows({elements:explicit});if(!rows.length)throw Error('No eligible overnight records');
  return rows;
 }
 function nationalOvernightQuery(){
  const selectors=['[motorhome_stopover~"^(yes|designated)$"]','[caravan_site="motorhome_stopover"]','[overnight~"^(yes|designated)$"]','["camping:overnight"~"^(yes|designated)$"]'];
  return '[out:json][timeout:35];area["ISO3166-1"="GB"]["admin_level"="2"]->.gb;('+selectors.map(t=>'nwr(area.gb)'+t+';').join('')+');out center;';
 }
 function coverageStats(rows,directory,date,s){
  const unique=[...new Map(rows.filter(coord).map(x=>[x.id,x])).values()];
  const groups={confirmedFree:0,reportedFree:0,other:0,campsites:0,directory:directory.length};
  const occupied=[];
  for(const x of unique.sort((a,b)=>Number(evidence(b))-Number(evidence(a)))){
   if(x.kind==='Campsite'){groups.campsites++;continue;}
   const confirmed=match(x,'free',0)&&fits(x,s,date),reported=draftEligible(x,s,date,'free',0);
   if(confirmed||reported){if(occupied.some(y=>distance(x,y)<.1))continue;occupied.push(x);groups[confirmed?'confirmedFree':'reportedFree']++;}
   else groups.other++;
  }return groups;
 }
 function searchDirectory(rows,query,offset=0,limit=25){
  const words=normalizeName(String(query||'')).split(/\s+/).filter(Boolean);
  const matches=rows.filter(x=>words.every(w=>normalizeName(x.name).includes(w))).sort((a,b)=>a.name.localeCompare(b.name));
  return {total:matches.length,items:matches.slice(Math.max(0,offset),Math.max(0,offset)+Math.min(50,Math.max(1,limit)))};
 }
 function regionalQuery(places,radiusMiles=30){
  const radius=Math.round(Math.min(45,Math.max(10,positive(radiusMiles)||30))*1609.344),picked=[];
  for(const p of places){if(!coord(p)||p.lat<49||p.lat>61||p.lon<-9||p.lon>3||picked.some(q=>distance(q,p)<radius/1609.344*.7))continue;picked.push(p);if(picked.length>=4)break;}
  if(!picked.length)return null;
  const selectors=['[motorhome_stopover~"^(yes|designated)$"]','[caravan_site="motorhome_stopover"]','[overnight~"^(yes|designated)$"]','["camping:overnight"~"^(yes|designated)$"]'];
  const query='[out:json][timeout:15];('+picked.map(p=>selectors.map(t=>'nwr(around:'+radius+','+Number(p.lat).toFixed(3)+','+Number(p.lon).toFixed(3)+')'+t+';').join('')).join('')+');out center 1500;';
  return {query,areas:picked.map(p=>p.name||'Destination area')};
 }
 function regionalRows(raw){
  if(!Array.isArray(raw?.elements)||raw.elements.length>20000||raw.remark)throw Error('Regional map response incomplete');
  const found=new Map();
  for(const e of raw.elements){if(!e||!['node','way','relation'].includes(e.type)||!Number.isSafeInteger(e.id)||e.id<=0)continue;const x=classify(e);if(x&&x.lat>=49&&x.lat<=61&&x.lon>=-9&&x.lon<=3)found.set(x.id,x);}
  return [...found.values()];
 }

 function directoryMatches(directory,place,leads,limit=8){
  const names=new Set(leads.map(x=>normalizeName(x.name)).filter(n=>n.length>=12&&n.split(' ').length>=2&&!/^(unnamed|car park|parking|layby|rest area|off road|woodland parking)/.test(n)));
  const keys=[normalizeName(place?.name),normalizeName(place?.county)].filter(n=>n.length>=4);
  const output=directory.filter(x=>{const n=normalizeName(x.name);return names.has(n)||keys.some(k=>(' '+n+' ').includes(' '+k+' '));});
  return output.sort((a,b)=>Number(b.freeHint)-Number(a.freeHint)||a.name.localeCompare(b.name)).slice(0,limit);
 }

 return {mappedFacilities,facilityFits,firstNightAreas,overnightPosition,overnightProgressPenalty,weekendDates,parseWaypointCsv,validateNationalSnapshot,nationalOvernightQuery,coverageStats,searchDirectory,nextRegionalAreas,regionalQuery,regionalRows,freeNightsCompatible,personalPins,historyPins,hasActualStay,sameStayPlace,stayEvents,mergePrivateHistory,removeHistoryEvent,recordStay,importStayHistory,confirmFreeStop,freeBackups,freeNightsMatch,importReports,ukDay,freshFuel,fuelBasis,publishedGuide,compareWeather,draftEligible,directoryFeed,discover,directoryMatches,normalizeName,num,price,coord,distance,road,setRoute,validRoute,routeDayTotals,cardSummary,validTrip,validDate,evidence,pricedStop,litres,classify,parseCharge,fits,nightCharge,budgetNightCost,match,choose,itineraryMiles,budget,fuelRange,stations,bestStation,routeStations,fuelSchedule};
}
const RoamEngine=createRoamEngine();
if(typeof module!=='undefined')module.exports=RoamEngine;
