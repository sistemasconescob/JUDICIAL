import { useEffect, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { Plus, X, Users } from "lucide-react";
import { apiClient } from "../api/client";
import { EmptyState } from "../components/EmptyState";

interface ClientRow {
  id: string;
  fullName: string;
  email?: string;
  phone?: string;
  documentId?: string;
  createdAt: string;
}

export function ClientsPage() {
  const [clients, setClients] = useState<ClientRow[] | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ fullName: "", email: "", phone: "", documentId: "" });

  function reload() {
    apiClient.get("/api/clients").then((res) => setClients(res.data));
  }

  useEffect(reload, []);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    await apiClient.post("/api/clients", form);
    setForm({ fullName: "", email: "", phone: "", documentId: "" });
    setShowForm(false);
    reload();
  }

  return (
    <div>
      <div className="page-header">
        <div>
          <span className="eyebrow">Directorio</span>
          <h2>Clientes</h2>
          <p className="subtitle">Personas y empresas con procesos o estudios activos.</p>
        </div>
        <button className="btn" onClick={() => setShowForm((v) => !v)}>
          {showForm ? <X /> : <Plus />}
          {showForm ? "Cancelar" : "Nuevo cliente"}
        </button>
      </div>

      {showForm && (
        <form className="card form-grid" onSubmit={handleSubmit}>
          <label>
            Nombre completo
            <input required value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} />
          </label>
          <label>
            Correo
            <input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
          </label>
          <label>
            Teléfono
            <input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
          </label>
          <label>
            Cédula / NIT
            <input value={form.documentId} onChange={(e) => setForm({ ...form, documentId: e.target.value })} />
          </label>
          <div className="form-actions">
            <button className="btn" type="submit">
              Guardar cliente
            </button>
          </div>
        </form>
      )}

      <div className="card">
        {clients === null ? (
          <div className="loading-shell" style={{ minHeight: 120 }}>
            <span className="spinner" /> Cargando...
          </div>
        ) : clients.length === 0 ? (
          <EmptyState icon={Users} title="Aún no hay clientes registrados" hint="Créalos manualmente o dejá que la ingesta automática de correo los registre." />
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Nombre</th>
                  <th>Correo</th>
                  <th>Teléfono</th>
                  <th>Documento</th>
                </tr>
              </thead>
              <tbody>
                {clients.map((client) => (
                  <tr key={client.id}>
                    <td>
                      <Link to={`/clientes/${client.id}`}>{client.fullName}</Link>
                    </td>
                    <td>{client.email ?? "—"}</td>
                    <td>{client.phone ?? "—"}</td>
                    <td>{client.documentId ?? "—"}</td>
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
