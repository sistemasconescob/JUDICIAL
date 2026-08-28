import type { FastifyInstance } from "fastify";
import { randomUUID } from "node:crypto";
import {
  prisma,
  createProcessSchema,
  parseRadicado,
  processPrefix,
  ensureFolder,
  PROCESS_DOCUMENT_FOLDERS,
} from "@judicial/shared";
import { scrapingQueue } from "../lib/queues.js";
import { extraerTextoPdf, extraerCamposDeTexto } from "../lib/pdfExtract.js";

export default async function processRoutes(fastify: FastifyInstance) {
  fastify.addHook("preHandler", fastify.authenticate);

  // Matriz digital - RFP 2.2: reemplazo del Excel manual.
  fastify.get("/api/processes", async (request) => {
    const { activo, despachoId, etapaProcesal } = request.query as Record<string, string | undefined>;
    return prisma.process.findMany({
      where: {
        ...(activo !== undefined ? { activo: activo === "true" } : {}),
        ...(despachoId ? { despachoId } : {}),
        ...(etapaProcesal ? { etapaProcesal: etapaProcesal as never } : {}),
      },
      include: { client: true, despacho: true },
      orderBy: { updatedAt: "desc" },
    });
  });

  fastify.get("/api/processes/:id", async (request, reply) => {
    const { id } = request.params as { id: string };
    const process = await prisma.process.findUnique({
      where: { id },
      include: {
        client: true,
        despacho: true,
        events: { orderBy: { fecha: "desc" } },
        documents: { orderBy: { uploadedAt: "desc" } },
        alerts: { orderBy: { createdAt: "desc" } },
        impulsos: { orderBy: { createdAt: "desc" } },
      },
    });
    if (!process) return reply.code(404).send({ error: "Proceso no encontrado" });
    return process;
  });

  // Extraccion automatica de datos desde un PDF adjunto (radicado, cuantia,
  // despacho) para pre-llenar el formulario de "Nuevo proceso" - RFP 2.2.
  // Primero intenta el texto embebido (PDFs generados digitalmente); si el
  // PDF es una imagen escaneada, cae automaticamente a OCR (Tesseract) sobre
  // las primeras paginas. Nunca crea nada por si solo: el abogado revisa y
  // confirma los datos sugeridos antes de guardar el proceso.
  fastify.post("/api/processes/extract-pdf", async (request, reply) => {
    const file = await request.file();
    if (!file) return reply.code(400).send({ error: "Archivo PDF requerido" });
    if (file.mimetype !== "application/pdf") {
      return reply.code(400).send({ error: "El archivo debe ser un PDF" });
    }

    const buffer = await file.toBuffer();
    let texto: string;
    let ocrUsado: boolean;
    try {
      ({ texto, ocrUsado } = await extraerTextoPdf(buffer));
    } catch (err) {
      return reply.code(422).send({ error: `No se pudo leer el PDF: ${err instanceof Error ? err.message : String(err)}` });
    }

    const campos = extraerCamposDeTexto(texto, ocrUsado);
    const info = campos.radicado ? parseRadicado(campos.radicado) : null;

    let despachoId: string | null = null;
    let despachoNombre: string | null = null;
    if (campos.despachoNombreDetectado) {
      const despachoCoincidente = await prisma.despacho.findFirst({
        where: { nombre: { contains: campos.despachoNombreDetectado.slice(0, 40), mode: "insensitive" } },
      });
      if (despachoCoincidente) {
        despachoId = despachoCoincidente.id;
        despachoNombre = despachoCoincidente.nombre;
      }
    }

    return reply.send({
      radicado: campos.radicado,
      ciudad: info?.ciudad ?? null,
      cuantia: campos.cuantia,
      despachoId,
      despachoNombre,
      despachoNombreDetectado: campos.despachoNombreDetectado,
      textoDetectado: campos.textoDetectado,
      ocrUsado: campos.ocrUsado,
    });
  });

  fastify.post("/api/processes", async (request, reply) => {
    const parsed = createProcessSchema.safeParse(request.body);
    if (!parsed.success) return reply.code(400).send({ error: parsed.error.flatten() });
    const { radicado, clientId, cuantia, despachoId } = parsed.data;

    const client = await prisma.client.findUnique({ where: { id: clientId } });
    if (!client) return reply.code(404).send({ error: "Cliente no encontrado" });

    const existing = await prisma.process.findUnique({ where: { radicado } });
    if (existing) return reply.code(409).send({ error: "Ya existe un proceso con ese radicado" });

    const info = parseRadicado(radicado);
    const id = randomUUID();
    const s3Prefix = processPrefix(clientId, id);

    const process = await prisma.process.create({
      data: {
        id,
        radicado,
        clientId,
        despachoId,
        ciudad: info?.ciudad,
        cuantia,
        s3Prefix,
      },
      include: { client: true, despacho: true },
    });

    // Estructura automatizada de carpetas - RFP 2.1.
    await Promise.all(PROCESS_DOCUMENT_FOLDERS.map((carpeta) => ensureFolder(`${s3Prefix}/${carpeta}`)));

    return reply.code(201).send(process);
  });

  fastify.patch("/api/processes/:id", async (request, reply) => {
    const { id } = request.params as { id: string };
    const body = request.body as {
      etapaProcesal?: string;
      cuantia?: number;
      activo?: boolean;
      despachoId?: string;
      ownerId?: string;
    };
    const process = await prisma.process.update({
      where: { id },
      data: {
        etapaProcesal: body.etapaProcesal as never,
        cuantia: body.cuantia,
        activo: body.activo,
        despachoId: body.despachoId,
        ownerId: body.ownerId,
      },
    });
    return reply.send(process);
  });

  // Disparo manual del scraping diario (RFP 2.3) para pruebas o para que el
  // abogado fuerce una actualizacion inmediata desde el frontend.
  fastify.post("/api/processes/:id/scrape", async (request, reply) => {
    const { id } = request.params as { id: string };
    const process = await prisma.process.findUnique({ where: { id } });
    if (!process) return reply.code(404).send({ error: "Proceso no encontrado" });

    await scrapingQueue.add("scraping-manual", { processId: process.id, radicado: process.radicado });
    return reply.code(202).send({ status: "encolado" });
  });
}
