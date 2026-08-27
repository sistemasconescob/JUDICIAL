import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { BellRing } from "lucide-react";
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

function statusToneClass(estado: string): string {
  if (estado === "ENVIADO") return "ok";
  if (estado === "FALLIDO") return "fail";
  return "warn";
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
