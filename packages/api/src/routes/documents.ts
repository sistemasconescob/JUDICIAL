import type { FastifyInstance } from "fastify";
import { prisma, documentKey, putObject, presignDownloadUrl } from "@judicial/shared";

export default async function documentRoutes(fastify: FastifyInstance) {
  fastify.addHook("preHandler", fastify.authenticate);

  // Subida de documentos al expediente (memoriales, tutelas, autos, pruebas,
  // notificaciones) - RFP 2.1.
  fastify.post("/api/processes/:id/documents", async (request, reply) => {
    const { id } = request.params as { id: string };
    const process = await prisma.process.findUnique({ where: { id } });
    if (!process) return reply.code(404).send({ error: "Proceso no encontrado" });

    const file = await request.file();
    if (!file) return reply.code(400).send({ error: "Archivo requerido" });

    const tipo = (file.fields.tipo as { value?: string } | undefined)?.value ?? "OTRO";
    const buffer = await file.toBuffer();
    const key = documentKey(process.s3Prefix, tipo as never, file.filename);
    await putObject(key, buffer, file.mimetype);

    const document = await prisma.processDocument.create({
      data: {
        processId: id,
        tipo: tipo as never,
        s3Key: key,
        fileName: file.filename,
        mimeType: file.mimetype,
        sizeBytes: buffer.length,
      },
    });

    return reply.code(201).send(document);
  });

  fastify.get("/api/documents/:id/download-url", async (request, reply) => {
    const { id } = request.params as { id: string };
    const document = await prisma.processDocument.findUnique({ where: { id } });
    if (!document) return reply.code(404).send({ error: "Documento no encontrado" });
    const url = await presignDownloadUrl(document.s3Key);
    return reply.send({ url });
  });
}
