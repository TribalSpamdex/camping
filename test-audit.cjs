// Independent defect reproductions. ROAM_AUDIT_BASELINE=1 runs against V1.0.2.
const {test}=require('node:test'),A=require('node:assert/strict'),fs=require('fs'),vm=require('vm');
let E=require('./roam-engine.js');
if(process.env.ROAM_AUDIT_BASELINE){const box={module:{exports:{}}};vm.runInNewContext(require('child_process').execFileSync('git',['show','54f8d2e:roam-engine.js'],{encoding:'utf8'}),box);E=box.module.exports;}
const home={lat:51.08,lon:-4.06},dest={lat:51.18,lon:-4.1},date='2026-12-04';
const settings={height:2,length:5,width:1.9,selfContained:true,stopRadius:30};
const filters={maxDistance:200,fridayMax:120,nightly:20,accommodationBudget:40,accommodation:'any'};
const lead={id:'season',name:'Seasonal overnight',lat:51.12,lon:-4.1,evidence:'map',cost:30,tags:{overnight:'yes'},kind:'Overnight parking'};
const discover=(x,mode='any',extra={})=>E.discover([x],home,dest,date,mode,{...filters,...extra},settings,{first:true});
test('winter price below cap survives discovery even when base price exceeds cap',()=>{
 const x=discover({...lead,seasonalCost:{winter:8,summer:30}},'cheap');A.equal(x.length,1);A.equal(x[0].cost,8);A.equal(x[0].chargeHint,8);
});
test('winter price above cap cannot leak through a cheaper base price',()=>A.equal(discover({...lead,cost:8,seasonalCost:{winter:30,summer:8}},'cheap').length,0));
test('free seasonal winter tariff survives a paid base tariff',()=>{const x=discover({...lead,seasonalCost:{winter:0,summer:30}},'free');A.equal(x.length,1);A.equal(x[0].freeTag,true);});
test('unknown winter price is never displayed as free from its base tariff',()=>{const x=discover({...lead,cost:0,seasonalCost:{winter:null,summer:0}},'free');A.equal(x.length,0);const any=discover({...lead,cost:0,seasonalCost:{winter:null,summer:0}},'any');A.equal(any[0].chargeHint,null);A.equal(any[0].freeTag,false);});
test('required meal charge participates in discovery cap',()=>A.equal(discover({...lead,cost:0,requiredPurchase:true,requiredPurchaseCost:25},'cheap').length,0));
test('any mode also obeys the nightly cap',()=>A.equal(discover({...lead,cost:25},'any').length,0));
test('campsite mode also obeys the nightly cap',()=>A.equal(discover({...lead,cost:25,kind:'Campsite'},'campsite').length,0));
test('physically identical official aliases cannot supply two different nights',()=>{
 const x={...lead,evidence:'official',cost:8},y={...x,id:'alias'};
 const p=E.choose([x,y],home,dest,[date,'2026-12-05'],filters,settings);A.equal(p.filter(n=>n.stop).length,1);
});
test('distinct nearby official sites still support a two-night trip',()=>{
 const x={...lead,evidence:'official',cost:8},y={...x,id:'other',lat:51.14};
 A.equal(E.choose([x,y],home,dest,[date,'2026-12-05'],filters,settings).filter(n=>n.stop).length,2);
});
test('winter unknowns remain provisional when an unknown-price draft is allowed',()=>{
 const x={...lead,cost:0,seasonalCost:{winter:null,summer:0}};
 const p=E.choose([x],home,dest,[date],{...filters,accommodation:'free'},settings,{},'price-check');
 A.equal(p[0].stop,null);A.ok(E.budget(10,p,{mpg:30,fuel:1.5},filters).unknown.includes('1 overnight cost(s)'));
});
test('source-backed summer tariff with unknown winter price becomes an unpriced lead',()=>{
 const x={...lead,evidence:'official',cost:8,seasonalCost:{winter:null,summer:8}};
 const rows=discover(x);A.equal(rows.length,1);A.equal(rows[0].chargeHint,null);A.equal(E.evidence(rows[0]),false);
});
test('a zero-cost pitch with an unknown required purchase remains unknown',()=>{
 const x=discover({...lead,cost:0,requiredPurchase:true},'any')[0];A.equal(x.chargeHint,null);A.equal(x.freeTag,false);
});

test('first-night detour lead cannot bypass stop radius for a reachable destination',()=>{
 const d={lat:50.827,lon:-4.545},x={...lead,cost:0,lat:51.126,lon:-4.1};
 const found=E.discover([x],home,d,date,'free',filters,settings,{first:true});
 A.equal(found.length,0);
});
