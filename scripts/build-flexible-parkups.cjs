// Separate flexible discovery layer. A possible park-up is not a verified
// overnight or £0 booking. Never put these rows into the strict cost engine.
const fs=require('node:fs'),assert=require('node:assert/strict'),E=require('../roam-engine.js');
const read=p=>JSON.parse(fs.readFileSync(p));
function build(map,eng,scot,review,stops,exclusions){
 const blocked=[...exclusions,...stops.filter(x=>x.prohibited||x.requiredPurchase||x.hostTermsUnknown||E.nightCharge(x)>0||x.kind==='Campsite')];
 const known=scot.records.filter(x=>review.results.find(y=>y.id===x.id)?.status==='conflict_review');
 const grid=new Map(),key=(lat,lon)=>Math.floor(lat*100)+'_'+Math.floor(lon*100);
 for(const x of [...blocked,...known]){if(!E.coord(x))continue;const k=key(x.lat,x.lon);if(!grid.has(k))grid.set(k,[]);grid.get(k).push(x);}
 const nearBlocked=x=>{for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){const k=(Math.floor(x.lat*100)+i)+'_'+(Math.floor(x.lon*100)+j);if((grid.get(k)||[]).some(y=>E.distance(x,y)<.10))return true;}return false;};
 const matches=new Map();
 for(const x of eng.records){if(x.mapMatch&&x.matchCount===1&&(x.observedVehicles||0)>0){matches.set(x.mapMatch.id,x);}}
 const scotMatches=new Map(review.results.map(x=>[x.id,x]));
 const rows=[],seen=new Set(),counts={};
 const push=x=>{if(nearBlocked(x)||seen.has(x.id))return;seen.add(x.id);rows.push({...x,cost:null,strictFree:false});counts[x.status]=(counts[x.status]||0)+1;};
 for(const x of map.records){const e=matches.get(x.id);push({id:x.id,name:e?e.road+' lay-by'+(e.town?' near '+e.town:''):x.name,lat:x.lat,lon:x.lon,status:x.status,tags:x.tags,source:x.source,observedOvernight:!!e,sourceKind:'osm',parkingFeeReported:x.parkingFeeReported});}
 // Scottish authority points are a separate source, and are deduplicated
 // against a corroborating OSM ID or a close existing point.
 const mapGrid=new Map();for(const x of rows){const k=key(x.lat,x.lon);if(!mapGrid.has(k))mapGrid.set(k,[]);mapGrid.get(k).push(x);}
 const nearExisting=x=>{for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){const k=(Math.floor(x.lat*100)+i)+'_'+(Math.floor(x.lon*100)+j);if((mapGrid.get(k)||[]).some(y=>E.distance(x,y)<.06))return true;}return false;};
 for(const x of scot.records){const r=scotMatches.get(x.id);if(!r||['conflict_review','ambiguous_review'].includes(r.status)||nearExisting(x))continue;push({id:x.id,name:x.name,lat:x.lat,lon:x.lon,width:x.width,length:x.length,source:x.source,sourceKind:'transport_scotland',status:'scottish_rest_unknown',parkingFeeReported:null,tags:{},observedOvernight:false});}
 assert.ok(rows.length>2000);assert.ok(rows.every(r=>r.cost===null&&!r.strictFree&&E.coord(r)));return {schema:1,warning:'Potential park-ups only. Check current signs, restrictions, space and price; rest in vehicle, no camping outside. Never use prohibited or unsafe sites.',attribution:'© OpenStreetMap contributors (ODbL); Transport Scotland and National Highways, Open Government Licence. Survey observation is historical, not campervan permission.',counts,records:rows};
}
if(require.main===module){const m=read('evidence/uk-rest-leads.json'),e=read('evidence/english-rest-leads.json'),s=read('scottish-rest-leads.json'),r=read('scottish-rest-evidence.json'),stops=read('overnight-verified.json').stops,ex=read('overnight-exclusion-reports.json');const out=build(m,e,s,r,stops,ex);fs.writeFileSync('flexible-parkups.json',JSON.stringify(out)+'\n');console.log(JSON.stringify({records:out.records.length,counts:out.counts,observed:out.records.filter(x=>x.observedOvernight).length}));}
module.exports={build};
