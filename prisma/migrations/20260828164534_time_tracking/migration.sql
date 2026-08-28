-- CreateTable
CREATE TABLE "TimeEntry" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "fecha" TIMESTAMP(3) NOT NULL,
    "ruta" TEXT NOT NULL,
    "rutaLabel" TEXT NOT NULL,
    "processId" TEXT NOT NULL DEFAULT '',
    "segundos" INTEGER NOT NULL DEFAULT 0,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "TimeEntry_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "TimeEntry_userId_idx" ON "TimeEntry"("userId");

-- CreateIndex
CREATE INDEX "TimeEntry_fecha_idx" ON "TimeEntry"("fecha");

-- CreateIndex
CREATE UNIQUE INDEX "TimeEntry_userId_fecha_ruta_processId_key" ON "TimeEntry"("userId", "fecha", "ruta", "processId");

-- AddForeignKey
ALTER TABLE "TimeEntry" ADD CONSTRAINT "TimeEntry_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
