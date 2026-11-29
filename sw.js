const CACHE='roam-shell-0.6.10';
self.addEventListener('install',e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(['./','./index.html','./roam-engine.js','./vehicle-lookup.js','./vehicle-lookup.js?v=0.6.10','./version.json'])).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('roam-shell-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{const u=new URL(e.request.url);if(e.request.method!=='GET'||u.origin!==self.location.origin||u.searchParams.has('check'))return;if(e.request.mode==='navigate'||['index.html','roam-engine.js','vehicle-lookup.js','version.json'].some(p=>u.pathname.endsWith('/'+p))){e.respondWith(fetch(e.request).then(r=>{if(r.ok){const copy=r.clone();caches.open(CACHE).then(c=>c.put(e.request,copy)).catch(()=>{});}return r;}).catch(async()=>{const c=await caches.open(CACHE);return await c.match(e.request)|| (e.request.mode==='navigate'?await c.match('./index.html'):null)||Response.error();}));}});

self.addEventListener('message',e=>{if(e.data?.type==='SKIP_WAITING')self.skipWaiting();});
