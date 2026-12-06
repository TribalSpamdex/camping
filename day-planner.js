/* Local UK activity planning. No network requests or personal data storage.
 * Solar approximation: NOAA General Solar Position Calculations,
 * https://gml.noaa.gov/grad/solcalc/solareqns.PDF
 * Activity allowances and weather penalties are planning heuristics, not trail
 * durations, opening hours, mountain forecasts or declarations of safe access.
 */
(function(root,factory){
 const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.RoamDayPlanner=api;
})(typeof globalThis==='object'?globalThis:this,function(){
 'use strict';
 const rad=Math.PI/180;
 const london=new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/London',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
 const validDate=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString().slice(0,10)===s;
 const time=(s,fallback)=>typeof s==='string'&&/^([01]\d|2[0-3]):[0-5]\d$/.test(s)?+s.slice(0,2)*60+ +s.slice(3):fallback;
 function clock(value){if(!Number.isFinite(value)||value<0)return 'Unknown';const n=Math.round(value),day=Math.floor(n/1440);return String(Math.floor(n%1440/60)).padStart(2,'0')+':'+String(n%60).padStart(2,'0')+(day?' (+'+day+' day'+(day===1?'':'s')+')':'');}
 function daylight(date,p){
  if(!validDate(date)||!p||!Number.isFinite(+p.lat)||!Number.isFinite(+p.lon)||+p.lat<49||+p.lat>61||+p.lon< -9||+p.lon>3)return null;
  const noon=new Date(date+'T12:00:00Z'),year=noon.getUTCFullYear(),days=(Date.UTC(year+1,0,1)-Date.UTC(year,0,1))/86400000;
  const n=(Date.parse(date)-Date.UTC(year,0,1))/86400000+1,g=2*Math.PI/days*(n-1);
  const eq=229.18*(.000075+.001868*Math.cos(g)-.032077*Math.sin(g)-.014615*Math.cos(2*g)-.040849*Math.sin(2*g));
  const dec=.006918-.399912*Math.cos(g)+.070257*Math.sin(g)-.006758*Math.cos(2*g)+.000907*Math.sin(2*g)-.002697*Math.cos(3*g)+.00148*Math.sin(3*g);
  const c=Math.cos(90.833*rad)/(Math.cos(+p.lat*rad)*Math.cos(dec))-Math.tan(+p.lat*rad)*Math.tan(dec);
  if(c< -1||c>1)return null;
  const parts=Object.fromEntries(london.formatToParts(noon).map(x=>[x.type,x.value])),offset=+parts.hour*60+ +parts.minute-720;
  const ha=Math.acos(c)/rad,mid=720-4*(+p.lon)-eq+offset;
  return {rise:Math.ceil(mid-4*ha),set:Math.floor(mid+4*ha)};
 }
 function profile(p){
  const tags=new Set(String(p?.tags||'').split(/\s+/));
  if(tags.has('mountain'))return {kind:'Mountain',minutes:180,wind:1.2,rain:.30,water:.9};
  if(tags.has('coast')||tags.has('beach'))return {kind:'Coast / beach',minutes:120,wind:1,rain:.25,water:.7};
  if(tags.has('waterfall'))return {kind:'Waterfall',minutes:150,wind:.55,rain:.30,water:1.2};
  if(tags.has('forest'))return {kind:'Woodland',minutes:120,wind:.55,rain:.18,water:.5};
  return {kind:'Outdoor visit',minutes:180,wind:.7,rain:.25,water:.7};
 }
 function weather(p,w){
  if(!w||![w.temp,w.rain,w.precip,w.wind].every(Number.isFinite)||w.rain<0||w.rain>100||w.precip<0||w.wind<0)return null;
  const a=profile(p),penalty=w.wind*a.wind+w.rain*a.rain+w.precip*a.water+(w.temp<3?(3-w.temp)*3:0);
  const reasons=[];
  if(w.wind>=25)reasons.push(a.kind==='Woodland'?'Strong wind; tree exposure needs checking':'Windy for '+a.kind.toLowerCase());
  if(w.precip>=10)reasons.push(a.kind==='Waterfall'?'Heavy rain; water levels and slippery paths need checking':'Heavy rain forecast');
  else if(w.rain>=70)reasons.push('Rain likely');
  if(w.temp<=2)reasons.push('Cold; ice may affect paths');
  return {score:Math.round(Math.max(0,Math.min(100,100-penalty))),reasons,kind:a.kind};
 }
 // A published walk is a choice, not an assumed route. Include a 30-minute
 // allowance for parking, preparation and ordinary pauses. Do not truncate long walks.
 function walkAllowance(record){const d=record?.durationMinutes;if(record?.kind!=='route'||!record.routeName||!Array.isArray(d)||d.length!==2||!d.every(n=>Number.isFinite(n)&&n>0)||d[1]<d[0])return null;return Math.max(30,Math.ceil((d[1]+30)/15)*15);}
 // A dated operator timetable is evidence for its stated scope only.
 function openingOn(record,date){
  const o=record?.opening;if(!o||!validDate(date)||!validDate(o.from)||!validDate(o.until)||date<o.from||date>o.until)return {status:'unknown'};
  if(Array.isArray(o.closedDates)&&o.closedDates.includes(date))return {status:'closed',scope:o.scope,source:o.source};
  const windows=(Array.isArray(o.windows)?o.windows:[]).filter(w=>validDate(w.from)&&validDate(w.until)&&date>=w.from&&date<=w.until&&(!Array.isArray(w.weekdays)||w.weekdays.includes(new Date(date+'T12:00:00Z').getUTCDay()))).map(w=>({open:time(w.open,null),close:time(w.close,null)})).filter(w=>w.open!==null&&w.close!==null&&w.close>w.open).sort((a,b)=>a.open-b.open);
  return windows.length?{status:'published',windows,scope:o.scope,source:o.source}: {status:'unknown'};
 }
 const breaks=m=>Math.floor(Math.max(0,m-1)/120)*15;
 function schedule(input){
  const {date,activity,overnight,last,evening}=input;
  const before=input.before,after=input.after;
  if(!validDate(date)||![before,after].every(x=>Number.isFinite(x)&&x>=0)||input.complete===false)return {status:'incomplete',issues:['Resolve the overnight locations to calculate times.']};
  const usualDepart=evening?time(input.departureTime,1080):540;
  // Check-out limits apply to the following morning, not the arrival evening.
  const leaveBy=evening?null:time(input.previousOvernight?.leave,null);
  const depart=leaveBy===null?usualDepart:Math.min(usualDepart,leaveBy);
  const total=before+after,rest=breaks(total),beforeRest=breaks(before),afterRest=rest-beforeRest;
  const requested=input.activityMinutes;
  const sun=activity?daylight(date,activity):null,allowance=activity?(Number.isFinite(requested)&&requested>=30&&requested<=480?requested:profile(activity).minutes):0;
  const earliest=activity?Math.max(depart+before+beforeRest,sun?sun.rise+20:0):null;
  const opening=activity?openingOn(input.activityRecord,date):{status:'unknown'};
  const fit=opening.status==='published'?opening.windows.find(w=>Math.max(earliest,w.open)+allowance<=w.close):null;
  const start=activity?(fit?Math.max(earliest,fit.open):earliest):null;
  const end=activity?start+allowance:null;
  const driveEnd=(end??depart+before+beforeRest)+after+afterRest;
  const arrival=Math.max(driveEnd,last?0:time(overnight?.arrival,0));
  const issues=[];
  if(Number.isFinite(input.previousArrival)&&input.previousArrival>=1440+depart)issues.push('Previous overnight arrival overlaps this morning’s departure. Adjust the previous day.');
  if(opening.status==='closed')issues.push('Published closure: choose a different activity.');
  if(opening.status==='published'&&!fit)issues.push('This visit does not fit the published opening hours. Choose another time or activity.');
  if(activity&&!sun)issues.push('Daylight could not be calculated.');
  if(activity&&sun&&end>sun.set-30)issues.push('This activity allowance does not fit before dusk. Choose a nearer or shorter visit.');
  const deadline=last?time(input.returnTime,1200):Math.min(1320,time(overnight?.latestArrival,1320));
  if(arrival>deadline)issues.push(last?'Later than your preferred return time.':deadline<1320?'Later than the site’s published latest arrival time.':'Overnight arrival would be after 22:00.');
  return {status:issues.length?'adjust':'ready',depart,start,end,arrival,allowance,breaks:rest,daylight:sun,issues,openingStatus:opening.status,openingConflict:opening.status==='closed'||(opening.status==='published'&&!fit),leaveBy:leaveBy!==null&&leaveBy<usualDepart?leaveBy:null};
 }
 function summary(t,last=false){
  if(!t||t.status==='incomplete')return t?.issues?.[0]||'Times unavailable';
  return clock(t.depart)+' depart'+(t.start!==null?' · '+clock(t.start)+'–'+clock(t.end)+' suggested activity':'')+' · '+clock(t.arrival)+(last?' home estimate':' overnight arrival estimate')+(t.breaks?' · '+t.breaks+' min driving breaks':'');
 }
 return {openingOn,walkAllowance,daylight,profile,weather,schedule,clock,time,summary};
});
