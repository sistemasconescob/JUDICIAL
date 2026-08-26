import type { FastifyInstance } from "fastify";
import { prisma } from "@judicial/shared";

// Tablero General de Control (Executive Dashboard) - RFP 2.6.
export default async function dashboardRoutes(fastify: FastifyInstance) {
  fastify.addHook("preHandler", fastify.authenticate);

  fastify.get("/api/dashboard/summary", async () => {
    const treintaDiasAtras = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);

    const [
      procesosActivos,
      procesosTotal,
      casosIngresadosUltimos30,
      alertasPendientes,
      impulsosTotal,
      impulsosEnviados,
      procesosQuietos,
      porEtapa,
    ] = await Promise.all([
      prisma.process.count({ where: { activo: true } }),
      prisma.process.count(),
      prisma.process.count({ where: { createdAt: { gte: treintaDiasAtras } } }),
      prisma.alert.count({ where: { estado: "PENDIENTE" } }),
      prisma.impulsoDraft.count(),
      prisma.impulsoDraft.count({ where: { estado: "ENVIADO" } }),
      prisma.process.count({
        where: { activo: true, ultimaActuacion: { lt: treintaDiasAtras } },
      }),
      prisma.process.groupBy({ by: ["etapaProcesal"], _count: true }),
    ]);

    const efectividadImpulso = impulsosTotal === 0 ? 0 : Math.round((impulsosEnviados / impulsosTotal) * 100);

    return {
      procesosActivos,
      procesosTotal,
      casosIngresadosUltimos30,
      alertasPendientes,
      efectividadImpulso,
      procesosQuietos,
      porEtapa: porEtapa.map((row) => ({ etapa: row.etapaProcesal, total: row._count })),
    };
  });
}
