import Fastify from "fastify";
import cors from "@fastify/cors";
import multipart from "@fastify/multipart";
import { ensureBucket } from "@judicial/shared";
import { env } from "./env.js";
import authPlugin from "./plugins/auth.js";

import authRoutes from "./routes/auth.js";
import clientRoutes from "./routes/clients.js";
import despachoRoutes from "./routes/despachos.js";
import processRoutes from "./routes/processes.js";
import documentRoutes from "./routes/documents.js";
import eventRoutes from "./routes/events.js";
import fideicomisoRoutes from "./routes/fideicomisos.js";
import alertRoutes from "./routes/alerts.js";
import impulsoRoutes from "./routes/impulsos.js";
import dashboardRoutes from "./routes/dashboard.js";
import siigoRoutes from "./routes/siigo.js";
import pushRoutes from "./routes/push.js";
import userRoutes from "./routes/users.js";
import digestRoutes from "./routes/digests.js";
import timeTrackingRoutes from "./routes/timeTracking.js";

async function main() {
  const fastify = Fastify({
    logger: {
      transport: process.env.NODE_ENV === "production" ? undefined : { target: "pino-pretty" },
    },
  });

  await fastify.register(cors, { origin: env.corsOrigin === "*" ? true : env.corsOrigin.split(",") });
  await fastify.register(multipart);
  await fastify.register(authPlugin);

  await fastify.register(authRoutes);
  await fastify.register(clientRoutes);
  await fastify.register(despachoRoutes);
  await fastify.register(processRoutes);
  await fastify.register(documentRoutes);
  await fastify.register(eventRoutes);
  await fastify.register(fideicomisoRoutes);
  await fastify.register(alertRoutes);
  await fastify.register(impulsoRoutes);
  await fastify.register(dashboardRoutes);
  await fastify.register(siigoRoutes);
  await fastify.register(pushRoutes);
  await fastify.register(userRoutes);
  await fastify.register(digestRoutes);
  await fastify.register(timeTrackingRoutes);

  fastify.get("/health", async () => ({ status: "ok" }));

  try {
    await ensureBucket();
  } catch (err) {
    fastify.log.warn({ err }, "No se pudo verificar/crear el bucket S3 al arrancar (MinIO puede no estar listo aun)");
  }

  await fastify.listen({ port: env.port, host: "0.0.0.0" });
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
