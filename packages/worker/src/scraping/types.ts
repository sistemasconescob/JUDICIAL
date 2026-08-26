export interface ActuacionCapturada {
  fecha: Date;
  descripcion: string;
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
  // Debe devolver [] si el portal no tiene informacion para el radicado,
  // y lanzar un error solo si la consulta fallo tecnicamente (para permitir
  // reintentos / alertar del fallo del scraper).
  consultar(radicado: string): Promise<ActuacionCapturada[]>;
}
