self.addEventListener("install",event=>event.waitUntil(self.skipWaiting()));
self.addEventListener("activate",event=>event.waitUntil(self.clients.claim()));
self.addEventListener("push",event=>{
 const payload=event.data?.json()||{};
 event.waitUntil(self.registration.showNotification("Wordside",{
  body:payload.body||"Your classroom has an update.",tag:"wordside-"+payload.id,
  icon:new URL("assets/wordside.svg",self.registration.scope).href
 }));
});
self.addEventListener("notificationclick",event=>{
 event.notification.close();
 event.waitUntil(self.clients.openWindow(self.registration.scope));
});
