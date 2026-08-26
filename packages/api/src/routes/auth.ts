import type { FastifyInstance } from "fastify";
import bcrypt from "bcryptjs";
import { prisma, loginSchema } from "@judicial/shared";

export default async function authRoutes(fastify: FastifyInstance) {
  fastify.post("/api/auth/login", async (request, reply) => {
    const parsed = loginSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ error: parsed.error.flatten() });
    }
    const { email, password } = parsed.data;

    const user = await prisma.user.findUnique({ where: { email } });
    if (!user || !user.active) {
      return reply.code(401).send({ error: "Credenciales invalidas" });
    }

    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) {
      return reply.code(401).send({ error: "Credenciales invalidas" });
    }

    const token = fastify.jwt.sign({ sub: user.id, email: user.email, role: user.role });
    return reply.send({
      token,
      user: { id: user.id, email: user.email, fullName: user.fullName, role: user.role },
    });
  });

  fastify.get("/api/auth/me", { preHandler: fastify.authenticate }, async (request) => {
    return request.user;
  });
}
