import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { apiClient } from "../api/client";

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

  if (!client) return <p>Cargando...</p>;

  return (
    <div>
      <div className="page-header">
        <h2>{client.fullName}</h2>
      </div>
      <div className="card">
        <p>Correo: {client.email ?? "-"}</p>
        <p>Teléfono: {client.phone ?? "-"}</p>
      </div>

      <div className="card">
        <h3>Procesos</h3>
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

      <div className="card">
        <h3>Estudios de Fideicomiso</h3>
        <ul>
          {client.fideicomisos.map((f) => (
            <li key={f.id}>{f.nombreProyecto}</li>
          ))}
        </ul>
      </div>
    </div>
  );
}
