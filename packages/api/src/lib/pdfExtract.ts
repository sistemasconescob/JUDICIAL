import { PDFParse } from "pdf-parse";
import { createWorker, type Worker as TesseractWorker } from "tesseract.js";
import { extraerRadicadoDeTexto } from "@judicial/shared";

export interface CamposExtraidosPdf {
  radicado: string | null;
  cuantia: number | null;
  despachoNombreDetectado: string | null;
  textoDetectado: boolean;
  ocrUsado: boolean;
}

const UMBRAL_TEXTO_MINIMO = 30; // por debajo de esto se asume PDF escaneado
const PAGINAS_MAX_OCR = 4; // limite de paginas a pasar por OCR (radicado/despacho suelen salir al inicio)

let ocrWorkerPromise: Promise<TesseractWorker> | null = null;

// El worker de Tesseract carga el modelo de idioma (~15MB, se descarga una
// sola vez y queda en cache local) y corre en un worker_thread de Node, asi
// que no bloquea el event loop de la API mientras hace OCR.
function obtenerOcrWorker(): Promise<TesseractWorker> {
  if (!ocrWorkerPromise) {
    ocrWorkerPromise = createWorker("spa");
  }
  return ocrWorkerPromise;
}

async function ocrDeImagen(buffer: Buffer): Promise<string> {
  const worker = await obtenerOcrWorker();
  const { data } = await worker.recognize(buffer);
  return data.text ?? "";
}

// Extrae el texto de un PDF. Primero intenta el texto embebido (PDFs
// generados digitalmente); si sale practicamente vacio, asume que es un
// escaneo/imagen y cae a OCR (Tesseract) sobre las primeras paginas
// renderizadas como PNG. El OCR es mas lento y menos preciso que el texto
// nativo, asi que el resultado siempre debe revisarse antes de guardar.
// pdf-parse intercala separadores como "-- 1 of 3 --" entre paginas; no
// aportan nada a las heuristicas de extraccion ni al texto que se le muestra
// al abogado, asi que se limpian.
function limpiarMarcadoresDePagina(texto: string): string {
  return texto.replace(/--\s*\d+\s*of\s*\d+\s*--/gi, "").replace(/\n{3,}/g, "\n\n").trim();
}

export async function extraerTextoPdf(buffer: Buffer): Promise<{ texto: string; ocrUsado: boolean }> {
  const parser = new PDFParse({ data: buffer });
  try {
    const resultadoTexto = await parser.getText();
    const texto = resultadoTexto.text ?? "";
    if (texto.trim().length >= UMBRAL_TEXTO_MINIMO) {
      return { texto: limpiarMarcadoresDePagina(texto), ocrUsado: false };
    }

    console.log("[pdf-extract] PDF sin texto embebido suficiente, intentando OCR...");
    const screenshot = await parser.getScreenshot({ scale: 2, partial: paginasParaOcr(resultadoTexto) });
    const textosOcr = await Promise.all(
      screenshot.pages.map((pagina) => ocrDeImagen(Buffer.from(pagina.data))),
    );
    return { texto: limpiarMarcadoresDePagina(textosOcr.join("\n")), ocrUsado: true };
  } finally {
    await parser.destroy();
  }
}

function paginasParaOcr(resultadoTexto: { pages?: unknown[] }): number[] {
  const totalPaginas = resultadoTexto.pages?.length ?? 1;
  const cantidad = Math.min(totalPaginas, PAGINAS_MAX_OCR);
  return Array.from({ length: cantidad }, (_, i) => i + 1);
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
export function extraerCamposDeTexto(texto: string, ocrUsado: boolean): CamposExtraidosPdf {
  const radicado = extraerRadicadoDeTexto(texto);

  const montosEncontrados = [...texto.matchAll(PATRON_MONTO)].map((m) => normalizarMonto(m[0]));
  const cuantia = montosEncontrados.length > 0 ? Math.max(...montosEncontrados) : null;

  const despachoMatch = texto.match(PATRON_DESPACHO);
  const despachoNombreDetectado = despachoMatch ? despachoMatch[0].replace(/\s+/g, " ").trim() : null;

  return {
    radicado,
    cuantia,
    despachoNombreDetectado,
    textoDetectado: texto.trim().length > UMBRAL_TEXTO_MINIMO,
    ocrUsado,
  };
}

export interface CamposExtraidosFideicomiso {
  matriculaInmobiliaria: string | null;
  antecedentesPropiedad: string | null;
  gravamenes: string | null;
  pazYSalvos: string | null;
  textoDetectado: boolean;
  ocrUsado: boolean;
}

// Folio de Matricula Inmobiliaria colombiano: 2-3 digitos de la oficina de
// registro + letra opcional + guion + 4-8 digitos consecutivos (ej. "50N-1234567").
const PATRON_MATRICULA_CON_ETIQUETA = /matr[ií]cula[^\n]{0,40}?(\d{2,3}[A-Za-z]{0,2}-\d{4,8})/i;
const PATRON_MATRICULA_GENERICO = /\b\d{2,3}[A-Za-z]{1,2}-\d{4,8}\b/;

const PALABRAS_GRAVAMEN = /(hipoteca|embargo|patrimonio de familia|limitaci[oó]n(?: al)? dominio|servidumbre|afectaci[oó]n a vivienda familiar)[^\n]{0,120}/gi;
const PATRON_PAZ_SALVO = /paz y salvo[^\n.;]{0,150}/i;

const LIMITE_ANTECEDENTES = 2500; // caracteres; el resto queda en el PDF adjunto, no hace falta copiarlo todo

// Heurísticas para el Estudio Preliminar de Fideicomiso (certificado de
// tradicion y libertad u otro documento del inmueble) - RFP 2.7. Igual que
// con los procesos judiciales, son datos "sugeridos": el abogado siempre
// revisa y edita antes de guardar el estudio.
export function extraerCamposFideicomiso(texto: string, ocrUsado: boolean): CamposExtraidosFideicomiso {
  const matriculaMatch = texto.match(PATRON_MATRICULA_CON_ETIQUETA) ?? texto.match(PATRON_MATRICULA_GENERICO);
  const matriculaInmobiliaria = matriculaMatch ? (matriculaMatch[1] ?? matriculaMatch[0]) : null;

  const gravamenesEncontrados = [...texto.matchAll(PALABRAS_GRAVAMEN)].map((m) => m[0].replace(/\s+/g, " ").trim());
  const gravamenes = gravamenesEncontrados.length > 0 ? gravamenesEncontrados.slice(0, 5).join("\n") : null;

  const pazYSalvoMatch = texto.match(PATRON_PAZ_SALVO);
  const pazYSalvos = pazYSalvoMatch ? pazYSalvoMatch[0].replace(/\s+/g, " ").trim() : null;

  const textoLimpio = texto.replace(/[ \t]+/g, " ").trim();
  const antecedentesPropiedad = textoLimpio.length > 0 ? textoLimpio.slice(0, LIMITE_ANTECEDENTES) : null;

  return {
    matriculaInmobiliaria,
    antecedentesPropiedad,
    gravamenes,
    pazYSalvos,
    textoDetectado: texto.trim().length > UMBRAL_TEXTO_MINIMO,
    ocrUsado,
  };
}
