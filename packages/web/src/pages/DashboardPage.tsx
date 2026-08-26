import { useEffect, useState } from "react";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from "recharts";
import { apiClient } from "../api/client";

interface DashboardSummary {
  procesosActivos: number;
  procesosTotal: number;
  casosIngresadosUltimos30: number;
  alertasPendientes: number;
  efectividadImpulso: number;
  procesosQuietos: number;
  porEtapa: Array<{ etapa: string; total: number }>;
}

export function DashboardPage() {
  const [summary, setSummary] = useState<DashboardSummary | null>(null);

  useEffect(() => {
    apiClient.get("/api/dashboard/summary").then((res) => setSummary(res.data));
  }, []);

  if (!summary) return <p>Cargando tablero...</p>;

  return (
    <div>
      <div className="page-header">
        <h2>Tablero General de Control</h2>
      </div>

      <div className="kpi-grid">
        <div className="kpi-card">
          <div className="value">{summary.procesosActivos}</div>
          <div className="label">Procesos activos</div>
        </div>
        <div className="kpi-card">
          <div className="value">{summary.procesosTotal}</div>
          <div className="label">Total de procesos</div>
        </div>
        <div className="kpi-card">
          <div className="value">{summary.casosIngresadosUltimos30}</div>
          <div className="label">Casos ingresados (30 días)</div>
        </div>
        <div className="kpi-card">
          <div className="value">{summary.alertasPendientes}</div>
          <div className="label">Alertas pendientes</div>
        </div>
        <div className="kpi-card">
          <div className="value">{summary.efectividadImpulso}%</div>
          <div className="label">Efectividad de impulso</div>
        </div>
        <div className="kpi-card">
          <div className="value">{summary.procesosQuietos}</div>
          <div className="label">Procesos quietos (&gt;30 días)</div>
        </div>
      </div>

      <div className="card">
        <h3>Procesos por etapa procesal</h3>
        <ResponsiveContainer width="100%" height={280}>
          <BarChart data={summary.porEtapa}>
            <CartesianGrid strokeDasharray="3 3" />
            <XAxis dataKey="etapa" tick={{ fontSize: 12 }} />
            <YAxis allowDecimals={false} />
            <Tooltip />
            <Bar dataKey="total" fill="#1d4c8f" radius={[4, 4, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
