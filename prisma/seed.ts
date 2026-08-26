import bcrypt from "bcryptjs";
import { PrismaClient } from "../packages/shared/src/generated/prisma/index.js";

const prisma = new PrismaClient();

async function main() {
  const adminEmail = "sistemas@conescob.international";
  const adminPassword = "CambiarInmediatamente123!";

  const admin = await prisma.user.upsert({
    where: { email: adminEmail },
    update: {},
    create: {
      email: adminEmail,
      passwordHash: await bcrypt.hash(adminPassword, 10),
      fullName: "Administrador Plataforma Judicial",
      role: "ADMIN",
    },
  });
  console.log(`Usuario admin listo: ${admin.email} (password inicial: ${adminPassword} - cambiarla despues del primer login)`);

  const despachos = [
    { nombre: "Juzgado 1 Civil del Circuito de Bogota", ciudad: "Bogota D.C.", correo: "j01cctobogota@cendoj.ramajudicial.gov.co" },
    { nombre: "Juzgado 3 Civil Municipal de Medellin", ciudad: "Medellin", correo: "j03cmalmedellin@cendoj.ramajudicial.gov.co" },
    { nombre: "Superintendencia de Sociedades - Grupo Procesos Concursales", ciudad: "Bogota D.C.", correo: "atencionalciudadano@supersociedades.gov.co" },
  ];

  for (const despacho of despachos) {
    const existente = await prisma.despacho.findFirst({ where: { nombre: despacho.nombre } });
    if (!existente) {
      await prisma.despacho.create({ data: despacho });
    }
  }

  console.log("Despachos de ejemplo cargados.");
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
