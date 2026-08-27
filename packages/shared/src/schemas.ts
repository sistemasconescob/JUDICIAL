import { z } from "zod";
import { isRadicadoValido } from "./radicado.js";

export const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(6),
});

export const createClientSchema = z.object({
  fullName: z.string().min(2),
  email: z.string().email().optional(),
  phone: z.string().optional(),
  documentId: z.string().optional(),
});

export const createProcessSchema = z.object({
  radicado: z.string().refine(isRadicadoValido, "El radicado debe tener 23 digitos"),
  clientId: z.string().uuid(),
  cuantia: z.number().nonnegative().optional(),
  despachoId: z.string().uuid().optional(),
});

export const createDespachoSchema = z.object({
  nombre: z.string().min(2),
  ciudad: z.string().optional(),
  codigoDespacho: z.string().optional(),
  correo: z.string().email().optional(),
  telefono: z.string().optional(),
});

export const createFideicomisoSchema = z.object({
  clientId: z.string().uuid(),
  nombreProyecto: z.string().min(2),
  matriculaInmobiliaria: z.string().optional(),
  antecedentesPropiedad: z.string().optional(),
  gravamenes: z.string().optional(),
  pazYSalvos: z.string().optional(),
  viabilidadJuridica: z.string().optional(),
  viable: z.boolean().optional(),
});

export const createProcessEventSchema = z.object({
  processId: z.string().uuid(),
  fecha: z.coerce.date(),
  descripcion: z.string().min(1),
  fuente: z
    .enum([
      "CONSULTA_UNIFICADA",
      "SIGLO_XXI",
      "PORTAL_REGIONAL",
      "SUPERINTENDENCIA_SOCIEDADES",
      "SUPERINTENDENCIA_INDUSTRIA_COMERCIO",
      "KORUS",
      "MANUAL",
    ])
    .default("MANUAL"),
});

export const siigoCredentialSchema = z.object({
  username: z.string().min(1),
  accessKey: z.string().min(1),
  partnerId: z.string().optional(),
});

export type SiigoCredentialInput = z.infer<typeof siigoCredentialSchema>;

export type LoginInput = z.infer<typeof loginSchema>;
export type CreateClientInput = z.infer<typeof createClientSchema>;
export type CreateProcessInput = z.infer<typeof createProcessSchema>;
export type CreateDespachoInput = z.infer<typeof createDespachoSchema>;
export type CreateFideicomisoInput = z.infer<typeof createFideicomisoSchema>;
export type CreateProcessEventInput = z.infer<typeof createProcessEventSchema>;
