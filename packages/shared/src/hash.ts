import { createHash } from "node:crypto";

// Hash usado para deduplicar actuaciones capturadas por scraping: el mismo
// juzgado suele repetir la actuacion en corridas diarias consecutivas.
export function hashEvento(fechaIso: string, descripcion: string): string {
  return createHash("sha256").update(`${fechaIso}::${descripcion.trim().toLowerCase()}`).digest("hex");
}
