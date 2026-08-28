import { prisma } from "@judicial/shared";
import { env, tieneCredencialesSendgrid } from "../env.js";
import { enviarAlertaEmail } from "../alertas/channels/email.js";

// Reporte diario resumen (inspirado en ICARUS: "reporte de las 7 a.m."),
// complementario a las alertas puntuales por evento: un solo vistazo de todo
// lo que paso en las ultimas 24 horas, se envie o no el correo.
export async function generarYEnviarResumenDiario(): Promise<void> {
  const hace24h = new Date(Date.now() - 24 * 60 * 60 * 1000);

  const [actuacionesNuevas, alertasNuevas, procesosActivos, scrapingFallidos] = await Promise.all([
    prisma.processEvent.count({ where: { createdAt: { gte: hace24h } } }),
    prisma.alert.count({ where: { createdAt: { gte: hace24h } } }),
    prisma.process.findMany({
      where: { activo: true, ultimaActuacion: { lt: new Date(Date.now() - env.inactividadDias * 24 * 60 * 60 * 1000) } },
      select: { radicado: true },
    }),
    prisma.alert.count({ where: { createdAt: { gte: hace24h }, estado: "FALLIDO" } }),
  ]);

  const procesosNuevos = await prisma.process.count({ where: { createdAt: { gte: hace24h } } });

  const ultimasActuaciones = await prisma.processEvent.findMany({
    where: { createdAt: { gte: hace24h } },
    include: { process: { select: { radicado: true } } },
    orderBy: { createdAt: "desc" },
    take: 20,
  });

  const lineas = [
    `Resumen diario - ${new Date().toLocaleDateString("es-CO", { weekday: "long", year: "numeric", month: "long", day: "numeric" })}`,
    "",
    `- Actuaciones nuevas detectadas: ${actuacionesNuevas}`,
    `- Procesos nuevos registrados: ${procesosNuevos}`,
    `- Alertas generadas: ${alertasNuevas} (${scrapingFallidos} fallidas al enviar)`,
    `- Procesos quietos (sin actuaciones hace mas de ${env.inactividadDias} dias): ${procesosActivos.length}`,
    "",
  ];

  if (ultimasActuaciones.length > 0) {
    lineas.push("Ultimas actuaciones:");
    for (const evento of ultimasActuaciones) {
      lineas.push(`  * Radicado ${evento.process.radicado}: ${evento.descripcion.slice(0, 140)}`);
    }
  }

  if (procesosActivos.length > 0) {
    lineas.push("", "Procesos quietos a revisar:");
    for (const proceso of procesosActivos.slice(0, 20)) {
      lineas.push(`  * Radicado ${proceso.radicado}`);
    }
  }

  const resumenTexto = lineas.join("\n");

  let enviadoEmail = false;
  if (tieneCredencialesSendgrid() && env.sendgrid.alertToEmail) {
    try {
      await enviarAlertaEmail(env.sendgrid.alertToEmail, "Resumen diario - Plataforma de Gestión Judicial", resumenTexto);
      enviadoEmail = true;
    } catch (err) {
      console.error("[digest] No se pudo enviar el resumen diario por correo:", err);
    }
  } else {
    console.log("[digest] SENDGRID_API_KEY/ALERT_EMAIL_TO no configurados: el resumen queda solo guardado en la app.");
  }

  await prisma.dailyDigest.create({
    data: {
      actuacionesNuevas,
      alertasNuevas,
      procesosQuietos: procesosActivos.length,
      scrapingFallidos,
      resumenTexto,
      enviadoEmail,
    },
  });

  console.log(`[digest] Resumen diario generado (${actuacionesNuevas} actuaciones, ${alertasNuevas} alertas). Email enviado: ${enviadoEmail}.`);
}
