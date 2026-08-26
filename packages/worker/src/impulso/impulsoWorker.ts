import { Worker, type Job } from "bullmq";
import { prisma, QUEUE_NAMES, impulsoPdfKey, putObject, type ImpulsoJobData } from "@judicial/shared";
import { connection } from "../lib/redis.js";
import { generarMemorialImpulsoPdf } from "./pdfTemplate.js";
import { crearBorradorCorreoImpulso } from "./emailDraft.js";

// Modulo de Impulso Procesal Automatizado - RFP 2.4: redacta el memorial y
// prepara el borrador de correo al despacho, sin que el abogado tenga que
// navegar manualmente el expediente.
async function procesarImpulsoJob(job: Job<ImpulsoJobData>): Promise<void> {
  const { processId } = job.data;

  const process = await prisma.process.findUnique({
    where: { id: processId },
    include: { client: true, despacho: true },
  });
  if (!process) throw new Error(`Proceso ${processId} no encontrado`);

  const pdfBuffer = await generarMemorialImpulsoPdf({
    radicado: process.radicado,
    despachoNombre: process.despacho?.nombre ?? "Despacho Judicial",
    ciudad: process.ciudad,
    clienteNombre: process.client.fullName,
    etapaProcesal: process.etapaProcesal,
    fecha: new Date(),
  });

  const fileName = `impulso-${process.radicado}-${Date.now()}.pdf`;
  const s3Key = impulsoPdfKey(process.s3Prefix, fileName);
  await putObject(s3Key, pdfBuffer, "application/pdf");

  const asunto = `Impulso procesal - Radicado ${process.radicado}`;
  const cuerpo = `Se adjunta memorial de impulso procesal para el radicado ${process.radicado}.`;

  const resultado = await crearBorradorCorreoImpulso({
    to: process.despacho?.correo ?? "",
    subject: asunto,
    text: cuerpo,
    attachmentFileName: fileName,
    attachmentContent: pdfBuffer,
  });

  await prisma.impulsoDraft.create({
    data: {
      processId,
      pdfS3Key: s3Key,
      correoPara: process.despacho?.correo,
      asunto,
      cuerpo: resultado.creado ? cuerpo : `${cuerpo}\n\n[AVISO: borrador de correo no creado automaticamente: ${resultado.motivo}]`,
      estado: "BORRADOR",
    },
  });

  console.log(
    `[impulso] Generado memorial para proceso ${processId}. Borrador de correo: ${resultado.creado ? "creado" : `omitido (${resultado.motivo})`}.`,
  );
}

export function startImpulsoWorker(): Worker<ImpulsoJobData> {
  return new Worker<ImpulsoJobData>(QUEUE_NAMES.IMPULSO, procesarImpulsoJob, { connection, concurrency: 2 });
}
