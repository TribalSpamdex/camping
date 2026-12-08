/* Boundary-based road-area guard. Ferry timetables and fares are not inferred. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.RoamAccess=api;})(typeof globalThis==='object'?globalThis:this,function(){
 'use strict';
 const lookups=new WeakMap();
 function inside(x,y,ring){let yes=false;for(let i=0,j=ring.length-1;i<ring.length;j=i++){const a=ring[i],b=ring[j];if((a[1]>y)!==(b[1]>y)&&x<(b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0])yes=!yes;}return yes;}
 function segmentDistance(x,y,a,b){const dx=b[0]-a[0],dy=b[1]-a[1],v=dx*dx+dy*dy,t=v?Math.max(0,Math.min(1,((x-a[0])*dx+(y-a[1])*dy)/v)):0;return Math.hypot(x-a[0]-t*dx,y-a[1]-t*dy);}
 function landArea(p,areas){if(p?.landArea)return p.landArea;const x=Number(p?.lon),y=Number(p?.lat);if(!Number.isFinite(x)||!Number.isFinite(y))return null;
  if(!areas)return null;let memo=lookups.get(areas);if(!memo){memo=new Map();lookups.set(areas,memo);}
  const key=x.toFixed(5)+','+y.toFixed(5);if(memo.has(key))return memo.get(key);
  let found=null,best=.02;for(const a of areas||[]){const b=a.bounds;if(x<b[0]-.02||x>b[2]+.02||y<b[1]-.02||y>b[3]+.02)continue;if(inside(x,y,a.ring)){found=a.id;break;}for(let i=1;i<a.ring.length;i++){const d=segmentDistance(x,y,a.ring[i-1],a.ring[i]);if(d<best){best=d;found=a.id;}}}
  if(memo.size>=32768)memo.delete(memo.keys().next().value);memo.set(key,found);return found;
 }
 function sameRoadArea(a,b,areas){const x=landArea(a,areas),y=landArea(b,areas);return !!x&&!!y&&x===y;}
 function eligible(destinations,home,areas){return destinations.filter(d=>sameRoadArea(home,d,areas));}
 return {inside,landArea,sameRoadArea,eligible};
});
