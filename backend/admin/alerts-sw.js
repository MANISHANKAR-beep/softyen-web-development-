self.addEventListener('notificationclick', event => {
  event.notification.close()
  event.waitUntil((async () => {
    const windows = await self.clients.matchAll({type: 'window', includeUncontrolled: true})
    const desk = windows.find(client => /^\/admin\/?$/.test(new URL(client.url).pathname))
    return desk ? desk.focus() : self.clients.openWindow('/admin')
  })())
})

self.addEventListener('push',event=>{
 const id=event.data?.json()?.id
 const test=id==='test'
 event.waitUntil(self.registration.showNotification(test?'Softyen · Test notification':'Softyen · New pickup order',{
  body:test?'Order alerts are enabled on this device.':'Open the order desk for details.',
  icon:'/logo.jpg',tag:'softyen-'+id
 }))
})
