import type { FastifyInstance } from "fastify";
import { prisma, presignDownloadUrl } from "@judicial/shared";
import { impulsoQueue } from "../lib/queues.js";

// Modulo de Impulso Procesal Automatizado - RFP 2.4.
export default async function impulsoRoutes(fastify: FastifyInstance) {
  fastify.addHook("preHandler", fastify.authenticate);

  fastify.get("/api/impulsos", async () => {
    return prisma.impulsoDraft.findMany({
      include: { process: { include: { client: true, despacho: true } } },
      orderBy: { createdAt: "desc" },
      take: 200,
    });
  });

  fastify.get("/api/impulsos/:id/download-url", async (request, reply) => {
    const { id } = request.params as { id: string };
    const impulso = await prisma.impulsoDraft.findUnique({ where: { id } });
    if (!impulso) return reply.code(404).send({ error: "Impulso no encontrado" });
    const url = await presignDownloadUrl(impulso.pdfS3Key);
    return reply.send({ url });
  });

  // Encola la generacion del memorial en PDF + borrador de correo, resuelta
  // por packages/worker/src/impulso (sin ingreso manual al expediente).
  fastify.post("/api/processes/:id/impulsos", async (request, reply) => {
    const { id } = request.params as { id: string };
    const process = await prisma.process.findUnique({ where: { id } });
    if (!process) return reply.code(404).send({ error: "Proceso no encontrado" });

    await impulsoQueue.add("generar-impulso", {
      processId: id,
      solicitadoPorUserId: request.user.sub,
    });

    return reply.code(202).send({ status: "encolado" });
  });
}
