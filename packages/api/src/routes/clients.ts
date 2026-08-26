import type { FastifyInstance } from "fastify";
import { randomUUID } from "node:crypto";
import { prisma, createClientSchema, clientPrefix, ensureFolder } from "@judicial/shared";

export default async function clientRoutes(fastify: FastifyInstance) {
  fastify.addHook("preHandler", fastify.authenticate);

  fastify.get("/api/clients", async () => {
    return prisma.client.findMany({ orderBy: { createdAt: "desc" } });
  });

  fastify.get("/api/clients/:id", async (request, reply) => {
    const { id } = request.params as { id: string };
    const client = await prisma.client.findUnique({
      where: { id },
      include: { processes: true, fideicomisos: true },
    });
    if (!client) return reply.code(404).send({ error: "Cliente no encontrado" });
    return client;
  });

  fastify.post("/api/clients", async (request, reply) => {
    const parsed = createClientSchema.safeParse(request.body);
    if (!parsed.success) return reply.code(400).send({ error: parsed.error.flatten() });

    const id = randomUUID();
    const s3Prefix = clientPrefix(id);
    const client = await prisma.client.create({
      data: { id, ...parsed.data, s3Prefix },
    });
    await ensureFolder(s3Prefix);
    return reply.code(201).send(client);
  });
}
