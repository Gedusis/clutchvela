// No caching or background subscription: alerts are delivered by the open app.
self.addEventListener("notificationclick", event => {
  event.notification.close();
  const path = event.notification.data?.path;
  const safe = typeof path === "string" && (/^\/orders\/[0-9a-f-]{36}$/.test(path) || ["/admin#moderation", "/dashboard#support-tickets", "/coaching-studio#coaching-calendar"].includes(path)) ? path : "/dashboard";
  event.waitUntil(clients.openWindow(new URL(safe, self.location.origin).href));
});
