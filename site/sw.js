'use strict';
const CACHE='nova-shell-v2';
const SHELL=['./','./index.html','./work-manager.html','./avatar3d.js','./manifest.webmanifest','./nova-icon.svg'];
const SHELL_URLS=new Set(SHELL.map(path=>new URL(path,self.location.href).href));

self.addEventListener('install',event=>{
  event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(SHELL)).then(()=>self.skipWaiting()));
});

self.addEventListener('activate',event=>{
  event.waitUntil(
    caches.keys()
      .then(keys=>Promise.all(keys.filter(key=>key.startsWith('nova-shell-')&&key!==CACHE).map(key=>caches.delete(key))))
      .then(()=>self.clients.claim())
  );
});

self.addEventListener('fetch',event=>{
  const request=event.request;
  if(request.method!=='GET')return;
  const url=new URL(request.url);
  if(url.origin!==self.location.origin)return;

  if(request.mode==='navigate'){
    const isShellPage=SHELL_URLS.has(url.href);
    event.respondWith((async()=>{
      try{
        const response=await fetch(request);
        if(response&&response.ok&&isShellPage){
          const cache=await caches.open(CACHE);
          await cache.put(request,response.clone());
        }
        return response;
      }catch{
        return (isShellPage?await caches.match(request):null)||await caches.match('./index.html');
      }
    })());
    return;
  }

  if(!SHELL_URLS.has(url.href))return;
  event.respondWith((async()=>{
    const cached=await caches.match(request);
    if(cached)return cached;
    const response=await fetch(request);
    if(response&&response.ok){
      const cache=await caches.open(CACHE);
      await cache.put(request,response.clone());
    }
    return response;
  })());
});
