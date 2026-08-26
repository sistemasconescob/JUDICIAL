import cron from "node-cron";
import { prisma } from "@judicial/shared";
import { env } from "../env.js";
import { scrapingQueue, alertasQueue } from "../lib/queues.js";

// Rastreo Diario de los 125+ litigios - RFP 2.3. Encola un job de scraping
// por cada proceso activo y, aparte, dispara la revision de inactividad.
export async function enqueueScrapingParaProcesosActivos(): Promise<void> {
  const procesos = await prisma.process.findMany({ where: { activo: true }, select: { id: true, radicado: true } });
  for (const proceso of procesos) {
    await scrapingQueue.add(
      "scraping-diario",
      { processId: proceso.id, radicado: proceso.radicado },
      { jobId: `scraping-${proceso.id}-${new Date().toISOString().slice(0, 10)}` },
    );
  }
  console.log(`[scheduler] Encolados ${procesos.length} procesos activos para scraping diario.`);
}

export function startDailyScrapingSchedule(): void {
  cron.schedule(env.scraping.dailyCron, () => {
    enqueueScrapingParaProcesosActivos().catch((err) => console.error("[scheduler] Error encolando scraping diario:", err));
  });

  // Alertas de Procesos Quietos / Inactivos - RFP 2.5. Se revisa una vez al dia.
  cron.schedule("30 6 * * *", () => {
    alertasQueue.add("revisar-inactividad", {}).catch((err) => console.error("[scheduler] Error encolando revision de inactividad:", err));
  });

  console.log(`[scheduler] Scraping diario programado con cron "${env.scraping.dailyCron}".`);
}
