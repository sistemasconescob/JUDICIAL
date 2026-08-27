// Service worker minimo para recibir Web Push - RFP 2.5 (alertas push).
// No cachea nada; su unico trabajo es mostrar la notificacion del sistema
// operativo cuando llega un push desde el worker de la plataforma.

self.addEventListener("push", (event) => {
  let payload = { title: "Plataforma de Gestión Judicial", body: "Tienes una nueva alerta." };
  try {
    if (event.data) payload = event.data.json();
  } catch {
    // payload no era JSON, se usa el mensaje por defecto
  }

  event.waitUntil(
    self.registration.showNotification(payload.title ?? "Plataforma de Gestión Judicial", {
      body: payload.body ?? "Tienes una nueva alerta.",
    }),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  event.waitUntil(self.clients.openWindow("/alertas"));
});
