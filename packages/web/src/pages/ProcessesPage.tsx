import { useEffect, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { Plus, X, FolderKanban, FileScan, Sparkles } from "lucide-react";
import { apiClient } from "../api/client";
import { EmptyState } from "../components/EmptyState";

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

interface DespachoOption {
  id: string;
  nombre: string;
}

interface ExtraccionPdf {
  radicado: string | null;
  ciudad: string | null;
  cuantia: number | null;
  despachoId: string | null;
  despachoNombre: string | null;
  despachoNombreDetectado: string | null;
  textoDetectado: boolean;
  ocrUsado: boolean;
}

// Matriz Digital de Clasificacion - RFP 2.2 (reemplaza el Excel manual).
export function ProcessesPage() {
  const [processes, setProcesses] = useState<ProcessRow[] | null>(null);
  const [clients, setClients] = useState<ClientOption[]>([]);
  const [despachos, setDespachos] = useState<DespachoOption[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ radicado: "", clientId: "", cuantia: "", despachoId: "" });
  const [error, setError] = useState<string | null>(null);
  const [extrayendo, setExtrayendo] = useState(false);
  const [extraccion, setExtraccion] = useState<ExtraccionPdf | null>(null);

  function reload() {
    apiClient.get("/api/processes").then((res) => setProcesses(res.data));
  }

  useEffect(() => {
    reload();
    apiClient.get("/api/clients").then((res) => setClients(res.data));
    apiClient.get("/api/despachos").then((res) => setDespachos(res.data));
  }, []);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    try {
      await apiClient.post("/api/processes", {
        radicado: form.radicado,
        clientId: form.clientId,
        cuantia: form.cuantia ? Number(form.cuantia) : undefined,
        despachoId: form.despachoId || undefined,
      });
      setForm({ radicado: "", clientId: "", cuantia: "", despachoId: "" });
      setExtraccion(null);
      setShowForm(false);
      reload();
    } catch (err: any) {
      setError(err?.response?.data?.error?.message ?? "No se pudo crear el proceso. Verifique el radicado (23 dígitos).");
    }
  }

  async function handlePdfChange(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    setError(null);
    setExtrayendo(true);
    setExtraccion(null);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const { data } = await apiClient.post<ExtraccionPdf>("/api/processes/extract-pdf", formData, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      setExtraccion(data);
      setForm((f) => ({
        ...f,
        radicado: data.radicado ?? f.radicado,
        cuantia: data.cuantia ? String(data.cuantia) : f.cuantia,
        despachoId: data.despachoId ?? f.despachoId,
      }));
    } catch {
      setError("No se pudo leer el PDF. Verifica que sea un archivo PDF válido.");
    } finally {
      setExtrayendo(false);
      event.target.value = "";
    }
  }

  return (
    <div>
      <div className="page-header">
        <div>
          <span className="eyebrow">Reemplazo de Excel</span>
          <h2>Matriz Digital de Procesos</h2>
          <p className="subtitle">Radicado, despacho, ciudad, etapa y cuantía se actualizan automáticamente.</p>
        </div>
        <button className="btn" onClick={() => setShowForm((v) => !v)}>
          {showForm ? <X /> : <Plus />}
          {showForm ? "Cancelar" : "Nuevo proceso"}
        </button>
      </div>

      {showForm && (
        <div className="card" style={{ maxWidth: 560 }}>
          <label
            htmlFor="pdf-extract-input"
            className="btn secondary"
            style={{ cursor: "pointer", display: "inline-flex", marginBottom: 4 }}
          >
            {extrayendo ? <span className="spinner" /> : <FileScan size={15} />}
            {extrayendo ? "Leyendo PDF..." : "Adjuntar PDF y extraer datos"}
          </label>
          <input id="pdf-extract-input" type="file" accept="application/pdf" hidden onChange={handlePdfChange} />
          <p style={{ fontSize: 12, color: "var(--text-muted)", marginTop: 8 }}>
            Sube el auto o la demanda en PDF y el sistema intenta rellenar el radicado, la cuantía y el despacho solos.
            Si el PDF es un escaneo (imagen), lo lee con reconocimiento óptico (OCR) automáticamente — tarda un poco
            más y conviene revisar los datos con más cuidado.
          </p>

          {extraccion && (
            <div className="info-banner" style={{ display: "flex", flexDirection: "column", gap: 4 }}>
              <strong>
                <Sparkles size={13} style={{ verticalAlign: -2, marginRight: 4 }} />
                Datos detectados en el PDF {extraccion.ocrUsado && "(vía OCR)"}
              </strong>
              <span>Radicado: {extraccion.radicado ?? "no detectado"}</span>
              <span>Cuantía: {extraccion.cuantia ? `$${extraccion.cuantia.toLocaleString("es-CO")}` : "no detectada"}</span>
              <span>
                Despacho:{" "}
                {extraccion.despachoNombre
                  ? `${extraccion.despachoNombre} (vinculado)`
                  : extraccion.despachoNombreDetectado
                    ? `"${extraccion.despachoNombreDetectado}" (no coincide con ningún despacho registrado, agrégalo si hace falta)`
                    : "no detectado"}
              </span>
              {extraccion.ocrUsado && (
                <span style={{ color: "var(--warning-fg)" }}>
                  Este PDF era un escaneo; el texto se leyó por OCR y puede tener errores — verifica los datos con
                  cuidado antes de guardar.
                </span>
              )}
              {!extraccion.textoDetectado && (
                <span style={{ color: "var(--warning-fg)" }}>
                  No se pudo leer ningún texto en este PDF, ni siquiera con OCR (puede tener muy baja calidad o estar
                  en blanco).
                </span>
              )}
            </div>
          )}

          <form className="form-grid" onSubmit={handleSubmit} style={{ marginTop: 8 }}>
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
              Despacho (opcional)
              <select value={form.despachoId} onChange={(e) => setForm({ ...form, despachoId: e.target.value })}>
                <option value="">Sin asignar</option>
                {despachos.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.nombre}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Cuantía
              <input type="number" value={form.cuantia} onChange={(e) => setForm({ ...form, cuantia: e.target.value })} />
            </label>
            {error && <span className="error-text">{error}</span>}
            <div className="form-actions">
              <button className="btn" type="submit">
                Guardar proceso
              </button>
            </div>
          </form>
        </div>
      )}

      <div className="card">
        {processes === null ? (
          <div className="loading-shell" style={{ minHeight: 120 }}>
            <span className="spinner" /> Cargando...
          </div>
        ) : processes.length === 0 ? (
          <EmptyState icon={FolderKanban} title="Aún no hay procesos" hint="Registra el primer radicado para empezar a reemplazar el Excel manual." />
        ) : (
          <div className="table-wrap">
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
                    <td>{p.ciudad ?? "—"}</td>
                    <td>{p.despacho?.nombre ?? "—"}</td>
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
        )}
      </div>
    </div>
  );
}
