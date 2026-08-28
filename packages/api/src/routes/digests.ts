import type { FastifyInstance } from "fastify";
import { prisma } from "@judicial/shared";
import { digestQueue } from "../lib/queues.js";

// Reporte diario resumen (estilo ICARUS "reporte de las 7 a.m.").
export default async function digestRoutes(fastify: FastifyInstance) {
  fastify.addHook("preHandler", fastify.authenticate);

  fastify.get("/api/digests", async () => {
    return prisma.dailyDigest.findMany({ orderBy: { fecha: "desc" }, take: 30 });
  });

  fastify.post("/api/digests/generate", async (_request, reply) => {
    await digestQueue.add("resumen-diario", {});
    return reply.code(202).send({ status: "encolado" });
  });
}
