import type { FastifyInstance } from "fastify";
import { randomUUID } from "node:crypto";
import { prisma, createFideicomisoSchema, fideicomisoPrefix, ensureFolder } from "@judicial/shared";

// Modulo de Estudios Preliminares de Fideicomisos Inmobiliarios - RFP 2.7.
export default async function fideicomisoRoutes(fastify: FastifyInstance) {
  fastify.addHook("preHandler", fastify.authenticate);

  fastify.get("/api/fideicomisos", async () => {
    return prisma.fideicomisoStudy.findMany({ include: { client: true }, orderBy: { createdAt: "desc" } });
  });

  fastify.get("/api/fideicomisos/:id", async (request, reply) => {
    const { id } = request.params as { id: string };
    const item = await prisma.fideicomisoStudy.findUnique({ where: { id }, include: { client: true } });
    if (!item) return reply.code(404).send({ error: "Estudio no encontrado" });
    return item;
  });

  fastify.post("/api/fideicomisos", async (request, reply) => {
    const parsed = createFideicomisoSchema.safeParse(request.body);
    if (!parsed.success) return reply.code(400).send({ error: parsed.error.flatten() });

    const client = await prisma.client.findUnique({ where: { id: parsed.data.clientId } });
    if (!client) return reply.code(404).send({ error: "Cliente no encontrado" });

    const id = randomUUID();
    const s3Prefix = fideicomisoPrefix(parsed.data.clientId, id);
    const study = await prisma.fideicomisoStudy.create({ data: { id, ...parsed.data, s3Prefix } });
    await ensureFolder(s3Prefix);
    return reply.code(201).send(study);
  });

  fastify.patch("/api/fideicomisos/:id", async (request, reply) => {
    const { id } = request.params as { id: string };
    const parsed = createFideicomisoSchema.partial().safeParse(request.body);
    if (!parsed.success) return reply.code(400).send({ error: parsed.error.flatten() });
    const study = await prisma.fideicomisoStudy.update({ where: { id }, data: parsed.data });
    return reply.send(study);
  });
}
