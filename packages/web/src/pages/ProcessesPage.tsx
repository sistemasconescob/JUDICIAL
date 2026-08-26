import { useEffect, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { apiClient } from "../api/client";

interface ProcessRow {
  id: string;
  radicado: string;
  ciudad?: string;
  etapaProcesal: string;
  activo: boolean;
  cuantia?: string;
  client: { fullName: string };
  despacho?: { nombre: string } | null;
}

interface ClientOption {
  id: string;
  fullName: string;
}

// Matriz Digital de Clasificacion - RFP 2.2 (reemplaza el Excel manual).
export function ProcessesPage() {
  const [processes, setProcesses] = useState<ProcessRow[]>([]);
  const [clients, setClients] = useState<ClientOption[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ radicado: "", clientId: "", cuantia: "" });
  const [error, setError] = useState<string | null>(null);

  function reload() {
    apiClient.get("/api/processes").then((res) => setProcesses(res.data));
  }

  useEffect(() => {
    reload();
    apiClient.get("/api/clients").then((res) => setClients(res.data));
  }, []);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    try {
      await apiClient.post("/api/processes", {
        radicado: form.radicado,
        clientId: form.clientId,
        cuantia: form.cuantia ? Number(form.cuantia) : undefined,
      });
      setForm({ radicado: "", clientId: "", cuantia: "" });
      setShowForm(false);
      reload();
    } catch (err: any) {
      setError(err?.response?.data?.error?.message ?? "No se pudo crear el proceso. Verifique el radicado (23 dígitos).");
    }
  }

  return (
    <div>
      <div className="page-header">
        <h2>Matriz Digital de Procesos</h2>
        <button className="btn" onClick={() => setShowForm((v) => !v)}>
          {showForm ? "Cancelar" : "Nuevo proceso"}
        </button>
      </div>

      {showForm && (
        <form className="card form-grid" onSubmit={handleSubmit}>
          <label>
            Radicado (23 dígitos)
            <input required pattern="\d{23}" value={form.radicado} onChange={(e) => setForm({ ...form, radicado: e.target.value })} />
          </label>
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
            Cuantía
            <input type="number" value={form.cuantia} onChange={(e) => setForm({ ...form, cuantia: e.target.value })} />
          </label>
          {error && <span className="error-text">{error}</span>}
          <button className="btn" type="submit">
            Guardar
          </button>
        </form>
      )}

      <div className="card">
        <table>
          <thead>
            <tr>
              <th>Radicado</th>
              <th>Cliente</th>
              <th>Ciudad</th>
              <th>Despacho</th>
              <th>Etapa</th>
              <th>Estado</th>
            </tr>
          </thead>
          <tbody>
            {processes.map((p) => (
              <tr key={p.id}>
                <td>
                  <Link to={`/procesos/${p.id}`}>{p.radicado}</Link>
                </td>
                <td>{p.client.fullName}</td>
                <td>{p.ciudad ?? "-"}</td>
                <td>{p.despacho?.nombre ?? "-"}</td>
                <td>
                  <span className="badge etapa">{p.etapaProcesal}</span>
                </td>
                <td>
                  <span className={`badge ${p.activo ? "activo" : "inactivo"}`}>{p.activo ? "Activo" : "Inactivo"}</span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
