import { BrowserRouter, Routes, Route } from "react-router-dom";
import { AuthProvider } from "./context/AuthContext";
import { Layout } from "./components/Layout";
import { LoginPage } from "./pages/LoginPage";
import { DashboardPage } from "./pages/DashboardPage";
import { ClientsPage } from "./pages/ClientsPage";
import { ClientDetailPage } from "./pages/ClientDetailPage";
import { ProcessesPage } from "./pages/ProcessesPage";
import { ProcessDetailPage } from "./pages/ProcessDetailPage";
import { FideicomisosPage } from "./pages/FideicomisosPage";
import { AlertsPage } from "./pages/AlertsPage";
import { SiigoPage } from "./pages/SiigoPage";
import { UsersPage } from "./pages/UsersPage";
import { TimeTrackingPage } from "./pages/TimeTrackingPage";

export function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route element={<Layout />}>
            <Route path="/" element={<DashboardPage />} />
            <Route path="/clientes" element={<ClientsPage />} />
            <Route path="/clientes/:id" element={<ClientDetailPage />} />
            <Route path="/procesos" element={<ProcessesPage />} />
            <Route path="/procesos/:id" element={<ProcessDetailPage />} />
            <Route path="/fideicomisos" element={<FideicomisosPage />} />
            <Route path="/alertas" element={<AlertsPage />} />
            <Route path="/siigo" element={<SiigoPage />} />
            <Route path="/usuarios" element={<UsersPage />} />
            <Route path="/tiempos" element={<TimeTrackingPage />} />
          </Route>
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  );
}
