// A separate ranker for uncertain park-ups, not an accommodation price engine.
function createFlexibleParkups(E){
 // Arrays are immutable snapshots. Keep the index private and release it with
 // its snapshot; never cache vehicle, date, road distances or restriction state.
 const indexes=new WeakMap(),cellSize=.25;
 function localRows(rows,centre,radius){
  if(radius>250)return rows.filter(valid);
  let grid=indexes.get(rows);if(!grid){grid=new Map();for(const r of rows){if(!valid(r))continue;const key=Math.floor(r.lat/cellSize)+','+Math.floor(r.lon/cellSize);if(!grid.has(key))grid.set(key,[]);grid.get(key).push(r);}indexes.set(rows,grid);}
  const lat=radius/69.0,lon=radius/(69.0*Math.max(.01,Math.cos((Math.abs(+centre.lat)+lat)*Math.PI/180))),out=[];
  for(let a=Math.floor((+centre.lat-lat)/cellSize);a<=Math.floor((+centre.lat+lat)/cellSize);a++)for(let b=Math.floor((+centre.lon-lon)/cellSize);b<=Math.floor((+centre.lon+lon)/cellSize);b++)out.push(...(grid.get(a+','+b)||[]));return out;
 }
 function valid(r){return r&&E.coord(r)&&r.cost===null&&r.strictFree===false&&typeof r.id==='string'&&typeof r.name==='string'&&['explicit_map_free_report','overnight_fee_unknown','layby_map_no_parking_fee','layby_tariff_unknown','scottish_rest_unknown'].includes(r.status)&&(r.parkingFeeReported===null||r.parkingFeeReported===0);}
 function validate(j){if(j?.schema!==1||!Array.isArray(j.records)||j.records.length>15000||!j.records.every(valid)||new Set(j.records.map(r=>r.id)).size!==j.records.length)throw Error('Invalid possible park-up file');return j.records;}
 // Spatial proximity for blocked and already-used locations. Exact haversine is the final test.
 function proximity(points,radius){const step=.01,grid=new Map(),add=p=>{if(!E.coord(p))return;const key=Math.floor(+p.lat/step)+','+Math.floor(+p.lon/step);if(!grid.has(key))grid.set(key,[]);grid.get(key).push(p);};for(const p of points)add(p);
  const has=p=>{if(!E.coord(p))return false;const lat=radius/69,lon=lat/Math.max(.000001,Math.cos((Math.abs(+p.lat)+lat)*Math.PI/180));if(Math.abs(+p.lon)+lon>=180||Math.abs(+p.lat)+lat>=89.9)return [...grid.values()].some(a=>a.some(x=>E.distance(x,p)<radius));for(let i=Math.floor((+p.lat-lat)/step);i<=Math.floor((+p.lat+lat)/step);i++)for(let j=Math.floor((+p.lon-lon)/step);j<=Math.floor((+p.lon+lon)/step);j++)if((grid.get(i+','+j)||[]).some(x=>E.distance(x,p)<radius))return true;return false;};return {add,has};}
 // Keep the original snapshot authoritative; never duplicate an existing site.
 function merge(base,extra){
  const rows=base.slice(),ids=new Set(rows.map(r=>r.id)),occupied=proximity(rows,.06);
  for(const r of extra){if(!valid(r)||ids.has(r.id)||occupied.has(r))continue;rows.push(r);ids.add(r.id);occupied.add(r);}
  return rows;
 }
 function nearby(rows,home,d,settings,filters,first,used=[],maxResults=6){
  if(!E.coord(home)||!E.coord(d))return [];
  const radius=Math.min(100,Math.max(1,+settings.stopRadius||30)),limit=E.price(filters.fridayMax)??120,base=E.road(home,d);
  if(base>(E.price(filters.maxDistance)??Infinity)+.01)return [];
  const out=[],excluded=proximity(used,.10);
  for(const r of localRows(rows,first?home:d,first?limit:radius)){if(excluded.has(r)||r.tags?.fee==='yes'||r.tags?.charge||r.tags?.['fee:amount']||r.tags?.highway==='motorway')continue;
   if(r.width&&(!E.num(settings.width)||+settings.width+.5>r.width)||r.length&&(!E.num(settings.length)||+settings.length+2>r.length))continue;
   const site={...r,facilityStatus:r.facilityStatus||E.mappedFacilities(r.tags||{})};
   if(!E.facilityFits(site,filters,filters.start)||!E.fits({ ...r, tags:r.tags||{} },settings,filters.start))continue;
   const near=first?E.road(r,d):E.road(d,r),to=E.road(home,r),detour=Math.max(0,to+near-base);
   if(first&&to>limit+.01)continue;
   if(!E.overnightPosition(base,to,near,limit,radius,first))continue;
   const quality=r.status==='explicit_map_free_report'?0:r.parkingFeeReported===0&&r.observedOvernight?8:r.parkingFeeReported===0?18:r.status==='overnight_fee_unknown'?32:55;
   out.push({...site,near,to,score:quality+(first?detour+E.overnightProgressPenalty(base,near,limit,true):near)});
  }
  out.sort((a,b)=>a.score-b.score||a.id.localeCompare(b.id));
  const unique=[];for(const r of out){if(unique.some(x=>E.distance(x,r)<.10))continue;unique.push(r);if(unique.length>=Math.max(1,Math.min(30,Number(maxResults)||6)))break;}return unique;
 }
 // Reuse named explicit overnight map records with unknown price. Never promote ordinary parking.
 function fromMappedRows(records){const out=[];for(const x of records){const t=x.tags||{},m=/^osm-(node|way|relation)-([1-9]\d*)$/.exec(x.id||'');if(!m||x.evidence!=='map'||x.kind!=='Overnight parking'||x.conditional||x.prohibited||x.requiresConfirmation||x.requiredPurchase||x.hostTermsUnknown||x.cost!==null||!E.coord(x)||!x.name||/^Unnamed/i.test(x.name)||t.fee==='yes'||t.charge||t['fee:amount']||['pub','restaurant','social_club'].includes(t.amenity)||t.highway==='motorway'||(t.seasonal&&t.seasonal!=='no')||(t.opening_hours&&t.opening_hours!=='24/7'))continue;
  const classified=E.classify({type:m[1],id:m[2],lat:x.lat,lon:x.lon,tags:t});if(!classified||classified.conditional||classified.kind!=='Overnight parking'||classified.cost!==null)continue;
  if(['access','motor_vehicle','vehicle','motorhome','motorcaravan','motorhome_stopover','overnight','camping:overnight','camping'].some(k=>/^(no|private|prohibited|customers_only|customers|members_only|members|permit|destination|permissive)$/i.test(String(t[k]||''))||t[k+':conditional'])||t['fee:conditional'])continue;
  out.push({id:x.id,name:x.name,lat:x.lat,lon:x.lon,status:'overnight_fee_unknown',tags:t,facilityStatus:classified.facilityStatus,source:'https://www.openstreetmap.org/'+m[1]+'/'+m[2],sourceKind:'osm',parkingFeeReported:null,cost:null,strictFree:false});}return out;}
 function label(r){return r.status==='explicit_map_free_report'?'Map reports free overnight use':r.parkingFeeReported===0&&r.observedOvernight?'Mapped free parking + historical overnight vehicle use':r.parkingFeeReported===0?'Mapped free parking · overnight use unconfirmed':r.status==='overnight_fee_unknown'?'Mapped overnight use · price unknown':'Possible roadside rest · tariff unknown';}
 function completePlan(rows,base,home,d,settings,filters,selected={},blocked=[]){
  if(filters.strictBudget)return base.map(n=>({...n}));
  const fixed=base.filter(n=>n.stop).map(n=>n.stop),unavailable=[...fixed,...blocked];
  const pending=base.flatMap((n,i)=>{
   if(n.stop||n.mode!=='free')return [];
   const preferences={...filters,start:n.date},wanted=selected[n.date];
   const options=nearby(rows,home,d,settings,preferences,i===0,unavailable,30);
   // Validate explicit choices against the whole snapshot, independently of
   // ranking. A missing/incompatible choice stays unresolved, never replaced.
   const choices=wanted?nearby(rows.filter(r=>r.id===wanted),home,d,settings,preferences,i===0,unavailable,1):options;
   return [{i,n,wanted,options,choices}];
  }).sort((a,b)=>Number(!!b.wanted)-Number(!!a.wanted)||a.choices.length-b.choices.length||a.i-b.i);
  let beam=[{picks:new Map(),used:fixed,count:0,score:0}];
  for(const item of pending){const next=[];
   for(const path of beam){const choices=item.choices.filter(r=>!path.used.some(x=>E.distance(x,r)<.10));
    for(const r of choices)next.push({picks:new Map([...path.picks,[item.i,r]]),used:[...path.used,r],count:path.count+1,score:path.score+r.score});
    if(!item.wanted||!choices.length)next.push(path);
   }
   next.sort((a,b)=>b.count-a.count||a.score-b.score);beam=next.slice(0,40);
  }
  const picks=beam[0].picks;
  return base.map((n,i)=>{const item=pending.find(x=>x.i===i);if(!item)return {...n};const pick=picks.get(i),others=[...fixed,...picks.entries()].flatMap(x=>Array.isArray(x)?x[0]===i?[]:[x[1]]:[x]);
   const alternatives=item.options.filter(r=>r.id!==pick?.id&&!others.some(x=>E.distance(x,r)<.10)).slice(0,6);
   if(!pick)return {...n,flexibleAlternatives:alternatives};
   return {...n,stop:{...pick,kind:'Possible park-up',evidence:'lead',permission:label(pick)+'; check current signs, access and overnight tariff',website:pick.source,source:pick.sourceKind==='osm'?'OpenStreetMap':'Transport Scotland',cost:null,flexible:true},alternatives:[],flexibleAlternatives:alternatives};
  });
 }
 return {validate,merge,nearby,label,completePlan,fromMappedRows};
}
if(typeof module!=='undefined'&&module.exports)module.exports=createFlexibleParkups;else window.RoamFlexible=createFlexibleParkups(RoamEngine);
