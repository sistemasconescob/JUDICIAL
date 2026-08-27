import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { Mail, Phone, Landmark } from "lucide-react";
import { apiClient } from "../api/client";
import { EmptyState } from "../components/EmptyState";

interface ClientDetail {
  id: string;
  fullName: string;
  email?: string;
  phone?: string;
  processes: Array<{ id: string; radicado: string; etapaProcesal: string; activo: boolean }>;
  fideicomisos: Array<{ id: string; nombreProyecto: string }>;
}

export function ClientDetailPage() {
  const { id } = useParams();
  const [client, setClient] = useState<ClientDetail | null>(null);

  useEffect(() => {
    apiClient.get(`/api/clients/${id}`).then((res) => setClient(res.data));
  }, [id]);

  if (!client) {
    return (
      <div className="loading-shell">
        <span className="spinner" /> Cargando cliente...
      </div>
    );
  }

  return (
    <div>
      <div className="page-header">
        <div>
          <span className="eyebrow">Cliente</span>
          <h2>{client.fullName}</h2>
        </div>
      </div>

      <div className="card detail-grid">
        <div className="item">
          <div className="k">Correo</div>
          <div className="v">
            <Mail size={13} style={{ verticalAlign: -2, marginRight: 6, color: "var(--text-muted)" }} />
            {client.email ?? "—"}
          </div>
        </div>
        <div className="item">
          <div className="k">Teléfono</div>
          <div className="v">
            <Phone size={13} style={{ verticalAlign: -2, marginRight: 6, color: "var(--text-muted)" }} />
            {client.phone ?? "—"}
          </div>
        </div>
      </div>

      <div className="card">
        <h3>Procesos</h3>
        {client.processes.length === 0 ? (
          <EmptyState title="Sin procesos vinculados" />
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Radicado</th>
                  <th>Etapa</th>
                  <th>Estado</th>
                </tr>
              </thead>
              <tbody>
                {client.processes.map((p) => (
                  <tr key={p.id}>
                    <td>
                      <Link to={`/procesos/${p.id}`}>{p.radicado}</Link>
                    </td>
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

      <div className="card">
        <h3>Estudios de Fideicomiso</h3>
        {client.fideicomisos.length === 0 ? (
          <EmptyState icon={Landmark} title="Sin estudios de fideicomiso" />
        ) : (
          <ul className="doc-list">
            {client.fideicomisos.map((f) => (
              <li key={f.id}>
                <Landmark />
                {f.nombreProyecto}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
