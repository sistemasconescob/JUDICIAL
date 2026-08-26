-- CreateEnum
CREATE TYPE "UserRole" AS ENUM ('ADMIN', 'ABOGADO', 'ASISTENTE');

-- CreateEnum
CREATE TYPE "EtapaProcesal" AS ENUM ('ADMISION', 'PRUEBAS', 'ALEGATOS', 'SENTENCIA', 'EJECUCION', 'SIN_CLASIFICAR');

-- CreateEnum
CREATE TYPE "TipoDocumento" AS ENUM ('MEMORIAL', 'TUTELA', 'AUTO', 'PRUEBA', 'NOTIFICACION', 'OTRO');

-- CreateEnum
CREATE TYPE "TipoAlerta" AS ENUM ('INADMISION', 'EJECUTORIA', 'TRASLADO', 'INACTIVIDAD');

-- CreateEnum
CREATE TYPE "CanalAlerta" AS ENUM ('EMAIL', 'WHATSAPP', 'PUSH');

-- CreateEnum
CREATE TYPE "EstadoEnvio" AS ENUM ('PENDIENTE', 'ENVIADO', 'FALLIDO');

-- CreateEnum
CREATE TYPE "FuentePortal" AS ENUM ('CONSULTA_UNIFICADA', 'SIGLO_XXI', 'PORTAL_REGIONAL', 'SUPERINTENDENCIA_SOCIEDADES', 'SUPERINTENDENCIA_INDUSTRIA_COMERCIO', 'KORUS', 'MANUAL');

-- CreateEnum
CREATE TYPE "EstadoImpulso" AS ENUM ('BORRADOR', 'LISTO', 'ENVIADO');

-- CreateTable
CREATE TABLE "User" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "fullName" TEXT NOT NULL,
    "role" "UserRole" NOT NULL DEFAULT 'ASISTENTE',
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PushSubscription" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "endpoint" TEXT NOT NULL,
    "p256dh" TEXT NOT NULL,
    "auth" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PushSubscription_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Client" (
    "id" TEXT NOT NULL,
    "fullName" TEXT NOT NULL,
    "email" TEXT,
    "phone" TEXT,
    "documentId" TEXT,
    "s3Prefix" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Client_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Despacho" (
    "id" TEXT NOT NULL,
    "nombre" TEXT NOT NULL,
    "ciudad" TEXT,
    "codigoDespacho" TEXT,
    "correo" TEXT,
    "telefono" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Despacho_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Process" (
    "id" TEXT NOT NULL,
    "radicado" TEXT NOT NULL,
    "clientId" TEXT NOT NULL,
    "despachoId" TEXT,
    "ciudad" TEXT,
    "etapaProcesal" "EtapaProcesal" NOT NULL DEFAULT 'SIN_CLASIFICAR',
    "cuantia" DECIMAL(18,2),
    "activo" BOOLEAN NOT NULL DEFAULT true,
    "s3Prefix" TEXT NOT NULL,
    "ownerId" TEXT,
    "ultimaActuacion" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Process_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ProcessEvent" (
    "id" TEXT NOT NULL,
    "processId" TEXT NOT NULL,
    "fecha" TIMESTAMP(3) NOT NULL,
    "descripcion" TEXT NOT NULL,
    "fuente" "FuentePortal" NOT NULL DEFAULT 'MANUAL',
    "hashDedupe" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ProcessEvent_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ProcessDocument" (
    "id" TEXT NOT NULL,
    "processId" TEXT NOT NULL,
    "tipo" "TipoDocumento" NOT NULL,
    "s3Key" TEXT NOT NULL,
    "fileName" TEXT NOT NULL,
    "mimeType" TEXT,
    "sizeBytes" INTEGER,
    "uploadedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ProcessDocument_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Alert" (
    "id" TEXT NOT NULL,
    "processId" TEXT NOT NULL,
    "eventId" TEXT,
    "tipo" "TipoAlerta" NOT NULL,
    "canal" "CanalAlerta" NOT NULL,
    "estado" "EstadoEnvio" NOT NULL DEFAULT 'PENDIENTE',
    "mensaje" TEXT NOT NULL,
    "errorDetalle" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "enviadoAt" TIMESTAMP(3),

    CONSTRAINT "Alert_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ImpulsoDraft" (
    "id" TEXT NOT NULL,
    "processId" TEXT NOT NULL,
    "pdfS3Key" TEXT NOT NULL,
    "correoPara" TEXT,
    "asunto" TEXT,
    "cuerpo" TEXT,
    "estado" "EstadoImpulso" NOT NULL DEFAULT 'BORRADOR',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ImpulsoDraft_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FideicomisoStudy" (
    "id" TEXT NOT NULL,
    "clientId" TEXT NOT NULL,
    "nombreProyecto" TEXT NOT NULL,
    "matriculaInmobiliaria" TEXT,
    "antecedentesPropiedad" TEXT,
    "gravamenes" TEXT,
    "pazYSalvos" TEXT,
    "viabilidadJuridica" TEXT,
    "viable" BOOLEAN,
    "s3Prefix" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "FideicomisoStudy_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SiigoSyncRecord" (
    "id" TEXT NOT NULL,
    "processId" TEXT,
    "siigoInvoiceId" TEXT,
    "concepto" TEXT NOT NULL,
    "valor" DECIMAL(18,2) NOT NULL,
    "tipo" TEXT NOT NULL,
    "sincronizadoAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "raw" JSONB,

    CONSTRAINT "SiigoSyncRecord_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "EmailIntake" (
    "id" TEXT NOT NULL,
    "clientId" TEXT,
    "fromAddress" TEXT NOT NULL,
    "subject" TEXT,
    "messageId" TEXT NOT NULL,
    "processedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "raw" JSONB,

    CONSTRAINT "EmailIntake_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");

-- CreateIndex
CREATE UNIQUE INDEX "PushSubscription_endpoint_key" ON "PushSubscription"("endpoint");

-- CreateIndex
CREATE UNIQUE INDEX "Despacho_codigoDespacho_key" ON "Despacho"("codigoDespacho");

-- CreateIndex
CREATE UNIQUE INDEX "Process_radicado_key" ON "Process"("radicado");

-- CreateIndex
CREATE INDEX "Process_despachoId_idx" ON "Process"("despachoId");

-- CreateIndex
CREATE INDEX "Process_activo_idx" ON "Process"("activo");

-- CreateIndex
CREATE INDEX "ProcessEvent_processId_fecha_idx" ON "ProcessEvent"("processId", "fecha");

-- CreateIndex
CREATE UNIQUE INDEX "ProcessEvent_processId_hashDedupe_key" ON "ProcessEvent"("processId", "hashDedupe");

-- CreateIndex
CREATE INDEX "ProcessDocument_processId_tipo_idx" ON "ProcessDocument"("processId", "tipo");

-- CreateIndex
CREATE INDEX "Alert_processId_idx" ON "Alert"("processId");

-- CreateIndex
CREATE INDEX "Alert_estado_idx" ON "Alert"("estado");

-- CreateIndex
CREATE INDEX "ImpulsoDraft_processId_idx" ON "ImpulsoDraft"("processId");

-- CreateIndex
CREATE UNIQUE INDEX "EmailIntake_messageId_key" ON "EmailIntake"("messageId");

-- AddForeignKey
ALTER TABLE "PushSubscription" ADD CONSTRAINT "PushSubscription_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Process" ADD CONSTRAINT "Process_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "Client"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Process" ADD CONSTRAINT "Process_despachoId_fkey" FOREIGN KEY ("despachoId") REFERENCES "Despacho"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Process" ADD CONSTRAINT "Process_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProcessEvent" ADD CONSTRAINT "ProcessEvent_processId_fkey" FOREIGN KEY ("processId") REFERENCES "Process"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProcessDocument" ADD CONSTRAINT "ProcessDocument_processId_fkey" FOREIGN KEY ("processId") REFERENCES "Process"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Alert" ADD CONSTRAINT "Alert_processId_fkey" FOREIGN KEY ("processId") REFERENCES "Process"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Alert" ADD CONSTRAINT "Alert_eventId_fkey" FOREIGN KEY ("eventId") REFERENCES "ProcessEvent"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ImpulsoDraft" ADD CONSTRAINT "ImpulsoDraft_processId_fkey" FOREIGN KEY ("processId") REFERENCES "Process"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FideicomisoStudy" ADD CONSTRAINT "FideicomisoStudy_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "Client"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EmailIntake" ADD CONSTRAINT "EmailIntake_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "Client"("id") ON DELETE SET NULL ON UPDATE CASCADE;
