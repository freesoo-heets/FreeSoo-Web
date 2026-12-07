const VERSION='v17-steps26-30';
const CACHE='freesoo-public-assets-'+VERSION;
const STATIC_ASSETS=['./manifest.json','./assets/logo.png','./assets/icon-192.png','./assets/icon-512.png','./assets/site.css','./assets/mir-theme.css','./assets/mobile-ui.css','./assets/codex-v2.css','./assets/codex-detail.css',
  './assets/editor-v4.css','./assets/mir-hero.svg','./assets/site.js'];
self.addEventListener('install',event=>{event.waitUntil((async()=>{
 const cache=await caches.open(CACHE);
 await Promise.allSettled(STATIC_ASSETS.map(url=>cache.add(new Request(url,{cache:'reload'}))));
 await self.skipWaiting();
})());});
self.addEventListener('activate',event=>{event.waitUntil((async()=>{
 for(const key of await caches.keys())if(key.startsWith('freesoo-')&&key!==CACHE)await caches.delete(key);
 await self.clients.claim();
})());});
self.addEventListener('fetch',event=>{
 const request=event.request;
 if(request.method!=='GET')return;
 const url=new URL(request.url);
 if(url.origin!==self.location.origin)return;
 // Never cache account, guide documents, admin pages, API responses, or old public JSON.
 if(request.mode==='navigate'||request.destination==='document'||url.pathname.startsWith('/api/')||url.pathname.endsWith('.json'))return;
 if(!url.pathname.startsWith('/assets/'))return;
 if(!['image','style','script'].includes(request.destination))return;
 event.respondWith((async()=>{
  const cache=await caches.open(CACHE);
  try{
   const response=await fetch(request);
   if(response.ok&&response.type==='basic')await cache.put(request,response.clone());
   return response;
  }catch(error){const cached=await cache.match(request);if(cached)return cached;throw error;}
 })());
});