import { consultaUnificadaAdapter } from "./adapters/consultaUnificada.js";
import { sigloXxiAdapter, portalRegionalAdapter, superSociedadesAdapter, sicAdapter } from "./adapters/stubs.js";
import type { PortalAdapter } from "./types.js";

// Los "5 portales/mecanismos" de consulta exigidos por el RFP 2.3.
export const PORTAL_ADAPTERS: PortalAdapter[] = [
  consultaUnificadaAdapter,
  sigloXxiAdapter,
  portalRegionalAdapter,
  superSociedadesAdapter,
  sicAdapter,
];
