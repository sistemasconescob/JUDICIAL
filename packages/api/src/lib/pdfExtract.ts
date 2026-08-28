import { PDFParse } from "pdf-parse";
import { extraerRadicadoDeTexto } from "@judicial/shared";

export interface CamposExtraidosPdf {
  radicado: string | null;
  cuantia: number | null;
  despachoNombreDetectado: string | null;
  textoDetectado: boolean;
}

// Extrae el texto plano de un PDF. Solo funciona con PDFs generados
// digitalmente (texto seleccionable); un PDF que es unicamente una imagen
// escaneada devuelve texto vacio o casi vacio (requeriria OCR, no incluido).
export async function extraerTextoPdf(buffer: Buffer): Promise<string> {
  const parser = new PDFParse({ data: buffer });
  try {
    const resultado = await parser.getText();
    return resultado.text ?? "";
  } finally {
    await parser.destroy();
  }
}

const PATRON_DESPACHO = /(juzgado[^\n.;]{0,90}|tribunal superior[^\n.;]{0,90}|corte[^\n.;]{0,90})/i;
const PATRON_MONTO = /\$\s?[\d][\d.,]{3,}/g;

function normalizarMonto(texto: string): number {
  const soloDigitos = texto.replace(/[^\d]/g, "");
  return Number(soloDigitos);
}

// Heurísticas de extracción sobre texto de documentos judiciales
// colombianos (autos, demandas, notificaciones). No reemplaza la revisión
// del abogado: son datos "sugeridos" para pre-llenar el formulario de la
// Matriz Digital, nunca se guardan sin que el usuario confirme.
export function extraerCamposDeTexto(texto: string): CamposExtraidosPdf {
  const radicado = extraerRadicadoDeTexto(texto);

  const montosEncontrados = [...texto.matchAll(PATRON_MONTO)].map((m) => normalizarMonto(m[0]));
  const cuantia = montosEncontrados.length > 0 ? Math.max(...montosEncontrados) : null;

  const despachoMatch = texto.match(PATRON_DESPACHO);
  const despachoNombreDetectado = despachoMatch ? despachoMatch[0].replace(/\s+/g, " ").trim() : null;

  return {
    radicado,
    cuantia,
    despachoNombreDetectado,
    textoDetectado: texto.trim().length > 30,
  };
}
