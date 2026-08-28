import { Worker, type Job } from "bullmq";
import { randomUUID } from "node:crypto";
import { prisma, hashEvento, putObject, QUEUE_NAMES, type ScrapingJobData } from "@judicial/shared";
import { connection } from "../lib/redis.js";
import { alertasQueue } from "../lib/queues.js";
import { PORTAL_ADAPTERS } from "./registry.js";
import { env } from "../env.js";

// Modulo de Monitoreo Diario y Scraping Judicial - RFP 2.3.
// Corre todos los adaptadores de portal para un radicado, deduplica contra
// lo ya almacenado, guarda evidencia (pantallazo) de cada consulta y dispara
// la evaluacion de alertas por cada actuacion nueva. Si un adaptador con
// credenciales configuradas falla tecnicamente, se relanza el error al final
// para que BullMQ reintente el job automaticamente (ICARUS: "sistema anti-fallas").
async function procesarScrapingJob(job: Job<ScrapingJobData>): Promise<void> {
  const { processId, radicado } = job.data;
  const process = await prisma.process.findUnique({ where: { id: processId } });
  if (!process) {
    console.warn(`[scraping] Proceso ${processId} ya no existe, se descarta el job.`);
    return;
  }

  let actuacionesNuevas = 0;
  const errores: string[] = [];

  for (const adapter of PORTAL_ADAPTERS) {
    try {
      const { actuaciones, capturaPantalla } = await adapter.consultar(radicado);

      if (capturaPantalla) {
        const s3Key = `${process.s3Prefix}/evidencias/${adapter.fuente.toLowerCase()}-${Date.now()}.png`;
        await putObject(s3Key, capturaPantalla, "image/png");
        await prisma.scrapingEvidence.create({
          data: { id: randomUUID(), processId, s3Key, fuente: adapter.fuente },
        });
      }

      for (const actuacion of actuaciones) {
        const hashDedupe = hashEvento(actuacion.fecha.toISOString(), actuacion.descripcion);

        const existente = await prisma.processEvent.findUnique({
          where: { processId_hashDedupe: { processId, hashDedupe } },
        });
        if (existente) continue; // ya capturada en una corrida anterior

        const event = await prisma.processEvent.create({
          data: {
            processId,
            fecha: actuacion.fecha,
            descripcion: actuacion.descripcion,
            fuente: adapter.fuente,
            hashDedupe,
          },
        });

        actuacionesNuevas += 1;
        await alertasQueue.add("evaluar-evento", { eventId: event.id });
      }
    } catch (err) {
      const mensaje = err instanceof Error ? err.message : String(err);
      console.error(`[scraping] Fallo el adaptador ${adapter.nombre} para radicado ${radicado}:`, err);
      errores.push(`${adapter.nombre}: ${mensaje}`);
    }
  }

  const ultimaActuacion = await prisma.processEvent.findFirst({
    where: { processId },
    orderBy: { fecha: "desc" },
  });

  await prisma.process.update({
    where: { id: processId },
    data: { ultimaActuacion: ultimaActuacion?.fecha },
  });

  console.log(`[scraping] Proceso ${processId} (radicado ${radicado}): ${actuacionesNuevas} actuaciones nuevas.`);

  if (errores.length > 0) {
    throw new Error(`Fallo tecnico en ${errores.length} adaptador(es): ${errores.join(" | ")}`);
  }
}

export function startScrapingWorker(): Worker<ScrapingJobData> {
  return new Worker<ScrapingJobData>(QUEUE_NAMES.SCRAPING, procesarScrapingJob, {
    connection,
    concurrency: env.scraping.concurrency,
  });
}
