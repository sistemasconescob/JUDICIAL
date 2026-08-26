import type { FastifyInstance } from "fastify";
import { prisma } from "@judicial/shared";
import { siigoSyncQueue } from "../lib/queues.js";

// Integracion con SIIGO Contable - RFP 2.6.
export default async function siigoRoutes(fastify: FastifyInstance) {
  fastify.addHook("preHandler", fastify.authenticate);

  fastify.get("/api/siigo/records", async () => {
    return prisma.siigoSyncRecord.findMany({ orderBy: { sincronizadoAt: "desc" }, take: 200 });
  });

  fastify.post("/api/siigo/sync", { preHandler: fastify.requireRole("ADMIN") }, async (request, reply) => {
    const { processId } = (request.body ?? {}) as { processId?: string };
    await siigoSyncQueue.add("sync-honorarios-costos", { processId });
    return reply.code(202).send({ status: "encolado" });
  });
}
