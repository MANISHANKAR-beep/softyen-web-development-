// Notification clicks return to the existing admin tab. No caching or push subscription.
self.addEventListener('notificationclick', event => {
  event.notification.close()
  event.waitUntil((async () => {
    const windows = await self.clients.matchAll({type: 'window', includeUncontrolled: true})
    const desk = windows.find(client => /^\/admin\/?$/.test(new URL(client.url).pathname))
    return desk ? desk.focus() : self.clients.openWindow('/admin')
  })())
})
