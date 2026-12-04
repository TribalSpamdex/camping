// Nightly backups and public stop details. No discovery requests or private writes.
function createOvernightOptions(E,F){
 const clean=(v,n=240)=>typeof v==='string'?v.replace(/[\u0000-\u001f\u007f]/g,' ').trim().slice(0,n):'';
 const keys=['toilets','showers','water','waste','bbq'];
 const labels={toilets:'Toilets',showers:'Showers',water:'Water',waste:'Waste disposal',bbq:'BBQ'};
 function facilities(x,date){return keys.map(key=>{const raw=x?.facilityStatus?.[key],r=typeof raw==='string'?{status:raw}:raw;let status=['yes','no'].includes(r?.status)?r.status:'unknown';if(r?.closedMonths?.includes(+date?.slice(5,7)))status='no';return {key,label:labels[key],status,note:clean(r?.note)};});}
 function navigationTarget(x){return clean(x?.navigationQuery)||(+x.lat+','+ +x.lon);}
 function savedDetails(x,date){
  const out={},facts=facilities(x,date).filter(x=>x.status!=='unknown');
  if(facts.length)out.facilitySummary=facts.map(x=>x.label+': '+(x.status==='yes'?'available':'unavailable')+(x.note?' ('+x.note+')':'')).join(' · ');
  for(const [key,n] of [['accessNote',500],['coordinatePrecision',160],['navigationQuery',240],['arrival',5],['leave',5]])if(clean(x?.[key],n))out[key]=clean(x[key],n);
  return out;
 }
 function backups({rows,possible=[],origin,target,night,plan,filters:f,settings:s,blocked=[],possibleBlocked=[],recentStays=[],accept=()=>true,accessible=()=>true}){
  const primary=night?.stop,date=night?.date;if(!E.coord(primary)||!E.validDate(date)||!E.coord(origin)||!E.coord(target))return [];
  const first=plan[0]?.date===date,cap=E.price(f.nightly)??E.price(s.campBudget)??25,radius=Math.min(100,Math.max(1,+s.stopRadius||30));
  const used=plan.map(n=>n.stop).filter(E.coord),occupied=x=>[...used,...blocked].some(y=>y.id===x.id||E.distance(x,y)<.10);
  const eligible=[];
  for(const raw of rows){const x=E.pricedStop(raw,date);if(!E.facilityFits(x,f,date)||!E.coord(x)||occupied(x)||E.road(primary,x)>radius+.001||!accessible(x))continue;
   if(!(E.fits(x,s,date)&&E.match(x,night.mode,cap))&&(f.strictBudget||!E.draftEligible(x,s,date,night.mode,cap,true)))continue;
   if(first&&E.road(origin,x)>(E.price(f.fridayMax)??120)+.001)continue;
   if(x.noReturnHours&&recentStays.some(y=>E.sameStayPlace(x,y)&&E.stayEvents(y).some(v=>{const hours=(Date.parse(date)-Date.parse(v.date))/3600000;return hours>=0&&hours<x.noReturnHours;})))continue;
   eligible.push(x);
  }
  if(F&&!f.strictBudget&&night.mode==='free'){
   const local={...f,start:date},near=F.nearby(possible,origin,target,{...s,stopRadius:radius},local,first,[...used,...blocked,...possibleBlocked],30);
   for(const x of near)if(accessible(x)&&!occupied(x)&&E.road(primary,x)<=radius+.001)eligible.push({...x,flexible:true,cost:null});
  }
  const band=x=>E.road(primary,x)<=15?0:1;
  eligible.sort((a,b)=>band(a)-band(b)||Number(!E.evidence(a))-Number(!E.evidence(b))||Number(!!a.flexible)-Number(!!b.flexible)||E.road(primary,a)-E.road(primary,b)||String(a.id).localeCompare(String(b.id)));
  const out=[];for(const x of eligible){if(out.some(y=>y.id===x.id||E.distance(y,x)<.10))continue;
   const next=plan.map(n=>n.date===date?{...n,stop:x}:n),known=next.reduce((n,v)=>n+(E.nightCharge(v.stop)??0),0);if(known>(E.price(f.accommodationBudget)??Infinity)+.001||!accept(x,next))continue;
   out.push(x);if(out.length===3)break;
  }return out;
 }
 return {facilities,navigationTarget,savedDetails,backups};
}
if(typeof module==='object'&&module.exports)module.exports=createOvernightOptions;
else window.RoamOvernight=createOvernightOptions(RoamEngine,window.RoamFlexible);
