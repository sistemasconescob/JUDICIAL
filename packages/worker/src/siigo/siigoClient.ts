import { prisma, type SiigoCredentialInput } from "@judicial/shared";
import { env } from "../env.js";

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

// Las credenciales guardadas desde la pantalla "Conexion SIIGO" de la app
// (tabla IntegrationCredential) tienen prioridad sobre las variables de
// entorno del servidor, que quedan como respaldo para despliegues que
// prefieran configurar todo por archivo .env.
async function resolverCredenciales(): Promise<{ username: string; accessKey: string; partnerId: string }> {
  const credential = await prisma.integrationCredential.findUnique({ where: { provider: "SIIGO" } });
  if (credential) {
    const data = credential.data as SiigoCredentialInput;
    return { username: data.username, accessKey: data.accessKey, partnerId: data.partnerId ?? "" };
  }

  if (env.siigo.username && env.siigo.accessKey) {
    return { username: env.siigo.username, accessKey: env.siigo.accessKey, partnerId: env.siigo.partnerId };
  }

  throw new Error(
    "SIIGO no esta conectado: configuralo desde Administrador > SIIGO ('Conectar cuenta SIIGO') o via SIIGO_USERNAME/SIIGO_ACCESS_KEY en el servidor.",
  );
}

async function autenticar(): Promise<string> {
  if (tokenCache && tokenCache.expiresAt > Date.now()) return tokenCache.token;

  const { username, accessKey, partnerId } = await resolverCredenciales();

  const response = await fetch(`${env.siigo.baseUrl}/auth`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "Partner-Id": partnerId },
    body: JSON.stringify({ username, access_key: accessKey }),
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
  const { partnerId } = await resolverCredenciales();
  const response = await fetch(`${env.siigo.baseUrl}/v1/invoices?page_size=50`, {
    headers: { Authorization: `Bearer ${token}`, "Partner-Id": partnerId },
  });

  if (!response.ok) {
    throw new Error(`Fallo consulta de facturas SIIGO (${response.status}): ${await response.text()}`);
  }

  const data = (await response.json()) as { results?: SiigoInvoice[] };
  return data.results ?? [];
}
