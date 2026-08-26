// Clasificador logico por palabras clave para determinar la etapa procesal
// a partir del texto de una actuacion/anotacion. Ver RFP 2.2.

export type EtapaProcesalStr =
  | "ADMISION"
  | "PRUEBAS"
  | "ALEGATOS"
  | "SENTENCIA"
  | "EJECUCION"
  | "SIN_CLASIFICAR";

interface Regla {
  etapa: EtapaProcesalStr;
  palabrasClave: RegExp;
}

// El orden importa: se evalua de arriba hacia abajo y se retorna el primer
// match. Etapas mas "avanzadas" del proceso se listan primero para que un
// evento reciente domine sobre una etapa antigua ya superada.
const REGLAS: Regla[] = [
  { etapa: "EJECUCION", palabrasClave: /\b(ejecutori[ao]|cumplimiento de sentencia|liquidaci[oó]n del cr[eé]dito|mandamiento de pago|embargo)\b/i },
  { etapa: "SENTENCIA", palabrasClave: /\b(sentencia|fallo|decisi[oó]n de fondo)\b/i },
  { etapa: "ALEGATOS", palabrasClave: /\b(alegatos? de conclusi[oó]n|traslado para alegar)\b/i },
  { etapa: "PRUEBAS", palabrasClave: /\b(decreta(n)? pruebas|periodo probatorio|audiencia de pruebas|dictamen pericial)\b/i },
  { etapa: "ADMISION", palabrasClave: /\b(admite la demanda|auto admisorio|inadmisi[oó]n|se admite)\b/i },
];

export function clasificarEtapaProcesal(descripcion: string): EtapaProcesalStr {
  for (const regla of REGLAS) {
    if (regla.palabrasClave.test(descripcion)) return regla.etapa;
  }
  return "SIN_CLASIFICAR";
}

// Palabras clave que disparan alertas criticas de termino - RFP 2.5.
export const ALERTA_KEYWORDS: Record<"INADMISION" | "EJECUTORIA" | "TRASLADO", RegExp> = {
  INADMISION: /\binadmis/i,
  EJECUTORIA: /\bejecutori/i,
  TRASLADO: /\btraslado\b/i,
};

export function detectarAlertasEnTexto(descripcion: string): Array<"INADMISION" | "EJECUTORIA" | "TRASLADO"> {
  const encontradas: Array<"INADMISION" | "EJECUTORIA" | "TRASLADO"> = [];
  for (const [tipo, regex] of Object.entries(ALERTA_KEYWORDS) as Array<[
    "INADMISION" | "EJECUTORIA" | "TRASLADO",
    RegExp,
  ]>) {
    if (regex.test(descripcion)) encontradas.push(tipo);
  }
  return encontradas;
}
