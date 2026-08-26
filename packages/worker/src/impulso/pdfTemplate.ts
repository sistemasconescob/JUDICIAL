import { PDFDocument, StandardFonts, rgb } from "pdf-lib";

export interface DatosMemorialImpulso {
  radicado: string;
  despachoNombre: string;
  ciudad?: string | null;
  clienteNombre: string;
  etapaProcesal: string;
  fecha: Date;
}

function wrapText(text: string, maxCharsPerLine: number): string[] {
  const words = text.split(" ");
  const lines: string[] = [];
  let current = "";
  for (const word of words) {
    if ((current + " " + word).trim().length > maxCharsPerLine) {
      lines.push(current.trim());
      current = word;
    } else {
      current = `${current} ${word}`;
    }
  }
  if (current.trim()) lines.push(current.trim());
  return lines;
}

// Generacion Automatica de Memorandos de impulso procesal - RFP 2.4.
export async function generarMemorialImpulsoPdf(datos: DatosMemorialImpulso): Promise<Buffer> {
  const pdfDoc = await PDFDocument.create();
  const page = pdfDoc.addPage([612, 792]); // carta
  const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

  let y = 740;
  const margin = 72;

  page.drawText(`${datos.ciudad ?? ""}, ${datos.fecha.toLocaleDateString("es-CO")}`, {
    x: margin,
    y,
    size: 11,
    font,
  });
  y -= 40;

  page.drawText("Señores", { x: margin, y, size: 11, font });
  y -= 16;
  page.drawText(datos.despachoNombre, { x: margin, y, size: 11, font: fontBold });
  y -= 16;
  page.drawText("E.\tS.\tD.", { x: margin, y, size: 11, font });
  y -= 32;

  page.drawText(`Referencia: Radicado No. ${datos.radicado}`, { x: margin, y, size: 11, font: fontBold });
  y -= 32;

  const cuerpo =
    `Respetado(a) señor(a) Juez(a): en atención al proceso de la referencia, actualmente en etapa procesal de ` +
    `${datos.etapaProcesal}, y en calidad de apoderado(a) de ${datos.clienteNombre}, me permito solicitar ` +
    `respetuosamente se sirva impulsar el trámite correspondiente y, en caso de encontrarse pendiente alguna ` +
    `actuación de las partes, se informe lo pertinente para proceder en el término de ley.`;

  for (const line of wrapText(cuerpo, 95)) {
    page.drawText(line, { x: margin, y, size: 11, font });
    y -= 16;
  }

  y -= 32;
  page.drawText("Cordialmente,", { x: margin, y, size: 11, font });
  y -= 48;
  page.drawText("_______________________________", { x: margin, y, size: 11, font, color: rgb(0.3, 0.3, 0.3) });
  y -= 16;
  page.drawText("Apoderado(a) Judicial", { x: margin, y, size: 11, font });

  page.drawText("Documento generado automaticamente por la Plataforma de Gestion Judicial.", {
    x: margin,
    y: 40,
    size: 8,
    font,
    color: rgb(0.5, 0.5, 0.5),
  });

  const bytes = await pdfDoc.save();
  return Buffer.from(bytes);
}
