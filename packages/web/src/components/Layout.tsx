import { NavLink, Outlet, Navigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

const LINKS = [
  { to: "/", label: "Tablero General" },
  { to: "/procesos", label: "Matriz Digital" },
  { to: "/clientes", label: "Clientes" },
  { to: "/fideicomisos", label: "Fideicomisos" },
  { to: "/alertas", label: "Alertas" },
  { to: "/siigo", label: "SIIGO" },
];

export function Layout() {
  const { user, loading, logout } = useAuth();

  if (loading) return null;
  if (!user) return <Navigate to="/login" replace />;

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <h1>Plataforma de Gestión Judicial</h1>
        {LINKS.map((link) => (
          <NavLink key={link.to} to={link.to} end={link.to === "/"} className={({ isActive }) => (isActive ? "active" : "")}>
            {link.label}
          </NavLink>
        ))}
        <div className="logout" onClick={logout}>
          Cerrar sesión ({user.fullName})
        </div>
      </aside>
      <main className="content">
        <Outlet />
      </main>
    </div>
  );
}
