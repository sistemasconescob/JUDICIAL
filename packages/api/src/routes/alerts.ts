import type { FastifyInstance } from "fastify";
import { prisma } from "@judicial/shared";

// Modulo de Notificaciones y Alertas Inteligentes - RFP 2.5.
export default async function alertRoutes(fastify: FastifyInstance) {
  fastify.addHook("preHandler", fastify.authenticate);

  fastify.get("/api/alerts", async (request) => {
    const { estado, tipo } = request.query as Record<string, string | undefined>;
    return prisma.alert.findMany({
      where: {
        ...(estado ? { estado: estado as never } : {}),
        ...(tipo ? { tipo: tipo as never } : {}),
      },
      include: { process: { include: { client: true } } },
      orderBy: { createdAt: "desc" },
      take: 200,
    });
  });
}
