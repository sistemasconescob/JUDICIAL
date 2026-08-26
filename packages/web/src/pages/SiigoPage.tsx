import { useEffect, useState } from "react";
import { apiClient } from "../api/client";

interface SiigoRecord {
  id: string;
  concepto: string;
  valor: string;
  tipo: string;
  sincronizadoAt: string;
}

// Integracion con SIIGO Contable - RFP 2.6.
export function SiigoPage() {
  const [records, setRecords] = useState<SiigoRecord[]>([]);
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
        <h2>Conciliación SIIGO</h2>
        <button className="btn" onClick={handleSync}>
          Sincronizar ahora
        </button>
      </div>
      {message && <p className="card">{message}</p>}
      <div className="card">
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
    </div>
  );
}
