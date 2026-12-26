// The admin worker only handles Web Push. It never caches order or login data.
self.addEventListener('install', event => event.waitUntil(self.skipWaiting()))
self.addEventListener('activate', event => event.waitUntil((async () => {
  await self.clients.claim()
  await caches.delete('softyen-push-check').catch(() => false)
})()))

async function desks() {
  const windows = await self.clients.matchAll({type:'window', includeUncontrolled:true})
  return windows.filter(client => /^\/admin\/?$/.test(new URL(client.url).pathname))
}

self.addEventListener('push', event => {
  event.waitUntil((async () => {
    let payload
    try { payload = event.data?.json() } catch {}
    const check = payload?.id === 'test'
    if(/^summary-\d{4}-\d{2}-\d{2}$/.test(payload?.id)){
      const day=payload.id.slice(8)
      await self.registration.showNotification('Softyen · Daily sales report',{
        body:'Your report for '+day+' is ready. Tap to review collections.',
        tag:payload.id,icon:'/admin/icon.png',data:{day}
      })
      return
    }
    const title = check ? 'Softyen · Order alerts enabled' : 'Softyen · New pickup order'
    const body = check ? 'This device can receive new order notifications.' : 'Tap to view orders.'
    const tag = check ? 'softyen-confirmation' : 'softyen-' + (payload?.id || crypto.randomUUID())
    try {
      await self.registration.showNotification(title, {
        body, tag, icon:'/admin/icon.png', renotify:check, requireInteraction:!check, data:{check}
      })
    } catch {
      await self.registration.showNotification(title, {body, tag, data:{check}})
    }
    for (const client of await desks()) {
      client.postMessage(check ? {type:'push-confirmed', checkId:payload.checkId} : {type:'orders-changed'})
    }
  })())
})

self.addEventListener('notificationclick', event => {
  event.notification.close()
  event.waitUntil((async () => {
    const day=event.notification.data?.day
    if(day)return self.clients.openWindow('/admin/#report-'+day)
    const orders = !event.notification.data?.check
    const [desk] = await desks()
    if (desk) {
      try {
        await desk.focus()
        if (orders) desk.postMessage({type:'open-orders'})
        return
      } catch { /* Tab closed during focus. */ }
    }
    return self.clients.openWindow(orders ? '/admin/#orders' : '/admin/')
  })())
})
