import { useEffect, useState, type FormEvent } from "react";
import { apiClient } from "../api/client";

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
  const [items, setItems] = useState<FideicomisoRow[]>([]);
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
        <h2>Estudios Preliminares de Fideicomisos</h2>
        <button className="btn" onClick={() => setShowForm((v) => !v)}>
          {showForm ? "Cancelar" : "Nuevo estudio"}
        </button>
      </div>

      {showForm && (
        <form className="card form-grid" onSubmit={handleSubmit} style={{ maxWidth: 640 }}>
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
          <button className="btn" type="submit">
            Guardar
          </button>
        </form>
      )}

      <div className="card">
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
                <td>{item.matriculaInmobiliaria ?? "-"}</td>
                <td>{item.viable === undefined || item.viable === null ? "Pendiente" : item.viable ? "Sí" : "No"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
