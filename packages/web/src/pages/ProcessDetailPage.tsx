import { useEffect, useState, type FormEvent } from "react";
import { useParams } from "react-router-dom";
import { RefreshCw, FileCheck2, ScrollText, FileStack, BellRing, Send, UploadCloud, Download } from "lucide-react";
import { apiClient } from "../api/client";
import { EmptyState } from "../components/EmptyState";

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

function statusToneClass(estado: string): string {
  if (estado === "ENVIADO") return "ok";
  if (estado === "FALLIDO") return "fail";
  return "warn";
}

export function ProcessDetailPage() {
  const { id } = useParams();
  const [process, setProcess] = useState<ProcessDetail | null>(null);
  const [eventForm, setEventForm] = useState({ fecha: "", descripcion: "" });
  const [message, setMessage] = useState<string | null>(null);
  const [scrapeLoading, setScrapeLoading] = useState(false);
  const [impulsoLoading, setImpulsoLoading] = useState(false);

  function reload(): Promise<ProcessDetail> {
    return apiClient.get(`/api/processes/${id}`).then((res) => {
      setProcess(res.data);
      return res.data as ProcessDetail;
    });
  }

  useEffect(() => {
    reload();
  }, [id]);

  // El trabajo real corre en el worker (BullMQ), no en esta peticion HTTP, asi
  // que refrescamos el detalle varias veces hasta que aparezca el resultado o
  // se agoten los intentos, en vez de recargar una sola vez de inmediato.
  async function pollUntil(predicate: (data: ProcessDetail) => boolean, attempts: number, intervalMs: number) {
    for (let i = 0; i < attempts; i++) {
      await new Promise((resolve) => setTimeout(resolve, intervalMs));
      const data = await reload();
      if (predicate(data)) return true;
    }
    return false;
  }

  async function handleAddEvent(event: FormEvent) {
    event.preventDefault();
    await apiClient.post(`/api/processes/${id}/events`, { ...eventForm, fuente: "MANUAL" });
    setEventForm({ fecha: "", descripcion: "" });
    const previousAlertCount = process?.alerts.length ?? 0;
    await reload();
    // Las alertas se evaluan de forma asincrona en el worker; si no llegaron
    // en la primera recarga, reintentamos un par de veces mas.
    await pollUntil((data) => data.alerts.length > previousAlertCount, 3, 2000);
  }

  async function handleScrape() {
    setMessage(null);
    setScrapeLoading(true);
    const before = process?.events.length ?? 0;
    await apiClient.post(`/api/processes/${id}/scrape`);
    setMessage("Scraping encolado. Buscando actuaciones nuevas en el portal judicial (puede tardar hasta 30-40 seg)...");
    const found = await pollUntil((data) => data.events.length > before, 10, 4000);
    setMessage(
      found
        ? "Se encontraron actuaciones nuevas."
        : "Scraping finalizado: no se encontraron actuaciones nuevas para este radicado.",
    );
    setScrapeLoading(false);
  }

  async function handleImpulso() {
    setMessage(null);
    setImpulsoLoading(true);
    const before = process?.impulsos.length ?? 0;
    await apiClient.post(`/api/processes/${id}/impulsos`);
    setMessage("Generación de impulso procesal encolada...");
    const found = await pollUntil((data) => data.impulsos.length > before, 8, 3000);
    setMessage(
      found
        ? "Impulso procesal generado. Revisa la sección de abajo."
        : "El impulso sigue generándose; recarga la página en unos segundos si no aparece.",
    );
    setImpulsoLoading(false);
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

  async function handleDownload(kind: "documents" | "impulsos", itemId: string) {
    const { data } = await apiClient.get(`/api/${kind}/${itemId}/download-url`);
    window.open(data.url, "_blank", "noopener,noreferrer");
  }

  if (!process) {
    return (
      <div className="loading-shell">
        <span className="spinner" /> Cargando expediente...
      </div>
    );
  }

  return (
    <div>
      <div className="page-header">
        <div>
          <span className="eyebrow">Expediente</span>
          <h2>Radicado {process.radicado}</h2>
        </div>
        <div className="form-actions">
          <button className="btn secondary" onClick={handleScrape} disabled={scrapeLoading}>
            {scrapeLoading ? <span className="spinner" /> : <RefreshCw />}
            {scrapeLoading ? "Buscando..." : "Actualizar actuaciones"}
          </button>
          <button className="btn gold" onClick={handleImpulso} disabled={impulsoLoading}>
            {impulsoLoading ? <span className="spinner" /> : <FileCheck2 />}
            {impulsoLoading ? "Generando..." : "Generar impulso procesal"}
          </button>
        </div>
      </div>
      {message && <div className="info-banner">{message}</div>}

      <div className="card detail-grid">
        <div className="item">
          <div className="k">Cliente</div>
          <div className="v">{process.client.fullName}</div>
        </div>
        <div className="item">
          <div className="k">Ciudad</div>
          <div className="v">{process.ciudad ?? "—"}</div>
        </div>
        <div className="item">
          <div className="k">Despacho</div>
          <div className="v">{process.despacho?.nombre ?? "—"}</div>
        </div>
        <div className="item">
          <div className="k">Correo del despacho</div>
          <div className="v">{process.despacho?.correo ?? "Sin registrar"}</div>
        </div>
        <div className="item">
          <div className="k">Etapa procesal</div>
          <div className="v">
            <span className="badge etapa">{process.etapaProcesal}</span>
          </div>
        </div>
        <div className="item">
          <div className="k">Estado</div>
          <div className="v">
            <span className={`badge ${process.activo ? "activo" : "inactivo"}`}>{process.activo ? "Activo" : "Inactivo"}</span>
          </div>
        </div>
      </div>

      <div className="card">
        <h3>
          <ScrollText size={16} style={{ verticalAlign: -3, marginRight: 8 }} />
          Anotaciones del proceso
        </h3>
        <form onSubmit={handleAddEvent} className="inline-form">
          <label>
            Fecha
            <input type="date" required value={eventForm.fecha} onChange={(e) => setEventForm({ ...eventForm, fecha: e.target.value })} />
          </label>
          <label style={{ flex: 1, minWidth: 220 }}>
            Descripción
            <input required value={eventForm.descripcion} onChange={(e) => setEventForm({ ...eventForm, descripcion: e.target.value })} />
          </label>
          <button className="btn" type="submit">
            <Send /> Agregar
          </button>
        </form>
        {process.events.length === 0 ? (
          <EmptyState icon={ScrollText} title="Sin actuaciones registradas" hint="Se completarán con el scraping diario o puedes agregarlas manualmente." />
        ) : (
          <div className="table-wrap">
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
                    <td style={{ whiteSpace: "normal" }}>{e.descripcion}</td>
                    <td>{e.fuente}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="card">
        <h3>
          <FileStack size={16} style={{ verticalAlign: -3, marginRight: 8 }} />
          Documentos
        </h3>
        <form onSubmit={handleUpload} className="inline-form">
          <label>
            Tipo
            <select name="tipo" defaultValue="MEMORIAL">
              <option value="MEMORIAL">Memorial</option>
              <option value="TUTELA">Tutela</option>
              <option value="AUTO">Auto</option>
              <option value="PRUEBA">Prueba</option>
              <option value="NOTIFICACION">Notificación</option>
              <option value="OTRO">Otro</option>
            </select>
          </label>
          <label>
            Archivo
            <input type="file" name="file" required />
          </label>
          <button className="btn" type="submit">
            <UploadCloud /> Subir
          </button>
        </form>
        {process.documents.length === 0 ? (
          <EmptyState icon={FileStack} title="Sin documentos cargados" />
        ) : (
          <ul className="doc-list">
            {process.documents.map((d) => (
              <li key={d.id}>
                <FileStack />
                <span className="badge etapa">{d.tipo}</span>
                <span style={{ flex: 1 }}>{d.fileName}</span>
                <button className="btn secondary" style={{ padding: "5px 12px" }} onClick={() => handleDownload("documents", d.id)}>
                  <Download size={14} /> Descargar
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="card">
        <h3>
          <BellRing size={16} style={{ verticalAlign: -3, marginRight: 8 }} />
          Alertas
        </h3>
        {process.alerts.length === 0 ? (
          <EmptyState icon={BellRing} title="Sin alertas registradas" />
        ) : (
          <div className="table-wrap">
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
                    <td>
                      <span className={`status-pill ${statusToneClass(a.estado)}`}>{a.estado}</span>
                    </td>
                    <td>{new Date(a.createdAt).toLocaleString("es-CO")}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="card">
        <h3>
          <FileCheck2 size={16} style={{ verticalAlign: -3, marginRight: 8 }} />
          Impulsos procesales generados
        </h3>
        {process.impulsos.length === 0 ? (
          <EmptyState icon={FileCheck2} title="Aún no se ha generado ningún impulso" />
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Asunto</th>
                  <th>Estado</th>
                  <th>Fecha</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {process.impulsos.map((imp) => (
                  <tr key={imp.id}>
                    <td>{imp.asunto ?? "—"}</td>
                    <td>
                      <span className={`status-pill ${imp.estado === "ENVIADO" ? "ok" : "neutral"}`}>{imp.estado}</span>
                    </td>
                    <td>{new Date(imp.createdAt).toLocaleString("es-CO")}</td>
                    <td>
                      <button className="btn secondary" style={{ padding: "5px 12px" }} onClick={() => handleDownload("impulsos", imp.id)}>
                        <Download size={14} /> Descargar PDF
                      </button>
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
