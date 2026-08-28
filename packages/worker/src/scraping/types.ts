export interface ActuacionCapturada {
  fecha: Date;
  descripcion: string;
}

export interface ResultadoConsulta {
  actuaciones: ActuacionCapturada[];
  // Pantallazo del portal en el momento de la consulta, como evidencia/
  // respaldo legal (inspirado en ICARUS). Opcional: los adaptadores que no
  // usan un navegador (o que fallan antes de poder capturarlo) lo omiten.
  capturaPantalla?: Buffer;
}

export interface PortalAdapter {
  nombre: string;
  fuente:
    | "CONSULTA_UNIFICADA"
    | "SIGLO_XXI"
    | "PORTAL_REGIONAL"
    | "SUPERINTENDENCIA_SOCIEDADES"
    | "SUPERINTENDENCIA_INDUSTRIA_COMERCIO"
    | "KORUS";
  // Debe devolver actuaciones: [] si el portal no tiene informacion para el
  // radicado, y lanzar un error solo si la consulta fallo tecnicamente (para
  // permitir reintentos / alertar del fallo del scraper).
  consultar(radicado: string): Promise<ResultadoConsulta>;
}
