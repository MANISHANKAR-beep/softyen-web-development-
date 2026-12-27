self.addEventListener('push',event=>{
 const {id,checkId}=event.data.json()
 if(id!=='shop-news'||typeof checkId!=='string')return
 event.waitUntil(self.registration.showNotification('Softyen · Sowcarpet',{body:checkId,icon:'icon.png',tag:'shop-news'}))
})
self.addEventListener('notificationclick',event=>{
 event.notification.close()
 event.waitUntil(self.clients.openWindow(new URL('../menu.html',self.location.href).href))
})
