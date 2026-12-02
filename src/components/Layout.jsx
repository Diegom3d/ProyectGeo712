import { Navigate, Outlet, NavLink, useNavigate } from 'react-router-dom';
import { Bus, Map, Layers, LogOut, AlertTriangle } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export function ProtectedRoute() {
  const { isAuthenticated } = useAuth();
  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }
  return <Outlet />;
}

export function AdminRoute() {
  const { user } = useAuth();
  if (user?.rol !== 'admin') {
    return <Navigate to="/mapa" replace />;
  }
  return <Outlet />;
}

export function AppLayout() {
  const { user, authMode, logout } = useAuth();
  const navigate = useNavigate();
  const isAdmin = user?.rol === 'admin';

  const handleLogout = () => {
    logout();
    navigate('/login', { replace: true });
  };

  const initials = (user?.nombre || user?.email || 'U')
    .split(' ')
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  return (
    <div className="app-shell">
      <header className="topbar">
        <NavLink to="/mapa" className="brand">
          <div className="brand-icon">
            <Bus size={20} />
          </div>
          <div>
            <div className="brand-title">Optibus León</div>
            <div className="brand-sub">Sistema Georreferenciado SIT</div>
          </div>
        </NavLink>

        <nav className="nav-links">
          <NavLink to="/mapa" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
            <Map size={16} />
            Mapa y Estaciones
          </NavLink>
          {isAdmin && (
            <NavLink to="/gestion" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
              <Layers size={16} />
              Gestión
            </NavLink>
          )}
        </nav>

        <div className="topbar-user">
          <div className="user-pill" title={user?.email}>
            <div className="user-avatar">{initials}</div>
            <span>{user?.nombre || user?.email}</span>
          </div>
          <button type="button" className="btn btn-sm btn-secondary" onClick={handleLogout}>
            <LogOut size={14} />
            Salir
          </button>
        </div>
      </header>

      <main className="main-content">
        {authMode === 'fallback' && (
          <div className="alert alert-warning">
            <AlertTriangle size={18} style={{ flexShrink: 0, marginTop: 1 }} />
            <div>
              <strong>Nota de conexión con el backend:</strong> La sesión inició en modo respaldo porque el servidor
              aún no expone <code>POST /api/usuarios/login</code>. Cuando el backend agregue ese endpoint con bcrypt, el
              frontend lo utilizará automáticamente.
            </div>
          </div>
        )}
        <Outlet />
      </main>
    </div>
  );
}
