import type { FastifyInstance } from "fastify";
import { randomUUID } from "node:crypto";
import ExcelJS from "exceljs";
import {
  prisma,
  createProcessSchema,
  parseRadicado,
  isRadicadoValido,
  processPrefix,
  ensureFolder,
  presignDownloadUrl,
  PROCESS_DOCUMENT_FOLDERS,
} from "@judicial/shared";
import { scrapingQueue } from "../lib/queues.js";
import { extraerTextoPdf, extraerCamposDeTexto } from "../lib/pdfExtract.js";

const REINTENTOS_SCRAPING = { attempts: 3, backoff: { type: "exponential" as const, delay: 15000 } };

function construirFiltroProcesos(query: Record<string, string | undefined>) {
  const { activo, despachoId, etapaProcesal, ownerId, q } = query;
  return {
    ...(activo !== undefined ? { activo: activo === "true" } : {}),
    ...(despachoId ? { despachoId } : {}),
    ...(ownerId ? { ownerId } : {}),
    ...(etapaProcesal ? { etapaProcesal: etapaProcesal as never } : {}),
    ...(q
      ? {
          OR: [
            { radicado: { contains: q, mode: "insensitive" as const } },
            { ciudad: { contains: q, mode: "insensitive" as const } },
            { client: { fullName: { contains: q, mode: "insensitive" as const } } },
            { client: { documentId: { contains: q, mode: "insensitive" as const } } },
            { despacho: { nombre: { contains: q, mode: "insensitive" as const } } },
          ],
        }
      : {}),
  };
}

export default async function processRoutes(fastify: FastifyInstance) {
  fastify.addHook("preHandler", fastify.authenticate);

  // Matriz digital - RFP 2.2: reemplazo del Excel manual. Busqueda por
  // radicado/cedula/nombre/ciudad/despacho - inspirado en ICARUS.
  fastify.get("/api/processes", async (request) => {
    const query = request.query as Record<string, string | undefined>;
    return prisma.process.findMany({
      where: construirFiltroProcesos(query),
      include: { client: true, despacho: true, owner: { select: { id: true, fullName: true } } },
      orderBy: { updatedAt: "desc" },
    });
  });

  // Exportar a Excel con un clic (mismos filtros que la lista) - ICARUS.
  fastify.get("/api/processes/export.xlsx", async (request, reply) => {
    const query = request.query as Record<string, string | undefined>;
    const procesos = await prisma.process.findMany({
      where: construirFiltroProcesos(query),
      include: { client: true, despacho: true, owner: { select: { fullName: true } } },
      orderBy: { updatedAt: "desc" },
    });

    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet("Procesos");
    sheet.columns = [
      { header: "Radicado", key: "radicado", width: 26 },
      { header: "Cliente", key: "cliente", width: 28 },
      { header: "Documento cliente", key: "documento", width: 18 },
      { header: "Ciudad", key: "ciudad", width: 16 },
      { header: "Despacho", key: "despacho", width: 32 },
      { header: "Etapa procesal", key: "etapa", width: 16 },
      { header: "Cuantia", key: "cuantia", width: 16 },
      { header: "Estado", key: "estado", width: 10 },
      { header: "Asignado a", key: "owner", width: 20 },
      { header: "Ultima actuacion", key: "ultimaActuacion", width: 18 },
    ];
    for (const p of procesos) {
      sheet.addRow({
        radicado: p.radicado,
        cliente: p.client.fullName,
        documento: p.client.documentId ?? "",
        ciudad: p.ciudad ?? "",
        despacho: p.despacho?.nombre ?? "",
        etapa: p.etapaProcesal,
        cuantia: p.cuantia ? Number(p.cuantia) : "",
        estado: p.activo ? "Activo" : "Inactivo",
        owner: p.owner?.fullName ?? "",
        ultimaActuacion: p.ultimaActuacion ? p.ultimaActuacion.toISOString().slice(0, 10) : "",
      });
    }
    sheet.getRow(1).font = { bold: true };

    const buffer = await workbook.xlsx.writeBuffer();
    reply.header("Content-Type", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
    reply.header("Content-Disposition", `attachment; filename="matriz-digital-${Date.now()}.xlsx"`);
    return reply.send(Buffer.from(buffer));
  });

  // Carga masiva de procesos por Excel - inspirado en ICARUS. Columnas
  // esperadas: Radicado, Cliente (nombre exacto o se crea automaticamente),
  // Documento cliente (opcional, ayuda a emparejar), Cuantia (opcional),
  // Despacho (opcional, nombre exacto de uno ya registrado).
  fastify.post("/api/processes/import", async (request, reply) => {
    const file = await request.file();
    if (!file) return reply.code(400).send({ error: "Archivo Excel requerido" });

    const buffer = await file.toBuffer();
    const workbook = new ExcelJS.Workbook();
    // eslint-disable-next-line @typescript-eslint/no-explicit-any -- choque de tipos Buffer<ArrayBufferLike> entre @types/node duplicados
    await workbook.xlsx.load(buffer as any);
    const sheet = workbook.worksheets[0];
    if (!sheet) return reply.code(400).send({ error: "El archivo no tiene hojas" });

    // ExcelJS deja el indice 0 de `values` como un "hueco" (sparse array);
    // Array.from lo normaliza a un array denso antes de mapear, porque
    // findIndex() si visita los huecos (a diferencia de map/filter) y
    // truena con "Cannot read properties of undefined" si no se normaliza.
    const encabezados = Array.from(sheet.getRow(1).values as unknown[], (v) => String(v ?? "").trim().toLowerCase());
    const col = (nombre: string) => encabezados.findIndex((h) => h.includes(nombre));
    const idxRadicado = col("radicado");
    const idxCliente = col("cliente");
    const idxDocumento = col("documento");
    const idxCuantia = col("cuant");
    const idxDespacho = col("despacho");

    if (idxRadicado === -1 || idxCliente === -1) {
      return reply.code(400).send({ error: "El archivo debe tener al menos las columnas 'Radicado' y 'Cliente'" });
    }

    const detalle: Array<{ fila: number; radicado: string; estado: "exitoso" | "fallido" | "no_encontrado"; motivo?: string }> = [];
    let exitosos = 0;
    let fallidos = 0;
    let noEncontrados = 0;

    for (let fila = 2; fila <= sheet.rowCount; fila++) {
      const row = sheet.getRow(fila);
      const radicado = String(row.getCell(idxRadicado).value ?? "").trim();
      const nombreCliente = String(row.getCell(idxCliente).value ?? "").trim();
      if (!radicado && !nombreCliente) continue; // fila vacia

      if (!isRadicadoValido(radicado)) {
        detalle.push({ fila, radicado, estado: "fallido", motivo: "Radicado invalido (debe tener 23 digitos)" });
        fallidos++;
        continue;
      }

      const yaExiste = await prisma.process.findUnique({ where: { radicado } });
      if (yaExiste) {
        detalle.push({ fila, radicado, estado: "fallido", motivo: "Ya existe un proceso con ese radicado" });
        fallidos++;
        continue;
      }

      if (!nombreCliente) {
        detalle.push({ fila, radicado, estado: "no_encontrado", motivo: "Fila sin nombre de cliente" });
        noEncontrados++;
        continue;
      }

      const documento = idxDocumento !== -1 ? String(row.getCell(idxDocumento).value ?? "").trim() : "";
      let client = documento
        ? await prisma.client.findFirst({ where: { documentId: documento } })
        : await prisma.client.findFirst({ where: { fullName: { equals: nombreCliente, mode: "insensitive" } } });

      let clienteCreado = false;
      if (!client) {
        const clientId = randomUUID();
        client = await prisma.client.create({
          data: { id: clientId, fullName: nombreCliente, documentId: documento || undefined, s3Prefix: `clientes/${clientId}` },
        });
        await ensureFolder(client.s3Prefix);
        clienteCreado = true;
      }

      const nombreDespacho = idxDespacho !== -1 ? String(row.getCell(idxDespacho).value ?? "").trim() : "";
      const despacho = nombreDespacho
        ? await prisma.despacho.findFirst({ where: { nombre: { equals: nombreDespacho, mode: "insensitive" } } })
        : null;

      const cuantiaRaw = idxCuantia !== -1 ? row.getCell(idxCuantia).value : null;
      const cuantia = cuantiaRaw ? Number(cuantiaRaw) : undefined;

      try {
        const info = parseRadicado(radicado);
        const id = randomUUID();
        const s3Prefix = processPrefix(client.id, id);
        await prisma.process.create({
          data: {
            id,
            radicado,
            clientId: client.id,
            despachoId: despacho?.id,
            ciudad: info?.ciudad,
            cuantia: Number.isFinite(cuantia) ? cuantia : undefined,
            s3Prefix,
          },
        });
        await Promise.all(PROCESS_DOCUMENT_FOLDERS.map((carpeta) => ensureFolder(`${s3Prefix}/${carpeta}`)));

        detalle.push({
          fila,
          radicado,
          estado: "exitoso",
          motivo: clienteCreado ? `Cliente "${nombreCliente}" creado automaticamente` : undefined,
        });
        exitosos++;
      } catch (err) {
        detalle.push({ fila, radicado, estado: "fallido", motivo: err instanceof Error ? err.message : String(err) });
        fallidos++;
      }
    }

    const log = await prisma.importLog.create({
      data: {
        fileName: file.filename,
        total: exitosos + fallidos + noEncontrados,
        exitosos,
        fallidos,
        noEncontrados,
        detalle,
        createdById: request.user.sub,
      },
    });

    return reply.code(201).send(log);
  });

  fastify.get("/api/processes/import/history", async () => {
    return prisma.importLog.findMany({ orderBy: { createdAt: "desc" }, take: 50 });
  });

  fastify.get("/api/processes/:id", async (request, reply) => {
    const { id } = request.params as { id: string };
    const process = await prisma.process.findUnique({
      where: { id },
      include: {
        client: true,
        despacho: true,
        owner: { select: { id: true, fullName: true } },
        events: { orderBy: { fecha: "desc" } },
        documents: { orderBy: { uploadedAt: "desc" } },
        alerts: { orderBy: { createdAt: "desc" } },
        impulsos: { orderBy: { createdAt: "desc" } },
        evidencias: { orderBy: { capturedAt: "desc" } },
      },
    });
    if (!process) return reply.code(404).send({ error: "Proceso no encontrado" });
    return process;
  });

  fastify.get("/api/processes/evidencias/:id/download-url", async (request, reply) => {
    const { id } = request.params as { id: string };
    const evidencia = await prisma.scrapingEvidence.findUnique({ where: { id } });
    if (!evidencia) return reply.code(404).send({ error: "Evidencia no encontrada" });
    const url = await presignDownloadUrl(evidencia.s3Key);
    return reply.send({ url });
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
      ownerId?: string | null;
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
  // abogado fuerce una actualizacion inmediata desde el frontend. Con
  // reintentos automaticos (ICARUS: "sistema anti-fallas") si el portal
  // falla tecnicamente.
  fastify.post("/api/processes/:id/scrape", async (request, reply) => {
    const { id } = request.params as { id: string };
    const process = await prisma.process.findUnique({ where: { id } });
    if (!process) return reply.code(404).send({ error: "Proceso no encontrado" });

    await scrapingQueue.add("scraping-manual", { processId: process.id, radicado: process.radicado }, REINTENTOS_SCRAPING);
    return reply.code(202).send({ status: "encolado" });
  });
}
