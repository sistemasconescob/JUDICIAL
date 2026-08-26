import type { FastifyInstance } from "fastify";
import { prisma, createProcessEventSchema, hashEvento } from "@judicial/shared";
import { alertasQueue } from "../lib/queues.js";

export default async function eventRoutes(fastify: FastifyInstance) {
  fastify.addHook("preHandler", fastify.authenticate);

  // Registro manual de una actuacion (ademas de las que llegan por scraping
  // automatico - ver packages/worker/src/scraping). RFP 2.2 "Anotaciones del Proceso".
  fastify.post("/api/processes/:id/events", async (request, reply) => {
    const { id } = request.params as { id: string };
    const parsed = createProcessEventSchema.safeParse({ ...(request.body as object), processId: id });
    if (!parsed.success) return reply.code(400).send({ error: parsed.error.flatten() });

    const { fecha, descripcion, fuente } = parsed.data;
    const hashDedupe = hashEvento(fecha.toISOString(), descripcion);

    const event = await prisma.processEvent.upsert({
      where: { processId_hashDedupe: { processId: id, hashDedupe } },
      update: {},
      create: { processId: id, fecha, descripcion, fuente, hashDedupe },
    });

    await prisma.process.update({ where: { id }, data: { ultimaActuacion: fecha } });
    await alertasQueue.add("evaluar-evento", { eventId: event.id });

    return reply.code(201).send(event);
  });
}
