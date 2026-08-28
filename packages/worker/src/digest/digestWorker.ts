import { Worker } from "bullmq";
import { QUEUE_NAMES } from "@judicial/shared";
import { connection } from "../lib/redis.js";
import { generarYEnviarResumenDiario } from "./dailyDigest.js";

export function startDigestWorker(): Worker {
  return new Worker(QUEUE_NAMES.DIGEST, () => generarYEnviarResumenDiario(), { connection, concurrency: 1 });
}
