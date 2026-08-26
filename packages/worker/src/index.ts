import { ensureBucket } from "@judicial/shared";
import { startImapListener } from "./ingesta/imapListener.js";
import { startScrapingWorker } from "./scraping/scrapingWorker.js";
import { startDailyScrapingSchedule } from "./scraping/scheduler.js";
import { startAlertasWorker } from "./alertas/alertasWorker.js";
import { startImpulsoWorker } from "./impulso/impulsoWorker.js";
import { startSiigoWorker } from "./siigo/siigoWorker.js";

async function main() {
  await ensureBucket().catch((err) => console.warn("[worker] No se pudo verificar/crear el bucket S3:", err));

  await startImapListener();

  const scrapingWorker = startScrapingWorker();
  const alertasWorker = startAlertasWorker();
  const impulsoWorker = startImpulsoWorker();
  const siigoWorker = startSiigoWorker();
  startDailyScrapingSchedule();

  console.log("[worker] Plataforma Judicial - worker en linea (scraping, alertas, impulso, SIIGO).");

  const shutdown = async () => {
    console.log("[worker] Apagando workers...");
    await Promise.all([scrapingWorker.close(), alertasWorker.close(), impulsoWorker.close(), siigoWorker.close()]);
    process.exit(0);
  };

  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);
}

main().catch((err) => {
  console.error("[worker] Error fatal al iniciar:", err);
  process.exit(1);
});
