import { env, tieneCredencialesSiigo } from "../env.js";

// Cliente de la API REST de SIIGO - RFP 2.6.
// Documentacion oficial: https://siigoapi.docs.apiary.io/
// Flujo: POST /auth con {username, access_key} -> access_token (Bearer),
// luego consultas autenticadas con header "Partner-Id".

interface SiigoAuthResponse {
  access_token: string;
}

export interface SiigoInvoice {
  id: string;
  name?: string;
  date?: string;
  total?: number;
  balance?: number;
  cost_center?: number;
}

let tokenCache: { token: string; expiresAt: number } | null = null;

async function autenticar(): Promise<string> {
  if (!tieneCredencialesSiigo()) {
    throw new Error("SIIGO_USERNAME/SIIGO_ACCESS_KEY no configurados: no se puede sincronizar con SIIGO.");
  }
  if (tokenCache && tokenCache.expiresAt > Date.now()) return tokenCache.token;

  const response = await fetch(`${env.siigo.baseUrl}/auth`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "Partner-Id": env.siigo.partnerId },
    body: JSON.stringify({ username: env.siigo.username, access_key: env.siigo.accessKey }),
  });

  if (!response.ok) {
    throw new Error(`Fallo autenticacion SIIGO (${response.status}): ${await response.text()}`);
  }

  const data = (await response.json()) as SiigoAuthResponse;
  tokenCache = { token: data.access_token, expiresAt: Date.now() + 23 * 60 * 60 * 1000 };
  return tokenCache.token;
}

export async function obtenerFacturasRecientes(): Promise<SiigoInvoice[]> {
  const token = await autenticar();
  const response = await fetch(`${env.siigo.baseUrl}/v1/invoices?page_size=50`, {
    headers: { Authorization: `Bearer ${token}`, "Partner-Id": env.siigo.partnerId },
  });

  if (!response.ok) {
    throw new Error(`Fallo consulta de facturas SIIGO (${response.status}): ${await response.text()}`);
  }

  const data = (await response.json()) as { results?: SiigoInvoice[] };
  return data.results ?? [];
}
