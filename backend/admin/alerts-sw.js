self.addEventListener('notificationclick', event => {
  event.notification.close()
  event.waitUntil((async () => {
    const windows = await self.clients.matchAll({type: 'window', includeUncontrolled: true})
    const desk = windows.find(client => /^\/admin\/?$/.test(new URL(client.url).pathname))
    return desk ? desk.focus() : self.clients.openWindow('/admin')
  })())
})

// Replace older polling-only workers even if the dashboard is still open.
self.addEventListener('install',event=>event.waitUntil(self.skipWaiting()))
self.addEventListener('activate',event=>event.waitUntil(self.clients.claim()))
self.addEventListener('push',event=>{
 event.waitUntil((async()=>{
  let id
  try { id=event.data?.json()?.id } catch {}
  const test=id==='test'
  const title=test?'Softyen · Test notification':'Softyen · New pickup order'
  const body=test?'This device received a Web Push test.':'Open the order desk for details.'
  try {
   await self.registration.showNotification(title,{
    body,icon:'/admin/icon.png',tag:'softyen-'+(id||Date.now()),renotify:test,silent:false
   })
  } catch {
   await self.registration.showNotification(title,{body})
  }
  // Keep only a device-local timestamp. Never store order data here.
  if(test)try{
   const cache=await caches.open('softyen-push-check')
   await cache.put('/admin/last-test',new Response(String(Date.now())))
  }catch{}
 })())
})
