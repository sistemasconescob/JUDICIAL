-- CreateTable
CREATE TABLE "ScrapingEvidence" (
    "id" TEXT NOT NULL,
    "processId" TEXT NOT NULL,
    "s3Key" TEXT NOT NULL,
    "fuente" "FuentePortal" NOT NULL,
    "capturedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ScrapingEvidence_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ImportLog" (
    "id" TEXT NOT NULL,
    "fileName" TEXT NOT NULL,
    "total" INTEGER NOT NULL,
    "exitosos" INTEGER NOT NULL,
    "fallidos" INTEGER NOT NULL,
    "noEncontrados" INTEGER NOT NULL,
    "detalle" JSONB NOT NULL,
    "createdById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ImportLog_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DailyDigest" (
    "id" TEXT NOT NULL,
    "fecha" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "actuacionesNuevas" INTEGER NOT NULL,
    "alertasNuevas" INTEGER NOT NULL,
    "procesosQuietos" INTEGER NOT NULL,
    "scrapingFallidos" INTEGER NOT NULL,
    "resumenTexto" TEXT NOT NULL,
    "enviadoEmail" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "DailyDigest_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "ScrapingEvidence_processId_idx" ON "ScrapingEvidence"("processId");

-- CreateIndex
CREATE INDEX "Process_ownerId_idx" ON "Process"("ownerId");

-- AddForeignKey
ALTER TABLE "ScrapingEvidence" ADD CONSTRAINT "ScrapingEvidence_processId_fkey" FOREIGN KEY ("processId") REFERENCES "Process"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
