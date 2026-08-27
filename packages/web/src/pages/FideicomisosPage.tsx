import { useEffect, useState, type FormEvent } from "react";
import { Plus, X, Landmark } from "lucide-react";
import { apiClient } from "../api/client";
import { EmptyState } from "../components/EmptyState";

interface FideicomisoRow {
  id: string;
  nombreProyecto: string;
  matriculaInmobiliaria?: string;
  viable?: boolean;
  client: { fullName: string };
}

interface ClientOption {
  id: string;
  fullName: string;
}

// Modulo de Estudios Preliminares de Fideicomisos Inmobiliarios - RFP 2.7.
export function FideicomisosPage() {
  const [items, setItems] = useState<FideicomisoRow[] | null>(null);
  const [clients, setClients] = useState<ClientOption[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({
    clientId: "",
    nombreProyecto: "",
    matriculaInmobiliaria: "",
    antecedentesPropiedad: "",
    gravamenes: "",
    pazYSalvos: "",
    viabilidadJuridica: "",
  });

  function reload() {
    apiClient.get("/api/fideicomisos").then((res) => setItems(res.data));
  }

  useEffect(() => {
    reload();
    apiClient.get("/api/clients").then((res) => setClients(res.data));
  }, []);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    await apiClient.post("/api/fideicomisos", form);
    setShowForm(false);
    reload();
  }

  return (
    <div>
      <div className="page-header">
        <div>
          <span className="eyebrow">Estudios previos</span>
          <h2>Estudios Preliminares de Fideicomisos</h2>
          <p className="subtitle">Antecedentes, gravámenes, paz y salvos y viabilidad jurídica antes de radicar.</p>
        </div>
        <button className="btn" onClick={() => setShowForm((v) => !v)}>
          {showForm ? <X /> : <Plus />}
          {showForm ? "Cancelar" : "Nuevo estudio"}
        </button>
      </div>

      {showForm && (
        <form className="card form-grid wide" onSubmit={handleSubmit}>
          <label>
            Cliente
            <select required value={form.clientId} onChange={(e) => setForm({ ...form, clientId: e.target.value })}>
              <option value="">Seleccione...</option>
              {clients.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.fullName}
                </option>
              ))}
            </select>
          </label>
          <label>
            Nombre del proyecto
            <input required value={form.nombreProyecto} onChange={(e) => setForm({ ...form, nombreProyecto: e.target.value })} />
          </label>
          <label>
            Matrícula inmobiliaria
            <input value={form.matriculaInmobiliaria} onChange={(e) => setForm({ ...form, matriculaInmobiliaria: e.target.value })} />
          </label>
          <label>
            Antecedentes de la propiedad
            <textarea rows={3} value={form.antecedentesPropiedad} onChange={(e) => setForm({ ...form, antecedentesPropiedad: e.target.value })} />
          </label>
          <label>
            Gravámenes
            <textarea rows={2} value={form.gravamenes} onChange={(e) => setForm({ ...form, gravamenes: e.target.value })} />
          </label>
          <label>
            Paz y salvos
            <textarea rows={2} value={form.pazYSalvos} onChange={(e) => setForm({ ...form, pazYSalvos: e.target.value })} />
          </label>
          <label>
            Viabilidad jurídica
            <textarea rows={2} value={form.viabilidadJuridica} onChange={(e) => setForm({ ...form, viabilidadJuridica: e.target.value })} />
          </label>
          <div className="form-actions">
            <button className="btn" type="submit">
              Guardar estudio
            </button>
          </div>
        </form>
      )}

      <div className="card">
        {items === null ? (
          <div className="loading-shell" style={{ minHeight: 120 }}>
            <span className="spinner" /> Cargando...
          </div>
        ) : items.length === 0 ? (
          <EmptyState icon={Landmark} title="Sin estudios registrados" hint="Crea el primer estudio preliminar antes de radicar un proyecto." />
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Proyecto</th>
                  <th>Cliente</th>
                  <th>Matrícula</th>
                  <th>Viable</th>
                </tr>
              </thead>
              <tbody>
                {items.map((item) => (
                  <tr key={item.id}>
                    <td>{item.nombreProyecto}</td>
                    <td>{item.client.fullName}</td>
                    <td>{item.matriculaInmobiliaria ?? "—"}</td>
                    <td>
                      <span className={`status-pill ${item.viable === undefined || item.viable === null ? "neutral" : item.viable ? "ok" : "fail"}`}>
                        {item.viable === undefined || item.viable === null ? "Pendiente" : item.viable ? "Sí" : "No"}
                      </span>
                    </td>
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
