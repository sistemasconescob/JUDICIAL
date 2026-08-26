import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { apiClient } from "../api/client";

interface AlertRow {
  id: string;
  tipo: string;
  canal: string;
  estado: string;
  createdAt: string;
  process: { id: string; radicado: string; client: { fullName: string } };
}

export function AlertsPage() {
  const [alerts, setAlerts] = useState<AlertRow[]>([]);

  useEffect(() => {
    apiClient.get("/api/alerts").then((res) => setAlerts(res.data));
  }, []);

  return (
    <div>
      <div className="page-header">
        <h2>Alertas y Notificaciones</h2>
      </div>
      <div className="card">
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
                <td>{a.estado}</td>
                <td>{new Date(a.createdAt).toLocaleString("es-CO")}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
