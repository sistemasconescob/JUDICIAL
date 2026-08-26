import type { FastifyInstance } from "fastify";
import { prisma } from "@judicial/shared";

// Registro de subscripciones Web Push desde el navegador (frontend) para
// recibir alertas push - RFP 2.5.
export default async function pushRoutes(fastify: FastifyInstance) {
  fastify.addHook("preHandler", fastify.authenticate);

  fastify.post("/api/push/subscribe", async (request, reply) => {
    const body = request.body as { endpoint: string; keys: { p256dh: string; auth: string } };
    const subscription = await prisma.pushSubscription.upsert({
      where: { endpoint: body.endpoint },
      update: { p256dh: body.keys.p256dh, auth: body.keys.auth },
      create: {
        userId: request.user.sub,
        endpoint: body.endpoint,
        p256dh: body.keys.p256dh,
        auth: body.keys.auth,
      },
    });
    return reply.code(201).send(subscription);
  });
}
