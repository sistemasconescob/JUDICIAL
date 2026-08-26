import { Worker, type Job } from "bullmq";
import { prisma, hashEvento, QUEUE_NAMES, type ScrapingJobData } from "@judicial/shared";
import { connection } from "../lib/redis.js";
import { alertasQueue } from "../lib/queues.js";
import { PORTAL_ADAPTERS } from "./registry.js";
import { env } from "../env.js";

// Modulo de Monitoreo Diario y Scraping Judicial - RFP 2.3.
// Corre todos los adaptadores de portal para un radicado, deduplica contra
// lo ya almacenado y dispara la evaluacion de alertas por cada actuacion nueva.
async function procesarScrapingJob(job: Job<ScrapingJobData>): Promise<void> {
  const { processId, radicado } = job.data;
  let actuacionesNuevas = 0;

  for (const adapter of PORTAL_ADAPTERS) {
    try {
      const actuaciones = await adapter.consultar(radicado);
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
      console.error(`[scraping] Fallo el adaptador ${adapter.nombre} para radicado ${radicado}:`, err);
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
}

export function startScrapingWorker(): Worker<ScrapingJobData> {
  return new Worker<ScrapingJobData>(QUEUE_NAMES.SCRAPING, procesarScrapingJob, {
    connection,
    concurrency: env.scraping.concurrency,
  });
}
