import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Timer, Download, FileSpreadsheet, FileText, ShieldAlert } from "lucide-react";
import { apiClient } from "../api/client";
import { EmptyState } from "../components/EmptyState";
import { useAuth } from "../context/AuthContext";

interface UserOption {
  id: string;
  fullName: string;
}

interface SummaryRow {
  userId: string;
  usuario: string;
  segundos: number;
  duracion: string;
}

interface EntryRow {
  id: string;
  usuario: string;
  correo: string;
  fecha: string;
  ruta: string;
  rutaLabel: string;
  processId: string | null;
  radicado: string | null;
  segundos: number;
  duracion: string;
}

function hoyMenosDias(dias: number): string {
  const fecha = new Date(Date.now() - dias * 24 * 60 * 60 * 1000);
  return fecha.toISOString().slice(0, 10);
}

// Control de Tiempo de Uso - solo Administrador. Cuanto tiempo pasa cada
// abogado/asistente logueado, gestionando un proceso o en cada seccion.
export function TimeTrackingPage() {
  const { user } = useAuth();
  const [users, setUsers] = useState<UserOption[]>([]);
  const [userId, setUserId] = useState("");
  const [desde, setDesde] = useState(hoyMenosDias(7));
  const [hasta, setHasta] = useState(hoyMenosDias(0));
  const [summary, setSummary] = useState<SummaryRow[] | null>(null);
  const [entries, setEntries] = useState<EntryRow[] | null>(null);
  const [descargando, setDescargando] = useState<"xlsx" | "pdf" | null>(null);

  function filtros() {
    const params: Record<string, string> = { desde, hasta };
    if (userId) params.userId = userId;
    return params;
  }

  function reload() {
    const params = filtros();
    apiClient.get("/api/time-tracking/summary", { params }).then((res) => setSummary(res.data));
    apiClient.get("/api/time-tracking", { params }).then((res) => setEntries(res.data));
  }

  const esAdmin = user?.role === "ADMIN";

  useEffect(() => {
    if (!esAdmin) return;
    apiClient.get("/api/users").then((res) => setUsers(res.data));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [esAdmin]);

  useEffect(() => {
    if (!esAdmin) return;
    reload();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [esAdmin, userId, desde, hasta]);

  if (!esAdmin) {
    return (
      <div className="card">
        <EmptyState icon={ShieldAlert} title="Solo el Administrador puede ver esta sección" hint="Pídele a un administrador que consulte el tiempo de uso." />
      </div>
    );
  }

  async function handleExport(tipo: "xlsx" | "pdf") {
    setDescargando(tipo);
    try {
      const res = await apiClient.get(`/api/time-tracking/export.${tipo}`, { params: filtros(), responseType: "blob" });
      const url = window.URL.createObjectURL(new Blob([res.data]));
      const a = document.createElement("a");
      a.href = url;
      a.download = `tiempo-de-uso-${desde}-a-${hasta}.${tipo}`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
    } finally {
      setDescargando(null);
    }
  }

  const totalSegundos = summary?.reduce((acc, u) => acc + u.segundos, 0) ?? 0;

  return (
    <div>
      <div className="page-header">
        <div>
          <span className="eyebrow">Solo Administrador</span>
          <h2>Tiempo de Uso</h2>
          <p className="subtitle">Cuánto tiempo pasa cada usuario logueado gestionando cada proceso o sección de la app.</p>
        </div>
        <div className="form-actions">
          <button className="btn secondary" onClick={() => handleExport("xlsx")} disabled={descargando !== null}>
            {descargando === "xlsx" ? <span className="spinner" /> : <FileSpreadsheet size={14} />}
            Exportar Excel
          </button>
          <button className="btn secondary" onClick={() => handleExport("pdf")} disabled={descargando !== null}>
            {descargando === "pdf" ? <span className="spinner" /> : <FileText size={14} />}
            Exportar PDF
          </button>
        </div>
      </div>

      <div className="card" style={{ display: "flex", flexWrap: "wrap", gap: 12, alignItems: "flex-end" }}>
        <label style={{ display: "flex", flexDirection: "column", gap: 6, fontSize: 12.5, color: "var(--text-secondary)" }}>
          Usuario
          <select value={userId} onChange={(e) => setUserId(e.target.value)}>
            <option value="">Todos</option>
            {users.map((u) => (
              <option key={u.id} value={u.id}>
                {u.fullName}
              </option>
            ))}
          </select>
        </label>
        <label style={{ display: "flex", flexDirection: "column", gap: 6, fontSize: 12.5, color: "var(--text-secondary)" }}>
          Desde
          <input type="date" value={desde} onChange={(e) => setDesde(e.target.value)} />
        </label>
        <label style={{ display: "flex", flexDirection: "column", gap: 6, fontSize: 12.5, color: "var(--text-secondary)" }}>
          Hasta
          <input type="date" value={hasta} onChange={(e) => setHasta(e.target.value)} />
        </label>
      </div>

      <div className="card">
        <h3>Total por usuario</h3>
        {summary === null ? (
          <div className="loading-shell" style={{ minHeight: 100 }}>
            <span className="spinner" /> Cargando...
          </div>
        ) : summary.length === 0 ? (
          <EmptyState icon={Timer} title="Sin actividad registrada en este rango" />
        ) : (
          <div className="kpi-grid">
            {summary.map((u) => (
              <div className="kpi-card" key={u.userId}>
                <div className="kpi-icon navy">
                  <Timer strokeWidth={2.2} />
                </div>
                <div>
                  <div className="value">{u.duracion}</div>
                  <div className="label">{u.usuario}</div>
                </div>
              </div>
            ))}
            <div className="kpi-card">
              <div className="kpi-icon gold">
                <Download strokeWidth={2.2} />
              </div>
              <div>
                <div className="value">{formatearDuracion(totalSegundos)}</div>
                <div className="label">Total del equipo</div>
              </div>
            </div>
          </div>
        )}
      </div>

      <div className="card">
        <h3>Detalle por sección y fecha</h3>
        {entries === null ? (
          <div className="loading-shell" style={{ minHeight: 120 }}>
            <span className="spinner" /> Cargando...
          </div>
        ) : entries.length === 0 ? (
          <EmptyState icon={Timer} title="Sin registros en este rango" hint="El tiempo se contabiliza solo mientras el usuario tiene la pestaña abierta y activa." />
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Usuario</th>
                  <th>Fecha</th>
                  <th>Sección</th>
                  <th>Proceso</th>
                  <th>Tiempo</th>
                </tr>
              </thead>
              <tbody>
                {entries.map((e) => (
                  <tr key={e.id}>
                    <td>{e.usuario}</td>
                    <td>{new Date(e.fecha).toLocaleDateString("es-CO", { timeZone: "UTC" })}</td>
                    <td>
                      <span className="badge etapa">{e.rutaLabel}</span>
                    </td>
                    <td>{e.radicado && e.processId ? <Link to={`/procesos/${e.processId}`}>{e.radicado}</Link> : "—"}</td>
                    <td>{e.duracion}</td>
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

function formatearDuracion(segundos: number): string {
  const horas = Math.floor(segundos / 3600);
  const minutos = Math.floor((segundos % 3600) / 60);
  return `${horas}h ${minutos}m`;
}
