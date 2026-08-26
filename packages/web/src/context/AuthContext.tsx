import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { apiClient } from "../api/client";

interface AuthUser {
  id: string;
  email: string;
  fullName: string;
  role: "ADMIN" | "ABOGADO" | "ASISTENTE";
}

interface AuthContextValue {
  user: AuthUser | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const token = localStorage.getItem("judicial_token");
    const storedUser = localStorage.getItem("judicial_user");
    if (token && storedUser) setUser(JSON.parse(storedUser));
    setLoading(false);
  }, []);

  async function login(email: string, password: string) {
    const { data } = await apiClient.post("/api/auth/login", { email, password });
    localStorage.setItem("judicial_token", data.token);
    localStorage.setItem("judicial_user", JSON.stringify(data.user));
    setUser(data.user);
  }

  function logout() {
    localStorage.removeItem("judicial_token");
    localStorage.removeItem("judicial_user");
    setUser(null);
  }

  return <AuthContext.Provider value={{ user, loading, login, logout }}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth debe usarse dentro de AuthProvider");
  return ctx;
}
