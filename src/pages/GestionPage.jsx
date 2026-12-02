import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Route as RouteIcon,
  MapPin,
  AlertTriangle,
  Plus,
  Pencil,
  Trash2,
  X,
  Search,
  Filter,
} from 'lucide-react';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import {
  REPORTE_ESTADOS,
  REPORTE_TYPES,
  formatDate,
  getReporteEstadoInfo,
  getReporteTypeLabel,
} from '../utils/constants';

export default function GestionPage() {
  const { user } = useAuth();
  const toast = useToast();

  const [activeTab, setActiveTab] = useState('lineas');
  const [loading, setLoading] = useState(true);

  // Catalogs & entities
  const [lineas, setLineas] = useState([]);
  const [puntos, setPuntos] = useState([]);
  const [reportes, setReportes] = useState([]);
  const [estaciones, setEstaciones] = useState([]);
  const [zonas, setZonas] = useState([]);
  const [usuarios, setUsuarios] = useState([]);

  // Tab-specific filters
  const [numEstFilter, setNumEstFilter] = useState('');
  const [poiSearch, setPoiSearch] = useState('');
  const [repSearch, setRepSearch] = useState('');
  const [repType, setRepType] = useState('');
  const [repEstado, setRepEstado] = useState('');

  // Modal state
  const [modalType, setModalType] = useState(null); // 'linea' | 'punto' | 'reporte'
  const [editingId, setEditingId] = useState(null);
  const [saving, setSaving] = useState(false);

  // Forms
  const [lineaForm, setLineaForm] = useState({
    codigo: '',
    nombre: '',
    color: '#E63946',
    estaciones: [],
  });
  const [puntoForm, setPuntoForm] = useState({
    nombre: '',
    description: '',
    latitude: '21.1221',
    longitude: '-101.6835',
    zonaId: '',
  });
  const [reporteForm, setReporteForm] = useState({
    nombre: '',
    type: 'retraso',
    estado: 'pendiente',
    description: '',
    estacionId: '',
    usuarioId: '',
    latitude: '21.1221',
    longitude: '-101.6835',
  });

  const estacionMap = useMemo(() => new Map(estaciones.map((e) => [e.id, e])), [estaciones]);
  const zonaMap = useMemo(() => new Map(zonas.map((z) => [z.id, z.nombre])), [zonas]);
  const usuarioMap = useMemo(() => new Map(usuarios.map((u) => [u.id, u.nombre])), [usuarios]);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [linRes, poiRes, repRes, estRes, zonRes, usrRes] = await Promise.all([
        api.lineas.list(),
        api.puntoInteres.list(),
        api.reportes.list(),
        api.estaciones.list(),
        api.zonas.list(),
        api.usuarios.list(),
      ]);
      setLineas(linRes?.data || []);
      setPuntos(poiRes?.data || []);
      setReportes(repRes?.data || []);
      setEstaciones(estRes?.data || []);
      setZonas(zonRes?.data || []);
      setUsuarios(usrRes?.data || []);
    } catch (err) {
      toast.error(err.message || 'Error al cargar los catálogos.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  // Filter Líneas by num-estaciones endpoint
  const handleFilterLineasByNum = async (val) => {
    setNumEstFilter(val);
    try {
      if (!val.trim()) {
        const res = await api.lineas.list();
        setLineas(res?.data || []);
      } else {
        const res = await api.lineas.byNumEstaciones(Number(val));
        setLineas(res?.data || []);
      }
    } catch (err) {
      toast.error(err.message || 'No se pudieron filtrar las líneas.');
    }
  };

  // Filter Puntos de Interés in backend
  useEffect(() => {
    const t = setTimeout(() => {
      api.puntoInteres
        .list({ search: poiSearch })
        .then((res) => setPuntos(res?.data || []))
        .catch(() => {});
    }, 300);
    return () => clearTimeout(t);
  }, [poiSearch]);

  // Filter Reportes in backend
  useEffect(() => {
    const t = setTimeout(() => {
      api.reportes
        .list({ search: repSearch, type: repType, estado: repEstado })
        .then((res) => setReportes(res?.data || []))
        .catch(() => {});
    }, 300);
    return () => clearTimeout(t);
  }, [repSearch, repType, repEstado]);

  // === LINEAS CRUD ===
  const openCreateLinea = () => {
    setEditingId(null);
    setLineaForm({ codigo: '', nombre: '', color: '#0d9488', estaciones: [] });
    setModalType('linea');
  };

  const openEditLinea = (linea) => {
    setEditingId(linea.id);
    setLineaForm({
      codigo: linea.codigo || '',
      nombre: linea.nombre || '',
      color: linea.color || '#E63946',
      estaciones: Array.isArray(linea.estaciones) ? linea.estaciones : [],
    });
    setModalType('linea');
  };

  const toggleLineaEstacion = (estId) => {
    setLineaForm((prev) => {
      const exists = prev.estaciones.includes(estId);
      return {
        ...prev,
        estaciones: exists ? prev.estaciones.filter((id) => id !== estId) : [...prev.estaciones, estId],
      };
    });
  };

  const handleSaveLinea = async (e) => {
    e.preventDefault();
    if (lineaForm.estaciones.length < 2) {
      toast.error('Selecciona al menos 2 estaciones para generar el recorrido (LineString) de la línea.');
      return;
    }
    setSaving(true);
    try {
      const coordinates = lineaForm.estaciones
        .map((id) => estacionMap.get(id)?.location?.coordinates)
        .filter((c) => Array.isArray(c) && c.length === 2);

      const payload = {
        codigo: lineaForm.codigo.trim(),
        nombre: lineaForm.nombre.trim(),
        color: lineaForm.color,
        estaciones: lineaForm.estaciones,
        recorrido: {
          type: 'LineString',
          coordinates,
        },
      };

      if (editingId) {
        await api.lineas.update(editingId, payload);
        toast.success('Línea actualizada correctamente.');
      } else {
        await api.lineas.create(payload);
        toast.success('Línea creada correctamente.');
      }
      setModalType(null);
      const res = await api.lineas.list();
      setLineas(res?.data || []);
    } catch (err) {
      toast.error(err.message || 'No se pudo guardar la línea.');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteLinea = async (id, nombre) => {
    if (!window.confirm(`¿Eliminar la línea "${nombre}"?`)) return;
    try {
      await api.lineas.remove(id);
      toast.success('Línea eliminada.');
      setLineas((prev) => prev.filter((l) => l.id !== id));
    } catch (err) {
      toast.error(err.message || 'Error al eliminar línea.');
    }
  };

  // === PUNTOS DE INTERES CRUD ===
  const openCreatePunto = () => {
    setEditingId(null);
    setPuntoForm({
      nombre: '',
      description: '',
      latitude: '21.1221',
      longitude: '-101.6835',
    });
    setModalType('punto');
  };

  const openEditPunto = (poi) => {
    const coords = poi.location?.coordinates || [-101.6835, 21.1221];
    setEditingId(poi.id);
    setPuntoForm({
      nombre: poi.nombre || '',
      description: poi.description || '',
      longitude: String(coords[0]),
      latitude: String(coords[1]),
    });
    setModalType('punto');
  };

  const handleSavePunto = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        nombre: puntoForm.nombre.trim(),
        description: puntoForm.description.trim(),
        latitude: Number(puntoForm.latitude),
        longitude: Number(puntoForm.longitude),
      };
      if (editingId) {
        await api.puntoInteres.update(editingId, payload);
        toast.success('Punto de interés actualizado.');
      } else {
        await api.puntoInteres.create(payload);
        toast.success('Punto de interés registrado.');
      }
      setModalType(null);
      const res = await api.puntoInteres.list({ search: poiSearch });
      setPuntos(res?.data || []);
    } catch (err) {
      toast.error(err.message || 'No se pudo guardar el punto de interés.');
    } finally {
      setSaving(false);
    }
  };

  const handleDeletePunto = async (id, nombre) => {
    if (!window.confirm(`¿Eliminar el punto de interés "${nombre}"?`)) return;
    try {
      await api.puntoInteres.remove(id);
      toast.success('Punto de interés eliminado.');
      setPuntos((prev) => prev.filter((p) => p.id !== id));
    } catch (err) {
      toast.error(err.message || 'Error al eliminar punto de interés.');
    }
  };

  // === REPORTES CRUD ===
  const openCreateReporte = () => {
    const firstEst = estaciones[0];
    const coords = firstEst?.location?.coordinates || [-101.6835, 21.1221];
    setEditingId(null);
    setReporteForm({
      nombre: '',
      type: 'saturacion',
      estado: 'pendiente',
      description: '',
      estacionId: firstEst?.id || '',
      usuarioId: user?.id || usuarios[0]?.id || '',
      longitude: String(coords[0]),
      latitude: String(coords[1]),
    });
    setModalType('reporte');
  };

  const openEditReporte = (rep) => {
    const coords = rep.location?.coordinates || [-101.6835, 21.1221];
    setEditingId(rep.id);
    setReporteForm({
      nombre: rep.nombre || '',
      type: rep.type || 'retraso',
      estado: rep.estado || 'pendiente',
      description: rep.description || '',
      estacionId: rep.estacionId || '',
      usuarioId: rep.usuarioId || user?.id || '',
      longitude: String(coords[0]),
      latitude: String(coords[1]),
    });
    setModalType('reporte');
  };

  const handleSelectReporteEstacion = (estId) => {
    const est = estacionMap.get(estId);
    const coords = est?.location?.coordinates;
    setReporteForm((prev) => ({
      ...prev,
      estacionId: estId,
      longitude: coords ? String(coords[0]) : prev.longitude,
      latitude: coords ? String(coords[1]) : prev.latitude,
    }));
  };

  const handleSaveReporte = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        nombre: reporteForm.nombre.trim(),
        type: reporteForm.type,
        estado: reporteForm.estado,
        description: reporteForm.description.trim(),
        estacionId: reporteForm.estacionId,
        usuarioId: reporteForm.usuarioId,
        latitude: Number(reporteForm.latitude),
        longitude: Number(reporteForm.longitude),
      };
      if (editingId) {
        await api.reportes.update(editingId, payload);
        toast.success('Reporte actualizado correctamente.');
      } else {
        await api.reportes.create(payload);
        toast.success('Reporte creado correctamente.');
      }
      setModalType(null);
      const res = await api.reportes.list({ search: repSearch, type: repType, estado: repEstado });
      setReportes(res?.data || []);
    } catch (err) {
      toast.error(err.message || 'No se pudo guardar el reporte.');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteReporte = async (id, nombre) => {
    if (!window.confirm(`¿Eliminar el reporte "${nombre}"?`)) return;
    try {
      await api.reportes.remove(id);
      toast.success('Reporte eliminado.');
      setReportes((prev) => prev.filter((r) => r.id !== id));
    } catch (err) {
      toast.error(err.message || 'Error al eliminar reporte.');
    }
  };

  return (
    <div>
      <div style={{ marginBottom: '1rem' }}>
        <h1 style={{ fontSize: '1.4rem', fontWeight: 700 }}>Gestión de Entidades Optibus</h1>
        <p style={{ fontSize: '0.88rem', color: 'var(--text-muted)' }}>
          Administra los 3 módulos CRUD internos (Líneas, Puntos de Interés y Reportes) con relaciones referenciadas a
          Estaciones, Zonas y Usuarios.
        </p>
      </div>

      {/* Tabs */}
      <div className="tabs-bar">
        <button
          type="button"
          className={`tab-btn ${activeTab === 'lineas' ? 'active' : ''}`}
          onClick={() => setActiveTab('lineas')}
        >
          <RouteIcon size={16} />
          Líneas ({lineas.length})
        </button>
        <button
          type="button"
          className={`tab-btn ${activeTab === 'puntos' ? 'active' : ''}`}
          onClick={() => setActiveTab('puntos')}
        >
          <MapPin size={16} />
          Puntos de Interés ({puntos.length})
        </button>
        <button
          type="button"
          className={`tab-btn ${activeTab === 'reportes' ? 'active' : ''}`}
          onClick={() => setActiveTab('reportes')}
        >
          <AlertTriangle size={16} />
          Reportes ({reportes.length})
        </button>
      </div>

      {/* TAB 1: LINEAS */}
      {activeTab === 'lineas' && (
        <div className="card">
          <div className="card-header">
            <div className="card-title">
              <RouteIcon size={17} />
              CRUD de Líneas del Optibus
            </div>
            <div style={{ display: 'flex', gap: '0.6rem', alignItems: 'center', flexWrap: 'wrap' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                <Filter size={15} color="#64748b" />
                <input
                  type="number"
                  min="1"
                  className="form-input"
                  style={{ width: 170 }}
                  placeholder="Filtrar por # estaciones"
                  value={numEstFilter}
                  onChange={(e) => handleFilterLineasByNum(e.target.value)}
                />
              </div>
              <button type="button" className="btn btn-primary" onClick={openCreateLinea}>
                <Plus size={15} />
                Nueva Línea
              </button>
            </div>
          </div>

          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Código</th>
                  <th>Nombre</th>
                  <th>Color</th>
                  <th># Estaciones</th>
                  <th>Estaciones vinculadas</th>
                  <th>Acciones</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr>
                    <td colSpan={6} style={{ textAlign: 'center', padding: '2rem', color: 'var(--text-muted)' }}>
                      Cargando líneas...
                    </td>
                  </tr>
                ) : lineas.length === 0 ? (
                  <tr>
                    <td colSpan={6} style={{ textAlign: 'center', padding: '2rem', color: 'var(--text-muted)' }}>
                      No hay líneas registradas con ese criterio.
                    </td>
                  </tr>
                ) : (
                  lineas.map((l) => {
                    const estNames = (l.estaciones || [])
                      .map((id) => estacionMap.get(id)?.nombre)
                      .filter(Boolean);
                    return (
                      <tr key={l.id}>
                        <td>
                          <strong>{l.codigo}</strong>
                        </td>
                        <td>{l.nombre}</td>
                        <td>
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}>
                            <span
                              style={{
                                width: 16,
                                height: 16,
                                borderRadius: 4,
                                background: l.color,
                                border: '1px solid rgba(0,0,0,0.15)',
                              }}
                            />
                            <code>{l.color}</code>
                          </span>
                        </td>
                        <td>
                          <span className="badge badge-info">{l.num_estaciones ?? l.estaciones?.length ?? 0}</span>
                        </td>
                        <td style={{ maxWidth: 320, fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
                          {estNames.length > 0 ? estNames.join(' → ') : `${l.estaciones?.length || 0} estaciones`}
                        </td>
                        <td>
                          <div style={{ display: 'flex', gap: '0.4rem' }}>
                            <button
                              type="button"
                              className="btn btn-sm btn-secondary"
                              onClick={() => openEditLinea(l)}
                            >
                              <Pencil size={13} />
                              Editar
                            </button>
                            <button
                              type="button"
                              className="btn btn-sm btn-danger"
                              onClick={() => handleDeleteLinea(l.id, l.nombre)}
                            >
                              <Trash2 size={13} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 2: PUNTOS DE INTERES */}
      {activeTab === 'puntos' && (
        <div className="card">
          <div className="card-header">
            <div className="card-title">
              <MapPin size={17} />
              CRUD de Puntos de Interés
            </div>
            <div style={{ display: 'flex', gap: '0.6rem', alignItems: 'center', flexWrap: 'wrap' }}>
              <div className="search-box" style={{ minWidth: 230 }}>
                <Search size={15} />
                <input
                  type="text"
                  className="form-input"
                  placeholder="Buscar punto de interés..."
                  value={poiSearch}
                  onChange={(e) => setPoiSearch(e.target.value)}
                />
              </div>
              <button type="button" className="btn btn-primary" onClick={openCreatePunto}>
                <Plus size={15} />
                Nuevo Punto
              </button>
            </div>
          </div>

          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Nombre</th>
                  <th>Descripción</th>
                  <th>Zona</th>
                  <th>Coordenadas [Lng, Lat]</th>
                  <th>Actualizado</th>
                  <th>Acciones</th>
                </tr>
              </thead>
              <tbody>
                {puntos.length === 0 ? (
                  <tr>
                    <td colSpan={6} style={{ textAlign: 'center', padding: '2rem', color: 'var(--text-muted)' }}>
                      No hay puntos de interés registrados.
                    </td>
                  </tr>
                ) : (
                  puntos.map((p) => {
                    const coords = p.location?.coordinates || [0, 0];
                    return (
                      <tr key={p.id}>
                        <td style={{ fontWeight: 600 }}>{p.nombre}</td>
                        <td style={{ maxWidth: 320, color: 'var(--text-secondary)' }}>
                          {p.description || '—'}
                        </td>
                        <td>{p.zonaId ? zonaMap.get(p.zonaId) || 'Sin zona' : 'Sin zona'}</td>
                        <td className="coords-cell">
                          [{Number(coords[0]).toFixed(5)}, {Number(coords[1]).toFixed(5)}]
                        </td>
                        <td style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                          {formatDate(p.updatedAt || p.createdAt)}
                        </td>
                        <td>
                          <div style={{ display: 'flex', gap: '0.4rem' }}>
                            <button
                              type="button"
                              className="btn btn-sm btn-secondary"
                              onClick={() => openEditPunto(p)}
                            >
                              <Pencil size={13} />
                              Editar
                            </button>
                            <button
                              type="button"
                              className="btn btn-sm btn-danger"
                              onClick={() => handleDeletePunto(p.id, p.nombre)}
                            >
                              <Trash2 size={13} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 3: REPORTES */}
      {activeTab === 'reportes' && (
        <div className="card">
          <div className="card-header">
            <div className="card-title">
              <AlertTriangle size={17} />
              CRUD de Reportes Ciudadanos
            </div>
            <button type="button" className="btn btn-primary" onClick={openCreateReporte}>
              <Plus size={15} />
              Nuevo Reporte
            </button>
          </div>

          <div className="filters-bar">
            <div className="search-box">
              <Search size={15} />
              <input
                type="text"
                className="form-input"
                placeholder="Buscar reporte por nombre..."
                value={repSearch}
                onChange={(e) => setRepSearch(e.target.value)}
              />
            </div>
            <select
              className="form-select"
              style={{ width: 'auto', minWidth: 170 }}
              value={repType}
              onChange={(e) => setRepType(e.target.value)}
            >
              <option value="">Todos los tipos</option>
              {REPORTE_TYPES.map((t) => (
                <option key={t.value} value={t.value}>
                  {t.label}
                </option>
              ))}
            </select>
            <select
              className="form-select"
              style={{ width: 'auto', minWidth: 155 }}
              value={repEstado}
              onChange={(e) => setRepEstado(e.target.value)}
            >
              <option value="">Todos los estados</option>
              {REPORTE_ESTADOS.map((s) => (
                <option key={s.value} value={s.value}>
                  {s.label}
                </option>
              ))}
            </select>
          </div>

          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Título</th>
                  <th>Tipo</th>
                  <th>Estado</th>
                  <th>Estación</th>
                  <th>Reportado por</th>
                  <th>Descripción</th>
                  <th>Acciones</th>
                </tr>
              </thead>
              <tbody>
                {reportes.length === 0 ? (
                  <tr>
                    <td colSpan={7} style={{ textAlign: 'center', padding: '2rem', color: 'var(--text-muted)' }}>
                      No hay reportes registrados con esos filtros.
                    </td>
                  </tr>
                ) : (
                  reportes.map((r) => {
                    const estInfo = getReporteEstadoInfo(r.estado);
                    return (
                      <tr key={r.id}>
                        <td style={{ fontWeight: 600 }}>{r.nombre}</td>
                        <td>{getReporteTypeLabel(r.type)}</td>
                        <td>
                          <span className={`badge badge-${estInfo.badge}`}>{estInfo.label}</span>
                        </td>
                        <td>{estacionMap.get(r.estacionId)?.nombre || 'Estación no encontrada'}</td>
                        <td>{usuarioMap.get(r.usuarioId) || 'Usuario'}</td>
                        <td style={{ maxWidth: 260, fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
                          {r.description}
                        </td>
                        <td>
                          <div style={{ display: 'flex', gap: '0.4rem' }}>
                            <button
                              type="button"
                              className="btn btn-sm btn-secondary"
                              onClick={() => openEditReporte(r)}
                            >
                              <Pencil size={13} />
                              Editar
                            </button>
                            <button
                              type="button"
                              className="btn btn-sm btn-danger"
                              onClick={() => handleDeleteReporte(r.id, r.nombre)}
                            >
                              <Trash2 size={13} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* MODAL: LINEA */}
      {modalType === 'linea' && (
        <div className="modal-backdrop" onClick={() => setModalType(null)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3 className="card-title">{editingId ? 'Editar Línea' : 'Nueva Línea'}</h3>
              <button type="button" className="btn btn-sm btn-ghost" onClick={() => setModalType(null)}>
                <X size={16} />
              </button>
            </div>
            <form onSubmit={handleSaveLinea}>
              <div className="modal-body">
                <div className="form-row">
                  <div className="form-group">
                    <label className="form-label">Código *</label>
                    <input
                      type="text"
                      className="form-input"
                      placeholder="Ej. L-02"
                      value={lineaForm.codigo}
                      onChange={(e) => setLineaForm({ ...lineaForm, codigo: e.target.value })}
                      required
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Color *</label>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                      <input
                        type="color"
                        value={lineaForm.color}
                        onChange={(e) => setLineaForm({ ...lineaForm, color: e.target.value })}
                        style={{ width: 44, height: 36, border: 'none', cursor: 'pointer', background: 'none' }}
                      />
                      <code>{lineaForm.color}</code>
                    </div>
                  </div>
                </div>

                <div className="form-group">
                  <label className="form-label">Nombre de la línea *</label>
                  <input
                    type="text"
                    className="form-input"
                    placeholder="Ej. Troncal 2 - Delta - San Jerónimo"
                    value={lineaForm.nombre}
                    onChange={(e) => setLineaForm({ ...lineaForm, nombre: e.target.value })}
                    required
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">
                    Estaciones del recorrido (selecciona al menos 2) · Seleccionadas: {lineaForm.estaciones.length}
                  </label>
                  <div className="checkbox-list">
                    {estaciones.map((est) => (
                      <label key={est.id} className="checkbox-item">
                        <input
                          type="checkbox"
                          checked={lineaForm.estaciones.includes(est.id)}
                          onChange={() => toggleLineaEstacion(est.id)}
                        />
                        <span>{est.nombre}</span>
                      </label>
                    ))}
                  </div>
                </div>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-secondary" onClick={() => setModalType(null)}>
                  Cancelar
                </button>
                <button type="submit" className="btn btn-primary" disabled={saving}>
                  {saving ? 'Guardando...' : 'Guardar Línea'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: PUNTO DE INTERES */}
      {modalType === 'punto' && (
        <div className="modal-backdrop" onClick={() => setModalType(null)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3 className="card-title">{editingId ? 'Editar Punto de Interés' : 'Nuevo Punto de Interés'}</h3>
              <button type="button" className="btn btn-sm btn-ghost" onClick={() => setModalType(null)}>
                <X size={16} />
              </button>
            </div>
            <form onSubmit={handleSavePunto}>
              <div className="modal-body">
                <div className="form-group">
                  <label className="form-label">Nombre *</label>
                  <input
                    type="text"
                    className="form-input"
                    placeholder="Ej. Parque Metropolitano"
                    value={puntoForm.nombre}
                    onChange={(e) => setPuntoForm({ ...puntoForm, nombre: e.target.value })}
                    required
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">Descripción</label>
                  <textarea
                    className="form-textarea"
                    placeholder="Describe el punto de referencia..."
                    value={puntoForm.description}
                    onChange={(e) => setPuntoForm({ ...puntoForm, description: e.target.value })}
                  />
                </div>

                <div className="form-row">
                  <div className="form-group">
                    <label className="form-label">Latitud *</label>
                    <input
                      type="number"
                      step="any"
                      className="form-input"
                      value={puntoForm.latitude}
                      onChange={(e) => setPuntoForm({ ...puntoForm, latitude: e.target.value })}
                      required
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Longitud *</label>
                    <input
                      type="number"
                      step="any"
                      className="form-input"
                      value={puntoForm.longitude}
                      onChange={(e) => setPuntoForm({ ...puntoForm, longitude: e.target.value })}
                      required
                    />
                  </div>
                </div>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-secondary" onClick={() => setModalType(null)}>
                  Cancelar
                </button>
                <button type="submit" className="btn btn-primary" disabled={saving}>
                  {saving ? 'Guardando...' : 'Guardar Punto'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: REPORTE */}
      {modalType === 'reporte' && (
        <div className="modal-backdrop" onClick={() => setModalType(null)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3 className="card-title">{editingId ? 'Editar Reporte' : 'Nuevo Reporte Ciudadano'}</h3>
              <button type="button" className="btn btn-sm btn-ghost" onClick={() => setModalType(null)}>
                <X size={16} />
              </button>
            </div>
            <form onSubmit={handleSaveReporte}>
              <div className="modal-body">
                <div className="form-group">
                  <label className="form-label">Título del reporte *</label>
                  <input
                    type="text"
                    className="form-input"
                    placeholder="Ej. Retraso en unidad troncal"
                    value={reporteForm.nombre}
                    onChange={(e) => setReporteForm({ ...reporteForm, nombre: e.target.value })}
                    required
                  />
                </div>

                <div className="form-row">
                  <div className="form-group">
                    <label className="form-label">Tipo *</label>
                    <select
                      className="form-select"
                      value={reporteForm.type}
                      onChange={(e) => setReporteForm({ ...reporteForm, type: e.target.value })}
                    >
                      {REPORTE_TYPES.map((t) => (
                        <option key={t.value} value={t.value}>
                          {t.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="form-group">
                    <label className="form-label">Estado *</label>
                    <select
                      className="form-select"
                      value={reporteForm.estado}
                      onChange={(e) => setReporteForm({ ...reporteForm, estado: e.target.value })}
                    >
                      {REPORTE_ESTADOS.map((s) => (
                        <option key={s.value} value={s.value}>
                          {s.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="form-row">
                  <div className="form-group">
                    <label className="form-label">Estación relacionada *</label>
                    <select
                      className="form-select"
                      value={reporteForm.estacionId}
                      onChange={(e) => handleSelectReporteEstacion(e.target.value)}
                      required
                    >
                      <option value="">Selecciona una estación</option>
                      {estaciones.map((e) => (
                        <option key={e.id} value={e.id}>
                          {e.nombre}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="form-group">
                    <label className="form-label">Usuario que reporta *</label>
                    <select
                      className="form-select"
                      value={reporteForm.usuarioId}
                      onChange={(e) => setReporteForm({ ...reporteForm, usuarioId: e.target.value })}
                      required
                    >
                      <option value="">Selecciona usuario</option>
                      {usuarios.map((u) => (
                        <option key={u.id} value={u.id}>
                          {u.nombre}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="form-group">
                  <label className="form-label">Descripción * (mínimo 5 caracteres)</label>
                  <textarea
                    className="form-textarea"
                    placeholder="Describe lo sucedido..."
                    value={reporteForm.description}
                    onChange={(e) => setReporteForm({ ...reporteForm, description: e.target.value })}
                    minLength={5}
                    required
                  />
                </div>

                <div className="form-row">
                  <div className="form-group">
                    <label className="form-label">Latitud *</label>
                    <input
                      type="number"
                      step="any"
                      className="form-input"
                      value={reporteForm.latitude}
                      onChange={(e) => setReporteForm({ ...reporteForm, latitude: e.target.value })}
                      required
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Longitud *</label>
                    <input
                      type="number"
                      step="any"
                      className="form-input"
                      value={reporteForm.longitude}
                      onChange={(e) => setReporteForm({ ...reporteForm, longitude: e.target.value })}
                      required
                    />
                  </div>
                </div>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-secondary" onClick={() => setModalType(null)}>
                  Cancelar
                </button>
                <button type="submit" className="btn btn-primary" disabled={saving}>
                  {saving ? 'Guardando...' : 'Guardar Reporte'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
