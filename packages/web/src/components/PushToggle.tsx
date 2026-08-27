import { useEffect, useState } from "react";
import { Bell, BellRing, BellOff } from "lucide-react";
import { getExistingSubscription, isPushSupported, subscribeToPush } from "../lib/push";

export function PushToggle() {
  const [status, setStatus] = useState<"checking" | "unsupported" | "off" | "on" | "loading" | "error">("checking");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isPushSupported()) {
      setStatus("unsupported");
      return;
    }
    getExistingSubscription().then((sub) => setStatus(sub ? "on" : "off"));
  }, []);

  async function handleClick() {
    if (status !== "off" && status !== "error") return;
    setStatus("loading");
    setError(null);
    try {
      await subscribeToPush();
      setStatus("on");
    } catch (err: any) {
      setStatus("error");
      setError(err?.message ?? "No se pudo activar las notificaciones.");
    }
  }

  if (status === "unsupported") return null;

  if (status === "on") {
    return (
      <span className="status-pill ok" style={{ cursor: "default" }} title="Recibirás alertas como notificaciones del sistema">
        <BellRing size={13} /> Notificaciones activadas
      </span>
    );
  }

  return (
    <button
      className="btn secondary"
      style={{ padding: "7px 14px", fontSize: 12.5 }}
      onClick={handleClick}
      disabled={status === "checking" || status === "loading"}
      title={error ?? "Activar alertas push del navegador"}
    >
      {status === "loading" ? <span className="spinner" /> : status === "error" ? <BellOff size={14} /> : <Bell size={14} />}
      {status === "loading" ? "Activando..." : status === "error" ? "Reintentar" : "Activar notificaciones"}
    </button>
  );
}
