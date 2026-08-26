import webpush from "web-push";
import { prisma } from "@judicial/shared";
import { env } from "../../env.js";

let inicializado = false;

function init(): void {
  if (inicializado) return;
  webpush.setVapidDetails(env.webPush.subject, env.webPush.publicKey, env.webPush.privateKey);
  inicializado = true;
}

export async function enviarAlertaPush(titulo: string, mensaje: string): Promise<void> {
  if (!env.webPush.publicKey || !env.webPush.privateKey) {
    throw new Error("VAPID_PUBLIC_KEY/VAPID_PRIVATE_KEY no configurados: no se puede enviar la alerta push.");
  }
  init();

  const subscripciones = await prisma.pushSubscription.findMany();
  if (subscripciones.length === 0) {
    throw new Error("No hay subscripciones push registradas (ningun usuario ha activado notificaciones en el navegador).");
  }

  const payload = JSON.stringify({ title: titulo, body: mensaje });

  await Promise.all(
    subscripciones.map(async (sub) => {
      try {
        await webpush.sendNotification(
          { endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } },
          payload,
        );
      } catch (err) {
        console.error(`[alertas] Fallo enviando push a ${sub.endpoint}:`, err);
      }
    }),
  );
}
