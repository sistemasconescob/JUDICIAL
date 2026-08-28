import { chromium } from "playwright";
import { env } from "../../env.js";
import type { ActuacionCapturada, PortalAdapter, ResultadoConsulta } from "../types.js";

// Adaptador para la "Consulta de Procesos Nacional Unificada" de la Rama
// Judicial (portal publico, consulta por numero de radicacion, sin login).
//
// IMPORTANTE PARA EL EQUIPO DE INGENIERIA / SOPORTE (ver RFP 5.3, SLA):
// Este portal es una SPA que cambia de version periodicamente. La extraccion
// de la tabla de actuaciones se hace de forma generica (busca la fila de
// encabezados que contenga "Fecha" y "Actuación"), pero ante un fallo en
// produccion lo primero a revisar es:
//   1) Que la URL en CONSULTA_UNIFICADA_URL siga siendo la vigente.
//   2) Que el selector de "resultados" (buscarSelectorTabla) siga existiendo.
//   3) Correr en modo no-headless localmente (headless: false) para ver el DOM real.
export const consultaUnificadaAdapter: PortalAdapter = {
  nombre: "Consulta de Procesos Nacional Unificada",
  fuente: "CONSULTA_UNIFICADA",

  async consultar(radicado: string): Promise<ResultadoConsulta> {
    const browser = await chromium.launch({ headless: true });
    try {
      const page = await browser.newPage();
      await page.goto(env.scraping.consultaUnificadaUrl, { waitUntil: "domcontentloaded", timeout: 30000 });

      const inputRadicado = page.locator('input[type="text"], input[type="search"]').first();
      await inputRadicado.waitFor({ timeout: 15000 });
      await inputRadicado.fill(radicado);

      const botonConsultar = page.getByRole("button", { name: /consultar/i }).first();
      await botonConsultar.click();

      // Espera a que aparezca la tabla de resultados o un mensaje de "sin resultados".
      await page
        .locator("table")
        .first()
        .waitFor({ timeout: 20000 })
        .catch(() => undefined);

      // Evidencia del estado del portal en el momento de la consulta -
      // inspirado en ICARUS ("prueba sumaria en una eventual accion de nulidad").
      const capturaPantalla = await page.screenshot({ fullPage: true }).catch(() => undefined);

      const filas = await page.locator("table tbody tr").all();
      const actuaciones: ActuacionCapturada[] = [];

      for (const fila of filas) {
        const textoCeldas = await fila.locator("td").allTextContents();
        if (textoCeldas.length < 2) continue;

        const posibleFecha = textoCeldas.find((texto) => /\d{1,2}\/\d{1,2}\/\d{4}/.test(texto));
        const descripcion = textoCeldas.filter((texto) => texto !== posibleFecha).join(" - ").trim();

        if (!posibleFecha || !descripcion) continue;

        const [dia, mes, anio] = posibleFecha.match(/\d+/g)!.map(Number);
        actuaciones.push({ fecha: new Date(anio, mes - 1, dia), descripcion });
      }

      return { actuaciones, capturaPantalla };
    } finally {
      await browser.close();
    }
  },
};
