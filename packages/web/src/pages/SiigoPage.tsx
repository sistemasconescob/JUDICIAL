import { useEffect, useState, type FormEvent } from "react";
import { RefreshCw, Wallet, Link2, Unlink, CheckCircle2 } from "lucide-react";
import { apiClient } from "../api/client";
import { EmptyState } from "../components/EmptyState";
import { useAuth } from "../context/AuthContext";

interface SiigoRecord {
  id: string;
  concepto: string;
  valor: string;
  tipo: string;
  sincronizadoAt: string;
}

interface SiigoSettings {
  configured: boolean;
  source: "app" | "env" | "none";
  username?: string;
  partnerId?: string | null;
  updatedAt?: string;
}

// Conexion con la cuenta de SIIGO ("vincular cuenta") - solo Administrador.
function SiigoConnectionCard() {
  const [settings, setSettings] = useState<SiigoSettings | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ username: "", accessKey: "", partnerId: "" });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function reload() {
    apiClient.get("/api/siigo/settings").then((res) => setSettings(res.data));
  }

  useEffect(reload, []);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setSaving(true);
    try {
      await apiClient.put("/api/siigo/settings", {
        username: form.username,
        accessKey: form.accessKey,
        partnerId: form.partnerId || undefined,
      });
      setForm({ username: "", accessKey: "", partnerId: "" });
      setShowForm(false);
      reload();
    } catch (err: any) {
      const flat = err?.response?.data?.error;
      const fieldMsgs = flat ? Object.values(flat.fieldErrors ?? {}).flat() : [];
      const allMsgs = [...(flat?.formErrors ?? []), ...fieldMsgs];
      setError(allMsgs.length > 0 ? allMsgs.join(", ") : "No se pudo guardar la conexión.");
    } finally {
      setSaving(false);
    }
  }

  async function handleDisconnect() {
    await apiClient.delete("/api/siigo/settings");
    reload();
  }

  if (!settings) return null;

  return (
    <div className="card">
      <h3>
        <Link2 size={16} style={{ verticalAlign: -3, marginRight: 8 }} />
        Conexión con SIIGO
      </h3>

      {settings.configured ? (
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 12 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <span className="status-pill ok">
              <CheckCircle2 size={13} /> Conectado
            </span>
            <span style={{ fontSize: 13.5, color: "var(--text-secondary)" }}>
              Usuario <strong>{settings.username}</strong>
              {settings.source === "env" ? " (configurado por variables de entorno del servidor)" : ""}
            </span>
          </div>
          {settings.source === "app" && (
            <button className="btn secondary" onClick={handleDisconnect}>
              <Unlink size={14} /> Desconectar
            </button>
          )}
        </div>
      ) : (
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 12 }}>
          <span className="status-pill neutral">No conectado</span>
          <button className="btn" onClick={() => setShowForm((v) => !v)}>
            <Link2 size={14} /> {showForm ? "Cancelar" : "Conectar cuenta SIIGO"}
          </button>
        </div>
      )}

      {showForm && (
        <form className="form-grid" onSubmit={handleSubmit} style={{ marginTop: 18 }}>
          <label>
            Usuario SIIGO
            <input required value={form.username} onChange={(e) => setForm({ ...form, username: e.target.value })} />
          </label>
          <label>
            Llave de acceso (Access Key)
            <input type="password" required value={form.accessKey} onChange={(e) => setForm({ ...form, accessKey: e.target.value })} />
          </label>
          <label>
            Partner ID (opcional)
            <input value={form.partnerId} onChange={(e) => setForm({ ...form, partnerId: e.target.value })} />
          </label>
          {error && <span className="error-text">{error}</span>}
          <div className="form-actions">
            <button className="btn" type="submit" disabled={saving}>
              {saving ? "Guardando..." : "Guardar y conectar"}
            </button>
          </div>
        </form>
      )}

      <p style={{ fontSize: 12, color: "var(--text-muted)", marginTop: 14, marginBottom: 0 }}>
        El usuario y la llave de acceso se generan dentro de tu cuenta de SIIGO Nube en Configuración → Usuarios →
        Integraciones API. La llave nunca se vuelve a mostrar una vez guardada.
      </p>
    </div>
  );
}

// Integracion con SIIGO Contable - RFP 2.6.
export function SiigoPage() {
  const { user } = useAuth();
  const [records, setRecords] = useState<SiigoRecord[] | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  function reload() {
    apiClient.get("/api/siigo/records").then((res) => setRecords(res.data));
  }

  useEffect(reload, []);

  async function handleSync() {
    setMessage(null);
    try {
      await apiClient.post("/api/siigo/sync", {});
      setMessage("Sincronización con SIIGO encolada.");
    } catch {
      setMessage("No se pudo encolar la sincronización.");
    }
  }

  return (
    <div>
      <div className="page-header">
        <div>
          <span className="eyebrow">Contabilidad</span>
          <h2>Conciliación SIIGO</h2>
          <p className="subtitle">Honorarios, costos judiciales y provisión de contingencias.</p>
        </div>
        <button className="btn" onClick={handleSync}>
          <RefreshCw />
          Sincronizar ahora
        </button>
      </div>

      {user?.role === "ADMIN" && <SiigoConnectionCard />}

      {message && <div className="info-banner">{message}</div>}
      <div className="card">
        {records === null ? (
          <div className="loading-shell" style={{ minHeight: 120 }}>
            <span className="spinner" /> Cargando...
          </div>
        ) : records.length === 0 ? (
          <EmptyState icon={Wallet} title="Sin registros sincronizados" hint="Corre la sincronización para traer honorarios y costos desde SIIGO." />
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Concepto</th>
                  <th>Tipo</th>
                  <th>Valor</th>
                  <th>Sincronizado</th>
                </tr>
              </thead>
              <tbody>
                {records.map((r) => (
                  <tr key={r.id}>
                    <td>{r.concepto}</td>
                    <td>{r.tipo}</td>
                    <td>{r.valor}</td>
                    <td>{new Date(r.sincronizadoAt).toLocaleString("es-CO")}</td>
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
