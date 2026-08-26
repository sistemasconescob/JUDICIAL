import type { FastifyInstance } from "fastify";
import { prisma, createDespachoSchema } from "@judicial/shared";

export default async function despachoRoutes(fastify: FastifyInstance) {
  fastify.addHook("preHandler", fastify.authenticate);

  fastify.get("/api/despachos", async () => {
    return prisma.despacho.findMany({ orderBy: { nombre: "asc" } });
  });

  fastify.post("/api/despachos", async (request, reply) => {
    const parsed = createDespachoSchema.safeParse(request.body);
    if (!parsed.success) return reply.code(400).send({ error: parsed.error.flatten() });
    const despacho = await prisma.despacho.create({ data: parsed.data });
    return reply.code(201).send(despacho);
  });

  fastify.patch("/api/despachos/:id", async (request, reply) => {
    const { id } = request.params as { id: string };
    const parsed = createDespachoSchema.partial().safeParse(request.body);
    if (!parsed.success) return reply.code(400).send({ error: parsed.error.flatten() });
    const despacho = await prisma.despacho.update({ where: { id }, data: parsed.data });
    return reply.send(despacho);
  });
}
