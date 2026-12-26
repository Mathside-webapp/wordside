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

// An offline navigation never serves cached learner records or credentials.
self.addEventListener("fetch",event=>{
 if(event.request.mode!=="navigate"||!event.request.url.startsWith(self.registration.scope))return;
 event.respondWith(fetch(event.request).catch(()=>new Response(`<!doctype html><html lang="en">
 <meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
 <title>Wordside · Offline</title><style>body{display:grid;place-items:center;min-height:95vh;background:#20112f;color:#fff9ed;font:17px/1.65 system-ui}main{max-width:28rem;padding:2rem}h1{font:2.5rem Georgia;color:#ffe2a9}button{background:#e5d6ff;color:#26163d;padding:14px 24px;font:inherit;border:none;border-radius:16px}</style>
 <main><h1>☾ Wordside</h1><h2>You’re offline</h2><p>Reconnect to reopen your classroom. Drafts saved here will be available on this device. Check your submission status before sending again.</p><button onclick="location.reload()">Try again</button></main>
 <script>addEventListener("online",()=>location.reload())</script></html>`,{headers:{"Content-Type":"text/html;charset=utf-8","Cache-Control":"no-store"}})));
});
