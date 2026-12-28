// Notification-only service worker. Never cache account or order pages.
const labelsByKind = {
  siteDown: ["The website failed two consecutive checks.","Le site a échoué à deux contrôles de suite.","Zwei Website-Prüfungen sind fehlgeschlagen.","El sitio falló dos comprobaciones seguidas."],
  siteUp: ["The website is responding again.","Le site répond de nouveau.","Die Website antwortet wieder.","El sitio vuelve a responder."],
  backendDown: ["The backend delivery check failed twice.","Le contrôle du serveur a échoué deux fois.","Die Serverprüfung ist zweimal fehlgeschlagen.","El servidor falló dos comprobaciones."],
  backendUp: ["The backend is responding again.","Le serveur répond de nouveau.","Der Server antwortet wieder.","El servidor vuelve a responder."],
  deliveryDown: ["Notifications are delayed or failing.","Envoi de notifications retardé ou en échec.","Meldungen sind verspätet oder fehlgeschlagen.","Hay retrasos o errores de entrega."],
  deliveryUp: ["The notification backlog has cleared.","La file de notifications est à jour.","Der Benachrichtigungsstau ist behoben.","Ya no hay notificaciones acumuladas."],
  checkoutDown: ["Checkout encountered a server error.","Erreur serveur lors du paiement.","Serverfehler an der Kasse.","Error del servidor al iniciar el pago."],
  checkoutUp: ["Checkout is processing requests again.","Le paiement fonctionne de nouveau.","Die Kasse verarbeitet wieder Anfragen.","El sistema de pago vuelve a funcionar."],
  webhookDown: ["A Stripe event could not be processed.","Échec de traitement d’un événement Stripe.","Ein Stripe-Ereignis konnte nicht verarbeitet werden.","No se pudo procesar un evento de Stripe."],
  webhookUp: ["Stripe event processing resumed.","Le traitement Stripe a repris.","Stripe-Ereignisse werden wieder verarbeitet.","Se reanudó el procesamiento de Stripe."],
  paymentFailed: ["Stripe reported a failed payment.","Stripe a signalé un paiement échoué.","Stripe meldet eine fehlgeschlagene Zahlung.","Stripe informó de un pago fallido."],
  boosterApplied: ["A booster application needs review.","Une candidature de booster est à examiner.","Eine Booster-Bewerbung wartet auf Prüfung.","Hay una solicitud de booster por revisar."],
  orderOverdue: ["An order passed its estimated completion time.","Une commande a dépassé son délai.","Ein Auftrag ist überfällig.","Un pedido superó el plazo estimado."],
  orderPaid: ["A new order has been paid.","Une nouvelle commande a été payée.","Ein neuer Auftrag wurde bezahlt.","Se pagó un nuevo pedido."],
  orderClaimed: ["A booster claimed an order.","Un booster a pris une commande.","Ein Booster hat einen Auftrag übernommen.","Un booster aceptó un pedido."],
  orderFinished: ["An order was completed.","Une commande a été terminée.","Ein Auftrag wurde abgeschlossen.","Se completó un pedido."],
  tipPaid: ["A new tip was received.","Un pourboire a été reçu.","Ein Trinkgeld ist eingegangen.","Se recibió una propina."],
  reviewPosted: ["A customer left a review.","Un client a laissé un avis.","Ein Kunde hat eine Bewertung abgegeben.","Un cliente dejó una reseña."],
  noticeTest: ["Your phone test notification has arrived.","Votre notification test est arrivée.","Deine Testnachricht ist angekommen.","Tu notificación de prueba ha llegado."],
  emailTest: ["ClutchVela email notification test.","Test de notification par e-mail ClutchVela.","ClutchVela-Test per E-Mail.","Prueba de correo de ClutchVela."],
  chatAlert: ["A chat needs review.","Un chat est à examiner.","Ein Chat muss geprüft werden.","Hay un chat por revisar."],
  refundAlert: ["A payment needs review.","Un paiement est à examiner.","Eine Zahlung muss geprüft werden.","Hay un pago por revisar."],
  disputeAlert: ["A payment needs review.","Un paiement est à examiner.","Eine Zahlung muss geprüft werden.","Hay un pago por revisar."],
  lossAlert: ["A payment needs review.","Un paiement est à examiner.","Eine Zahlung muss geprüft werden.","Hay un pago por revisar."],
  unmatchedAlert: ["A payment needs review.","Un paiement est à examiner.","Eine Zahlung muss geprüft werden.","Hay un pago por revisar."],
};

const adminPath = path => typeof path === "string" && (
  ["/admin","/admin#moderation","/admin#payments","/admin#tips","/admin#notifications","/admin#boosters"].includes(path) ||
  /^\/orders\/[0-9a-f-]{36}$/.test(path) ||
  /^\/orders\/[0-9a-f-]{36}#order-chat$/.test(path) ||
  /^\/admin\/support\?ticket=[0-9a-f-]{36}$/.test(path)
);

self.addEventListener("push", event => {
  const {id, path, kind} = event.data?.json() || {};
  if (!adminPath(path)) return;
  const copy = {
    en: ["New support message", "An order needs an admin reply"],
    fr: ["Nouveau message au service client", "Une commande attend la réponse d’un admin"],
    de: ["Neue Supportnachricht", "Eine Bestellung wartet auf eine Admin-Antwort"],
    es: ["Nuevo mensaje de soporte", "Un pedido necesita respuesta de un administrador"],
  };
  const labels = copy[self.navigator.language.slice(0, 2)] || copy.en;
  const message = Object.prototype.hasOwnProperty.call(labelsByKind,kind)
    ? labelsByKind[kind][Math.max(0,["en","fr","de","es"].indexOf(self.navigator.language.slice(0,2)))]
    : labels[path.startsWith("/orders/") ? 1 : 0];
  event.waitUntil(self.registration.showNotification("ClutchVela", {
    body: message,
    tag: id, data: {path}, icon: "/clutchvela.svg",
  }));
});

self.addEventListener("notificationclick", event => {
  event.notification.close();
  const path = event.notification.data?.path;
  const safe = typeof path === "string" && (adminPath(path) ||
    ["/dashboard#support-tickets", "/coaching-studio#coaching-calendar"].includes(path)) ? path : "/dashboard";
  event.waitUntil(self.clients.openWindow(new URL(safe, self.location.origin).href));
});
