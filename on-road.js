// On-road helpers. No current GPS location, home address or private notes are persisted here.
function createRoamOnRoad(E){
 const ukPoint=p=>E.coord(p)&&+p.lat>=49&&+p.lat<=61&&+p.lon>=-9&&+p.lon<=3;
 const clean=(v,max=180)=>typeof v==='string'?v.replace(/[\u0000-\u001f\u007f]/g,' ').trim().slice(0,max):'';
 const location=x=>ukPoint(x)&&clean(x.name)?{name:clean(x.name),lat:+(+x.lat).toFixed(5),lon:+(+x.lon).toFixed(5)}:null;
 const navigation=x=>ukPoint(x)?'https://www.google.com/maps/dir/?api=1&destination='+encodeURIComponent(+x.lat+','+ +x.lon)+'&travelmode=driving':'';
 const evidence=x=>x?.flexible?'Possible park-up · tariff unknown':E.evidence(x)?'Source-backed · recheck signs':x?.evidence==='community'||x?.evidence==='map'?'Reported · recheck permission and tariff':'Unverified · check terms';
 const money=x=>E.price(x);
 const stop=x=>{const p=location(x);return p?{...p,cost:x.flexible?null:E.nightCharge(x),status:evidence(x)}:null;};
 const radius=v=>[5,10,15,30,60,100].includes(+v)?+v:null;
 function alternatives(n,other){
  const out=[];for(const x of [...(n.alternatives||[]),...(n.flexibleAlternatives||[]).map(x=>({...x,flexible:true}))]){
   if(!ukPoint(x)||other.some(y=>E.distance(x,y)<.10)||out.some(y=>E.distance(x,y)<.10))continue;
   const row=stop(x);if(row)out.push(row);if(out.length===4)break;
  }return out;
 }
 function snapshot(d,f,p,activities=[],now=Date.now()){
  if(!location(d)||!E.validTrip(f)||!Array.isArray(p?.plan)||p.plan.length>30||!Number.isFinite(now))throw Error('Invalid trip to keep offline');
  const total=(Date.parse(f.end)-Date.parse(f.start))/86400000;
  if(p.plan.length!==total)throw Error('Invalid itinerary length');
  const days=Array.from({length:total+1},(_,i)=>{
   const date=new Date(Date.parse(f.start)+i*86400000).toISOString().slice(0,10),n=p.plan[i];
   if(n&&n.date!==date)throw Error('Invalid itinerary date');
   const overnight=n?stop(n.stop):null,other=p.plan.filter((x,j)=>j!==i&&ukPoint(x.stop)).map(x=>x.stop);
   if(overnight)other.push(overnight);
   return {date,activity:location(activities[i]),nightMode:n?clean(n.mode,30):null,overnight,backups:n?alternatives(n,other):[],miles:money(p.dayMiles?.[i]),minutes:money(p.dayMinutes?.[i])};
  });
  return {schema:1,id:clean(d.id,60)+'|'+f.start+'|'+f.end,name:clean(d.name),destination:location(d),start:f.start,end:f.end,created:new Date(now).toISOString(),miles:money(p.mi),subtotal:money(p.cost?.subtotal),unknown:Array.isArray(p.cost?.unknown)?p.cost.unknown.map(x=>clean(x,80)).filter(Boolean).slice(0,20):[],roadVerified:p.roadVerified===true,days};
 }
 function restore(x){
  if(!x||x.schema!==1||typeof x.id!=='string'||x.id.length>100||!E.validTrip(x)||!location(x.destination)||!Number.isFinite(Date.parse(x.created))||!Array.isArray(x.days)||x.days.length!==(Date.parse(x.end)-Date.parse(x.start))/86400000+1)return null;
  const safeStop=y=>{const p=location(y);return p?{...p,cost:money(y.cost),status:clean(y.status,100)||'Unverified · check terms'}:null;};
  const days=x.days.map((y,i)=>{const date=new Date(Date.parse(x.start)+i*86400000).toISOString().slice(0,10);if(!y||y.date!==date)return null;return {date,activity:location(y.activity),nightMode:i<x.days.length-1?clean(y.nightMode,30)||'unknown':null,overnight:i<x.days.length-1?safeStop(y.overnight):null,backups:Array.isArray(y.backups)&&i<x.days.length-1?y.backups.slice(0,4).map(safeStop).filter(Boolean):[],miles:money(y.miles),minutes:money(y.minutes)};});
  if(days.some(y=>!y))return null;
  const selected=days.map(d=>d.overnight).filter(Boolean);for(const day of days){const unique=[];for(const backup of day.backups){if(selected.some(x=>E.distance(x,backup)<.10)||unique.some(x=>E.distance(x,backup)<.10))continue;unique.push(backup);}day.backups=unique;}
  return {schema:1,id:clean(x.id,100),name:clean(x.name)||clean(x.destination.name),destination:location(x.destination),start:x.start,end:x.end,created:new Date(x.created).toISOString(),miles:money(x.miles),subtotal:money(x.subtotal),unknown:Array.isArray(x.unknown)?x.unknown.slice(0,20).map(y=>clean(y,80)).filter(Boolean):[],roadVerified:x.roadVerified===true,days};
 }
 function library(rows){return Array.isArray(rows)?rows.slice(0,20).map(restore).filter(Boolean).slice(0,10):[];}
 function remember(rows,x){const safe=restore(x);if(!safe)throw Error('Invalid offline trip');return [safe,...library(rows).filter(y=>y.id!==safe.id)].slice(0,10);}
 const priceText=x=>money(x)===null?'Price unknown':money(x)===0?'Recorded/reported £0 (recheck)':'£'+money(x).toFixed(2)+' recorded (recheck)';
 function text(x){x=restore(x);if(!x)throw Error('Invalid offline trip');const lines=['ROAM • '+x.name,x.start+' to '+x.end,'Saved '+x.created.slice(0,10)+' · snapshot, not live availability · '+(x.roadVerified?'Road-calculated at save time':'Estimated roads'),x.miles===null?'Mileage unknown':'~'+Math.round(x.miles)+' miles, including return',x.subtotal===null?'Costs unknown':(x.unknown.length?'Incomplete subtotal: ':'Estimated total: ')+'£'+x.subtotal.toFixed(2)];
  if(x.unknown.length)lines.push('To check: '+x.unknown.join(', '));
  for(const d of x.days){lines.push('',d.date+(d.miles===null?'':' · ~'+Math.round(d.miles)+' miles driving'));if(d.activity)lines.push('Activity: '+d.activity.name,navigation(d.activity));if(d.nightMode){if(d.overnight)lines.push('Overnight: '+d.overnight.name,d.overnight.status+' · '+priceText(d.overnight.cost),navigation(d.overnight));else lines.push('Overnight unresolved');for(const a of d.backups)lines.push('Backup: '+a.name+' · '+a.status+' · '+priceText(a.cost),navigation(a));}}
  lines.push('Check restrictions, availability, vehicle fit, weather and prices before travel. Navigation may need internet or downloaded maps.');return lines.join('\n');
 }
 return {ukPoint,location,navigation,radius,snapshot,restore,library,remember,text,priceText};
}
if(typeof module==='object'&&module.exports)module.exports=createRoamOnRoad;
else window.RoamOnRoad=createRoamOnRoad(RoamEngine);
