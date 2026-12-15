// Service worker-ul lui Fulger: primește notificările când aplicația e închisă.
// Mesajul ajunge și în conversație: îl păstrăm aici până deschizi aplicația.
const INBOX = "fulger-inbox";

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));

const APEL = "fulger-apel";

self.addEventListener("push", (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch {
    data = { body: event.data ? event.data.text() : "" };
  }
  // Fulger te sună: ecran de apel (nu mesaj în chat; mesajul lui vine separat de pe server)
  if (data.apel) {
    const apel = { motiv: String(data.apel), conv: data.conv === "a2" ? "a2" : "main", at: Number(data.at) || Date.now() };
    const url = `/chat?apel=${encodeURIComponent(apel.motiv)}&conv=${apel.conv}&at=${apel.at}`;
    event.waitUntil(
      (async () => {
        const cache = await caches.open(APEL);
        await cache.put(`/apel/${apel.at}`, new Response(JSON.stringify(apel), { headers: { "content-type": "application/json" } }));
        const open = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
        open.forEach((c) => c.postMessage({ type: "fulger-apel", ...apel }));
        await self.registration.showNotification("Fulger te sună", {
          body: apel.motiv,
          icon: "/fulger-192.png",
          badge: "/fulger-192.png",
          tag: "fulger-apel",
          renotify: true,
          requireInteraction: true,
          vibrate: [800, 600, 800, 600, 800, 600, 800],
          actions: [
            { action: "raspunde", title: "Răspunde" },
            { action: "respinge", title: "Respinge" },
          ],
          data: { url, apel },
        });
      })(),
    );
    return;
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
  const d = event.notification.data || {};
  event.waitUntil(
    (async () => {
      if (d.apel && event.action === "respinge") {
        // respins: rămâne în chat „Te-am sunat”, când deschizi aplicația
        const cache = await caches.open(APEL);
        await cache.put(`/apel/${d.apel.at}`, new Response(JSON.stringify({ ...d.apel, respins: true }), { headers: { "content-type": "application/json" } }));
        return;
      }
      const open = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
      const app = open[0];
      if (d.apel) {
        if (app) {
          app.postMessage({ type: "fulger-apel", ...d.apel, raspunde: event.action === "raspunde" });
          return app.focus();
        }
        return self.clients.openWindow(d.url + (event.action === "raspunde" ? "&raspunde=1" : ""));
      }
      if (app) return app.focus();
      return self.clients.openWindow("/fulger");
    })(),
  );
});
