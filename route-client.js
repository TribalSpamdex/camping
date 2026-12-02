/* FOSSGIS public routing: max 1 request/s; no scraping/heavy usage.
 * One sparse outbound table per search, cached seven days. Selected itinerary
 * routing is user requested. This is a car profile, not vehicle-aware routing.
 * Policy: https://routing.openstreetmap.de/about.html
 */
const RoamRoutes=(()=>{
 const BASE='https://routing.openstreetmap.de/routed-car/',CACHE='roam-routes-v1';let pending=null,last=0;
 const coords=pts=>pts.map(p=>Number(p.lon).toFixed(4)+','+Number(p.lat).toFixed(4)).join(';');
 async function request(path){let cache,old;try{cache=await caches.open(CACHE);old=await cache.match(BASE+path);if(old&&Date.now()-Number(old.headers.get('x-roam-time'))<7*86400000)return old.json();}catch{}
  // Serialize calls in this tab and respect the public service's rate limit.
  const prior=pending;const task=(async()=>{if(prior)await prior.catch(()=>{});const delay=1100-(Date.now()-last);if(delay>0)await new Promise(r=>setTimeout(r,delay));last=Date.now();const r=await fetch(BASE+path,{signal:AbortSignal.timeout(path.startsWith('table/')?4500:10000),cache:'no-store'});if(!r.ok)throw Error('Road routing HTTP '+r.status);const j=await r.json();if(j.code!=='Ok')throw Error('No road route available');if(cache)try{await cache.put(BASE+path,new Response(JSON.stringify(j),{headers:{'content-type':'application/json','x-roam-time':String(Date.now())}}));}catch{}return j;})();pending=task;try{return await task;}finally{if(pending===task)pending=null;}
 }
 let status='Road estimates; no road lookup yet';const outboundData=new Map();
 async function outbound(home,places,E){const requested=places.length;places=places.slice(0,94);try{const pts=[home,...places],j=await request('table/v1/driving/'+coords(pts)+'?sources=0&annotations=distance,duration');if(j.distances?.[0]?.length!==pts.length)throw Error('Incomplete road table');outboundData.clear();let resolved=0;places.forEach((p,i)=>{const metres=j.distances[0][i+1],seconds=j.durations?.[0]?.[i+1];if(Number.isFinite(metres)&&metres>=0&&Number.isFinite(seconds)&&seconds>=0){E.setRoute(home,p,metres/1609.344);outboundData.set(p.id,{mi:metres/1609.344,minutes:seconds/60});resolved++;}});status=`Outbound road checks: ${resolved}/${places.length} destinations and stopovers from FOSSGIS / OpenStreetMap; unresolved and other legs estimated${requested>places.length?' · '+(requested-places.length)+' beyond request limit use estimates':''}`;return true;}catch(e){outboundData.clear();status='Road service unavailable; geographic estimates via the Severn crossing where relevant';return false;}}
 async function itinerary(points){const j=await request('route/v1/driving/'+coords(points)+'?overview=simplified&geometries=geojson&steps=false');const r=j.routes?.[0];if(!r||!Number.isFinite(r.distance)||r.distance<0||!Number.isFinite(r.duration)||r.duration<0||r.legs?.length!==points.length-1||r.legs.some(l=>!Number.isFinite(l.distance)||l.distance<0||!Number.isFinite(l.duration)||l.duration<0))throw Error('Incomplete itinerary road route');return {geometry:r.geometry?.coordinates?.map(p=>({lat:p[1],lon:p[0]}))||points,mi:r.distance/1609.344,minutes:r.duration/60,legs:r.legs.map(l=>({mi:l.distance/1609.344,minutes:l.duration/60})),updated:Date.now(),key:coords(points)};}
 return {outbound,itinerary,coords,outboundData,get status(){return status;}};
})();
if(typeof module!=='undefined')module.exports=RoamRoutes;
