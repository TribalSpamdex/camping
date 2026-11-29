/* Upstream MIT catalogue; factual manufacturer corrections are narrowly scoped.
 * Published Japanese 10–15 cycle economy is not a real-world campervan estimate.
 */
function vehicleMatches(data,make,model,year){
 const norm=s=>String(s||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]/g,'');
 if(!Number.isInteger(+year)||+year<1950||+year>new Date().getFullYear()+1)return [];
 const pos=x=>Number.isFinite(x)&&x>0?x:null;
 const rows=(data.makes||[]).filter(m=>norm(m.name)===norm(make)).flatMap(m=>(m.models||[]).filter(x=>norm(x.name)===norm(model)||norm(x.name).length>=4&&norm(x.name).split('').sort().join('')===norm(model).split('').sort().join('')).flatMap(x=>(x.generations||[]).filter(g=>year>=g.yearStart&&year<=(g.yearEnd??2030)).flatMap(g=>(g.engines||[]).filter(e=>year>=(e.yearStart??g.yearStart)&&year<=(e.yearEnd??g.yearEnd??2030)).map(e=>{
  const tank=String(e.specs?.['ENGINE SPECS / Fuel capacity']||'').match(/(\d+(?:\.\d+)?)\s*L\b/i),fuel=/diesel/i.test(e.fuelType)?'Diesel':/gasoline|petrol|hybrid/i.test(e.fuelType)?'Petrol':null;
  let label=e.label;if(/all wheel/i.test(e.drivetrain))label=label.replace(/\bFWD\b/,'AWD');
  return {label:String(year)+' '+x.name+' · '+label+' (generation '+g.yearStart+'–'+(g.yearEnd??'present')+')',selectedYear:+year,generationStart:g.yearStart,engineCc:pos(e.displacementCc),transmission:e.transmission||null,drivetrain:e.drivetrain||null,fuel,tank:tank?+tank[1]:null,mpg:pos(e.fuelEconomyCombinedL100)?Math.round(282.480936/e.fuelEconomyCombinedL100*10)/10:null,economyBasis:'Published combined cycle; not real-world',height:pos(e.heightMm)?e.heightMm/1000:null,width:pos(e.widthMm)?e.widthMm/1000:null,length:pos(e.lengthMm)?e.lengthMm/1000:null,source:'https://github.com/gor3a/vehicle-makes-models',fuelCompatibility:'Confirm grade for this engine and market'};
 }))));
 // The manufacturer’s representative AS body dimensions differ from the generic
 // upstream first-generation record. Do not propagate these to other trims.
 if(norm(make)==='toyota'&&norm(model).split('').sort().join('')===norm('alphard').split('').sort().join('')&&+year===2003){
  for(const x of rows){x.fuelCompatibility='Japanese import: Toyota recommends E5 unless specific E10 compatibility is confirmed';x.fuelSource='https://mag.toyota.co.uk/e10-petrol-what-is-it-and-can-i-use-it/';
   if(x.engineCc>=2300&&x.engineCc<2500&&!/hybrid/i.test(x.label)&&/front wheel/i.test(x.drivetrain||'')){
    Object.assign(x,{label:'2003 Alphard · 2.4 AS · 2AZ-FE · 4AT FWD (representative AS trim; confirm yours)',engineCc:2362,height:1.935,width:1.830,length:4.845,tank:70,mpg:27.4,economyBasis:'Japanese 10–15 laboratory cycle, 9.7 km/L; not real-world',source:'https://www.toyota-global.com/company/history_of_toyota/75years/vehicle_lineage/car/id60000198/index.html',economySource:'https://gazoo.com/catalog/maker/TOYOTA/ALPHARD_V/200205/'});
   }
   if(/hybrid/i.test(x.label))x.buildDateNote='Hybrid introduced July 2003: confirm build date';
  }
 }
 return rows.filter((x,i,a)=>a.findIndex(y=>y.label===x.label)===i);
}
if(typeof module!=='undefined')module.exports=vehicleMatches;
