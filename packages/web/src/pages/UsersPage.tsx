import { useEffect, useState, type FormEvent } from "react";
import { Plus, X, Users as UsersIcon } from "lucide-react";
import { apiClient } from "../api/client";
import { EmptyState } from "../components/EmptyState";
import { useAuth } from "../context/AuthContext";

interface UserRow {
  id: string;
  fullName: string;
  email: string;
  role: "ADMIN" | "ABOGADO" | "ASISTENTE";
  active?: boolean;
}

const ROLE_LABELS: Record<string, string> = {
  ADMIN: "Administrador",
  ABOGADO: "Abogado",
  ASISTENTE: "Asistente",
};

// Jerarquias de usuarios - inspirado en ICARUS (apoderados, supervisores,
// coordinadores con permisos diferenciados). Solo Administrador.
export function UsersPage() {
  const { user: currentUser } = useAuth();
  const esAdmin = currentUser?.role === "ADMIN";
  const [users, setUsers] = useState<UserRow[] | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ fullName: "", email: "", password: "", role: "ABOGADO" as UserRow["role"] });
  const [error, setError] = useState<string | null>(null);

  function reload() {
    apiClient.get("/api/users").then((res) => setUsers(res.data));
  }

  useEffect(reload, []);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    try {
      await apiClient.post("/api/users", form);
      setForm({ fullName: "", email: "", password: "", role: "ABOGADO" });
      setShowForm(false);
      reload();
    } catch (err: any) {
      setError(err?.response?.data?.error ?? "No se pudo crear el usuario.");
    }
  }

  async function toggleActive(user: UserRow) {
    await apiClient.patch(`/api/users/${user.id}`, { active: !user.active });
    reload();
  }

  return (
    <div>
      <div className="page-header">
        <div>
          <span className="eyebrow">Jerarquías y permisos</span>
          <h2>Usuarios</h2>
          <p className="subtitle">Abogados, supervisores y asistentes con roles diferenciados.</p>
        </div>
        {esAdmin && (
          <button className="btn" onClick={() => setShowForm((v) => !v)}>
            {showForm ? <X /> : <Plus />}
            {showForm ? "Cancelar" : "Nuevo usuario"}
          </button>
        )}
      </div>

      {showForm && esAdmin && (
        <form className="card form-grid" onSubmit={handleSubmit}>
          <label>
            Nombre completo
            <input required value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} />
          </label>
          <label>
            Correo
            <input type="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
          </label>
          <label>
            Contraseña temporal
            <input type="password" required minLength={6} value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
          </label>
          <label>
            Rol
            <select value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value as UserRow["role"] })}>
              <option value="ABOGADO">Abogado</option>
              <option value="ASISTENTE">Asistente</option>
              <option value="ADMIN">Administrador</option>
            </select>
          </label>
          {error && <span className="error-text">{error}</span>}
          <div className="form-actions">
            <button className="btn" type="submit">
              Crear usuario
            </button>
          </div>
        </form>
      )}

      <div className="card">
        {users === null ? (
          <div className="loading-shell" style={{ minHeight: 120 }}>
            <span className="spinner" /> Cargando...
          </div>
        ) : users.length === 0 ? (
          <EmptyState icon={UsersIcon} title="Sin usuarios" />
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Nombre</th>
                  <th>Correo</th>
                  <th>Rol</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {users.map((u) => (
                  <tr key={u.id}>
                    <td>{u.fullName}</td>
                    <td>{u.email}</td>
                    <td>
                      <span className="badge etapa">{ROLE_LABELS[u.role] ?? u.role}</span>
                    </td>
                    <td>
                      {esAdmin && (
                        <button className="btn secondary" style={{ padding: "5px 12px" }} onClick={() => toggleActive(u)}>
                          Desactivar
                        </button>
                      )}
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
