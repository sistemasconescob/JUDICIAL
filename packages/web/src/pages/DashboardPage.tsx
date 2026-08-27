import { useEffect, useState } from "react";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from "recharts";
import { FolderKanban, Layers, TrendingUp, BellRing, FileCheck2, Clock3 } from "lucide-react";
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

type NumericSummaryKey = Exclude<keyof DashboardSummary, "porEtapa">;

const KPIS: Array<{
  key: NumericSummaryKey;
  label: string;
  icon: typeof FolderKanban;
  tone: "navy" | "gold" | "danger" | "success" | "violet";
  format?: (v: number) => string;
}> = [
  { key: "procesosActivos", label: "Procesos activos", icon: FolderKanban, tone: "navy" },
  { key: "procesosTotal", label: "Total de procesos", icon: Layers, tone: "gold" },
  { key: "casosIngresadosUltimos30", label: "Casos ingresados (30 días)", icon: TrendingUp, tone: "success" },
  { key: "alertasPendientes", label: "Alertas pendientes", icon: BellRing, tone: "danger" },
  { key: "efectividadImpulso", label: "Efectividad de impulso", icon: FileCheck2, tone: "violet", format: (v) => `${v}%` },
  { key: "procesosQuietos", label: "Procesos quietos (>30 días)", icon: Clock3, tone: "gold" },
];

const CHART_COLOR = "#1c3a6e";

export function DashboardPage() {
  const [summary, setSummary] = useState<DashboardSummary | null>(null);

  useEffect(() => {
    apiClient.get("/api/dashboard/summary").then((res) => setSummary(res.data));
  }, []);

  if (!summary) {
    return (
      <div className="loading-shell">
        <span className="spinner" />
        Cargando tablero...
      </div>
    );
  }

  return (
    <div>
      <div className="page-header">
        <div>
          <span className="eyebrow">Tiempo real</span>
          <h2>Tablero General de Control</h2>
          <p className="subtitle">Vista consolidada de ingresos, vencimientos y efectividad del impulso procesal.</p>
        </div>
      </div>

      <div className="kpi-grid">
        {KPIS.map((kpi) => (
          <div className="kpi-card" key={kpi.key}>
            <div className={`kpi-icon ${kpi.tone}`}>
              <kpi.icon strokeWidth={2.2} />
            </div>
            <div>
              <div className="value">{kpi.format ? kpi.format(summary[kpi.key] as number) : summary[kpi.key]}</div>
              <div className="label">{kpi.label}</div>
            </div>
          </div>
        ))}
      </div>

      <div className="card">
        <h3>Procesos por etapa procesal</h3>
        <ResponsiveContainer width="100%" height={280}>
          <BarChart data={summary.porEtapa}>
            <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" />
            <XAxis dataKey="etapa" tick={{ fontSize: 12, fill: "var(--text-secondary)" }} axisLine={{ stroke: "var(--color-border-strong)" }} />
            <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: "var(--text-secondary)" }} axisLine={{ stroke: "var(--color-border-strong)" }} />
            <Tooltip
              contentStyle={{ borderRadius: 10, border: "1px solid var(--color-border)", fontSize: 13 }}
              cursor={{ fill: "rgba(28,58,110,0.06)" }}
            />
            <Bar dataKey="total" fill={CHART_COLOR} radius={[6, 6, 0, 0]} maxBarSize={56} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
