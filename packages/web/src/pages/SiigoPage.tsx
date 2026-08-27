import { useEffect, useState } from "react";
import { RefreshCw, Wallet } from "lucide-react";
import { apiClient } from "../api/client";
import { EmptyState } from "../components/EmptyState";

interface SiigoRecord {
  id: string;
  concepto: string;
  valor: string;
  tipo: string;
  sincronizadoAt: string;
}

// Integracion con SIIGO Contable - RFP 2.6.
export function SiigoPage() {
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
      setMessage("Sincronización con SIIGO encolada. Requiere SIIGO_USERNAME / SIIGO_ACCESS_KEY configurados en el servidor.");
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
