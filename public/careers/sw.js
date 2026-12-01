/* ExlAthena Careers service worker — scope /careers/ */
self.addEventListener("install", (event) => {
  event.waitUntil(self.skipWaiting());
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener("push", (event) => {
  let payload = {
    title: "ExlAthena Careers",
    body: "You have a careers update.",
    tag: "exlc-generic",
    data: { url: "/careers" },
  };
  try {
    if (event.data) {
      const parsed = event.data.json();
      payload = {
        ...payload,
        ...parsed,
        data: { ...payload.data, ...(parsed.data || {}) },
      };
    }
  } catch {
    try {
      if (event.data) {
        payload.body = event.data.text();
      }
    } catch {
      /* keep defaults */
    }
  }

  event.waitUntil(
    self.registration.showNotification(payload.title, {
      body: payload.body,
      data: payload.data || { url: "/careers" },
      tag: payload.tag || "exlc-generic",
      renotify: Boolean(payload.renotify),
      badge: "/brand/apple-touch-icon.png",
      icon: "/brand/apple-touch-icon.png",
    }),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url =
    (event.notification.data && event.notification.data.url) || "/careers";
  event.waitUntil(
    self.clients
      .matchAll({ type: "window", includeUncontrolled: true })
      .then((clientList) => {
        for (const client of clientList) {
          if ("focus" in client) {
            if ("navigate" in client) {
              return client.navigate(url).then((c) => c && c.focus());
            }
            return client.focus();
          }
        }
        if (self.clients.openWindow) return self.clients.openWindow(url);
      }),
  );
});

self.addEventListener("pushsubscriptionchange", (event) => {
  event.waitUntil(
    (async () => {
      const registration = self.registration;
      let newSub = null;
      try {
        const opts = { userVisibleOnly: true };
        const oldKey =
          event.oldSubscription &&
          event.oldSubscription.options &&
          event.oldSubscription.options.applicationServerKey;
        if (oldKey) opts.applicationServerKey = oldKey;
        newSub = await registration.pushManager.subscribe(opts);
      } catch {
        return;
      }
      const topics = [];
      try {
        const raw = await caches.open("exlc-push-meta").then((c) => c.match("/topics")).then((r) => (r ? r.json() : null));
        if (Array.isArray(raw)) topics.push(...raw);
      } catch {
        /* ignore */
      }
      await Promise.all(
        topics.map((topic) =>
          fetch("/api/push/subscribe", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ topic, subscription: newSub }),
          }).catch(() => undefined),
        ),
      );
    })(),
  );
});
