import { ImapFlow, type FetchMessageObject } from "imapflow";
import { simpleParser } from "mailparser";
import { randomUUID } from "node:crypto";
import {
  prisma,
  clientPrefix,
  ensureFolder,
  extraerRadicadoDeTexto,
  parseRadicado,
  processPrefix,
  PROCESS_DOCUMENT_FOLDERS,
} from "@judicial/shared";
import { env, tieneCredencialesIMAP } from "../env.js";

// Modulo de Ingesta de Solicitudes via Correo - RFP 2.1.
// Escucha el buzon configurado (ej. luzmirellaecheverri@gmail.com) y por
// cada correo nuevo abre/actualiza la carpeta digital del cliente.

let client: ImapFlow | null = null;
let pollTimer: NodeJS.Timeout | null = null;

// Si el cliente ya escribe su radicado en el asunto o el cuerpo del correo
// (caso muy comun: "adjunto mi caso, radicado 1100131..."), se abre el
// proceso automaticamente en la Matriz Digital, sin pasar por el formulario
// manual. Si el radicado no aparece, el proceso se sigue creando a mano
// despues desde la Matriz Digital.
export async function autoCrearProcesoSiHayRadicado(clienteId: string, textoCorreo: string): Promise<void> {
  const radicado = extraerRadicadoDeTexto(textoCorreo);
  if (!radicado) return;

  const yaExiste = await prisma.process.findUnique({ where: { radicado } });
  if (yaExiste) {
    console.log(`[ingesta] Radicado ${radicado} detectado en el correo, pero ya existe como proceso ${yaExiste.id}; no se duplica.`);
    return;
  }

  const info = parseRadicado(radicado);
  const processId = randomUUID();
  const s3Prefix = processPrefix(clienteId, processId);

  await prisma.process.create({
    data: { id: processId, radicado, clientId: clienteId, ciudad: info?.ciudad, s3Prefix },
  });
  await Promise.all(PROCESS_DOCUMENT_FOLDERS.map((carpeta) => ensureFolder(`${s3Prefix}/${carpeta}`)));

  console.log(`[ingesta] Radicado ${radicado} detectado en el correo -> proceso ${processId} creado automaticamente.`);
}

async function procesarMensaje(message: FetchMessageObject): Promise<void> {
  if (!message.source) return;
  const parsed = await simpleParser(message.source);
  const messageId = parsed.messageId ?? `${message.uid}-${Date.now()}`;

  const yaExiste = await prisma.emailIntake.findUnique({ where: { messageId } });
  if (yaExiste) return;

  const fromAddress = parsed.from?.value[0]?.address ?? "desconocido@sin-remitente";
  const fromName = parsed.from?.value[0]?.name ?? fromAddress;

  let clientRecord = await prisma.client.findFirst({ where: { email: fromAddress } });
  if (!clientRecord) {
    const id = randomUUID();
    const s3Prefix = clientPrefix(id);
    clientRecord = await prisma.client.create({
      data: { id, fullName: fromName, email: fromAddress, s3Prefix },
    });
    await ensureFolder(s3Prefix);
  }

  await prisma.emailIntake.create({
    data: {
      clientId: clientRecord.id,
      fromAddress,
      subject: parsed.subject,
      messageId,
      raw: { headers: Object.fromEntries(parsed.headerLines.map((h) => [h.key, h.line])) },
    },
  });

  await autoCrearProcesoSiHayRadicado(clientRecord.id, `${parsed.subject ?? ""}\n${parsed.text ?? ""}`);

  console.log(`[ingesta] Correo de ${fromAddress} procesado -> cliente ${clientRecord.id}`);
}

async function poll(): Promise<void> {
  if (!client) return;
  const lock = await client.getMailboxLock(env.imap.mailbox);
  try {
    const unseen = await client.search({ seen: false });
    if (!unseen || unseen.length === 0) return;
    for await (const message of client.fetch(unseen, { source: true, uid: true })) {
      await procesarMensaje(message);
      await client.messageFlagsAdd(message.uid, ["\\Seen"], { uid: true });
    }
  } finally {
    lock.release();
  }
}

export async function startImapListener(): Promise<void> {
  if (!tieneCredencialesIMAP()) {
    console.warn("[ingesta] IMAP_HOST/IMAP_USER/IMAP_PASSWORD no configurados: la ingesta automatica de correo esta desactivada.");
    return;
  }

  client = new ImapFlow({
    host: env.imap.host,
    port: env.imap.port,
    secure: true,
    auth: { user: env.imap.user, pass: env.imap.password },
    logger: false,
  });

  await client.connect();
  console.log(`[ingesta] Conectado a ${env.imap.host} como ${env.imap.user}. Sondeando cada ${env.imap.pollIntervalMs}ms.`);

  await poll();
  pollTimer = setInterval(() => {
    poll().catch((err) => console.error("[ingesta] Error en sondeo IMAP:", err));
  }, env.imap.pollIntervalMs);
}

export async function stopImapListener(): Promise<void> {
  if (pollTimer) clearInterval(pollTimer);
  if (client) await client.logout().catch(() => undefined);
}
