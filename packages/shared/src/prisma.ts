import { PrismaClient } from "./generated/prisma/index.js";

// Singleton compartido entre api y worker para evitar agotar el pool de
// conexiones de Postgres cuando ambos procesos importan @judicial/shared.
declare global {
  // eslint-disable-next-line no-var
  var __judicialPrisma: PrismaClient | undefined;
}

export const prisma: PrismaClient = globalThis.__judicialPrisma ?? new PrismaClient();

if (process.env.NODE_ENV !== "production") {
  globalThis.__judicialPrisma = prisma;
}

export * from "./generated/prisma/index.js";
