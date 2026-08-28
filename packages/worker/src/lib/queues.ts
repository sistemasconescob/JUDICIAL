import { Queue } from "bullmq";
import { QUEUE_NAMES } from "@judicial/shared";
import { connection } from "./redis.js";

export const scrapingQueue = new Queue(QUEUE_NAMES.SCRAPING, { connection });
export const alertasQueue = new Queue(QUEUE_NAMES.ALERTAS, { connection });
export const impulsoQueue = new Queue(QUEUE_NAMES.IMPULSO, { connection });
export const siigoSyncQueue = new Queue(QUEUE_NAMES.SIIGO_SYNC, { connection });
export const digestQueue = new Queue(QUEUE_NAMES.DIGEST, { connection });
