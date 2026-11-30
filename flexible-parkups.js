// A separate ranker for uncertain park-ups, not an accommodation price engine.
function createFlexibleParkups(E){
 function valid(r){return r&&E.coord(r)&&r.cost===null&&r.strictFree===false&&typeof r.id==='string'&&typeof r.name==='string'&&['explicit_map_free_report','overnight_fee_unknown','layby_map_no_parking_fee','layby_tariff_unknown','scottish_rest_unknown'].includes(r.status)&&(r.parkingFeeReported===null||r.parkingFeeReported===0);}
 function validate(j){if(j?.schema!==1||!Array.isArray(j.records)||j.records.length>15000||!j.records.every(valid)||new Set(j.records.map(r=>r.id)).size!==j.records.length)throw Error('Invalid possible park-up file');return j.records;}
 function nearby(rows,home,d,settings,filters,first,used=[],maxResults=6){
  if(!E.coord(home)||!E.coord(d))return [];
  const radius=Math.min(100,Math.max(1,+settings.stopRadius||30)),limit=E.price(filters.fridayMax)??120,base=E.road(home,d);
  if(base>(E.price(filters.maxDistance)??Infinity)+.01)return [];
  const out=[];
  for(const r of rows){if(!valid(r)||used.some(x=>E.distance(x,r)<.10))continue;
   if(r.width&&(!E.num(settings.width)||+settings.width+.5>r.width)||r.length&&(!E.num(settings.length)||+settings.length+2>r.length))continue;
   if(!E.fits({ ...r, tags:r.tags||{} },settings,filters.start))continue;
   const near=E.road(d,r),to=E.road(home,r),detour=Math.max(0,to+near-base);
   if(first&&to>limit+.01)continue;
   if(near>radius&&!(first&&base>limit&&to>0&&near<base&&detour<=Math.min(25,radius)))continue;
   const quality=r.status==='explicit_map_free_report'?0:r.parkingFeeReported===0&&r.observedOvernight?8:r.parkingFeeReported===0?18:r.status==='overnight_fee_unknown'?32:55;
   out.push({...r,near,to,score:quality+(first?detour+to*.1:near)});
  }
  out.sort((a,b)=>a.score-b.score||a.id.localeCompare(b.id));
  const unique=[];for(const r of out){if(unique.some(x=>E.distance(x,r)<.10))continue;unique.push(r);if(unique.length>=Math.max(1,Math.min(30,Number(maxResults)||6)))break;}return unique;
 }
 function label(r){return r.status==='explicit_map_free_report'?'Map reports free overnight use':r.parkingFeeReported===0&&r.observedOvernight?'Mapped free parking + historical overnight vehicle use':r.parkingFeeReported===0?'Mapped free parking · overnight use unconfirmed':r.status==='overnight_fee_unknown'?'Mapped overnight use · price unknown':'Possible roadside rest · tariff unknown';}
 function completePlan(rows,base,home,d,settings,filters,selected={},blocked=[]){
  if(filters.strictBudget)return base.map(n=>({...n}));
  const used=base.filter(n=>n.stop).map(n=>n.stop),out=[];
  for(let i=0;i<base.length;i++){
   const n=base[i];if(n.stop||n.mode!=='free'){out.push({...n});continue;}
   const options=nearby(rows,home,d,settings,{...filters,start:n.date},i===0,[...used,...blocked]);
   const wanted=selected[n.date],pick=wanted?options.find(x=>x.id===wanted):options[0];
   if(!pick){out.push({...n,flexibleAlternatives:options});continue;}
   used.push(pick);out.push({...n,stop:{...pick,kind:'Possible park-up',evidence:'lead',permission:label(pick)+'; check current signs, access and overnight tariff',website:pick.source,source:pick.sourceKind==='osm'?'OpenStreetMap':'Transport Scotland',cost:null,flexible:true},alternatives:[],flexibleAlternatives:options.filter(x=>x.id!==pick.id)});
  }
  return out;
 }
 return {validate,nearby,label,completePlan};
}
if(typeof module!=='undefined'&&module.exports)module.exports=createFlexibleParkups;else window.RoamFlexible=createFlexibleParkups(RoamEngine);
