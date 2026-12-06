/* Local reference cards. Unknown route and access facts are never inferred. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.RoamActivities=api;})(typeof globalThis==='object'?globalThis:this,function(){
 'use strict';
 const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const safeURL=s=>{try{const u=new URL(s);return u.protocol==='https:'&&!u.username&&!u.password?u.href:'';}catch{return '';}};
 function record(destination,data){const rows=data?.records||[];return rows.find(r=>typeof destination==='string'?r.name===destination:r.id===destination?.id&&r.name===destination.name&&r.county===destination.county)||null;}
 function markup(destination,data,visits={}){
  const r=record(destination,data);if(!r)return '';
  const guide=safeURL(r.guide),access=visits[r.id],duration=Array.isArray(r.durationMinutes)&&r.durationMinutes.length===2&&r.durationMinutes.every(n=>Number.isFinite(n)&&n>0)?r.durationMinutes:null;
  const length=Number.isFinite(r.distanceKm)&&r.distanceKm>0?r.distanceKm+' km':'Choose a route — length not confirmed';
  const time=duration?(duration[0]===duration[1]?duration[0]:duration.join('–'))+' minutes walking':'Walking time not confirmed';
  return '<details class="activity-guide"><summary>Walk &amp; access details</summary>'+
   (r.routeName?'<p><strong>'+esc(r.routeName)+'</strong></p><p class="small muted">One route option for this destination; your planned visit time is separate.</p>':'<p class="small muted">Destination guide — choose a specific walk before relying on a distance or grade.</p>')+
   '<p class="small">'+esc(length)+' · '+esc(time)+(r.grade?' · '+esc(r.grade):'')+'</p>'+
   (r.note?'<p class="small">'+esc(r.note)+'</p>':'')+
   (r.opening?'<p class="small muted">'+esc(r.opening.scope)+' · '+esc(r.opening.note)+' <a href="'+esc(safeURL(r.opening.source))+'" target="_blank" rel="noopener noreferrer">Opening hours source</a></p>':'')+
   '<p class="small muted">'+esc(access?access.name+' · '+access.notes:'Trail entrance, campervan parking, opening hours and charges: check the guide. Destination coordinates are an area reference.')+'</p>'+
   (guide?'<a class="btn smallbtn outline" href="'+esc(guide)+'" target="_blank" rel="noopener noreferrer">'+(r.mapReported?'Mapped location':'Official guide')+'</a>':'')+
   '<p class="small muted">'+(r.mapReported?'© OpenStreetMap contributors · ODbL · source snapshot 29 Nov 2026. Access and trail conditions unverified.':'Reference checked '+esc(r.reviewed)+'. Check current access before travelling.')+' '+(access?.overnight==='prohibited'?'No overnight parking at this activity car park.':'A day visit does not establish overnight permission.')+'</p></details>';
 }
 return {record,markup,safeURL};
});
