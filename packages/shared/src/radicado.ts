// Parser del Numero Unico de Radicacion (NUR) de 23 digitos usado por la
// Rama Judicial colombiana. Ver RFP 2.2 - "Ciudad / Municipio" y
// "Juzgado / Despacho" se derivan automaticamente de este numero.
//
// Estructura (23 digitos):
//   [0-4]   codigo DANE del municipio (5 digitos)
//   [5-8]   codigo de la entidad/despacho judicial (4 digitos)
//   [9-10]  codigo del tipo de proceso (2 digitos)
//   [11-14] anio de radicacion (4 digitos)
//   [15-19] consecutivo del proceso (5 digitos)
//   [20-22] codigo de instancia / recurso (3 digitos)

export interface RadicadoParsed {
  radicado: string;
  codigoMunicipio: string;
  ciudad: string;
  codigoDespacho: string;
  codigoTipoProceso: string;
  anioRadicacion: string;
  consecutivo: string;
  codigoInstancia: string;
}

// Mapa reducido de codigos DANE frecuentes. Ampliar con el listado oficial
// del DANE segun se necesiten mas ciudades.
export const DANE_MUNICIPIO_A_CIUDAD: Record<string, string> = {
  "11001": "Bogota D.C.",
  "05001": "Medellin",
  "76001": "Cali",
  "08001": "Barranquilla",
  "13001": "Cartagena",
  "68001": "Bucaramanga",
  "05266": "Envigado",
  "76520": "Palmira",
  "17001": "Manizales",
  "66001": "Pereira",
  "73001": "Ibague",
  "54001": "Cucuta",
  "escaneado": "No identificado",
};

export const RADICADO_REGEX = /^\d{23}$/;

export function isRadicadoValido(radicado: string): boolean {
  return RADICADO_REGEX.test(radicado.trim());
}

// Busca un radicado de 23 digitos "suelto" dentro de un texto libre (ej. el
// asunto o cuerpo de un correo entrante) - RFP 2.1: permite aperturar el
// proceso automaticamente cuando el cliente ya escribe su radicado al pedir
// el servicio, sin pasar por el formulario manual de la Matriz Digital.
const RADICADO_EN_TEXTO_REGEX = /\b\d{23}\b/;

export function extraerRadicadoDeTexto(texto: string): string | null {
  const match = texto.match(RADICADO_EN_TEXTO_REGEX);
  return match ? match[0] : null;
}

export function parseRadicado(radicadoRaw: string): RadicadoParsed | null {
  const radicado = radicadoRaw.trim();
  if (!isRadicadoValido(radicado)) return null;

  const codigoMunicipio = radicado.slice(0, 5);
  const codigoDespacho = radicado.slice(5, 9);
  const codigoTipoProceso = radicado.slice(9, 11);
  const anioRadicacion = radicado.slice(11, 15);
  const consecutivo = radicado.slice(15, 20);
  const codigoInstancia = radicado.slice(20, 23);

  return {
    radicado,
    codigoMunicipio,
    ciudad: DANE_MUNICIPIO_A_CIUDAD[codigoMunicipio] ?? "No identificado",
    codigoDespacho,
    codigoTipoProceso,
    anioRadicacion,
    consecutivo,
    codigoInstancia,
  };
}
