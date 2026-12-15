// Service worker-ul lui Fulger: primește notificările când aplicația e închisă.
// Mesajul ajunge și în conversație: îl păstrăm aici până deschizi aplicația.
const INBOX = "fulger-inbox";

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));

self.addEventListener("push", (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch {
    data = { body: event.data ? event.data.text() : "" };
  }
  // „content” = mesajul întreg din chat (Chogni); „body” = rândul scurt din notificare.
  const msg = { content: String(data.content || data.body || ""), at: Number(data.at) || Date.now(), conv: data.conv === "a2" ? "a2" : "main" };
  event.waitUntil(
    (async () => {
      if (msg.content) {
        const cache = await caches.open(INBOX);
        await cache.put(`/inbox/${msg.at}`, new Response(JSON.stringify(msg), { headers: { "content-type": "application/json" } }));
      }
      const open = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
      open.forEach((c) => c.postMessage({ type: "fulger-inbox" }));
      await self.registration.showNotification(data.title || "Fulger", {
        body: String(data.body || msg.content),
        icon: "/fulger-192.png",
        badge: "/fulger-192.png",
        tag: "fulger",
        renotify: true,
        data: { url: "/fulger" },
      });
    })(),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  event.waitUntil(
    (async () => {
      const open = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
      const app = open[0];
      if (app) return app.focus();
      return self.clients.openWindow("/fulger");
    })(),
  );
});
