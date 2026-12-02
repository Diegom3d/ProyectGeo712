import { useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { Bus, MapPin, ShieldCheck, Layers, AlertCircle, LogIn, UserPlus } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

export default function LoginPage() {
  const { isAuthenticated, login, register } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const [mode, setMode] = useState('login');
  const [nombre, setNombre] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  if (isAuthenticated) {
    return <Navigate to="/mapa" replace />;
  }

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      if (mode === 'login') {
        await login({ email, password });
        toast.success('Sesión iniciada correctamente.');
      } else {
        await register({ nombre, email, password });
        toast.success('Cuenta creada correctamente. ¡Bienvenido!');
      }
      navigate('/mapa', { replace: true });
    } catch (err) {
      setError(err.message || 'Ocurrió un error al autenticar.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-page">
      <section className="auth-hero">
        <div className="brand">
          <div className="brand-icon">
            <Bus size={22} />
          </div>
          <div>
            <div className="brand-title">Optibus León, Gto.</div>
            <div className="brand-sub">Sistema Integrado de Transporte</div>
          </div>
        </div>

        <div className="auth-hero-content">
          <h1>Gestión Georreferenciada del Transporte Urbano</h1>
          <p>
            Administra estaciones, trazado de zonas de cobertura, líneas troncales, puntos de interés y reportes
            ciudadanos en tiempo real sobre el mapa interactivo de León.
          </p>

          <div className="auth-features">
            <div className="auth-feature-item">
              <MapPin size={20} color="#5eead4" />
              <span>Registro, edición y eliminación de estaciones directamente en el mapa GeoJSON.</span>
            </div>
            <div className="auth-feature-item">
              <Layers size={20} color="#5eead4" />
              <span>Trazo de zonas poligonales con Leaflet-Geoman y persistencia en MongoDB.</span>
            </div>
            <div className="auth-feature-item">
              <ShieldCheck size={20} color="#5eead4" />
              <span>Conectado en vivo con la API REST de Optibus León en Render + Atlas.</span>
            </div>
          </div>
        </div>

        <div style={{ fontSize: '0.8rem', color: '#94a3b8', position: 'relative', zIndex: 1 }}>
          Proyecto Final · Aplicación de Sistemas Geo-referenciados · Universidad La Salle Bajío
        </div>
      </section>

      <section className="auth-panel">
        <div className="auth-card">
          <div style={{ marginBottom: '1.25rem' }}>
            <h2 style={{ fontSize: '1.35rem', fontWeight: 700 }}>
              {mode === 'login' ? 'Iniciar sesión' : 'Crear cuenta nueva'}
            </h2>
            <p style={{ fontSize: '0.86rem', color: 'var(--text-muted)' }}>
              {mode === 'login'
                ? 'Accede al panel georreferenciado del SIT León.'
                : 'Regístrate para gestionar estaciones, zonas y reportes.'}
            </p>
          </div>

          <div className="auth-tabs">
            <button
              type="button"
              className={`auth-tab ${mode === 'login' ? 'active' : ''}`}
              onClick={() => {
                setMode('login');
                setError('');
              }}
            >
              Iniciar sesión
            </button>
            <button
              type="button"
              className={`auth-tab ${mode === 'register' ? 'active' : ''}`}
              onClick={() => {
                setMode('register');
                setError('');
              }}
            >
              Registrarse
            </button>
          </div>

          {error && (
            <div className="alert alert-danger" role="alert">
              <AlertCircle size={17} style={{ flexShrink: 0, marginTop: 2 }} />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit}>
            {mode === 'register' && (
              <div className="form-group">
                <label className="form-label" htmlFor="auth-nombre">
                  Nombre completo
                </label>
                <input
                  id="auth-nombre"
                  type="text"
                  className="form-input"
                  placeholder="Ej. María López"
                  value={nombre}
                  onChange={(e) => setNombre(e.target.value)}
                  required
                />
              </div>
            )}

            <div className="form-group">
              <label className="form-label" htmlFor="auth-email">
                Correo electrónico
              </label>
              <input
                id="auth-email"
                type="email"
                className="form-input"
                placeholder="usuario@ejemplo.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="auth-password">
                Contraseña
              </label>
              <input
                id="auth-password"
                type="password"
                className="form-input"
                placeholder={mode === 'register' ? 'Mínimo 6 caracteres' : 'Tu contraseña'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                minLength={mode === 'register' ? 6 : 1}
              />
            </div>

            <button type="submit" className="btn btn-primary btn-block" disabled={loading}>
              {mode === 'login' ? <LogIn size={16} /> : <UserPlus size={16} />}
              {loading
                ? 'Conectando...'
                : mode === 'login'
                ? 'Entrar al sistema'
                : 'Crear cuenta'}
            </button>
          </form>

          {mode === 'login' && (
            <div
              style={{
                marginTop: '1.25rem',
                paddingTop: '1rem',
                borderTop: '1px solid var(--border)',
                fontSize: '0.8rem',
                color: 'var(--text-muted)',
              }}
            >
              <strong>Usuarios de prueba en BD:</strong>{' '}
              <code>jasiel.user@ejemplo.com</code> o <code>admin.optibus@leon.gob.mx</code>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
