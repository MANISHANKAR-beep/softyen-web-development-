// Notification clicks return to the existing admin tab. No caching or push subscription.
self.addEventListener('notificationclick', event => {
  event.notification.close()
  event.waitUntil((async () => {
    const windows = await self.clients.matchAll({type: 'window', includeUncontrolled: true})
    const desk = windows.find(client => client.url === self.registration.scope)
    return desk ? desk.focus() : self.clients.openWindow(self.registration.scope)
  })())
})
