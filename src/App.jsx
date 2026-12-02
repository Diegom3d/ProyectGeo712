import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { ToastProvider } from './context/ToastContext';
import { AppLayout, ProtectedRoute, AdminRoute } from './components/Layout';
import LoginPage from './pages/LoginPage';
import MapPage from './pages/MapPage';
import GestionPage from './pages/GestionPage';

export default function App() {
  return (
    <ToastProvider>
      <AuthProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/login" element={<LoginPage />} />
            <Route element={<ProtectedRoute />}>
              <Route element={<AppLayout />}>
                <Route path="/mapa" element={<MapPage />} />
                <Route element={<AdminRoute />}>
                  <Route path="/gestion" element={<GestionPage />} />
                </Route>
              </Route>
            </Route>
            <Route path="*" element={<Navigate to="/mapa" replace />} />
          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </ToastProvider>
  );
}
