import sgMail from "@sendgrid/mail";
import { env, tieneCredencialesSendgrid } from "../../env.js";

let inicializado = false;

function init(): void {
  if (inicializado) return;
  sgMail.setApiKey(env.sendgrid.apiKey);
  inicializado = true;
}

export async function enviarAlertaEmail(destinatario: string, asunto: string, mensaje: string): Promise<void> {
  if (!tieneCredencialesSendgrid()) {
    throw new Error("SENDGRID_API_KEY no configurado: no se puede enviar la alerta por email.");
  }
  if (!destinatario) {
    throw new Error("ALERT_EMAIL_TO no configurado: no hay destinatario para la alerta por email.");
  }
  init();
  await sgMail.send({
    to: destinatario,
    from: env.sendgrid.fromEmail,
    subject: asunto,
    text: mensaje,
  });
}
