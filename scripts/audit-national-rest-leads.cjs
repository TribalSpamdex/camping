// UK-wide acquisition audit: source tags are leads, never a legal/tariff guarantee.
const fs=require('node:fs'),assert=require('node:assert/strict'),path=require('node:path');
const prohibited=new Set(['no','private','prohibited','customers','customers_only','permit','members','members_only','destination','permissive']);
const accessKeys=['access','vehicle','motor_vehicle','motorhome','motorcaravan','motorhome_stopover','overnight','camping:overnight','camping'];
function classify(r){
 const t=r.tags||{},cat=r.categories||[];
 const layby=cat.includes('rest_area')&&['layby','lay_by'].includes(t.parking)&&t.amenity==='parking';
 const explicit=cat.includes('overnight')&&(['yes','designated'].includes(t.overnight)||['yes','designated'].includes(t['camping:overnight'])||['yes','designated'].includes(t.motorhome_stopover)||t.caravan_site==='motorhome_stopover');
 if(!layby&&!explicit)return null;
 if(!Number.isFinite(r.lat)||!Number.isFinite(r.lon)||r.lat<49||r.lat>61||r.lon< -9||r.lon>3)throw Error('Bad coordinates');
 if(accessKeys.some(k=>prohibited.has(t[k])||t[k+':conditional'])||['restricted','conditional'].includes(r.overnightStatus)||t['fee:conditional']||t.fee==='yes'||t.charge||t['fee:amount']||cat.includes('campsite')||['pub','restaurant','social_club'].includes(t.amenity)||t.highway==='motorway' || /emergency|passing place|bus stop/i.test(r.name||''))return {status:'excluded'};
 const status=explicit&&t.fee==='no'?'explicit_map_free_report':explicit?'overnight_fee_unknown':t.fee==='no'?'layby_map_no_parking_fee':'layby_tariff_unknown';
 return {id:r.id,lat:r.lat,lon:r.lon,name:r.name||'Mapped roadside lay-by',status,parkingFeeReported:t.fee==='no'?0:null,overnightCost:null,strictFree:false,source:'https://www.openstreetmap.org/'+r.type+'/'+r.osmId,tags:Object.fromEntries(['maxheight','maxwidth','maxlength','maxweight','surface','opening_hours','fee','overnight','motorhome_stopover','camping:overnight'].filter(k=>t[k]).map(k=>[k,t[k]]))};
}
function test(){
 const row={id:'osm-node-1',type:'node',osmId:'1',lat:51,lon:-4,name:'Lay-by',categories:['rest_area'],tags:{amenity:'parking',parking:'layby'}};
 const run=(tags,extra={})=>classify({...row,...extra,tags:{...row.tags,...tags}});
 assert.equal(run({}).status,'layby_tariff_unknown');assert.equal(run({fee:'no'}).status,'layby_map_no_parking_fee');assert.equal(run({fee:'no'}).overnightCost,null);assert.equal(run({fee:'no'}).strictFree,false);
 for(const tags of [{overnight:'no'},{fee:'yes'},{access:'private'},{'motor_vehicle:conditional':'no @ night'},{'fee:conditional':'yes @ night'},{charge:'5'},{motorhome:'no'},{highway:'motorway'}])assert.equal(run(tags).status,'excluded');
 assert.equal(run({}, {name:'Emergency refuge'}).status,'excluded');assert.equal(run({parking:'surface'}),null);
 assert.equal(run({overnight:'yes',fee:'no'},{categories:['overnight']}).status,'explicit_map_free_report');
 assert.equal(run({overnight:'yes'},{categories:['overnight']}).status,'overnight_fee_unknown');
 assert.equal(run({overnight:'yes',fee:'no'},{categories:['overnight','campsite']}).status,'excluded');
 console.log('PASS 17 UK lead classification assertions');
}
if(require.main===module){
 test();if(process.argv.includes('--test-only'))process.exit(0);
 const root='uk-catalogue',m=JSON.parse(fs.readFileSync(path.join(root,'manifest.json')));
 assert.equal(m.licence,'ODbL 1.0');
 const rows=[],ids=new Set(),counts={},byTile={};let scanned=0;
 for(const tile of m.tiles){const data=JSON.parse(fs.readFileSync(path.join(root,tile.path)));assert.equal(data.length,tile.count);scanned+=data.length;for(const r of data){const c=classify(r);if(!c)continue;assert.ok(!ids.has(r.id));ids.add(r.id);counts[c.status]=(counts[c.status]||0)+1;if(c.status!=='excluded'){rows.push(c);byTile[tile.id]=(byTile[tile.id]||0)+1;}}}
 assert.equal(scanned,m.total);assert.ok(rows.every(r=>r.overnightCost===null&&!r.strictFree));assert.ok(rows.length>100);
 const result={schema:1,source:m.source,sourceDate:m.updated,licence:'ODbL 1.0',attribution:'© OpenStreetMap contributors',warning:'Map-derived possible locations only. No verified overnight tariff or permission. Check signs, vehicle limits, location and access. No motorway emergency areas.',scanned,counts,byTile,records:rows};
 fs.mkdirSync('evidence',{recursive:true});fs.writeFileSync('evidence/uk-rest-leads.json',JSON.stringify(result)+'\n');console.log(JSON.stringify({scanned,counts,leads:rows.length,tiles:Object.keys(byTile).length}));
}
module.exports={classify};
