const cache='camper-level-5'
self.oninstall=e=>e.waitUntil(caches.open(cache).then(c=>c.addAll(['./','index.html','level.js?v=4','app.webmanifest'])))
self.onfetch=e=>{
 if(e.request.url.startsWith(self.registration.scope)&&e.request.method==='GET')
 e.respondWith(fetch(e.request).catch(async()=> (await caches.open(cache)).match(e.request,{ignoreSearch:true})))
}
