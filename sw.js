const VERSION='0.7.1',CACHE='roam-shell-'+VERSION;
const SHELL=['./','./index.html','./roam-engine.js?v='+VERSION,'./vehicle-lookup.js?v='+VERSION,'./overnight-verified.js?v='+VERSION,'./photo-data.js?v='+VERSION,'./route-client.js?v='+VERSION,'./version.json'];
// Install atomically: a partial shell never replaces the last working version.
self.addEventListener('install',e=>e.waitUntil((async()=>{const c=await caches.open(CACHE);try{for(const url of SHELL){const r=await fetch(url,{cache:'reload'});if(!r.ok)throw Error('Shell download failed: '+url);await c.put(url,r);}await self.skipWaiting();}catch(error){await caches.delete(CACHE);throw error;}})()));
self.addEventListener('activate',e=>e.waitUntil((async()=>{await self.clients.claim();const keys=await caches.keys();await Promise.all(keys.filter(k=>k.startsWith('roam-shell-')&&k!==CACHE).map(k=>caches.delete(k)));})()));
self.addEventListener('message',e=>{if(e.data?.type==='SKIP_WAITING')self.skipWaiting();});
self.addEventListener('fetch',e=>{const u=new URL(e.request.url);if(e.request.method!=='GET'||u.origin!==self.location.origin||u.searchParams.has('check'))return;
 if(e.request.mode==='navigate'){e.respondWith(fetch(e.request,{cache:'no-cache'}).catch(async()=>{const c=await caches.open(CACHE);return await c.match('./index.html')||Response.error();}));return;}
 if(SHELL.some(x=>new URL(x,self.location.href).pathname===u.pathname)){e.respondWith((async()=>{const c=await caches.open(CACHE);const cached=await c.match(e.request);if(cached)return cached;return fetch(e.request,{cache:'no-cache'});})());}
});
