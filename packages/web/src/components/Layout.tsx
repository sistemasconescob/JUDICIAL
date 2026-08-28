import { NavLink, Outlet, Navigate, useLocation } from "react-router-dom";
import { LayoutDashboard, FolderKanban, Users, Landmark, BellRing, Wallet, Scale, LogOut, ShieldCheck, Timer } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { PushToggle } from "./PushToggle";
import { useTimeTracking } from "../lib/timeTracking";

const LINKS = [
  { to: "/", label: "Tablero General", icon: LayoutDashboard },
  { to: "/procesos", label: "Matriz Digital", icon: FolderKanban },
  { to: "/clientes", label: "Clientes", icon: Users },
  { to: "/fideicomisos", label: "Fideicomisos", icon: Landmark },
  { to: "/alertas", label: "Alertas", icon: BellRing },
  { to: "/siigo", label: "SIIGO", icon: Wallet },
  { to: "/usuarios", label: "Usuarios", icon: ShieldCheck, adminOnly: true },
  { to: "/tiempos", label: "Tiempo de uso", icon: Timer, adminOnly: true },
];

const ROLE_LABELS: Record<string, string> = {
  ADMIN: "Administrador",
  ABOGADO: "Abogado",
  ASISTENTE: "Asistente",
};

function initials(name: string): string {
  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");
}

export function Layout() {
  const { user, loading, logout } = useAuth();
  const location = useLocation();
  useTimeTracking(Boolean(user));

  if (loading) {
    return (
      <div className="loading-shell">
        <span className="spinner" />
        Cargando plataforma...
      </div>
    );
  }
  if (!user) return <Navigate to="/login" replace />;

  const current = LINKS.find((link) => (link.to === "/" ? location.pathname === "/" : location.pathname.startsWith(link.to)));

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-mark">
            <Scale size={19} strokeWidth={2.2} />
          </div>
          <div className="brand-text">
            <div className="title">Gestión Judicial</div>
            <div className="subtitle">&amp; Fideicomisos</div>
          </div>
        </div>

        <nav className="nav-group">
          {LINKS.filter((link) => !link.adminOnly || user.role === "ADMIN").map((link) => {
            const Icon = link.icon;
            return (
              <NavLink key={link.to} to={link.to} end={link.to === "/"} className={({ isActive }) => `nav-link${isActive ? " active" : ""}`}>
                <Icon />
                {link.label}
              </NavLink>
            );
          })}
        </nav>

        <div className="sidebar-footer">
          <div className="user-chip">
            <div className="user-avatar">{initials(user.fullName)}</div>
            <div className="user-meta">
              <div className="name">{user.fullName}</div>
              <div className="role">{ROLE_LABELS[user.role] ?? user.role}</div>
            </div>
          </div>
          <button className="logout-btn" onClick={logout}>
            <LogOut />
            Cerrar sesión
          </button>
        </div>
      </aside>

      <div className="main-column">
        <header className="topbar">
          <div className="topbar-title">{current?.label ?? "Plataforma de Gestión Judicial"}</div>
          <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
            <PushToggle />
            <div className="topbar-date">
              {new Date().toLocaleDateString("es-CO", { weekday: "long", year: "numeric", month: "long", day: "numeric" })}
            </div>
          </div>
        </header>
        <main className="content">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
