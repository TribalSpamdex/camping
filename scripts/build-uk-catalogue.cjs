// OSM-derived inventory, ODbL 1.0. Never equate parking with overnight permission.
function classifyFeature(f){
 const p=f?.properties||{}, type=String(p['@type']||''), rawId=String(p['@id']??'');
 if(!['node','way','relation'].includes(type)||!/^[1-9]\d*$/.test(rawId))return null;
 const categories=[];
 const explicit=['yes','designated'].includes(p.motorhome_stopover)||p.caravan_site==='motorhome_stopover'||['yes','designated'].includes(p.overnight)||['yes','designated'].includes(p['camping:overnight']);
 const campsite=['camp_site','caravan_site'].includes(p.tourism)&&p.caravan_site!=='motorhome_stopover';
 if(campsite)categories.push('campsite');
 if(explicit)categories.push('overnight');
 if(p.amenity==='parking')categories.push('parking');
 if(p.highway==='rest_area'||p.parking==='layby'||p.parking==='lay_by')categories.push('rest_area');
 if(p.tourism==='picnic_site'||p.leisure==='picnic_table')categories.push('picnic');
 if(p.tourism==='viewpoint')categories.push('viewpoint');
 if(p.amenity==='toilets')categories.push('toilets');
 if(p.amenity==='shower')categories.push('shower');
 if(p.amenity==='drinking_water')categories.push('water');
 if(p.amenity==='sanitary_dump_station')categories.push('waste');
 if(p.natural==='beach')categories.push('beach');
 if(p.waterway==='waterfall')categories.push('waterfall');
 if(!categories.length)return null;
 const b=[Infinity,Infinity,-Infinity,-Infinity];let n=0;
 function visit(c){if(!Array.isArray(c))return;if(typeof c[0]==='number'&&typeof c[1]==='number'){if(!Number.isFinite(c[0])||!Number.isFinite(c[1])||c[0]<-180||c[0]>180||c[1]<-90||c[1]>90)return;b[0]=Math.min(b[0],c[0]);b[1]=Math.min(b[1],c[1]);b[2]=Math.max(b[2],c[0]);b[3]=Math.max(b[3],c[1]);n++;}else for(const x of c)visit(x);}
 visit(f?.geometry?.coordinates);if(!n)return null;
 const lon=+(0.5*(b[0]+b[2])).toFixed(5),lat=+(0.5*(b[1]+b[3])).toFixed(5);
 if(lat<49||lat>61||lon<-9||lon>3)return null;
 const prohibited=['access','vehicle','motor_vehicle','motorhome','motorcaravan','motorhome_stopover','overnight','camping:overnight','camping'].some(k=>['no','private','prohibited'].includes(p[k]));
 const conditional=['access','vehicle','motor_vehicle','motorhome','motorcaravan','overnight','camping','fee'].some(k=>p[k+':conditional']||['customers','customers_only','members','members_only','permit','destination','permissive'].includes(p[k]));
 const host=['pub','restaurant','social_club'].includes(p.amenity);
 const overnightStatus=prohibited?'restricted':conditional||host?'conditional':explicit?'map_reported':campsite?'campsite':'unknown';
 const overnightCost=overnightStatus==='map_reported'&&!campsite&&p.fee==='no'&&!p.charge&&!p['fee:amount']?0:null;
 const allowed='name name:en tourism amenity leisure natural waterway highway parking caravan_site motorhome_stopover access vehicle motor_vehicle motorhome motorcaravan overnight camping:overnight camping access:conditional vehicle:conditional motor_vehicle:conditional motorhome:conditional motorcaravan:conditional overnight:conditional camping:conditional fee:conditional fee charge fee:amount maxheight maxwidth maxlength maxweight caravans tents website contact:website opening_hours seasonal capacity toilets shower showers drinking_water sanitary_dump_station power_supply wheelchair surface operator'.split(' ');
 const tags={};for(const k of allowed)if(typeof p[k]==='string'&&p[k].length<=500)tags[k]=p[k];
 return {id:'osm-'+type+'-'+rawId,type,osmId:rawId,name:(tags.name||tags['name:en']||'').trim(),lat,lon,categories,overnightStatus,overnightCost,coordinatePrecision:f.geometry.type==='Point'?'mapped_point':'approximate_geometry_centre',tags};
}
function tileKey(lat,lon){return Math.floor(lat*2)+'_'+Math.floor(lon*2);}
function makeManifest(rows,stamp,source){const tiles=new Map(),totals={},overnight={};for(const r of rows){const k=tileKey(r.lat,r.lon);if(!tiles.has(k))tiles.set(k,[]);tiles.get(k).push(r);for(const c of r.categories)totals[c]=(totals[c]||0)+1;overnight[r.overnightStatus]=(overnight[r.overnightStatus]||0)+1;}const index=[...tiles].sort(([a],[b])=>a.localeCompare(b)).map(([id,records])=>({id,path:'tiles/'+id+'.json',count:records.length}));return {manifest:{schema:1,source,updated:stamp,licence:'ODbL 1.0',attribution:'© OpenStreetMap contributors',licenceURL:'https://www.openstreetmap.org/copyright',tileDegrees:.5,total:rows.length,totals,overnight,mapReportedZeroPrice:rows.filter(r=>r.overnightCost===0).length,tiles:index},tiles};}
module.exports={classifyFeature,tileKey,makeManifest};
if(require.main===module){(async()=>{
 const fs=require('node:fs'),path=require('node:path'),readline=require('node:readline');
 const [input,output,stamp]=process.argv.slice(2);if(!input||!output||!Number.isFinite(Date.parse(stamp)))throw Error('Usage: build-uk-catalogue.cjs input.geojsonseq output-directory source-timestamp');
 if(Date.parse(stamp)>Date.now()+3600000||Date.now()-Date.parse(stamp)>14*86400000)throw Error('Unexpected source timestamp');
 const rows=new Map();let scanned=0;
 for await(const line of readline.createInterface({input:fs.createReadStream(input),crlfDelay:Infinity})){
  const s=line.replace(/^\x1e/,'').trim();if(!s)continue;const r=classifyFeature(JSON.parse(s));scanned++;if(r){const old=rows.get(r.id);if(!old||r.coordinatePrecision==='mapped_point'||old.coordinatePrecision!=='mapped_point')rows.set(r.id,r);}
 }
 const {manifest,tiles}=makeManifest([...rows.values()],stamp,'https://download.geofabrik.de/europe/united-kingdom-latest.osm.pbf');
 if(manifest.total<10000||(manifest.totals.campsite||0)<1000||(manifest.totals.parking||0)<5000)throw Error('Unexpectedly sparse UK catalogue; no output written');
 if(fs.existsSync(output))throw Error('Use a new output directory; never overwrite a healthy snapshot');
 const staging=output+'.tmp-'+process.pid;fs.mkdirSync(path.join(staging,'tiles'),{recursive:true});
 for(const [id,records] of tiles)fs.writeFileSync(path.join(staging,'tiles',id+'.json'),JSON.stringify(records)+'\n');
 fs.writeFileSync(path.join(staging,'manifest.json'),JSON.stringify({...manifest,scanned},null,2)+'\n');
 fs.writeFileSync(path.join(staging,'LICENSE.txt'),'© OpenStreetMap contributors. ODbL 1.0: https://www.openstreetmap.org/copyright\\nSource: Geofabrik UK extract. Coordinates may be approximate; overnight use and price are not verified.\\n');
 fs.renameSync(staging,output);console.log(JSON.stringify(manifest.totals));
})().catch(err=>{console.error(err);process.exitCode=1;});}
