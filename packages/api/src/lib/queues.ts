import { Queue } from "bullmq";
import { Redis } from "ioredis";
import { QUEUE_NAMES } from "@judicial/shared";

const connection = new Redis(process.env.REDIS_URL ?? "redis://localhost:6379", {
  maxRetriesPerRequest: null,
});

export const scrapingQueue = new Queue(QUEUE_NAMES.SCRAPING, { connection });
export const alertasQueue = new Queue(QUEUE_NAMES.ALERTAS, { connection });
export const impulsoQueue = new Queue(QUEUE_NAMES.IMPULSO, { connection });
export const siigoSyncQueue = new Queue(QUEUE_NAMES.SIIGO_SYNC, { connection });
export const digestQueue = new Queue(QUEUE_NAMES.DIGEST, { connection });
