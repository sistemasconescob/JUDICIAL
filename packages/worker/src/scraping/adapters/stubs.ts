import { env } from "../../env.js";
import type { PortalAdapter, ResultadoConsulta } from "../types.js";

// Adaptadores pendientes de activacion - RFP 2.3.
//
// Estos portales requieren credenciales/login (Siglo XXI, portales
// regionales) o son Superintendencias sin API publica (Supersociedades, SIC)
// que requieren un conector RPA a medida. No se pudieron validar selectors
// en vivo durante la construccion inicial. Para activarlos:
//   1) Completar las credenciales correspondientes en .env.
//   2) Reemplazar el cuerpo de `consultar()` siguiendo el mismo patron que
//      packages/worker/src/scraping/adapters/consultaUnificada.ts (Playwright:
//      login -> navegar -> buscar por radicado -> extraer tabla de actuaciones).
//   3) Registrar el adaptador en packages/worker/src/scraping/registry.ts.
//
// Mientras tanto, cada adaptador retorna [] (sin actuaciones) y registra en
// consola que fue omitido por falta de credenciales, para que el resto del
// pipeline (dedupe, alertas, dashboard) siga funcionando sin romperse.

function stubAdapter(
  nombre: string,
  fuente: PortalAdapter["fuente"],
  tieneCredenciales: () => boolean,
): PortalAdapter {
  return {
    nombre,
    fuente,
    async consultar(radicado: string): Promise<ResultadoConsulta> {
      if (!tieneCredenciales()) {
        console.warn(`[scraping] ${nombre}: omitido para radicado ${radicado} (credenciales no configuradas, adaptador pendiente de implementar).`);
        return { actuaciones: [] };
      }
      throw new Error(
        `[scraping] ${nombre}: credenciales configuradas pero el adaptador RPA todavia no esta implementado. Ver TODO en stubs.ts.`,
      );
    },
  };
}

export const sigloXxiAdapter = stubAdapter(
  "Siglo XXI",
  "SIGLO_XXI",
  () => Boolean(env.scraping.siglo21.user && env.scraping.siglo21.password),
);

export const portalRegionalAdapter = stubAdapter("Portal Regional", "PORTAL_REGIONAL", () => false);

export const superSociedadesAdapter = stubAdapter(
  "Superintendencia de Sociedades",
  "SUPERINTENDENCIA_SOCIEDADES",
  () => Boolean(env.scraping.superSociedades.user && env.scraping.superSociedades.password),
);

export const sicAdapter = stubAdapter(
  "Superintendencia de Industria y Comercio",
  "SUPERINTENDENCIA_INDUSTRIA_COMERCIO",
  () => Boolean(env.scraping.sic.user && env.scraping.sic.password),
);
