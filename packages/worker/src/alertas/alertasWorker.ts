import { Worker, type Job } from "bullmq";
import { prisma, QUEUE_NAMES, detectarAlertasEnTexto, clasificarEtapaProcesal } from "@judicial/shared";
import { connection } from "../lib/redis.js";
import { env } from "../env.js";
import { enviarAlertaEmail } from "./channels/email.js";
import { enviarAlertaWhatsapp } from "./channels/whatsapp.js";
import { enviarAlertaPush } from "./channels/push.js";

type AlertasJobData = { eventId: string } | Record<string, never>;

const CANALES: Array<{ canal: "EMAIL" | "WHATSAPP" | "PUSH"; enviar: (mensaje: string, asunto: string) => Promise<void> }> = [
  { canal: "EMAIL", enviar: (mensaje, asunto) => enviarAlertaEmail(env.sendgrid.alertToEmail, asunto, mensaje) },
  { canal: "WHATSAPP", enviar: (mensaje) => enviarAlertaWhatsapp(mensaje) },
  { canal: "PUSH", enviar: (mensaje, asunto) => enviarAlertaPush(asunto, mensaje) },
];

async function despacharAlerta(processId: string, eventId: string | null, tipo: "INADMISION" | "EJECUTORIA" | "TRASLADO" | "INACTIVIDAD", mensaje: string): Promise<void> {
  for (const { canal, enviar } of CANALES) {
    const alert = await prisma.alert.create({
      data: { processId, eventId, tipo, canal, mensaje, estado: "PENDIENTE" },
    });
    try {
      await enviar(mensaje, `[Alerta ${tipo}] ${mensaje.slice(0, 80)}`);
      await prisma.alert.update({ where: { id: alert.id }, data: { estado: "ENVIADO", enviadoAt: new Date() } });
    } catch (err) {
      await prisma.alert.update({
        where: { id: alert.id },
        data: { estado: "FALLIDO", errorDetalle: err instanceof Error ? err.message : String(err) },
      });
    }
  }
}

// Motor de Alertas por Terminos Criticos - RFP 2.5.
async function evaluarEvento(eventId: string): Promise<void> {
  const event = await prisma.processEvent.findUnique({ where: { id: eventId }, include: { process: true } });
  if (!event) return;

  const etapaDetectada = clasificarEtapaProcesal(event.descripcion);
  if (etapaDetectada !== "SIN_CLASIFICAR" && etapaDetectada !== event.process.etapaProcesal) {
    await prisma.process.update({ where: { id: event.processId }, data: { etapaProcesal: etapaDetectada } });
  }

  const tiposDetectados = detectarAlertasEnTexto(event.descripcion);
  for (const tipo of tiposDetectados) {
    const mensaje = `Radicado ${event.process.radicado}: se registro un evento de tipo ${tipo}. "${event.descripcion}"`;
    await despacharAlerta(event.processId, event.id, tipo, mensaje);
  }
}

// Alertas de Procesos Quietos / Inactivos - RFP 2.5.
async function revisarInactividad(): Promise<void> {
  const umbral = new Date(Date.now() - env.inactividadDias * 24 * 60 * 60 * 1000);

  const procesosQuietos = await prisma.process.findMany({
    where: {
      activo: true,
      OR: [{ ultimaActuacion: { lt: umbral } }, { ultimaActuacion: null, createdAt: { lt: umbral } }],
    },
  });

  for (const proceso of procesosQuietos) {
    const alertaReciente = await prisma.alert.findFirst({
      where: { processId: proceso.id, tipo: "INACTIVIDAD", createdAt: { gte: umbral } },
    });
    if (alertaReciente) continue; // ya se aviso dentro de la misma ventana de inactividad

    const mensaje = `Radicado ${proceso.radicado} no registra actuaciones hace mas de ${env.inactividadDias} dias.`;
    await despacharAlerta(proceso.id, null, "INACTIVIDAD", mensaje);
  }

  console.log(`[alertas] Revision de inactividad: ${procesosQuietos.length} procesos quietos detectados.`);
}

async function procesarAlertaJob(job: Job<AlertasJobData>): Promise<void> {
  if (job.name === "evaluar-evento" && "eventId" in job.data) {
    await evaluarEvento(job.data.eventId);
  } else if (job.name === "revisar-inactividad") {
    await revisarInactividad();
  }
}

export function startAlertasWorker(): Worker<AlertasJobData> {
  return new Worker<AlertasJobData>(QUEUE_NAMES.ALERTAS, procesarAlertaJob, { connection, concurrency: 4 });
}
