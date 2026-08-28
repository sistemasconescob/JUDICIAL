import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { BellRing, Mail, RefreshCw, ChevronDown, ChevronUp } from "lucide-react";
import { apiClient } from "../api/client";
import { EmptyState } from "../components/EmptyState";

interface AlertRow {
  id: string;
  tipo: string;
  canal: string;
  estado: string;
  createdAt: string;
  process: { id: string; radicado: string; client: { fullName: string } };
}

interface DigestRow {
  id: string;
  fecha: string;
  actuacionesNuevas: number;
  alertasNuevas: number;
  procesosQuietos: number;
  scrapingFallidos: number;
  resumenTexto: string;
  enviadoEmail: boolean;
}

function statusToneClass(estado: string): string {
  if (estado === "ENVIADO") return "ok";
  if (estado === "FALLIDO") return "fail";
  return "warn";
}

// Reporte diario resumen (estilo ICARUS "7 a.m.") + alertas puntuales por evento.
function DailyDigestCard() {
  const [digests, setDigests] = useState<DigestRow[] | null>(null);
  const [generando, setGenerando] = useState(false);
  const [expandido, setExpandido] = useState(false);

  function reload() {
    apiClient.get("/api/digests").then((res) => setDigests(res.data));
  }

  useEffect(reload, []);

  async function handleGenerar() {
    setGenerando(true);
    await apiClient.post("/api/digests/generate");
    setTimeout(() => {
      reload();
      setGenerando(false);
    }, 4000);
  }

  const ultimo = digests?.[0];

  return (
    <div className="card">
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <h3 style={{ marginBottom: 0 }}>
          <Mail size={16} style={{ verticalAlign: -3, marginRight: 8 }} />
          Resumen diario
        </h3>
        <button className="btn secondary" onClick={handleGenerar} disabled={generando}>
          {generando ? <span className="spinner" /> : <RefreshCw size={14} />}
          {generando ? "Generando..." : "Generar ahora"}
        </button>
      </div>

      {digests === null ? (
        <div className="loading-shell" style={{ minHeight: 80 }}>
          <span className="spinner" /> Cargando...
        </div>
      ) : !ultimo ? (
        <EmptyState icon={Mail} title="Sin resúmenes generados" hint="Se genera automáticamente todos los días a las 7 a.m., o dispáralo manualmente." />
      ) : (
        <div>
          <div className="kpi-grid" style={{ marginTop: 14, marginBottom: 10 }}>
            <div className="kpi-card">
              <div className="value">{ultimo.actuacionesNuevas}</div>
              <div className="label">Actuaciones nuevas</div>
            </div>
            <div className="kpi-card">
              <div className="value">{ultimo.alertasNuevas}</div>
              <div className="label">Alertas generadas</div>
            </div>
            <div className="kpi-card">
              <div className="value">{ultimo.procesosQuietos}</div>
              <div className="label">Procesos quietos</div>
            </div>
            <div className="kpi-card">
              <div className="value">{ultimo.enviadoEmail ? "Sí" : "No"}</div>
              <div className="label">Enviado por correo</div>
            </div>
          </div>
          <button
            className="btn secondary"
            style={{ padding: "5px 12px", fontSize: 12.5 }}
            onClick={() => setExpandido((v) => !v)}
          >
            {expandido ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
            {expandido ? "Ocultar detalle" : "Ver detalle del último resumen"}
          </button>
          {expandido && (
            <pre
              style={{
                whiteSpace: "pre-wrap",
                fontSize: 12.5,
                background: "var(--color-surface-sunken)",
                padding: 14,
                borderRadius: 8,
                marginTop: 10,
                fontFamily: "inherit",
              }}
            >
              {ultimo.resumenTexto}
            </pre>
          )}
        </div>
      )}
    </div>
  );
}

export function AlertsPage() {
  const [alerts, setAlerts] = useState<AlertRow[] | null>(null);

  useEffect(() => {
    apiClient.get("/api/alerts").then((res) => setAlerts(res.data));
  }, []);

  return (
    <div>
      <div className="page-header">
        <div>
          <span className="eyebrow">Términos críticos</span>
          <h2>Alertas y Notificaciones</h2>
          <p className="subtitle">INADMISIÓN, EJECUTORIA, TRASLADO e inactividad, por Email, WhatsApp y Push.</p>
        </div>
      </div>

      <DailyDigestCard />

      <div className="card">
        {alerts === null ? (
          <div className="loading-shell" style={{ minHeight: 120 }}>
            <span className="spinner" /> Cargando...
          </div>
        ) : alerts.length === 0 ? (
          <EmptyState icon={BellRing} title="Sin alertas generadas" hint="Aparecerán aquí cuando el motor de alertas detecte un término crítico o inactividad." />
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Radicado</th>
                  <th>Cliente</th>
                  <th>Tipo</th>
                  <th>Canal</th>
                  <th>Estado</th>
                  <th>Fecha</th>
                </tr>
              </thead>
              <tbody>
                {alerts.map((a) => (
                  <tr key={a.id}>
                    <td>
                      <Link to={`/procesos/${a.process.id}`}>{a.process.radicado}</Link>
                    </td>
                    <td>{a.process.client.fullName}</td>
                    <td>
                      <span className={`badge alerta-${a.tipo}`}>{a.tipo}</span>
                    </td>
                    <td>{a.canal}</td>
                    <td>
                      <span className={`status-pill ${statusToneClass(a.estado)}`}>{a.estado}</span>
                    </td>
                    <td>{new Date(a.createdAt).toLocaleString("es-CO")}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
