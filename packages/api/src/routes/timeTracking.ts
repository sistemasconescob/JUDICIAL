import type { FastifyInstance } from "fastify";
import ExcelJS from "exceljs";
import PDFDocument from "pdfkit";
import { z } from "zod";
import { prisma } from "@judicial/shared";

const heartbeatSchema = z.object({
  ruta: z.string().min(1),
  rutaLabel: z.string().min(1),
  processId: z.string().optional(),
  segundos: z.number().int().positive().max(120), // tope de cordura por pulso
});

function inicioDelDiaUTC(fecha = new Date()): Date {
  return new Date(Date.UTC(fecha.getUTCFullYear(), fecha.getUTCMonth(), fecha.getUTCDate()));
}

function formatearDuracion(segundos: number): string {
  const horas = Math.floor(segundos / 3600);
  const minutos = Math.floor((segundos % 3600) / 60);
  return `${horas}h ${minutos}m`;
}

function construirFiltro(query: Record<string, string | undefined>) {
  const { userId, desde, hasta } = query;
  return {
    ...(userId ? { userId } : {}),
    ...(desde || hasta
      ? {
          fecha: {
            ...(desde ? { gte: new Date(desde) } : {}),
            ...(hasta ? { lte: new Date(hasta) } : {}),
          },
        }
      : {}),
  };
}

// Control de tiempo de uso por usuario (proceso gestionado y seccion de la
// app), visible solo para Administrador.
export default async function timeTrackingRoutes(fastify: FastifyInstance) {
  fastify.addHook("preHandler", fastify.authenticate);

  // Pulso enviado por el frontend cada ~20s mientras la pestana esta visible
  // y con foco. Si el usuario cambia de ventana/pestana o la cierra, deja de
  // llegar aqui y el tiempo simplemente no se acumula (se "pausa" sola).
  fastify.post("/api/time-tracking/heartbeat", async (request, reply) => {
    const parsed = heartbeatSchema.safeParse(request.body);
    if (!parsed.success) return reply.code(400).send({ error: parsed.error.flatten() });

    const { ruta, rutaLabel, processId, segundos } = parsed.data;
    const fecha = inicioDelDiaUTC();

    await prisma.timeEntry.upsert({
      where: {
        userId_fecha_ruta_processId: { userId: request.user.sub, fecha, ruta, processId: processId ?? "" },
      },
      update: { segundos: { increment: segundos } },
      create: { userId: request.user.sub, fecha, ruta, rutaLabel, processId: processId ?? "", segundos },
    });

    return reply.code(204).send();
  });

  fastify.get("/api/time-tracking", { preHandler: fastify.requireRole("ADMIN") }, async (request) => {
    const query = request.query as Record<string, string | undefined>;
    const entries = await prisma.timeEntry.findMany({
      where: construirFiltro(query),
      include: { user: { select: { fullName: true, email: true } } },
      orderBy: [{ fecha: "desc" }, { segundos: "desc" }],
    });

    const procesoIds = [...new Set(entries.map((e) => e.processId).filter(Boolean))];
    const procesos = procesoIds.length
      ? await prisma.process.findMany({ where: { id: { in: procesoIds } }, select: { id: true, radicado: true } })
      : [];
    const radicadoPorId = new Map(procesos.map((p) => [p.id, p.radicado]));

    return entries.map((e) => ({
      id: e.id,
      usuario: e.user.fullName,
      correo: e.user.email,
      fecha: e.fecha,
      ruta: e.ruta,
      rutaLabel: e.rutaLabel,
      processId: e.processId || null,
      radicado: e.processId ? (radicadoPorId.get(e.processId) ?? null) : null,
      segundos: e.segundos,
      duracion: formatearDuracion(e.segundos),
    }));
  });

  fastify.get("/api/time-tracking/summary", { preHandler: fastify.requireRole("ADMIN") }, async (request) => {
    const query = request.query as Record<string, string | undefined>;
    const entries = await prisma.timeEntry.findMany({
      where: construirFiltro(query),
      include: { user: { select: { id: true, fullName: true } } },
    });

    const porUsuario = new Map<string, { userId: string; usuario: string; segundos: number }>();
    for (const e of entries) {
      const actual = porUsuario.get(e.userId) ?? { userId: e.userId, usuario: e.user.fullName, segundos: 0 };
      actual.segundos += e.segundos;
      porUsuario.set(e.userId, actual);
    }

    return [...porUsuario.values()]
      .map((u) => ({ ...u, duracion: formatearDuracion(u.segundos) }))
      .sort((a, b) => b.segundos - a.segundos);
  });

  fastify.get("/api/time-tracking/export.xlsx", { preHandler: fastify.requireRole("ADMIN") }, async (request, reply) => {
    const query = request.query as Record<string, string | undefined>;
    const entries = await prisma.timeEntry.findMany({
      where: construirFiltro(query),
      include: { user: { select: { fullName: true, email: true } } },
      orderBy: [{ fecha: "desc" }, { userId: "asc" }],
    });
    const procesoIds = [...new Set(entries.map((e) => e.processId).filter(Boolean))];
    const procesos = procesoIds.length
      ? await prisma.process.findMany({ where: { id: { in: procesoIds } }, select: { id: true, radicado: true } })
      : [];
    const radicadoPorId = new Map(procesos.map((p) => [p.id, p.radicado]));

    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet("Tiempo de uso");
    sheet.columns = [
      { header: "Usuario", key: "usuario", width: 26 },
      { header: "Correo", key: "correo", width: 30 },
      { header: "Fecha", key: "fecha", width: 14 },
      { header: "Sección", key: "seccion", width: 22 },
      { header: "Radicado", key: "radicado", width: 26 },
      { header: "Horas", key: "horas", width: 10 },
      { header: "Minutos", key: "minutos", width: 10 },
      { header: "Segundos totales", key: "segundos", width: 16 },
    ];
    for (const e of entries) {
      sheet.addRow({
        usuario: e.user.fullName,
        correo: e.user.email,
        fecha: e.fecha.toISOString().slice(0, 10),
        seccion: e.rutaLabel,
        radicado: e.processId ? (radicadoPorId.get(e.processId) ?? "") : "",
        horas: Math.floor(e.segundos / 3600),
        minutos: Math.floor((e.segundos % 3600) / 60),
        segundos: e.segundos,
      });
    }
    sheet.getRow(1).font = { bold: true };

    const buffer = await workbook.xlsx.writeBuffer();
    reply.header("Content-Type", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
    reply.header("Content-Disposition", `attachment; filename="tiempo-de-uso-${Date.now()}.xlsx"`);
    return reply.send(Buffer.from(buffer));
  });

  fastify.get("/api/time-tracking/export.pdf", { preHandler: fastify.requireRole("ADMIN") }, async (request, reply) => {
    const query = request.query as Record<string, string | undefined>;
    const entries = await prisma.timeEntry.findMany({
      where: construirFiltro(query),
      include: { user: { select: { fullName: true } } },
      orderBy: [{ fecha: "desc" }, { userId: "asc" }],
    });
    const procesoIds = [...new Set(entries.map((e) => e.processId).filter(Boolean))];
    const procesos = procesoIds.length
      ? await prisma.process.findMany({ where: { id: { in: procesoIds } }, select: { id: true, radicado: true } })
      : [];
    const radicadoPorId = new Map(procesos.map((p) => [p.id, p.radicado]));

    const doc = new PDFDocument({ margin: 40, size: "A4" });
    const chunks: Buffer[] = [];
    doc.on("data", (chunk) => chunks.push(chunk));
    const done = new Promise<Buffer>((resolve) => doc.on("end", () => resolve(Buffer.concat(chunks))));

    doc.fontSize(16).text("Reporte de Tiempo de Uso", { align: "left" });
    doc.fontSize(9).fillColor("#666").text(`Generado el ${new Date().toLocaleString("es-CO")}`, { align: "left" });
    doc.moveDown(1);

    const colX = { usuario: 40, fecha: 190, seccion: 260, radicado: 380, duracion: 500 };
    doc.fontSize(9).fillColor("#000");
    const encabezado = () => {
      doc.font("Helvetica-Bold");
      doc.text("Usuario", colX.usuario, doc.y, { continued: false, width: 140 });
      doc.text("Fecha", colX.fecha, doc.y - doc.currentLineHeight(), { width: 60 });
      doc.text("Sección", colX.seccion, doc.y - doc.currentLineHeight(), { width: 110 });
      doc.text("Radicado", colX.radicado, doc.y - doc.currentLineHeight(), { width: 110 });
      doc.text("Tiempo", colX.duracion, doc.y - doc.currentLineHeight(), { width: 60 });
      doc.moveDown(0.4);
      doc.font("Helvetica");
      doc.moveTo(40, doc.y).lineTo(560, doc.y).strokeColor("#ccc").stroke();
      doc.moveDown(0.3);
    };
    encabezado();

    for (const e of entries) {
      if (doc.y > 760) {
        doc.addPage();
        encabezado();
      }
      const y = doc.y;
      doc.text(e.user.fullName, colX.usuario, y, { width: 140 });
      doc.text(e.fecha.toISOString().slice(0, 10), colX.fecha, y, { width: 60 });
      doc.text(e.rutaLabel, colX.seccion, y, { width: 110 });
      doc.text(e.processId ? (radicadoPorId.get(e.processId) ?? "") : "-", colX.radicado, y, { width: 110 });
      doc.text(formatearDuracion(e.segundos), colX.duracion, y, { width: 60 });
      doc.moveDown(0.6);
    }

    doc.end();
    const pdfBuffer = await done;

    reply.header("Content-Type", "application/pdf");
    reply.header("Content-Disposition", `attachment; filename="tiempo-de-uso-${Date.now()}.pdf"`);
    return reply.send(pdfBuffer);
  });
}
