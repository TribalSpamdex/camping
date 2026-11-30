// Bulk spatial corroboration only: not a permission or tariff proof.
// OSM/ODbL and Transport Scotland/OGL remain separate input layers.
function audit(inventory,mapRows) {
 const assert=(v,m)=>{if(!v)throw Error(m)};
 const valid=r=>r&&Number.isFinite(r.lat)&&Number.isFinite(r.lon)&&r.lat>=49&&r.lat<=61&&r.lon>=-9&&r.lon<=3;
 const cell=(lat,lon)=>`${Math.floor(lat*100)}_${Math.floor(lon*100)}`;
 const distance=(a,b)=>Math.hypot((a.lat-b.lat)*111195,(a.lon-b.lon)*111195*Math.cos((a.lat+b.lat)*Math.PI/360));
 const grid=new Map(),seen=new Set(),results=[];
 const bad=t=>['access','vehicle','motor_vehicle','motorhome','motorcaravan','overnight','camping:overnight','camping'].some(k=>['no','private','prohibited','customers','permit','members','destination'].includes(t[k])||t[k+':conditional'])||t['fee:conditional']||t.fee==='yes'||!!t.charge||!!t['fee:amount'];
 const rest=r=>r.categories?.includes('rest_area')&&['layby','lay_by'].includes(r.tags?.parking);
 for(const r of mapRows){assert(valid(r)&&typeof r.id==='string','Invalid OSM row');if(!rest(r))continue;const key=cell(r.lat,r.lon);if(!grid.has(key))grid.set(key,[]);grid.get(key).push(r);}
 for(const l of inventory){assert(valid(l)&&l.overnightStatus==='conditional_rest_lead'&&l.cost===null&&/^A\d+$/.test(l.road)&&l.width>=3&&l.length>=20&&!seen.has(l.id),'Invalid or duplicate government lead');seen.add(l.id);const near=[];for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){const key=`${Math.floor(l.lat*100)+i}_${Math.floor(l.lon*100)+j}`;for(const r of grid.get(key)||[]){const d=distance(l,r);if(d<=75)near.push({r,d});}}near.sort((a,b)=>a.d-b.d||a.r.id.localeCompare(b.r.id));const hits=near.map(x=>({id:x.r.id,metres:Math.round(x.d),status:x.r.overnightStatus,fee:x.r.tags?.fee??null}));let status='unmatched';if(near.some(x=>bad(x.r.tags||{})||['restricted','conditional'].includes(x.r.overnightStatus)))status='conflict_review';else if(near.length>1)status='ambiguous_review';else if(near.length===1)status='map_corroborated_review';results.push({id:l.id,road:l.road,lat:l.lat,lon:l.lon,status,cost:null,strictFree:false,matches:hits});}
 const counts={};for(const r of results)counts[r.status]=(counts[r.status]||0)+1;return {counts,results};
}
function selfTest(){
 const a=require('node:assert/strict'),l={id:'a',road:'A9',lat:57,lon:-4,width:4,length:30,cost:null,overnightStatus:'conditional_rest_lead'},r={id:'osm-node-1',lat:57,lon:-4,categories:['rest_area'],tags:{parking:'layby'},overnightStatus:'unknown'};
 const run=(rs)=>audit([l],rs).results[0];a.equal(run([]).status,'unmatched');a.equal(run([r]).status,'map_corroborated_review');a.equal(run([{...r,tags:{...r.tags,overnight:'no'}}]).status,'conflict_review');a.equal(run([{...r,tags:{...r.tags,fee:'yes'}}]).status,'conflict_review');a.equal(run([{...r,tags:{...r.tags,'overnight:conditional':'no @ night'}}]).status,'conflict_review');a.equal(run([r,{...r,id:'osm-node-2'}]).status,'ambiguous_review');a.equal(run([{...r,lat:57.002}]).status,'unmatched');a.equal(run([{...r,categories:['parking']}]).status,'unmatched');a.equal(run([{...r,tags:{...r.tags,fee:'no',overnight:'yes'}}]).strictFree,false);a.throws(()=>audit([l,l],[r]));a.throws(()=>audit([{...l,cost:0}],[r]));a.throws(()=>audit([l],[{...r,lat:NaN}]));console.log('PASS 12 bulk cross-match assertions');
}
if(require.main===module){
 const fs=require('node:fs'),path=require('node:path');
 selfTest();
 if(process.argv.includes('--test-only'))process.exit(0);
 const inventory=JSON.parse(fs.readFileSync('scottish-rest-leads.json'));
 const root='uk-catalogue',m=JSON.parse(fs.readFileSync(path.join(root,'manifest.json')));
 if(inventory.licence!=='Open Government Licence v3.0'||m.licence!=='ODbL 1.0'||inventory.records.length!==inventory.audit.selected||inventory.records.length<1000)throw Error('Invalid sources');
 const rows=[],ids=new Set();
 for(const t of m.tiles){const [lat,lon]=t.id.split('_').map(Number);if(lat<108||lat>119||lon<-18||lon>0)continue;const tile=JSON.parse(fs.readFileSync(path.join(root,t.path)));if(!Array.isArray(tile)||tile.length!==t.count)throw Error('Incomplete tile '+t.id);for(const row of tile){if(ids.has(row.id))throw Error('Duplicate OSM ID');ids.add(row.id);if(row.categories?.includes('rest_area'))rows.push(row);}}
 const result=audit(inventory.records,rows);
 const out={schema:1,generated:new Date().toISOString(),sourceDates:{inventory:inventory.sourceDate,map:m.updated},sources:[inventory.source,m.source],licences:[inventory.licence,m.licence],attribution:[inventory.attribution,m.attribution],warning:'Map proximity only; road side, identity, current restrictions and fee still need independent confirmation. No free sites certified.',inventory:inventory.records.length,osmRestAreas:rows.length,...result};
 if(out.results.some(r=>r.strictFree||r.cost!==null))throw Error('Unsafe classification');
 fs.mkdirSync('evidence',{recursive:true});fs.writeFileSync('evidence/scottish-corroboration.json',JSON.stringify(out,null,2)+'\n');
 console.log(JSON.stringify({inventory:out.inventory,osmRestAreas:out.osmRestAreas,counts:out.counts}));
}
module.exports={audit};
