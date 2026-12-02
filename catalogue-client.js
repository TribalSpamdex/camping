// Bounded UK OSM catalogue reader. No ordinary car park is promoted to an overnight stop.
function createCatalogue(fetchJSON){
 const cats=['overnight','campsite','parking','rest_area','picnic','viewpoint','toilets','shower','water','waste','beach','waterfall'];
 const validCoord=p=>p&&typeof p.lat==='number'&&typeof p.lon==='number'&&Number.isFinite(p.lat)&&Number.isFinite(p.lon)&&p.lat>=49&&p.lat<=61&&p.lon>=-9&&p.lon<=3;
 const km=(a,b)=>{const r=Math.PI/180,s=Math.sin((b.lat-a.lat)*r/2)**2+Math.cos(a.lat*r)*Math.cos(b.lat*r)*Math.sin((b.lon-a.lon)*r/2)**2;return 12742*Math.asin(Math.sqrt(Math.min(1,s)));};
 let manifestPromise=null,manifestAt=0,manifestValue=null;const cache=new Map();
 function validateManifest(m){
  if(!m||m.schema!==1||m.tileDegrees!==.5||m.licence!=='ODbL 1.0'||!Number.isFinite(Date.parse(m.updated))||!Array.isArray(m.tiles)||m.tiles.length>1500||!Number.isSafeInteger(m.total)||m.total<1)throw Error('Invalid national catalogue manifest');
  const ids=new Set();let total=0;
  for(const t of m.tiles){if(!t||!/^1[01]\d_-?\d{1,2}$|^12[0-2]_-?\d{1,2}$|^9[89]_-?\d{1,2}$/.test(t.id)||t.path!=='tiles/'+t.id+'.json'||!Number.isInteger(t.count)||t.count<1||t.count>100000||ids.has(t.id))throw Error('Invalid catalogue tile');const [a,b]=t.id.split('_').map(Number);if(a<98||a>122||b< -18||b>6)throw Error('Out-of-area tile');ids.add(t.id);total+=t.count;}
  if(total!==m.total)throw Error('Incomplete catalogue manifest');return m;
 }
 async function manifest(force=false){if(manifestPromise)return manifestPromise;if(!force&&manifestValue&&Date.now()-manifestAt<3600000)return manifestValue;manifestPromise=Promise.resolve().then(()=>fetchJSON('manifest.json')).then(validateManifest).then(m=>{if(!manifestValue||JSON.stringify(manifestValue)!==JSON.stringify(m))cache.clear();manifestValue=m;manifestAt=Date.now();return m;}).catch(e=>{if(manifestValue)return manifestValue;throw e;}).finally(()=>{manifestPromise=null;});return manifestPromise;}
 function rowsForTile(t,raw){if(!Array.isArray(raw)||raw.length!==t.count)throw Error('Incomplete catalogue tile');const out=new Map();for(const x of raw){if(!validCoord(x)||typeof x.name!=='string'||x.name.length>500||!/^osm-(node|way|relation)-[1-9]\d*$/.test(x.id)||x.id!=='osm-'+x.type+'-'+x.osmId||Math.floor(x.lat*2)+'_'+Math.floor(x.lon*2)!==t.id||!Array.isArray(x.categories)||!x.categories.length||!x.categories.every(c=>cats.includes(c))||!x.tags||typeof x.tags!=='object'||Array.isArray(x.tags))throw Error('Invalid catalogue record');if(out.has(x.id))throw Error('Duplicate catalogue record');out.set(x.id,x);}return [...out.values()];}
 async function tile(t){if(cache.has(t.id))return cache.get(t.id);const p=Promise.resolve().then(()=>fetchJSON(t.path)).then(raw=>rowsForTile(t,raw)).catch(e=>{if(cache.get(t.id)===p)cache.delete(t.id);throw e;});if(cache.size>=24)cache.delete(cache.keys().next().value);cache.set(t.id,p);return p;}
 async function nearby(centre,{radiusMiles=20,category='all',limit=30}={}){
  if(!validCoord(centre)||!['all',...cats].includes(category)||!Number.isFinite(radiusMiles)||radiusMiles<=0||radiusMiles>30||!Number.isInteger(limit)||limit<1||limit>250)throw Error('Invalid catalogue search');
  const m=await manifest(),r=radiusMiles*1.609344,dlat=r/110,dlon=r/(110*Math.cos((Math.abs(centre.lat)+dlat)*Math.PI/180));
  const eligible=m.tiles.filter(t=>{const [a,b]=t.id.split('_').map(Number);return a/2<=centre.lat+dlat&&(a+1)/2>=centre.lat-dlat&&b/2<=centre.lon+dlon&&(b+1)/2>=centre.lon-dlon;});
  if(eligible.length>24)throw Error('Search area too large');
  let failed=0;const found=new Map();
  for(let i=0;i<eligible.length;i+=4){const group=await Promise.allSettled(eligible.slice(i,i+4).map(tile));for(const g of group){if(g.status==='rejected'){failed++;continue;}for(const x of g.value){if(category!=='all'&&!x.categories.includes(category))continue;const miles=km(centre,x)/1.609344;if(miles<=radiusMiles)found.set(x.id,{...x,miles});}}}
  const ordered=[...found.values()].sort((a,b)=>a.miles-b.miles||a.id.localeCompare(b.id));
  return {rows:ordered.slice(0,limit),total:ordered.length,failedTiles:failed,requestedTiles:eligible.length,updated:m.updated,attribution:'© OpenStreetMap contributors'};
 }
 function overnightRows(records,engine){const out=[];for(const x of records){if(!validCoord(x)||!['map_reported','campsite'].includes(x.overnightStatus)||!x.categories.some(c=>['overnight','campsite'].includes(c)))continue;if(x.tags.seasonal&&x.tags.seasonal!=='no'||x.tags.opening_hours&&x.tags.opening_hours!=='24/7')continue;const row=engine.classify({type:x.type,id:x.osmId,lat:x.lat,lon:x.lon,tags:x.tags});if(row&&!row.conditional)out.push(row);}return out;}
 return {manifest,nearby,overnightRows,validateManifest};
}
if(typeof module==='object'&&module.exports)module.exports=createCatalogue;
else window.RoamCatalogue=createCatalogue(async path=>{const r=await fetch('./uk-catalogue/'+path,{signal:AbortSignal.timeout(8000),cache:'no-cache'});if(!r.ok)throw Error('Catalogue unavailable');return r.json();});
