import type { FastifyInstance } from "fastify";
import bcrypt from "bcryptjs";
import { prisma } from "@judicial/shared";
import { z } from "zod";

const createUserSchema = z.object({
  email: z.string().email(),
  password: z.string().min(6),
  fullName: z.string().min(2),
  role: z.enum(["ADMIN", "ABOGADO", "ASISTENTE"]).default("ABOGADO"),
});

// Gestion de usuarios y jerarquias - RFP "login por roles" + inspirado en
// ICARUS: apoderados/supervisores/coordinadores con permisos diferenciados.
export default async function userRoutes(fastify: FastifyInstance) {
  fastify.addHook("preHandler", fastify.authenticate);

  fastify.get("/api/users", async () => {
    return prisma.user.findMany({
      where: { active: true },
      select: { id: true, fullName: true, email: true, role: true },
      orderBy: { fullName: "asc" },
    });
  });

  fastify.post("/api/users", { preHandler: fastify.requireRole("ADMIN") }, async (request, reply) => {
    const parsed = createUserSchema.safeParse(request.body);
    if (!parsed.success) return reply.code(400).send({ error: parsed.error.flatten() });

    const existente = await prisma.user.findUnique({ where: { email: parsed.data.email } });
    if (existente) return reply.code(409).send({ error: "Ya existe un usuario con ese correo" });

    const user = await prisma.user.create({
      data: {
        email: parsed.data.email,
        fullName: parsed.data.fullName,
        role: parsed.data.role,
        passwordHash: await bcrypt.hash(parsed.data.password, 10),
      },
      select: { id: true, fullName: true, email: true, role: true },
    });

    return reply.code(201).send(user);
  });

  fastify.patch("/api/users/:id", { preHandler: fastify.requireRole("ADMIN") }, async (request, reply) => {
    const { id } = request.params as { id: string };
    const body = request.body as { active?: boolean; role?: "ADMIN" | "ABOGADO" | "ASISTENTE" };
    const user = await prisma.user.update({
      where: { id },
      data: { active: body.active, role: body.role },
      select: { id: true, fullName: true, email: true, role: true, active: true },
    });
    return reply.send(user);
  });
}
