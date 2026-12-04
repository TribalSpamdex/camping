const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const A=require('../activity-details'),data=require('../activity-data'),json=require('../activity-details.json');
const rows=vm.runInNewContext(fs.readFileSync('index.html','utf8').match(/const DEST=(\[[\s\S]*?\])\.map\(\(d,i\)=>/)[1]);
test('every destination has one matching offline reference; existing IDs remain stable',()=>{
 assert.deepEqual(data,json);assert.equal(new Set(data.records.map(r=>r.id)).size,rows.length);assert.equal(data.records.length,rows.length);
 rows.forEach((d,i)=>{const r=A.record({id:'d'+i,name:d[0],county:d[1]},data);assert.ok(r,'missing d'+i);assert.ok(A.safeURL(r.guide));assert.ok(A.markup(''+d[0],data).includes('Walk &amp; access details'));});
});
test('unknown facts never become a zero distance, time, free parking or overnight permission',()=>{
 const html=A.markup('Dartmoor',data);assert.match(html,/length not confirmed/);assert.match(html,/Walking time not confirmed/);assert.match(html,/does not establish overnight permission/);assert.doesNotMatch(html,/0 km|0 minutes|Free parking/);
});
test('long circuit is separate from the planned visit; unknown IDs do not inherit another route',()=>{
 assert.match(A.markup('Ullswater',data),/32 km.*840 minutes/);assert.match(A.markup('Ullswater',data),/planned visit time is separate/);
 assert.equal(A.record({id:'d7',name:'Salcombe Hill',county:'Devon'},data),null);assert.equal(A.markup('Home',data),'');
});
test('untrusted markup and URLs cannot execute; day-visit prohibition remains visible',()=>{
 assert.equal(A.safeURL('javascript:alert(1)'),'');assert.equal(A.safeURL('https://user:secret@example.org/'),'');
 const x={records:[{id:'x',name:'<img>',county:'X',guide:'javascript:alert(1)',note:'<script>bad</script>'}]};const h=A.markup('<img>',x);assert.doesNotMatch(h,/<script>|javascript:/);assert.match(h,/&lt;script&gt;/);
 const visits={d104:{name:'Marloes',notes:'Day visits only',overnight:'prohibited'}};assert.match(A.markup('Marloes Sands',data,visits),/No overnight parking/);
});
test('new modules are in atomic offline shell and version-pinned HTML',()=>{
 const s=fs.readFileSync('sw.js','utf8'),h=fs.readFileSync('index.html','utf8'),v=require('../version.json').version;
 for(const p of ['activity-data.js','activity-details.js']){assert.ok(s.includes("'./"+p+"?v='+VERSION"));assert.ok(h.includes(p+'?v='+v));}
});
