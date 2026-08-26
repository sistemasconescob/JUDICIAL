import { ImapFlow, type FetchMessageObject } from "imapflow";
import { simpleParser } from "mailparser";
import { randomUUID } from "node:crypto";
import { prisma, clientPrefix, ensureFolder } from "@judicial/shared";
import { env, tieneCredencialesIMAP } from "../env.js";

// Modulo de Ingesta de Solicitudes via Correo - RFP 2.1.
// Escucha el buzon configurado (ej. luzmirellaecheverri@gmail.com) y por
// cada correo nuevo abre/actualiza la carpeta digital del cliente.

let client: ImapFlow | null = null;
let pollTimer: NodeJS.Timeout | null = null;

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
