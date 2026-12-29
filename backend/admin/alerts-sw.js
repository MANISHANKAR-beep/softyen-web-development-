// The admin worker only handles Web Push. It never caches order or login data.
self.addEventListener('install', event => event.waitUntil(self.skipWaiting()))
self.addEventListener('activate', event => event.waitUntil((async () => {
  await self.clients.claim()
  await caches.delete('softyen-push-check').catch(() => false)
})()))

async function desks() {
  const windows = await self.clients.matchAll({type:'window', includeUncontrolled:true})
  return windows.filter(client => /^\/admin(?:\/bell\.html|\/)?$/.test(new URL(client.url).pathname))
}

self.addEventListener('push', event => {
  event.waitUntil((async () => {
    let payload
    try { payload = event.data?.json() } catch {}
    const check = payload?.id === 'test'
    if(/^summary-\d{4}-\d{2}-\d{2}$/.test(payload?.id)){
      const day=payload.id.slice(8)
      const close=new Date(day)
      const weekly=close.getUTCDay()===0
      const monthly=new Date(+close+86400000).getUTCDate()===1
      const period=monthly?'monthly':weekly?'weekly':'daily'
      const label=weekly&&monthly?'Weekly and monthly':monthly?'Monthly':weekly?'Weekly':'Daily'
      await self.registration.showNotification('Softyen · '+label+' sales report'+(weekly&&monthly?'s':''),{
        body:period==='daily'?'Your report for '+day+' is ready. Tap to review collections.':'Reports through '+day+' are ready. Tap to review.',
        tag:payload.id,icon:'/admin/icon.png',data:{day,period}
      })
      return
    }
    const title = check ? 'Softyen · Order alerts enabled' : 'Softyen · New pickup order'
    const body = check ? 'This device can receive new order notifications.' : 'Tap to view orders.'
    const tag = check ? 'softyen-confirmation' : 'softyen-' + (payload?.id || crypto.randomUUID())
    try {
      await self.registration.showNotification(title, {
        body, tag, silent:false, icon:'/admin/icon.png', renotify:true, requireInteraction:!check, data:{check}
      })
    } catch {
      await self.registration.showNotification(title, {body, tag, data:{check}})
    }
    for (const client of await desks()) {
      client.postMessage(check ? {type:'push-confirmed', checkId:payload.checkId} : {type:'orders-changed',id:payload?.id || tag})
    }
  })())
})

self.addEventListener('notificationclick', event => {
  event.notification.close()
  event.waitUntil((async () => {
    const day=event.notification.data?.day
    if(day)return self.clients.openWindow('/admin/#report-'+day+(['weekly','monthly'].includes(event.notification.data.period)?'-'+event.notification.data.period:''))
    const orders = !event.notification.data?.check
    const desk = (await desks()).find(client => !client.url.includes('/bell.html'))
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
