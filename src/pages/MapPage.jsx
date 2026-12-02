import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Bus,
  MapPin,
  Hexagon,
  AlertTriangle,
  Search,
  RotateCcw,
  Eye,
  Trash2,
  X,
  Crosshair,
  Layers,
} from 'lucide-react';
import OptibusMap from '../components/OptibusMap';
import { api } from '../services/api';
import { useToast } from '../context/ToastContext';
import {
  ESTACION_ESTADOS,
  ESTACION_TYPES,
  formatDate,
  getEstacionEstadoInfo,
  getEstacionTypeLabel,
} from '../utils/constants';

export default function MapPage() {
  const toast = useToast();

  // Backend-driven data
  const [estaciones, setEstaciones] = useState([]);
  const [estacionesGeoJson, setEstacionesGeoJson] = useState(null);
  const [puntosGeoJson, setPuntosGeoJson] = useState(null);
  const [reportesGeoJson, setReportesGeoJson] = useState(null);
  const [lineas, setLineas] = useState([]);
  const [zonas, setZonas] = useState([]);
  const [loading, setLoading] = useState(true);

  // Filters sent directly to backend (?search=&type=&estado=)
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [estadoFilter, setEstadoFilter] = useState('');

  // Layer visibility
  const [layersVisible, setLayersVisible] = useState({
    estaciones: true,
    zonas: true,
    lineas: true,
    puntos: true,
    reportes: true,
  });

  // Focus target for flyTo
  const [focusTarget, setFocusTarget] = useState(null);

  // Modal state: Create new Estación on map click
  const [newPointCoords, setNewPointCoords] = useState(null);
  const [newEstacion, setNewEstacion] = useState({
    nombre: '',
    type: 'paradero_troncal',
    estado: 'operativa',
  });
  const [savingEstacion, setSavingEstacion] = useState(false);

  // Modal state: Save newly drawn Polygon Zona
  const [drawnPolygon, setDrawnPolygon] = useState(null);
  const [newZona, setNewZona] = useState({ nombre: '', color: '#0d9488' });
  const [savingZona, setSavingZona] = useState(false);

  const zonaNameById = useMemo(() => {
    const map = new Map();
    zonas.forEach((z) => map.set(z.id, z.nombre));
    return map;
  }, [zonas]);

  // Fetch estaciones (table + GeoJSON) using backend query filters
  const fetchEstaciones = useCallback(
    async (filters = { search, type: typeFilter, estado: estadoFilter }) => {
      const params = {
        search: filters.search,
        type: filters.type,
        estado: filters.estado,
      };
      const [listRes, geoRes] = await Promise.all([
        api.estaciones.list(params),
        api.estaciones.geojson(params),
      ]);
      setEstaciones(listRes?.data || []);
      setEstacionesGeoJson(geoRes || { type: 'FeatureCollection', features: [] });
    },
    [search, typeFilter, estadoFilter]
  );

  // Fetch complementary layers
  const fetchAllContext = useCallback(async () => {
    setLoading(true);
    try {
      const [estList, estGeo, poiGeo, repGeo, linRes, zonRes] = await Promise.all([
        api.estaciones.list({ search, type: typeFilter, estado: estadoFilter }),
        api.estaciones.geojson({ search, type: typeFilter, estado: estadoFilter }),
        api.puntoInteres.geojson(),
        api.reportes.geojson(),
        api.lineas.list(),
        api.zonas.list(),
      ]);
      setEstaciones(estList?.data || []);
      setEstacionesGeoJson(estGeo || { type: 'FeatureCollection', features: [] });
      setPuntosGeoJson(poiGeo || { type: 'FeatureCollection', features: [] });
      setReportesGeoJson(repGeo || { type: 'FeatureCollection', features: [] });
      setLineas(linRes?.data || []);
      setZonas(zonRes?.data || []);
    } catch (err) {
      toast.error(err.message || 'No se pudieron cargar los datos del mapa.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchAllContext();
  }, [fetchAllContext]);

  // Debounced backend filter query when search / type / estado change
  useEffect(() => {
    const timer = setTimeout(() => {
      fetchEstaciones({ search, type: typeFilter, estado: estadoFilter }).catch((err) => {
        toast.error(err.message || 'Error al filtrar estaciones.');
      });
    }, 300);
    return () => clearTimeout(timer);
  }, [search, typeFilter, estadoFilter, fetchEstaciones]);

  const handleResetFilters = () => {
    setSearch('');
    setTypeFilter('');
    setEstadoFilter('');
  };

  // Create Estación from map click
  const handleCreateEstacion = async (e) => {
    e.preventDefault();
    if (!newPointCoords) return;
    setSavingEstacion(true);
    try {
      await api.estaciones.create({
        nombre: newEstacion.nombre.trim(),
        type: newEstacion.type,
        estado: newEstacion.estado,
        latitude: newPointCoords.latitude,
        longitude: newPointCoords.longitude,
      });
      toast.success(`Estación "${newEstacion.nombre.trim()}" registrada en MongoDB.`);
      setNewPointCoords(null);
      setNewEstacion({ nombre: '', type: 'paradero_troncal', estado: 'operativa' });
      await fetchEstaciones();
    } catch (err) {
      toast.error(err.message || 'No se pudo registrar la estación.');
    } finally {
      setSavingEstacion(false);
    }
  };

  // Update Estación directly from map popup
  const handleUpdateEstacion = async (id, payload) => {
    try {
      await api.estaciones.update(id, payload);
      toast.success('Estación actualizada correctamente.');
      await fetchEstaciones();
    } catch (err) {
      toast.error(err.message || 'Error al actualizar la estación.');
      throw err;
    }
  };

  // Delete Estación directly from map popup
  const handleDeleteEstacion = async (id) => {
    try {
      await api.estaciones.remove(id);
      toast.success('Estación eliminada de MongoDB.');
      await fetchEstaciones();
    } catch (err) {
      toast.error(err.message || 'No se pudo eliminar la estación.');
    }
  };

  // Save drawn Polygon as Zona in MongoDB
  const handleSaveZona = async (e) => {
    e.preventDefault();
    if (!drawnPolygon) return;
    setSavingZona(true);
    try {
      await api.zonas.create({
        nombre: newZona.nombre.trim(),
        color: newZona.color,
        area: drawnPolygon,
      });
      toast.success(`Zona "${newZona.nombre.trim()}" guardada en MongoDB.`);
      setDrawnPolygon(null);
      setNewZona({ nombre: '', color: '#0d9488' });
      const zonRes = await api.zonas.list();
      setZonas(zonRes?.data || []);
    } catch (err) {
      toast.error(err.message || 'No se pudo guardar la zona.');
    } finally {
      setSavingZona(false);
    }
  };

  const handleDeleteZona = async (id) => {
    try {
      await api.zonas.remove(id);
      toast.success('Zona eliminada correctamente.');
      const zonRes = await api.zonas.list();
      setZonas(zonRes?.data || []);
    } catch (err) {
      toast.error(err.message || 'No se pudo eliminar la zona.');
    }
  };

  const toggleLayer = (key) => {
    setLayersVisible((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  return (
    <div>
      {/* KPI Strip */}
      <div className="stats-grid">
        <div className="stat-card">
          <div className="stat-icon" style={{ background: '#dbeafe', color: '#2563eb' }}>
            <Bus size={20} />
          </div>
          <div>
            <div className="stat-value">{estaciones.length}</div>
            <div className="stat-label">Estaciones mostradas</div>
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-icon" style={{ background: '#ccfbf1', color: '#0f766e' }}>
            <Hexagon size={20} />
          </div>
          <div>
            <div className="stat-value">{zonas.length}</div>
            <div className="stat-label">Zonas trazadas</div>
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-icon" style={{ background: '#fef3c7', color: '#d97706' }}>
            <MapPin size={20} />
          </div>
          <div>
            <div className="stat-value">{puntosGeoJson?.features?.length ?? 0}</div>
            <div className="stat-label">Puntos de interés</div>
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-icon" style={{ background: '#fee2e2', color: '#dc2626' }}>
            <AlertTriangle size={20} />
          </div>
          <div>
            <div className="stat-value">{reportesGeoJson?.features?.length ?? 0}</div>
            <div className="stat-label">Reportes activos</div>
          </div>
        </div>
      </div>

      {/* Backend Search & Filters Card */}
      <div className="card" style={{ marginBottom: '1.15rem' }}>
        <div className="filters-bar">
          <div className="search-box">
            <Search size={16} />
            <input
              type="text"
              className="form-input"
              placeholder="Buscar estación por nombre (consulta en backend)..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          <select
            className="form-select"
            style={{ width: 'auto', minWidth: 205 }}
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            aria-label="Filtrar por categoría de estación"
          >
            <option value="">Todas las categorías</option>
            {ESTACION_TYPES.map((t) => (
              <option key={t.value} value={t.value}>
                {t.label}
              </option>
            ))}
          </select>

          <select
            className="form-select"
            style={{ width: 'auto', minWidth: 175 }}
            value={estadoFilter}
            onChange={(e) => setEstadoFilter(e.target.value)}
            aria-label="Filtrar por estado"
          >
            <option value="">Todos los estados</option>
            {ESTACION_ESTADOS.map((e) => (
              <option key={e.value} value={e.value}>
                {e.label}
              </option>
            ))}
          </select>

          {(search || typeFilter || estadoFilter) && (
            <button type="button" className="btn btn-secondary" onClick={handleResetFilters}>
              <RotateCcw size={15} />
              Limpiar
            </button>
          )}
        </div>
      </div>

      {/* Map + Sidebar */}
      <div className="map-section">
        <div className="map-wrapper">
          <OptibusMap
            estacionesGeoJson={estacionesGeoJson}
            puntosGeoJson={puntosGeoJson}
            reportesGeoJson={reportesGeoJson}
            lineas={lineas}
            zonas={zonas}
            layersVisible={layersVisible}
            focusTarget={focusTarget}
            onMapClick={(coords) => setNewPointCoords(coords)}
            onUpdateEstacion={handleUpdateEstacion}
            onDeleteEstacion={handleDeleteEstacion}
            onPolygonDrawn={(geometry) => setDrawnPolygon(geometry)}
            onDeleteZona={handleDeleteZona}
          />
          <div className="map-hint-banner">
            <Crosshair size={14} />
            Haz clic en el mapa para registrar una estación · Usa el botón polígono (izquierda) para trazar una zona
          </div>
        </div>

        <aside className="map-sidebar">
          {/* Layer Controls */}
          <div className="card">
            <div className="card-header">
              <div className="card-title">
                <Layers size={16} />
                Capas del Mapa
              </div>
            </div>
            <div className="card-body" style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
              {[
                { key: 'estaciones', label: 'Estaciones Optibus', color: '#2563eb' },
                { key: 'zonas', label: 'Zonas (Polígonos)', color: '#0d9488' },
                { key: 'lineas', label: 'Líneas Troncales', color: '#e63946' },
                { key: 'puntos', label: 'Puntos de Interés', color: '#f59e0b' },
                { key: 'reportes', label: 'Reportes Ciudadanos', color: '#dc2626' },
              ].map((item) => (
                <label key={item.key} className="layer-toggle">
                  <span className="layer-toggle-left">
                    <span className="color-dot" style={{ background: item.color }} />
                    {item.label}
                  </span>
                  <input
                    type="checkbox"
                    checked={layersVisible[item.key]}
                    onChange={() => toggleLayer(item.key)}
                  />
                </label>
              ))}
            </div>
          </div>

          {/* Saved Zones */}
          <div className="card" style={{ flex: 1 }}>
            <div className="card-header">
              <div className="card-title">
                <Hexagon size={16} />
                Zonas guardadas ({zonas.length})
              </div>
            </div>
            <div className="card-body">
              {zonas.length === 0 ? (
                <p style={{ fontSize: '0.83rem', color: 'var(--text-muted)' }}>
                  No hay zonas trazadas. Usa el control de polígono en el mapa para dibujar una nueva zona.
                </p>
              ) : (
                <div className="zone-list">
                  {zonas.map((z) => (
                    <div key={z.id} className="zone-item">
                      <button
                        type="button"
                        onClick={() => setFocusTarget({ type: 'polygon', geometry: z.area, ts: Date.now() })}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: '0.5rem',
                          background: 'none',
                          border: 'none',
                          cursor: 'pointer',
                          textAlign: 'left',
                          fontWeight: 500,
                          color: 'var(--text)',
                          flex: 1,
                        }}
                        title="Enfocar zona en el mapa"
                      >
                        <span className="color-dot" style={{ background: z.color || '#0d9488' }} />
                        <span>{z.nombre}</span>
                      </button>
                      <button
                        type="button"
                        className="btn btn-sm btn-ghost"
                        onClick={() => handleDeleteZona(z.id)}
                        title="Eliminar zona"
                      >
                        <Trash2 size={14} color="#dc2626" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </aside>
      </div>

      {/* Real-time Locations Table (all data except ID, zona resolved by name) */}
      <div className="card">
        <div className="card-header">
          <div className="card-title">
            <Bus size={17} />
            Tabla de Estaciones Registradas en Tiempo Real ({estaciones.length})
          </div>
          <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
            Haz clic en cualquier marcador del mapa para editar o eliminar directamente desde su popup
          </span>
        </div>

        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Nombre</th>
                <th>Categoría / Tipo</th>
                <th>Estado</th>
                <th>Zona</th>
                <th>Coordenadas [Lng, Lat]</th>
                <th>Última actualización</th>
                <th>Mapa</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={7} style={{ textAlign: 'center', padding: '2rem', color: 'var(--text-muted)' }}>
                    Cargando estaciones desde MongoDB...
                  </td>
                </tr>
              ) : estaciones.length === 0 ? (
                <tr>
                  <td colSpan={7} style={{ textAlign: 'center', padding: '2rem', color: 'var(--text-muted)' }}>
                    No se encontraron estaciones con los filtros aplicados.
                  </td>
                </tr>
              ) : (
                estaciones.map((est) => {
                  const estadoInfo = getEstacionEstadoInfo(est.estado);
                  const coords = est.location?.coordinates || [0, 0];
                  const zonaLabel = est.zonaId ? zonaNameById.get(est.zonaId) || 'Sin zona' : 'Sin zona';
                  return (
                    <tr key={est.id}>
                      <td style={{ fontWeight: 600 }}>{est.nombre}</td>
                      <td>{getEstacionTypeLabel(est.type)}</td>
                      <td>
                        <span className={`badge badge-${estadoInfo.badge}`}>{estadoInfo.label}</span>
                      </td>
                      <td>{zonaLabel}</td>
                      <td className="coords-cell">
                        [{Number(coords[0]).toFixed(5)}, {Number(coords[1]).toFixed(5)}]
                      </td>
                      <td style={{ color: 'var(--text-muted)', fontSize: '0.82rem' }}>
                        {formatDate(est.updatedAt || est.createdAt)}
                      </td>
                      <td>
                        <button
                          type="button"
                          className="btn btn-sm btn-secondary"
                          onClick={() =>
                            setFocusTarget({
                              type: 'point',
                              id: est.id,
                              coordinates: coords,
                              ts: Date.now(),
                            })
                          }
                        >
                          <Eye size={14} />
                          Ubicar
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal: Register New Estación on Map Click */}
      {newPointCoords && (
        <div className="modal-backdrop" onClick={() => setNewPointCoords(null)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3 className="card-title">
                <MapPin size={17} />
                Registrar nueva estación
              </h3>
              <button type="button" className="btn btn-sm btn-ghost" onClick={() => setNewPointCoords(null)}>
                <X size={16} />
              </button>
            </div>
            <form onSubmit={handleCreateEstacion}>
              <div className="modal-body">
                <div className="alert alert-info" style={{ marginBottom: '1rem' }}>
                  <span>
                    Coordenadas GeoJSON <strong>[longitud, latitud]</strong>:{' '}
                    <code>
                      [{newPointCoords.longitude}, {newPointCoords.latitude}]
                    </code>
                  </span>
                </div>

                <div className="form-group">
                  <label className="form-label">Nombre de la estación *</label>
                  <input
                    type="text"
                    className="form-input"
                    placeholder="Ej. Paradero Poliforum"
                    value={newEstacion.nombre}
                    onChange={(e) => setNewEstacion({ ...newEstacion, nombre: e.target.value })}
                    required
                    autoFocus
                  />
                </div>

                <div className="form-row">
                  <div className="form-group">
                    <label className="form-label">Categoría / Tipo *</label>
                    <select
                      className="form-select"
                      value={newEstacion.type}
                      onChange={(e) => setNewEstacion({ ...newEstacion, type: e.target.value })}
                    >
                      {ESTACION_TYPES.map((t) => (
                        <option key={t.value} value={t.value}>
                          {t.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="form-group">
                    <label className="form-label">Estado</label>
                    <select
                      className="form-select"
                      value={newEstacion.estado}
                      onChange={(e) => setNewEstacion({ ...newEstacion, estado: e.target.value })}
                    >
                      {ESTACION_ESTADOS.map((s) => (
                        <option key={s.value} value={s.value}>
                          {s.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-secondary" onClick={() => setNewPointCoords(null)}>
                  Cancelar
                </button>
                <button type="submit" className="btn btn-primary" disabled={savingEstacion}>
                  {savingEstacion ? 'Guardando...' : 'Guardar estación'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Name & Color for Drawn Polygon Zone */}
      {drawnPolygon && (
        <div className="modal-backdrop" onClick={() => setDrawnPolygon(null)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3 className="card-title">
                <Hexagon size={17} />
                Guardar zona trazada
              </h3>
              <button type="button" className="btn btn-sm btn-ghost" onClick={() => setDrawnPolygon(null)}>
                <X size={16} />
              </button>
            </div>
            <form onSubmit={handleSaveZona}>
              <div className="modal-body">
                <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', marginBottom: '1rem' }}>
                  El polígono se guardará en MongoDB como <strong>GeoJSON Polygon</strong> con{' '}
                  {drawnPolygon.coordinates?.[0]?.length || 0} vértices en orden <code>[longitud, latitud]</code>.
                </p>

                <div className="form-group">
                  <label className="form-label">Nombre de la zona *</label>
                  <input
                    type="text"
                    className="form-input"
                    placeholder="Ej. Zona Norte / Campestre"
                    value={newZona.nombre}
                    onChange={(e) => setNewZona({ ...newZona, nombre: e.target.value })}
                    required
                    autoFocus
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">Color de la zona</label>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                    <input
                      type="color"
                      value={newZona.color}
                      onChange={(e) => setNewZona({ ...newZona, color: e.target.value })}
                      style={{ width: 48, height: 36, border: 'none', cursor: 'pointer', background: 'none' }}
                    />
                    <code>{newZona.color}</code>
                  </div>
                </div>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-secondary" onClick={() => setDrawnPolygon(null)}>
                  Cancelar
                </button>
                <button type="submit" className="btn btn-primary" disabled={savingZona}>
                  {savingZona ? 'Guardando...' : 'Guardar zona'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
