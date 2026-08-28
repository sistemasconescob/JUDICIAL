// Nombres de colas BullMQ compartidos entre api (productor) y worker (consumidor).
export const QUEUE_NAMES = {
  SCRAPING: "scraping-diario",
  ALERTAS: "motor-alertas",
  IMPULSO: "impulso-procesal",
  SIIGO_SYNC: "siigo-sync",
  DIGEST: "resumen-diario",
} as const;

export interface ScrapingJobData {
  processId: string;
  radicado: string;
}

export interface ImpulsoJobData {
  processId: string;
  solicitadoPorUserId: string;
}

export interface SiigoSyncJobData {
  processId?: string;
}
