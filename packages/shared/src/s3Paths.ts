// Convenciones de nombres de carpeta en S3/MinIO - RFP 2.1
// cliente/{clientId}/... y cliente/{clientId}/proceso/{processId}/{tipoDocumento}/

import type { TipoDocumento as PrismaTipoDocumento } from "./generated/prisma/index.js";

export function clientPrefix(clientId: string): string {
  return `clientes/${clientId}`;
}

export function processPrefix(clientId: string, processId: string): string {
  return `${clientPrefix(clientId)}/procesos/${processId}`;
}

export function fideicomisoPrefix(clientId: string, fideicomisoId: string): string {
  return `${clientPrefix(clientId)}/fideicomisos/${fideicomisoId}`;
}

const CARPETA_POR_TIPO: Record<PrismaTipoDocumento, string> = {
  MEMORIAL: "memoriales",
  TUTELA: "tutelas",
  AUTO: "autos",
  PRUEBA: "pruebas",
  NOTIFICACION: "notificaciones",
  OTRO: "otros",
};

export function documentKey(processPrefixValue: string, tipo: PrismaTipoDocumento, fileName: string): string {
  return `${processPrefixValue}/${CARPETA_POR_TIPO[tipo]}/${Date.now()}-${fileName}`;
}

export function impulsoPdfKey(processPrefixValue: string, fileName: string): string {
  return `${processPrefixValue}/impulsos/${fileName}`;
}

// Subcarpetas creadas automaticamente al abrir un proceso nuevo - RFP 2.1.
export const PROCESS_DOCUMENT_FOLDERS = ["memoriales", "tutelas", "autos", "pruebas", "notificaciones", "impulsos"] as const;
