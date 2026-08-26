import { useEffect, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { apiClient } from "../api/client";

interface ClientRow {
  id: string;
  fullName: string;
  email?: string;
  phone?: string;
  documentId?: string;
  createdAt: string;
}

export function ClientsPage() {
  const [clients, setClients] = useState<ClientRow[]>([]);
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
        <h2>Clientes</h2>
        <button className="btn" onClick={() => setShowForm((v) => !v)}>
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
          <button className="btn" type="submit">
            Guardar
          </button>
        </form>
      )}

      <div className="card">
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
                <td>{client.email ?? "-"}</td>
                <td>{client.phone ?? "-"}</td>
                <td>{client.documentId ?? "-"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
