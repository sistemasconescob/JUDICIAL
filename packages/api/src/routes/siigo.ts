import type { FastifyInstance } from "fastify";
import { prisma, siigoCredentialSchema, type SiigoCredentialInput } from "@judicial/shared";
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

  // Estado de la conexion con SIIGO ("cuenta vinculada" desde la propia app,
  // en vez de solo por variables de entorno del servidor). Nunca se devuelve
  // el access key guardado, solo si esta configurado y con que usuario.
  fastify.get("/api/siigo/settings", { preHandler: fastify.requireRole("ADMIN") }, async () => {
    const credential = await prisma.integrationCredential.findUnique({ where: { provider: "SIIGO" } });
    if (!credential) {
      return { configured: false, source: process.env.SIIGO_USERNAME ? "env" : "none" };
    }
    const data = credential.data as SiigoCredentialInput;
    return {
      configured: true,
      source: "app",
      username: data.username,
      partnerId: data.partnerId ?? null,
      updatedAt: credential.updatedAt,
    };
  });

  fastify.put("/api/siigo/settings", { preHandler: fastify.requireRole("ADMIN") }, async (request, reply) => {
    const parsed = siigoCredentialSchema.safeParse(request.body);
    if (!parsed.success) return reply.code(400).send({ error: parsed.error.flatten() });

    const credential = await prisma.integrationCredential.upsert({
      where: { provider: "SIIGO" },
      update: { data: parsed.data, updatedBy: request.user.sub },
      create: { provider: "SIIGO", data: parsed.data, updatedBy: request.user.sub },
    });

    return reply.send({
      configured: true,
      source: "app",
      username: parsed.data.username,
      partnerId: parsed.data.partnerId ?? null,
      updatedAt: credential.updatedAt,
    });
  });

  fastify.delete("/api/siigo/settings", { preHandler: fastify.requireRole("ADMIN") }, async (request, reply) => {
    await prisma.integrationCredential.deleteMany({ where: { provider: "SIIGO" } });
    return reply.code(204).send();
  });
}
