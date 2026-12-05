// On-road helpers. No current GPS location, home address or private notes are persisted here.
function createRoamOnRoad(E){
 const ukPoint=p=>E.coord(p)&&+p.lat>=49&&+p.lat<=61&&+p.lon>=-9&&+p.lon<=3;
 const clean=(v,max=180)=>typeof v==='string'?v.replace(/[\u0000-\u001f\u007f]/g,' ').trim().slice(0,max):'';
 const location=x=>ukPoint(x)&&clean(x.name)?{name:clean(x.name),lat:+(+x.lat).toFixed(5),lon:+(+x.lon).toFixed(5)}:null;
 const detailFields=x=>{const out={};for(const [k,n] of [['facilitySummary',700],['accessNote',500],['coordinatePrecision',160],['navigationQuery',240],['arrival',5],['leave',5]])if(clean(x?.[k],n))out[k]=clean(x[k],n);return out;};
 const publicDetails=(x,date)=>{const helper=typeof module==='object'&&module.exports?require('./overnight-options')(E):window.RoamOvernight;return helper?helper.savedDetails(x,date):{};};
 const navigation=x=>ukPoint(x)?'https://www.google.com/maps/dir/?api=1&destination='+encodeURIComponent(clean(x.navigationQuery,240)||(+x.lat+','+ +x.lon))+'&travelmode=driving':'';
 const evidence=x=>x?.flexible?'Possible park-up · tariff unknown':E.evidence(x)?'Source-backed · recheck signs':x?.evidence==='community'||x?.evidence==='map'?'Reported · recheck permission and tariff':'Unverified · check terms';
 const money=x=>E.price(x);
 function savedGuide(value){
  const min=money(value?.min),max=money(value?.max);
  if(!(min>0))return {};
  let source='';
  try{const url=new URL(value.source);if(url.protocol==='https:'&&!url.username&&!url.password)source=url.href;}catch{}
  return {guide:{min,max:max>=min?max:null,basis:clean(value.basis,240),source}};
 }
 function guideText(x){
  const guide=x?.guide;
  if(!guide||money(x.cost)!==null)return '';
  const min='£'+guide.min.toFixed(2);
  const range=guide.max===null?min+'+':guide.max===guide.min?min:min+'–£'+guide.max.toFixed(2);
  return 'Published pitch guide '+range+' per night. '+guide.basis;
 }

 const stop=(x,date)=>{const p=location(x);return p?{...p,cost:x.flexible?null:E.nightCharge(x),status:evidence(x),...publicDetails(x,date),...savedGuide(x.guide)}:null;};
 const radius=v=>[5,10,15,30,60,100].includes(+v)?+v:null;
 function alternatives(n,other){
  const out=[];for(const x of Array.isArray(n.backupOptions)?n.backupOptions:[...(n.alternatives||[]),...(n.flexibleAlternatives||[]).map(x=>({...x,flexible:true}))]){
   if(!ukPoint(x)||other.some(y=>E.distance(x,y)<.10)||out.some(y=>E.distance(x,y)<.10))continue;
   const row=stop(x,n.date);if(row)out.push(row);if(out.length===4)break;
  }return out;
 }
 function snapshot(d,f,p,activities=[],now=Date.now()){
  if(!location(d)||!E.validTrip(f)||!Array.isArray(p?.plan)||p.plan.length>30||!Number.isFinite(now))throw Error('Invalid trip to keep offline');
  const total=(Date.parse(f.end)-Date.parse(f.start))/86400000;
  if(p.plan.length!==total)throw Error('Invalid itinerary length');
  const days=Array.from({length:total+1},(_,i)=>{
   const date=new Date(Date.parse(f.start)+i*86400000).toISOString().slice(0,10),n=p.plan[i];
   if(n&&n.date!==date)throw Error('Invalid itinerary date');
   const overnight=n?stop(n.stop,date):null,other=p.plan.filter((x,j)=>j!==i&&ukPoint(x.stop)).map(x=>x.stop);
   if(overnight)other.push(overnight);
   return {date,activity:location(activities[i]),nightMode:n?clean(n.mode,30):null,overnight,backups:n?alternatives(n,other):[],miles:money(p.dayMiles?.[i]),minutes:money(p.dayMinutes?.[i]),...(p.timingNotes?.[i]?{timing:clean(p.timingNotes[i],700)}:{})};
  });
  return {schema:1,id:clean(d.id,60)+'|'+f.start+'|'+f.end,name:clean(d.name),destination:location(d),start:f.start,end:f.end,created:new Date(now).toISOString(),miles:money(p.mi),subtotal:money(p.cost?.subtotal),unknown:Array.isArray(p.cost?.unknown)?p.cost.unknown.map(x=>clean(x,80)).filter(Boolean).slice(0,20):[],roadVerified:p.roadVerified===true,days,...(Array.isArray(p.cost?.extra)?{costBasis:{extra:p.cost.extra.map(([k,v])=>[k,money(v)])}}:{})};
 }
 function restore(x){
  if(!x||x.schema!==1||typeof x.id!=='string'||x.id.length>100||!E.validTrip(x)||!location(x.destination)||!Number.isFinite(Date.parse(x.created))||!Array.isArray(x.days)||x.days.length!==(Date.parse(x.end)-Date.parse(x.start))/86400000+1)return null;
  const safeStop=y=>{const p=location(y);return p?{...p,cost:money(y.cost),status:clean(y.status,100)||'Unverified · check terms',...detailFields(y),...savedGuide(y.guide)}:null;};
  const days=x.days.map((y,i)=>{const date=new Date(Date.parse(x.start)+i*86400000).toISOString().slice(0,10);if(!y||y.date!==date)return null;return {date,activity:location(y.activity),nightMode:i<x.days.length-1?clean(y.nightMode,30)||'unknown':null,overnight:i<x.days.length-1?safeStop(y.overnight):null,backups:Array.isArray(y.backups)&&i<x.days.length-1?y.backups.slice(0,4).map(safeStop).filter(Boolean):[],miles:money(y.miles),minutes:money(y.minutes),...(clean(y.timing,700)?{timing:clean(y.timing,700)}:{}),...(clean(y.travelNote,240)?{travelNote:clean(y.travelNote,240)}:{})};});
  if(days.some(y=>!y))return null;
  const selected=days.map(d=>d.overnight).filter(Boolean);for(const day of days){const unique=[];for(const backup of day.backups){if(selected.some(x=>E.distance(x,backup)<.10)||unique.some(x=>E.distance(x,backup)<.10))continue;unique.push(backup);}day.backups=unique;}
  return {schema:1,id:clean(x.id,100),name:clean(x.name)||clean(x.destination.name),destination:location(x.destination),start:x.start,end:x.end,created:new Date(x.created).toISOString(),miles:money(x.miles),subtotal:money(x.subtotal),unknown:Array.isArray(x.unknown)?x.unknown.slice(0,20).map(y=>clean(y,80)).filter(Boolean):[],roadVerified:x.roadVerified===true,days,...(Array.isArray(x.costBasis?.extra)?{costBasis:{extra:x.costBasis.extra.filter(v=>Array.isArray(v)&&['parking','admission','tolls','pubSpend','food','contingency'].includes(v[0])).map(v=>[v[0],money(v[1])])}}:{}),...(x.edit&&['skip','home','backup'].includes(x.edit.kind)&&E.validDate(x.edit.date)?{edit:{kind:x.edit.kind,date:x.edit.date,fromName:clean(x.edit.fromName),pointName:clean(x.edit.pointName)}}:{})};
 }
 // Route edits operate on the frozen trip; no discovery or original mileage target
 // is reapplied when a traveller decides to skip a stop or finish early.
 const revisedTravel=minutes=>minutes===null?'Updated route: driving time is unknown; check the route.':'Updated route: ~'+Math.round(minutes)+' minutes driving'+(minutes>=120?' plus about '+(Math.floor(Math.max(0,minutes-1)/120)*15)+' minutes for breaks':'')+'. Recheck arrival time.';
 function amend(input,kind,index,home,settings={}){
  const x=restore(input);if(!x||!['skip','home'].includes(kind)||!Number.isInteger(index)||!x.days[index]||!ukPoint(home))throw Error('Open a valid itinerary and set your home location first');
  const day=x.days[index],from=index?x.days[index-1].overnight:home;
  if(kind==='skip'&&!day.activity)throw Error('This stop has already been skipped');
  const pointName=day.activity?.name||'Remaining stops',hadFutureNights=kind==='home'&&x.days.slice(index).some(d=>d.nightMode);
  if(kind==='home'){
   x.days=x.days.slice(0,index+1);x.end=day.date;day.activity=null;day.nightMode=null;day.overnight=null;day.backups=[];x.name='Heading home';
  }else{if(day.activity.name===x.destination.name)x.name='Updated road trip';day.activity=null;}
  const to=index===x.days.length-1?home:day.overnight;
  delete day.timing;
  day.miles=ukPoint(from)&&ukPoint(to)?money(E.road(from,to)):null;
  day.minutes=day.miles===null?null:day.miles/43*60;day.travelNote=revisedTravel(day.minutes);
  x.miles=x.days.every(d=>d.miles!==null)?x.days.reduce((n,d)=>n+d.miles,0):null;x.roadVerified=false;
  const unknown=x.unknown.filter(k=>!k.includes('overnight')&&!k.includes('fuel'));
  const extra=x.costBasis?.extra||[];
  if(!x.costBasis)unknown.push('Other original trip charges need checking');
  const fuel=x.miles===null?null:money(E.litres(x.miles,settings.mpg)*settings.fuel);
  // num(null) must never turn unknown fuel into a known zero.
  const knownFuel=x.miles!==null&&E.litres(x.miles,settings.mpg)!==null&&E.price(settings.fuel)!==null&&+settings.fuel>0?fuel:null;
  if(knownFuel===null)unknown.push('fuel');
  let nights=0;for(const d of x.days)if(d.nightMode){if(!d.overnight||d.overnight.cost===null)unknown.push('overnight cost for '+d.date);else nights+=d.overnight.cost;if(d.overnight&&!/^Source-backed/.test(d.overnight.status))unknown.push('overnight permission/price check for '+d.date);}
  if(hadFutureNights)unknown.push('Check any cancelled bookings; no refund assumed');
  for(const [k,v] of extra)if(v===null&&!unknown.includes(k))unknown.push(k);
  x.subtotal=(knownFuel??0)+nights+extra.reduce((n,[,v])=>n+(v??0),0);x.unknown=[...new Set(unknown)].slice(0,20);
  x.edit={kind,date:day.date,fromName:from?.name||(index?'Previous overnight (location unknown)':'Home from Settings'),pointName};return restore(x);
 }
 function library(rows){return Array.isArray(rows)?rows.slice(0,20).map(restore).filter(Boolean).slice(0,10):[];}
 function useBackup(input,index,backupIndex,home,settings={}){
  const x=restore(input),day=x?.days[index],backup=day?.backups?.[backupIndex];
  if(!x||!Number.isInteger(index)||!Number.isInteger(backupIndex)||!day?.nightMode||!backup||!ukPoint(home))throw Error('Open a valid saved overnight and set your home location first');
  const old=day.overnight;day.overnight=backup;day.backups=[...(old?[old]:[]),...day.backups.filter((_,i)=>i!==backupIndex)].slice(0,3);
  for(const i of [index,index+1]){const d=x.days[i];if(!d)continue;const from=i?x.days[i-1].overnight:home,to=i===x.days.length-1?home:d.overnight;
   const points=[from,...(d.activity?[d.activity]:[]),to];d.miles=points.every(ukPoint)?points.slice(1).reduce((n,p,j)=>n+E.road(points[j],p),0):null;d.minutes=d.miles===null?null:d.miles/43*60;d.travelNote=revisedTravel(d.minutes);delete d.timing;
  }
  x.miles=x.days.every(d=>d.miles!==null)?x.days.reduce((n,d)=>n+d.miles,0):null;x.roadVerified=false;
  const extra=x.costBasis?.extra||[],unknown=x.unknown.filter(k=>!k.includes('overnight')&&k!=='fuel');
  if(!x.costBasis)unknown.push('Other original trip charges need checking');
  const fuel=x.miles!==null&&E.litres(x.miles,settings.mpg)!==null&&E.price(settings.fuel)!==null&&+settings.fuel>0?E.litres(x.miles,settings.mpg)*settings.fuel:null;
  if(fuel===null)unknown.push('fuel');let nights=0;
  for(const d of x.days)if(d.nightMode){if(!d.overnight||d.overnight.cost===null)unknown.push('overnight cost for '+d.date);else nights+=d.overnight.cost;if(d.overnight&&!/^Source-backed/.test(d.overnight.status))unknown.push('overnight permission/price check for '+d.date);}
  if(old?.cost>0)unknown.push('Check replaced booking; no refund assumed');
  x.subtotal=(fuel??0)+nights+extra.reduce((n,[,v])=>n+(v??0),0);x.unknown=[...new Set(unknown)].slice(0,20);
  x.edit={kind:'backup',date:day.date,fromName:old?.name||'Unresolved overnight',pointName:backup.name};return restore(x);
 }
 function remember(rows,x){const safe=restore(x);if(!safe)throw Error('Invalid offline trip');return [safe,...library(rows).filter(y=>y.id!==safe.id)].slice(0,10);}
 const priceText=x=>money(x)===null?'Price unknown':money(x)===0?'Recorded/reported £0 (recheck)':'£'+money(x).toFixed(2)+' recorded (recheck)';
 function text(x){x=restore(x);if(!x)throw Error('Invalid offline trip');const lines=['ROAM • '+x.name,x.start+' to '+x.end,'Saved '+x.created.slice(0,10)+' · snapshot, not live availability · '+(x.roadVerified?'Road-calculated at save time':'Estimated roads'),x.miles===null?'Mileage unknown':'~'+Math.round(x.miles)+' miles, including return',x.subtotal===null?'Costs unknown':(x.unknown.length?'Incomplete subtotal: ':'Estimated total: ')+'£'+x.subtotal.toFixed(2)];
  if(x.unknown.length)lines.push('To check: '+x.unknown.join(', '));
  for(const d of x.days){lines.push('',d.date+(d.miles===null?'':' · ~'+Math.round(d.miles)+' miles driving'));if(d.timing)lines.push(d.timing);if(d.travelNote)lines.push(d.travelNote);if(d.activity)lines.push('Activity: '+d.activity.name,navigation(d.activity));if(d.nightMode){if(d.overnight)lines.push('Overnight: '+d.overnight.name,d.overnight.status+' · '+priceText(d.overnight.cost),navigation(d.overnight));else lines.push('Overnight unresolved');if(guideText(d.overnight))lines.push(guideText(d.overnight),...(d.overnight.guide.source?[d.overnight.guide.source]:[]));if(d.overnight?.facilitySummary)lines.push(d.overnight.facilitySummary);if(d.overnight?.accessNote)lines.push(d.overnight.accessNote);for(const a of d.backups)lines.push('Backup: '+a.name+' · '+a.status+' · '+priceText(a.cost),navigation(a));}}
  lines.push('Check restrictions, availability, vehicle fit, weather and prices before travel. Navigation may need internet or downloaded maps.');return lines.join('\n');
 }
 return {ukPoint,location,navigation,radius,snapshot,restore,library,remember,text,priceText,guideText,amend,useBackup};
}
if(typeof module==='object'&&module.exports)module.exports=createRoamOnRoad;
else window.RoamOnRoad=createRoamOnRoad(RoamEngine);
