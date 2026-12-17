const VERSION='1.1.66',CACHE='roam-shell-'+VERSION;
const PHOTO_CACHE='roam-photographs-'+VERSION,PHOTO_LIMIT=15*1024*1024,PHOTO_COUNT=160;
const photoPattern=/^photos\/[0-9a-f]{24}-(card|detail)\.webp$/;
let photoManifestPromise=null,photoWrites=Promise.resolve();
const relativePhoto=url=>{const base=new URL('./',self.location.href);const u=new URL(url,base);if(u.origin!==base.origin||!u.pathname.startsWith(base.pathname)||u.search||u.hash)return null;const name=u.pathname.slice(base.pathname.length);return photoPattern.test(name)?name:null;};
function validatePhotoManifest(m){if(!m||!m.assets||!Array.isArray(m.essential)||!m.essential.length)throw Error('Invalid photograph manifest');for(const [name,size] of Object.entries(m.assets))if(!photoPattern.test(name)||!Number.isInteger(size)||size<=0||size>140*1024)throw Error('Invalid photo asset');for(const name of m.essential)if(!m.assets[name]||!name.endsWith('-card.webp'))throw Error('Invalid fallback asset');return m;}
async function loadPhotoManifest(){if(!photoManifestPromise)photoManifestPromise=(async()=>{const r=await(await caches.open(CACHE)).match('./photos/cache-manifest.json');if(!r)throw Error('Photo manifest missing');return validatePhotoManifest(await r.json());})().catch(e=>{photoManifestPromise=null;throw e;});return photoManifestPromise;}
async function validPhoto(response,size,name){if(!response||!response.ok||!(response.headers.get('content-type')||'').toLowerCase().startsWith('image/webp'))return false;const b=new Uint8Array(await response.clone().arrayBuffer());if(b.length!==size||b.length<12||String.fromCharCode(...b.slice(0,4))!=='RIFF'||String.fromCharCode(...b.slice(8,12))!=='WEBP')return false;const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b)),v=>v.toString(16).padStart(2,'0')).join('');return hash.startsWith(name.slice(7,31));}
async function storePhoto(req,response,m){const c=await caches.open(PHOTO_CACHE);await c.put(req,response);const essential=new Set(m.essential),keys=await c.keys();let bytes=keys.reduce((n,k)=>n+(m.assets[relativePhoto(k.url)]||0),0),count=keys.length;for(const k of keys){if(bytes<=PHOTO_LIMIT&&count<=PHOTO_COUNT)break;const path=relativePhoto(k.url);if(essential.has(path))continue;await c.delete(k);bytes-=m.assets[path]||0;count--;}}
async function cachedPhoto(req){const path=relativePhoto(req.url);let m;try{m=await loadPhotoManifest();}catch{return Response.error();}const size=m.assets[path];if(!size)return Response.error();const c=await caches.open(PHOTO_CACHE);const key=new URL('./'+path,self.location.href).href;const cached=await c.match(key);if(cached&&await validPhoto(cached,size,path))return new Response(await cached.arrayBuffer(),{status:200,headers:{'Content-Type':'image/webp','Cache-Control':'no-cache'}});if(cached)await c.delete(key);try{const response=await fetch(req);if(!await validPhoto(response,size,path))return Response.error();const copy=response.clone();photoWrites=photoWrites.catch(()=>{}).then(()=>storePhoto(req,copy,m));await photoWrites.catch(()=>{});return response;}catch{return Response.error();}}
const SHELL=['./','./index.html','./manifest.webmanifest','./roam.css?v='+VERSION,'./assets/ui/Inter_400Regular.woff','./assets/ui/Inter_700Bold.woff','./assets/ui/BarlowCondensed_700Bold_Italic.woff','./icons/roam-180.png','./icons/roam-192.png','./icons/roam-512.png','./roam-engine.js?v='+VERSION,'./vehicle-lookup.js?v='+VERSION,'./overnight-verified.js?v='+VERSION,'./vanstops-index.js?v='+VERSION,'./photo-data.js?v='+VERSION,'./photo-fallbacks.js?v='+VERSION,'./photo-renderer.js?v='+VERSION,'./photos/cache-manifest.json','./route-client.js?v='+VERSION,'./destination-discovery.js?v='+VERSION,'./destination-visits.js?v='+VERSION,'./catalogue-client.js?v='+VERSION,'./flexible-parkups.js?v='+VERSION,'./trip-feedback.js?v='+VERSION,'./overnight-options.js?v='+VERSION,'./day-planner.js?v='+VERSION,'./activity-data.js?v='+VERSION,'./activity-details.js?v='+VERSION,'./destination-land.js?v='+VERSION,'./destination-access.js?v='+VERSION,'./on-road.js?v='+VERSION,'./flexible-parkups.json','./flexible-rest-supplement.json','./version.json'];
// Check the release identity before activating an offline copy.
async function cacheShellAsset(cache,url){
 const r=await fetch(url,{cache:'reload'});if(!r.ok)throw Error('Shell download failed: '+url);
 const type=r.headers.get('content-type')||'';
 if((/\.css(?:\?|$)/.test(url)&&!type.includes('text/css'))||(/\.js(?:\?|$)/.test(url)&&!/javascript|ecmascript/.test(type))||(/\.json(?:\?|$)/.test(url)&&!/json/.test(type)))throw Error('Invalid shell response: '+url);
 if(url==='./version.json'&&(await r.clone().json()).version!==VERSION)throw Error('Release manifest changed during installation');
 if((url==='./'||url==='./index.html')&&!(await r.clone().text()).includes('Planner V'+VERSION+'</title>'))throw Error('Release page changed during installation');
 await cache.put(url,r);
}
self.addEventListener('install',e=>e.waitUntil((async()=>{
 const cache=await caches.open(CACHE);
 try{
  // Complete all writes in a batch before cleaning up a failed installation.
  for(let i=0;i<SHELL.length;i+=4){
   const batch=await Promise.allSettled(SHELL.slice(i,i+4).map(url=>cacheShellAsset(cache,url)));
   const failure=batch.find(r=>r.status==='rejected');if(failure)throw failure.reason;
  }
  const manifest=await loadPhotoManifest(),photos=await caches.open(PHOTO_CACHE);
  for(const name of manifest.essential){
   const request=new Request(new URL('./'+name,self.location.href)),r=await fetch(request,{cache:'reload'});
   if(!await validPhoto(r,manifest.assets[name],name))throw Error('Required photo fallback unavailable: '+name);
   await photos.put(request,r);
  }
  await self.skipWaiting();
 }catch(error){await caches.delete(CACHE);await caches.delete(PHOTO_CACHE);throw error;}
})()));
self.addEventListener('activate',e=>e.waitUntil((async()=>{await self.clients.claim();const keys=await caches.keys();const previous=keys.filter(k=>k.startsWith('roam-shell-')&&k!==CACHE).sort((a,b)=>b.localeCompare(a,undefined,{numeric:true}));await Promise.all(previous.slice(1).map(k=>caches.delete(k)));const oldPhotos=keys.filter(k=>k.startsWith('roam-photographs-')&&k!==PHOTO_CACHE);await Promise.all(oldPhotos.map(k=>caches.delete(k)));})()));
self.addEventListener('message',e=>{if(e.data?.type==='SKIP_WAITING')self.skipWaiting();});
self.addEventListener('fetch',e=>{const u=new URL(e.request.url);if(e.request.method!=='GET'||u.origin!==self.location.origin||u.searchParams.has('check'))return;
 if(relativePhoto(e.request.url)){e.respondWith(cachedPhoto(e.request));return;}
 if(e.request.mode==='navigate'){const entry=new URL('./',self.location.href);
  if(u.pathname!==entry.pathname&&u.pathname!==entry.pathname+'index.html')return;
  e.respondWith((async()=>{
   let response;try{response=await fetch(e.request,{cache:'no-cache'});}catch{}
   if(response&&response.status<500)return response;
   const c=await caches.open(CACHE);return await c.match('./index.html')||response||Response.error();
  })());return;}
 if(SHELL.some(x=>new URL(x,self.location.href).pathname===u.pathname)){e.respondWith((async()=>{const c=await caches.open(CACHE);const cached=await c.match(e.request);if(cached)return cached;const previous=await caches.keys();for(const key of previous.filter(k=>k.startsWith('roam-shell-')&&k!==CACHE)){const old=await (await caches.open(key)).match(e.request);if(old)return old;}return fetch(e.request,{cache:'no-cache'});})());}
});
