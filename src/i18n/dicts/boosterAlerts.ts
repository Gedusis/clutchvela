import type { LangMap } from "./types";

export const boosterAlerts: LangMap = {
  en: {
    boosterAlerts: {
      title: "Booster alerts", web: "Website popups and inbox", offers: "New orders", messages: "Customer messages",
      deadlines: "Deadline reminders", quiet: "Do not disturb", paused: "All booster alerts are paused until you turn this off.",
      rules: "Offers match your profile games and approved regions. Reminders arrive within 30 minutes of the estimated finish.",
      discord: "Discord direct messages", connect: "Connect Discord", disconnect: "Disconnect Discord",
      consent: "Connect to receive private alerts from the ClutchVela bot. Allow direct messages in our server.",
      setup: "Discord alerts are awaiting bot setup.", failed: "Couldn’t connect Discord. Try again or check whether this Discord account is already linked.",
      gone: "This offer is no longer available. Check the current queue.", view: "View", latest: "Recent alerts",
    },
    finish: {
      boostAvailable: "New {game} order · {region} · {number}", boostTaken: "Order {number} was claimed",
      boostUnavailable: "Order {number} is no longer available", boostMessage: "New customer message on {number}",
      boostDeadline: "Order {number} is due within 30 minutes",
    },
  },
  fr: {
    boosterAlerts: {
      title: "Alertes booster", web: "Pop-ups et boîte de réception du site", offers: "Nouvelles commandes", messages: "Messages des clients",
      deadlines: "Rappels d’échéance", quiet: "Ne pas déranger", paused: "Les alertes booster sont suspendues jusqu’à la désactivation de ce mode.",
      rules: "Les offres correspondent à vos jeux et régions approuvées. Les rappels arrivent dans les 30 minutes précédant la fin estimée.",
      discord: "Messages privés Discord", connect: "Connecter Discord", disconnect: "Déconnecter Discord",
      consent: "Connectez Discord pour recevoir des alertes privées du bot ClutchVela. Autorisez les messages privés sur notre serveur.",
      setup: "Le bot Discord est en attente de configuration.", failed: "Connexion à Discord impossible. Réessayez ou vérifiez si ce compte est déjà lié.",
      gone: "Cette offre n’est plus disponible. Consultez la liste actuelle.", view: "Voir", latest: "Alertes récentes",
    },
    finish: {
      boostAvailable: "Nouvelle commande {game} · {region} · {number}", boostTaken: "La commande {number} a été prise",
      boostUnavailable: "La commande {number} n’est plus disponible", boostMessage: "Nouveau message du client pour {number}",
      boostDeadline: "La commande {number} arrive à échéance dans les 30 prochaines minutes",
    },
  },
  de: {
    boosterAlerts: {
      title: "Booster-Benachrichtigungen", web: "Pop-ups und Posteingang auf der Website", offers: "Neue Aufträge", messages: "Kundennachrichten",
      deadlines: "Erinnerungen an Fristen", quiet: "Nicht stören", paused: "Alle Booster-Benachrichtigungen sind pausiert, bis du diesen Modus ausschaltest.",
      rules: "Angebote passen zu deinen Spielen und freigegebenen Regionen. Erinnerungen kommen in den letzten 30 Minuten vor dem geplanten Abschluss.",
      discord: "Discord-Direktnachrichten", connect: "Discord verbinden", disconnect: "Discord trennen",
      consent: "Verbinde Discord für private Nachrichten vom ClutchVela-Bot. Erlaube Direktnachrichten auf unserem Server.",
      setup: "Der Discord-Bot ist noch nicht eingerichtet.", failed: "Discord konnte nicht verbunden werden. Versuche es erneut oder prüfe, ob das Konto schon verknüpft ist.",
      gone: "Dieses Angebot ist nicht mehr verfügbar. Prüfe die aktuellen Aufträge.", view: "Ansehen", latest: "Letzte Meldungen",
    },
    finish: {
      boostAvailable: "Neuer Auftrag für {game} · {region} · {number}", boostTaken: "Auftrag {number} wurde übernommen",
      boostUnavailable: "Auftrag {number} ist nicht mehr verfügbar", boostMessage: "Neue Kundennachricht zu {number}",
      boostDeadline: "Auftrag {number} ist in spätestens 30 Minuten fällig",
    },
  },
  es: {
    boosterAlerts: {
      title: "Alertas de booster", web: "Avisos y bandeja de entrada en la web", offers: "Nuevos pedidos", messages: "Mensajes de clientes",
      deadlines: "Recordatorios de plazos", quiet: "No molestar", paused: "Las alertas de booster están en pausa hasta que desactives este modo.",
      rules: "Las ofertas coinciden con tus juegos y regiones aprobadas. Los recordatorios llegan en los 30 minutos previos a la hora de finalización prevista.",
      discord: "Mensajes directos de Discord", connect: "Conectar Discord", disconnect: "Desconectar Discord",
      consent: "Conecta Discord para recibir alertas privadas del bot de ClutchVela. Permite los mensajes directos en nuestro servidor.",
      setup: "Falta configurar el bot de Discord.", failed: "No se pudo conectar Discord. Inténtalo de nuevo o comprueba si la cuenta ya está vinculada.",
      gone: "Esta oferta ya no está disponible. Consulta la lista actual.", view: "Ver", latest: "Alertas recientes",
    },
    finish: {
      boostAvailable: "Nuevo pedido de {game} · {region} · {number}", boostTaken: "Se ha aceptado el pedido {number}",
      boostUnavailable: "El pedido {number} ya no está disponible", boostMessage: "Nuevo mensaje del cliente en {number}",
      boostDeadline: "El pedido {number} vence en los próximos 30 minutos",
    },
  },
};
