import { useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { Scale, Mail, Lock, FolderKanban, Radar, BellRing, FileCheck2 } from "lucide-react";
import { useAuth } from "../context/AuthContext";

const FEATURES = [
  { icon: FolderKanban, text: "Matriz digital de 125+ procesos, sin Excel" },
  { icon: Radar, text: "Scraping diario de la Rama Judicial" },
  { icon: BellRing, text: "Alertas por INADMISIÓN, EJECUTORIA y TRASLADO" },
  { icon: FileCheck2, text: "Impulsos procesales generados automáticamente" },
];

export function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setLoading(true);
    try {
      await login(email, password);
      navigate("/");
    } catch {
      setError("Credenciales inválidas. Verifique su correo y contraseña.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="login-shell">
      <div className="login-brand-panel">
        <div>
          <div className="brand-mark-lg">
            <Scale strokeWidth={2.2} />
          </div>
          <h1 className="headline">
            Plataforma de <em>Gestión Judicial</em> &amp; Fideicomisos
          </h1>
          <p className="tagline">
            Centraliza expedientes, automatiza el seguimiento procesal y elimina el riesgo de extemporaneidad en los
            términos de ley.
          </p>

          <div className="login-feature-list">
            {FEATURES.map((f) => (
              <div className="feature" key={f.text}>
                <f.icon strokeWidth={2} />
                {f.text}
              </div>
            ))}
          </div>
        </div>

        <div className="footnote">Área Legal &amp; Fideicomisos · Uso interno</div>
      </div>

      <div className="login-form-panel">
        <form className="login-card" onSubmit={handleSubmit}>
          <div className="mobile-brand">
            <div className="brand-mark">
              <Scale size={19} strokeWidth={2.2} />
            </div>
            <div className="brand-text">
              <div className="title" style={{ color: "var(--ink-900)" }}>
                Gestión Judicial
              </div>
            </div>
          </div>

          <h2>Bienvenido de nuevo</h2>
          <p className="lead">Ingresa con tus credenciales para continuar.</p>

          <div className="form-grid">
            <label>
              Correo electrónico
              <div className="input-icon-wrap">
                <Mail />
                <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoFocus />
              </div>
            </label>
            <label>
              Contraseña
              <div className="input-icon-wrap">
                <Lock />
                <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required />
              </div>
            </label>
            {error && <span className="error-text">{error}</span>}
            <button className="btn" type="submit" disabled={loading}>
              {loading ? "Ingresando..." : "Ingresar"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
