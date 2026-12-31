import { InteractionStatus } from '@azure/msal-browser'
import { useIsAuthenticated, useMsal } from '@azure/msal-react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import type { ReactNode } from 'react'
import Login from './pages/Login'
import AppLayout from './components/AppLayout'
import LoadingOverlay from './components/LoadingOverlay'
import RequireRole from './auth/RequireRole'
import Catalog from './pages/Catalog'
import CatalogDetail from './pages/CatalogDetail'
import Dashboard from './pages/Dashboard'
import FinanceRequest from './pages/FinanceRequest'
import FinanceRequests from './pages/FinanceRequests'
import CommercialRequests from './pages/CommercialRequests'
import RequestDocuments from './pages/RequestDocuments'
import RequestEditor from './pages/RequestEditor'
import RequestWorkspace from './pages/RequestWorkspace'
import Requests from './pages/Requests'
import Profile from './pages/Profile'
import Settings from './pages/Settings'
import Tariffs from './pages/Tariffs'
import TariffDetail from './pages/TariffDetail'
import TariffEditor from './pages/TariffEditor'
import './App.css'  

function ProtectedRoute({ children }: { children: ReactNode }) {
  const isAuthenticated = useIsAuthenticated()

  return isAuthenticated ? children : <Navigate to="/login" replace />
}

function PublicRoute({ children }: { children: ReactNode }) {
  const isAuthenticated = useIsAuthenticated()

  return isAuthenticated ? <Navigate to="/dashboard" replace /> : children
}

function App() {
  const { inProgress } = useMsal()

  // Al recargar, MSAL aún no ha restaurado la sesión: decidir la ruta ahora mandaría al login y de ahí al inicio.
  if (inProgress === InteractionStatus.Startup || inProgress === InteractionStatus.HandleRedirect) return null

  return (
    <BrowserRouter>
      <LoadingOverlay />
      <Routes>
        <Route
          path="/login"
          element={
            <PublicRoute>
              <Login />
            </PublicRoute>
          }
        />
        <Route
          element={
            <ProtectedRoute>
              <RequireRole>
                <AppLayout />
              </RequireRole>
            </ProtectedRoute>
          }
        >
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="/comercial/solicitudes" element={<CommercialRequests />} />
          <Route path="/comercial/solicitudes/nueva" element={<RequestEditor />} />
          <Route path="/comercial/solicitudes/:id" element={<RequestEditor />} />
          <Route path="/comercial/solicitudes/:id/documentos" element={<RequestDocuments />} />
          <Route path="/operaciones/solicitudes" element={<Requests />} />
          <Route path="/operaciones/solicitudes/:id/documentos" element={<RequestDocuments />} />
          <Route path="/operaciones/solicitudes/:id" element={<RequestWorkspace />} />
          <Route path="/finanzas/solicitudes" element={<FinanceRequests />} />
          <Route path="/finanzas/solicitudes/:id" element={<FinanceRequest />} />
          <Route path="/tarifas" element={<Tariffs />} />
          <Route path="/tarifas/nueva" element={<TariffEditor mode="create" />} />
          <Route path="/tarifas/:id" element={<TariffDetail />} />
          <Route path="/tarifas/:id/editar" element={<TariffEditor mode="edit" />} />
          <Route path="/tarifas/:id/version" element={<TariffEditor mode="version" />} />
          <Route path="/catalogos/:catalogKey" element={<Catalog />} />
          <Route path="/catalogos/:catalogKey/:id" element={<CatalogDetail />} />
          <Route path="/perfil" element={<Profile />} />
          <Route path="/configuracion" element={<Settings />} />
        </Route>
        <Route path="/" element={<Navigate to="/dashboard" replace />} />
        <Route path="*" element={<Navigate to="/dashboard" replace />} />
      </Routes>
    </BrowserRouter>
  )
}

export default App
