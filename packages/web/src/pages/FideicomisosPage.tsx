import { useEffect, useState, type FormEvent, type ChangeEvent } from "react";
import { Plus, X, Landmark, FileScan, Sparkles } from "lucide-react";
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

interface ExtraccionFideicomiso {
  matriculaInmobiliaria: string | null;
  antecedentesPropiedad: string | null;
  gravamenes: string | null;
  pazYSalvos: string | null;
  textoDetectado: boolean;
  ocrUsado: boolean;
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
  const [extrayendo, setExtrayendo] = useState(false);
  const [extraccion, setExtraccion] = useState<ExtraccionFideicomiso | null>(null);
  const [error, setError] = useState<string | null>(null);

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
    setExtraccion(null);
    reload();
  }

  async function handlePdfChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    setError(null);
    setExtrayendo(true);
    setExtraccion(null);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const { data } = await apiClient.post<ExtraccionFideicomiso>("/api/fideicomisos/extract-pdf", formData, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      setExtraccion(data);
      setForm((f) => ({
        ...f,
        matriculaInmobiliaria: data.matriculaInmobiliaria ?? f.matriculaInmobiliaria,
        antecedentesPropiedad: data.antecedentesPropiedad ?? f.antecedentesPropiedad,
        gravamenes: data.gravamenes ?? f.gravamenes,
        pazYSalvos: data.pazYSalvos ?? f.pazYSalvos,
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
        <div className="card" style={{ maxWidth: 680 }}>
          <label
            htmlFor="pdf-extract-fideicomiso"
            className="btn secondary"
            style={{ cursor: "pointer", display: "inline-flex", marginBottom: 4 }}
          >
            {extrayendo ? <span className="spinner" /> : <FileScan size={15} />}
            {extrayendo ? "Leyendo PDF..." : "Adjuntar PDF y extraer datos"}
          </label>
          <input id="pdf-extract-fideicomiso" type="file" accept="application/pdf" hidden onChange={handlePdfChange} />
          <p style={{ fontSize: 12, color: "var(--text-muted)", marginTop: 8 }}>
            Sube el certificado de tradición y libertad (u otro documento del inmueble) y el sistema intenta rellenar
            la matrícula, gravámenes, paz y salvos y antecedentes solos. Si es un escaneo, lo lee con OCR
            automáticamente.
          </p>

          {extraccion && (
            <div className="info-banner" style={{ display: "flex", flexDirection: "column", gap: 4 }}>
              <strong>
                <Sparkles size={13} style={{ verticalAlign: -2, marginRight: 4 }} />
                Datos detectados en el PDF {extraccion.ocrUsado && "(vía OCR)"}
              </strong>
              <span>Matrícula inmobiliaria: {extraccion.matriculaInmobiliaria ?? "no detectada"}</span>
              <span>Gravámenes: {extraccion.gravamenes ? "detectados, revisa el campo" : "ninguno detectado"}</span>
              <span>Paz y salvos: {extraccion.pazYSalvos ? "detectado, revisa el campo" : "no detectado"}</span>
              <span>Antecedentes: {extraccion.antecedentesPropiedad ? "texto del documento copiado abajo, edítalo a tu gusto" : "no se pudo extraer texto"}</span>
              {extraccion.ocrUsado && (
                <span style={{ color: "var(--warning-fg)" }}>
                  Este PDF era un escaneo; el texto se leyó por OCR y puede tener errores — verifica todo con cuidado.
                </span>
              )}
              {!extraccion.textoDetectado && (
                <span style={{ color: "var(--warning-fg)" }}>No se pudo leer ningún texto en este PDF, ni con OCR.</span>
              )}
            </div>
          )}
          {error && <span className="error-text">{error}</span>}

          <form className="form-grid wide" onSubmit={handleSubmit} style={{ marginTop: 8 }}>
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
        </div>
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
