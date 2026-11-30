// OSM-only national snapshot. No proprietary directory scraping. ODbL 1.0.
const fs=require('node:fs');
const engine=require('../roam-engine.js');
const path='overnight-national.json';
function build(raw,now=new Date().toISOString(),previous=null){
 if(!raw||raw.remark||!Array.isArray(raw.elements)||raw.elements.length>20000)throw Error('Incomplete provider response');
 const selected=new Map();
 for(const el of raw.elements){
  if(!el||!['node','way','relation'].includes(el.type)||!Number.isSafeInteger(el.id)||el.id<=0)continue;
  const t=el.tags||{},explicit=['yes','designated'].includes(t.motorhome_stopover)||t.caravan_site==='motorhome_stopover'||['yes','designated'].includes(t.overnight)||['yes','designated'].includes(t['camping:overnight']);
  const x=engine.classify(el);
  if(!explicit||!x||x.lat<49||x.lat>61||x.lon<-9||x.lon>3)continue;
  selected.set(el.type+'-'+el.id,{type:el.type,id:el.id,lat:x.lat,lon:x.lon,tags:t});
 }
 const elements=[...selected.values()].sort((a,b)=>a.type.localeCompare(b.type)||a.id-b.id);
 if(!elements.length||previous&&previous.elements.length>=20&&elements.length<previous.elements.length*.6)throw Error('Empty or suspiciously incomplete national snapshot');
 const result={updated:now,source:'https://overpass-api.de/api/interpreter',licence:'ODbL 1.0; © OpenStreetMap contributors',elements};
 engine.validateNationalSnapshot(result);return result;
}
async function main(){
 let previous=null;try{previous=JSON.parse(fs.readFileSync(path,'utf8'));}catch{}
 const endpoints=['https://overpass-api.de/api/interpreter','https://overpass.private.coffee/api/interpreter'];
 for(const url of endpoints){try{
   const r=await fetch(url+'?data='+encodeURIComponent(engine.nationalOvernightQuery()),{signal:AbortSignal.timeout(65000),headers:{'User-Agent':'ROAM-open-overnight-snapshot/1.0 (https://github.com/TribalSpamdex/camping)'}});
   if(!r.ok)throw Error('HTTP '+r.status);
   const raw=await r.json();if(!raw.osm3s?.timestamp_osm_base)throw Error('Missing source timestamp');
   const next=build(raw,raw.osm3s.timestamp_osm_base,previous);next.source=url;
   if(previous&&Date.parse(next.updated)<Date.parse(previous.updated))throw Error('Provider returned older data');
   fs.writeFileSync(path+'.tmp',JSON.stringify(next)+'\n');fs.renameSync(path+'.tmp',path);
   const mapped=next.elements.map(engine.classify);console.log('Mapped overnight locations:',mapped.length,'reported free:',mapped.filter(x=>x.cost===0).length);return;
 }catch(e){console.error(url,e.message);}}
 throw Error('No complete source response; prior snapshot preserved');
}
if(require.main===module)main().catch(e=>{console.error(e.message);process.exitCode=1;});
module.exports={build};
