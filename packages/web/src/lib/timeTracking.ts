import { useEffect, useRef } from "react";
import { useLocation } from "react-router-dom";
import { apiClient } from "../api/client";

const INTERVALO_MS = 20000; // cada 20s, solo si la pestana esta visible y con foco

interface RutaResuelta {
  ruta: string;
  rutaLabel: string;
  processId?: string;
}

// Traduce la URL actual a una "seccion" para el reporte de tiempo de uso.
// El detalle de un proceso puntual se identifica aparte (processId) para
// poder reportar "tiempo gestionando el proceso X".
function resolverRuta(pathname: string): RutaResuelta {
  const procesoDetalle = pathname.match(/^\/procesos\/([^/]+)$/);
  if (procesoDetalle) {
    return { ruta: "/procesos/:id", rutaLabel: "Expediente de proceso", processId: procesoDetalle[1] };
  }
  if (pathname.startsWith("/procesos")) return { ruta: "/procesos", rutaLabel: "Matriz Digital" };
  if (pathname.match(/^\/clientes\/[^/]+$/)) return { ruta: "/clientes/:id", rutaLabel: "Detalle de cliente" };
  if (pathname.startsWith("/clientes")) return { ruta: "/clientes", rutaLabel: "Clientes" };
  if (pathname.startsWith("/fideicomisos")) return { ruta: "/fideicomisos", rutaLabel: "Fideicomisos" };
  if (pathname.startsWith("/alertas")) return { ruta: "/alertas", rutaLabel: "Alertas" };
  if (pathname.startsWith("/siigo")) return { ruta: "/siigo", rutaLabel: "SIIGO" };
  if (pathname.startsWith("/usuarios")) return { ruta: "/usuarios", rutaLabel: "Usuarios" };
  if (pathname.startsWith("/tiempos")) return { ruta: "/tiempos", rutaLabel: "Tiempo de uso" };
  return { ruta: "/", rutaLabel: "Tablero General" };
}

function pestanaActiva(): boolean {
  return document.visibilityState === "visible" && document.hasFocus();
}

// Contabiliza el tiempo de uso por usuario (RFP interno de control de
// gestion). Envia un pulso cada 20s SOLO si la pestana esta visible y con
// foco: si el usuario cambia de ventana/pestana o la cierra, simplemente
// dejan de llegar pulsos y el tiempo no se acumula (se "pausa" sola); al
// volver, los pulsos se retoman sin ninguna logica extra de pausa/resume.
export function useTimeTracking(enabled: boolean): void {
  const location = useLocation();
  const rutaRef = useRef(resolverRuta(location.pathname));
  rutaRef.current = resolverRuta(location.pathname);

  useEffect(() => {
    if (!enabled) return;

    const enviarPulso = () => {
      if (!pestanaActiva()) return;
      const { ruta, rutaLabel, processId } = rutaRef.current;
      apiClient
        .post("/api/time-tracking/heartbeat", { ruta, rutaLabel, processId, segundos: INTERVALO_MS / 1000 })
        .catch(() => {
          /* si falla un pulso no pasa nada, el siguiente lo compensa */
        });
    };

    const interval = setInterval(enviarPulso, INTERVALO_MS);
    return () => clearInterval(interval);
  }, [enabled]);
}
