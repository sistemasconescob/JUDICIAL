import { ImapFlow } from "imapflow";
import MailComposer from "nodemailer/lib/mail-composer/index.js";
import { env, tieneCredencialesIMAP } from "../env.js";

interface BorradorImpulso {
  to: string;
  subject: string;
  text: string;
  attachmentFileName: string;
  attachmentContent: Buffer;
}

function construirMensajeMime(borrador: BorradorImpulso): Promise<Buffer> {
  const composer = new MailComposer({
    from: env.imap.user,
    to: borrador.to,
    subject: borrador.subject,
    text: borrador.text,
    attachments: [{ filename: borrador.attachmentFileName, content: borrador.attachmentContent }],
  });

  return new Promise((resolve, reject) => {
    composer.compile().build((err: Error | null, message: Buffer) => {
      if (err) reject(err);
      else resolve(message);
    });
  });
}

// Genera el borrador de correo dirigido al despacho judicial - RFP 2.4.
// Se guarda como borrador (carpeta "Drafts" via IMAP APPEND) para que el
// abogado lo revise y envie manualmente, en vez de enviarlo automaticamente.
export async function crearBorradorCorreoImpulso(borrador: BorradorImpulso): Promise<{ creado: boolean; motivo?: string }> {
  if (!tieneCredencialesIMAP()) {
    return { creado: false, motivo: "IMAP_HOST/IMAP_USER/IMAP_PASSWORD no configurados: no se pudo crear el borrador." };
  }
  if (!borrador.to) {
    return { creado: false, motivo: "El despacho no tiene correo institucional registrado en la Matriz Digital." };
  }

  const mensaje = await construirMensajeMime(borrador);

  const client = new ImapFlow({
    host: env.imap.host,
    port: env.imap.port,
    secure: true,
    auth: { user: env.imap.user, pass: env.imap.password },
    logger: false,
  });

  await client.connect();
  try {
    await client.append("Drafts", mensaje, ["\\Draft"]);
    return { creado: true };
  } finally {
    await client.logout().catch(() => undefined);
  }
}
