import { Worker, type Job } from "bullmq";
import { prisma, QUEUE_NAMES, type SiigoSyncJobData } from "@judicial/shared";
import { connection } from "../lib/redis.js";
import { obtenerFacturasRecientes } from "./siigoClient.js";

// Conciliacion de honorarios, costos judiciales y provision de
// contingencias con SIIGO Contable - RFP 2.6.
async function procesarSiigoSyncJob(job: Job<SiigoSyncJobData>): Promise<void> {
  const facturas = await obtenerFacturasRecientes();

  for (const factura of facturas) {
    await prisma.siigoSyncRecord.create({
      data: {
        processId: job.data.processId,
        siigoInvoiceId: factura.id,
        concepto: factura.name ?? "Factura SIIGO",
        valor: factura.total ?? 0,
        tipo: "honorario",
        raw: factura as never,
      },
    });
  }

  console.log(`[siigo] Sincronizadas ${facturas.length} facturas desde SIIGO.`);
}

export function startSiigoWorker(): Worker<SiigoSyncJobData> {
  return new Worker<SiigoSyncJobData>(QUEUE_NAMES.SIIGO_SYNC, procesarSiigoSyncJob, { connection, concurrency: 1 });
}
