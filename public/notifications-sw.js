// Notification-only service worker. Never cache account or order pages.
const adminPath = path => typeof path === "string" && (
  /^\/orders\/[0-9a-f-]{36}#order-chat$/.test(path) ||
  /^\/admin\/support\?ticket=[0-9a-f-]{36}$/.test(path)
);

self.addEventListener("push", event => {
  const {id, path} = event.data?.json() || {};
  if (!adminPath(path)) return;
  const copy = {
    en: ["New support message", "An order needs an admin reply"],
    fr: ["Nouveau message au service client", "Une commande attend la réponse d’un admin"],
    de: ["Neue Supportnachricht", "Eine Bestellung wartet auf eine Admin-Antwort"],
    es: ["Nuevo mensaje de soporte", "Un pedido necesita respuesta de un administrador"],
  };
  const labels = copy[self.navigator.language.slice(0, 2)] || copy.en;
  event.waitUntil(self.registration.showNotification("ClutchVela", {
    body: labels[path.startsWith("/orders/") ? 1 : 0],
    tag: id, data: {path}, icon: "/clutchvela.svg",
  }));
});

self.addEventListener("notificationclick", event => {
  event.notification.close();
  const path = event.notification.data?.path;
  const safe = typeof path === "string" && (adminPath(path) || /^\/orders\/[0-9a-f-]{36}$/.test(path) ||
    ["/admin#moderation", "/dashboard#support-tickets", "/coaching-studio#coaching-calendar"].includes(path)) ? path : "/dashboard";
  event.waitUntil(self.clients.openWindow(new URL(safe, self.location.origin).href));
});
