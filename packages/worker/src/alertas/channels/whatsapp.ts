import twilio from "twilio";
import { env, tieneCredencialesTwilio } from "../../env.js";

let client: ReturnType<typeof twilio> | null = null;

function getClient() {
  if (!client) client = twilio(env.twilio.accountSid, env.twilio.authToken);
  return client;
}

export async function enviarAlertaWhatsapp(mensaje: string, destinatario = env.twilio.alertWhatsappTo): Promise<void> {
  if (!tieneCredencialesTwilio()) {
    throw new Error("TWILIO_ACCOUNT_SID/TWILIO_AUTH_TOKEN no configurados: no se puede enviar la alerta por WhatsApp.");
  }
  if (!destinatario) {
    throw new Error("ALERT_WHATSAPP_TO no configurado: no hay destinatario para la alerta de WhatsApp.");
  }
  await getClient().messages.create({
    from: env.twilio.whatsappFrom,
    to: destinatario,
    body: mensaje,
  });
}
