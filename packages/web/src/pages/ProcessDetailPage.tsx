import { useEffect, useState, type FormEvent } from "react";
import { useParams } from "react-router-dom";
import { apiClient } from "../api/client";

interface ProcessDetail {
  id: string;
  radicado: string;
  ciudad?: string;
  etapaProcesal: string;
  activo: boolean;
  client: { fullName: string };
  despacho?: { nombre: string; correo?: string } | null;
  events: Array<{ id: string; fecha: string; descripcion: string; fuente: string }>;
  documents: Array<{ id: string; tipo: string; fileName: string }>;
  alerts: Array<{ id: string; tipo: string; canal: string; estado: string; createdAt: string }>;
  impulsos: Array<{ id: string; estado: string; createdAt: string; asunto?: string }>;
}

export function ProcessDetailPage() {
  const { id } = useParams();
  const [process, setProcess] = useState<ProcessDetail | null>(null);
  const [eventForm, setEventForm] = useState({ fecha: "", descripcion: "" });
  const [message, setMessage] = useState<string | null>(null);

  function reload() {
    apiClient.get(`/api/processes/${id}`).then((res) => setProcess(res.data));
  }

  useEffect(reload, [id]);

  async function handleAddEvent(event: FormEvent) {
    event.preventDefault();
    await apiClient.post(`/api/processes/${id}/events`, { ...eventForm, fuente: "MANUAL" });
    setEventForm({ fecha: "", descripcion: "" });
    reload();
  }

  async function handleScrape() {
    setMessage(null);
    await apiClient.post(`/api/processes/${id}/scrape`);
    setMessage("Scraping encolado. Las nuevas actuaciones aparecerán en unos minutos.");
  }

  async function handleImpulso() {
    setMessage(null);
    await apiClient.post(`/api/processes/${id}/impulsos`);
    setMessage("Generación de impulso procesal encolada.");
  }

  async function handleUpload(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formEl = event.currentTarget;
    const fileInput = formEl.elements.namedItem("file") as HTMLInputElement;
    const tipoInput = formEl.elements.namedItem("tipo") as HTMLSelectElement;
    if (!fileInput.files?.[0]) return;

    const formData = new FormData();
    formData.append("file", fileInput.files[0]);
    formData.append("tipo", tipoInput.value);
    await apiClient.post(`/api/processes/${id}/documents`, formData, {
      headers: { "Content-Type": "multipart/form-data" },
    });
    formEl.reset();
    reload();
  }

  if (!process) return <p>Cargando...</p>;

  return (
    <div>
      <div className="page-header">
        <h2>Radicado {process.radicado}</h2>
        <div style={{ display: "flex", gap: 8 }}>
          <button className="btn secondary" onClick={handleScrape}>
            Actualizar actuaciones
          </button>
          <button className="btn" onClick={handleImpulso}>
            Generar impulso procesal
          </button>
        </div>
      </div>
      {message && <p className="card">{message}</p>}

      <div className="card">
        <p>
          <strong>Cliente:</strong> {process.client.fullName}
        </p>
        <p>
          <strong>Ciudad:</strong> {process.ciudad ?? "-"}
        </p>
        <p>
          <strong>Despacho:</strong> {process.despacho?.nombre ?? "-"} ({process.despacho?.correo ?? "sin correo registrado"})
        </p>
        <p>
          <strong>Etapa procesal:</strong> <span className="badge etapa">{process.etapaProcesal}</span>
        </p>
      </div>

      <div className="card">
        <h3>Anotaciones del proceso</h3>
        <form onSubmit={handleAddEvent} style={{ display: "flex", gap: 8, marginBottom: 16, alignItems: "flex-end" }}>
          <label style={{ display: "flex", flexDirection: "column", fontSize: 13 }}>
            Fecha
            <input type="date" required value={eventForm.fecha} onChange={(e) => setEventForm({ ...eventForm, fecha: e.target.value })} />
          </label>
          <label style={{ display: "flex", flexDirection: "column", fontSize: 13, flex: 1 }}>
            Descripción
            <input required value={eventForm.descripcion} onChange={(e) => setEventForm({ ...eventForm, descripcion: e.target.value })} />
          </label>
          <button className="btn" type="submit">
            Agregar
          </button>
        </form>
        <table>
          <thead>
            <tr>
              <th>Fecha</th>
              <th>Descripción</th>
              <th>Fuente</th>
            </tr>
          </thead>
          <tbody>
            {process.events.map((e) => (
              <tr key={e.id}>
                <td>{new Date(e.fecha).toLocaleDateString("es-CO")}</td>
                <td>{e.descripcion}</td>
                <td>{e.fuente}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="card">
        <h3>Documentos</h3>
        <form onSubmit={handleUpload} style={{ display: "flex", gap: 8, marginBottom: 16 }}>
          <select name="tipo" defaultValue="MEMORIAL">
            <option value="MEMORIAL">Memorial</option>
            <option value="TUTELA">Tutela</option>
            <option value="AUTO">Auto</option>
            <option value="PRUEBA">Prueba</option>
            <option value="NOTIFICACION">Notificación</option>
            <option value="OTRO">Otro</option>
          </select>
          <input type="file" name="file" required />
          <button className="btn" type="submit">
            Subir
          </button>
        </form>
        <ul>
          {process.documents.map((d) => (
            <li key={d.id}>
              [{d.tipo}] {d.fileName}
            </li>
          ))}
        </ul>
      </div>

      <div className="card">
        <h3>Alertas</h3>
        <table>
          <thead>
            <tr>
              <th>Tipo</th>
              <th>Canal</th>
              <th>Estado</th>
              <th>Fecha</th>
            </tr>
          </thead>
          <tbody>
            {process.alerts.map((a) => (
              <tr key={a.id}>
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

      <div className="card">
        <h3>Impulsos procesales generados</h3>
        <table>
          <thead>
            <tr>
              <th>Asunto</th>
              <th>Estado</th>
              <th>Fecha</th>
            </tr>
          </thead>
          <tbody>
            {process.impulsos.map((imp) => (
              <tr key={imp.id}>
                <td>{imp.asunto ?? "-"}</td>
                <td>{imp.estado}</td>
                <td>{new Date(imp.createdAt).toLocaleString("es-CO")}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
