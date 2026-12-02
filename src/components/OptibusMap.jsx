import { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import '@geoman-io/leaflet-geoman-free';
import '@geoman-io/leaflet-geoman-free/dist/leaflet-geoman.css';
import {
  ESTACION_ESTADOS,
  ESTACION_TYPES,
  LEON_CENTER,
  LEON_ZOOM,
  getEstacionEstadoInfo,
  getEstacionTypeColor,
  getEstacionTypeLabel,
  getReporteTypeLabel,
} from '../utils/constants';

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function createCircleIcon(color, size = 14, border = '#ffffff') {
  return L.divIcon({
    className: 'custom-marker',
    html: `<div style="width:${size}px;height:${size}px;border-radius:50%;background:${color};border:2.5px solid ${border};box-shadow:0 2px 6px rgba(15,23,42,0.35);"></div>`,
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
    popupAnchor: [0, -size / 2 - 4],
  });
}

function createDiamondIcon(color) {
  return L.divIcon({
    className: 'custom-marker',
    html: `<div style="width:14px;height:14px;background:${color};border:2px solid #fff;transform:rotate(45deg);box-shadow:0 2px 6px rgba(15,23,42,0.35);"></div>`,
    iconSize: [14, 14],
    iconAnchor: [7, 7],
    popupAnchor: [0, -10],
  });
}

export default function OptibusMap({
  estacionesGeoJson,
  puntosGeoJson,
  reportesGeoJson,
  lineas,
  zonas,
  layersVisible,
  focusTarget,
  onMapClick,
  onUpdateEstacion,
  onDeleteEstacion,
  onPolygonDrawn,
  onDeleteZona,
}) {
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const layerGroupsRef = useRef({});
  const markersByIdRef = useRef(new Map());

  // Latest callbacks in refs so Leaflet event listeners always call fresh handlers
  const callbacksRef = useRef({
    onMapClick,
    onUpdateEstacion,
    onDeleteEstacion,
    onPolygonDrawn,
    onDeleteZona,
  });
  callbacksRef.current = {
    onMapClick,
    onUpdateEstacion,
    onDeleteEstacion,
    onPolygonDrawn,
    onDeleteZona,
  };

  // Initialize Leaflet map + Leaflet-Geoman controls once
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: LEON_CENTER,
      zoom: LEON_ZOOM,
      zoomControl: true,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(map);

    // Layer groups
    layerGroupsRef.current = {
      zonas: L.layerGroup().addTo(map),
      lineas: L.layerGroup().addTo(map),
      puntos: L.layerGroup().addTo(map),
      reportes: L.layerGroup().addTo(map),
      estaciones: L.layerGroup().addTo(map),
    };

    // Configure Leaflet-Geoman for drawing Polygon zones
    map.pm.setLang('es');
    map.pm.addControls({
      position: 'topleft',
      drawMarker: false,
      drawCircleMarker: false,
      drawPolyline: false,
      drawRectangle: false,
      drawCircle: false,
      drawText: false,
      editMode: false,
      dragMode: false,
      cutPolygon: false,
      rotateMode: false,
      removalMode: false,
      drawPolygon: true,
    });

    map.pm.setPathOptions({
      color: '#0d9488',
      fillColor: '#14b8a6',
      fillOpacity: 0.25,
      weight: 2,
    });

    // When a polygon finishes being drawn
    map.on('pm:create', (e) => {
      if (e.shape === 'Polygon' && e.layer) {
        const geojson = e.layer.toGeoJSON();
        // Remove temporary Geoman layer; once saved it renders from MongoDB zones
        map.removeLayer(e.layer);
        if (geojson?.geometry?.type === 'Polygon') {
          callbacksRef.current.onPolygonDrawn?.(geojson.geometry);
        }
      }
    });

    // Click on map to register a new exact location (ignore if drawing polygon)
    map.on('click', (e) => {
      if (map.pm.globalDrawModeEnabled()) return;
      const { lat, lng } = e.latlng;
      callbacksRef.current.onMapClick?.({
        latitude: Number(lat.toFixed(6)),
        longitude: Number(lng.toFixed(6)),
      });
    });

    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, []);

  // Build interactive DOM popup for an Estación (view, inline edit, inline delete)
  const buildEstacionPopup = (feature, zonasList) => {
    const props = feature.properties || {};
    const coords = feature.geometry?.coordinates || [0, 0];
    const [lng, lat] = coords;
    const zonaMap = new Map(zonasList.map((z) => [z.id, z.nombre]));
    const zonaName = props.zonaId ? zonaMap.get(props.zonaId) || 'Sin zona' : 'Sin zona';

    const root = document.createElement('div');

    const renderView = () => {
      const estadoInfo = getEstacionEstadoInfo(props.estado);
      root.innerHTML = `
        <div class="popup-title">${escapeHtml(props.nombre)}</div>
        <div class="popup-meta">
          <div><strong>Tipo:</strong> ${escapeHtml(getEstacionTypeLabel(props.type))}</div>
          <div><strong>Estado:</strong> <span class="badge badge-${estadoInfo.badge}">${escapeHtml(estadoInfo.label)}</span></div>
          <div><strong>Zona:</strong> ${escapeHtml(zonaName)}</div>
          <div><strong>Coords [lng, lat]:</strong> <code>${Number(lng).toFixed(5)}, ${Number(lat).toFixed(5)}</code></div>
        </div>
        <div class="popup-actions">
          <button type="button" class="btn btn-sm btn-primary" data-action="edit">Editar</button>
          <button type="button" class="btn btn-sm btn-danger" data-action="delete">Eliminar</button>
        </div>
      `;

      root.querySelector('[data-action="edit"]').addEventListener('click', (ev) => {
        ev.stopPropagation();
        renderEdit();
      });

      root.querySelector('[data-action="delete"]').addEventListener('click', (ev) => {
        ev.stopPropagation();
        renderConfirmDelete();
      });
    };

    const renderEdit = () => {
      const typeOptions = ESTACION_TYPES.map(
        (t) => `<option value="${t.value}" ${props.type === t.value ? 'selected' : ''}>${escapeHtml(t.label)}</option>`
      ).join('');

      const estadoOptions = ESTACION_ESTADOS.map(
        (e) =>
          `<option value="${e.value}" ${props.estado === e.value ? 'selected' : ''}>${escapeHtml(e.label)}</option>`
      ).join('');

      root.innerHTML = `
        <form data-form="edit-estacion">
          <div class="popup-title" style="margin-bottom:8px;">Editar estación</div>
          <div class="popup-form-field">
            <label>Nombre</label>
            <input name="nombre" value="${escapeHtml(props.nombre)}" required />
          </div>
          <div class="popup-form-field">
            <label>Tipo / Categoría</label>
            <select name="type">${typeOptions}</select>
          </div>
          <div class="popup-form-field">
            <label>Estado</label>
            <select name="estado">${estadoOptions}</select>
          </div>
          <div class="popup-actions">
            <button type="submit" class="btn btn-sm btn-primary">Guardar</button>
            <button type="button" class="btn btn-sm btn-secondary" data-action="cancel">Cancelar</button>
          </div>
        </form>
      `;

      root.querySelector('[data-action="cancel"]').addEventListener('click', (ev) => {
        ev.stopPropagation();
        renderView();
      });

      root.querySelector('[data-form="edit-estacion"]').addEventListener('submit', async (ev) => {
        ev.preventDefault();
        ev.stopPropagation();
        const fd = new FormData(ev.currentTarget);
        const submitBtn = ev.currentTarget.querySelector('button[type="submit"]');
        submitBtn.disabled = true;
        submitBtn.textContent = 'Guardando...';
        try {
          await callbacksRef.current.onUpdateEstacion?.(props.id, {
            nombre: String(fd.get('nombre') || '').trim(),
            type: String(fd.get('type') || props.type),
            estado: String(fd.get('estado') || props.estado),
            latitude: lat,
            longitude: lng,
          });
        } catch {
          submitBtn.disabled = false;
          submitBtn.textContent = 'Guardar';
        }
      });
    };

    const renderConfirmDelete = () => {
      root.innerHTML = `
        <div class="popup-title">¿Eliminar estación?</div>
        <p style="font-size:0.82rem;color:#475569;margin-bottom:8px;">
          Se eliminará <strong>${escapeHtml(props.nombre)}</strong> de MongoDB.
        </p>
        <div class="popup-actions">
          <button type="button" class="btn btn-sm btn-danger" data-action="confirm-del">Sí, eliminar</button>
          <button type="button" class="btn btn-sm btn-secondary" data-action="cancel">Cancelar</button>
        </div>
      `;

      root.querySelector('[data-action="cancel"]').addEventListener('click', (ev) => {
        ev.stopPropagation();
        renderView();
      });

      root.querySelector('[data-action="confirm-del"]').addEventListener('click', async (ev) => {
        ev.stopPropagation();
        const btn = ev.currentTarget;
        btn.disabled = true;
        btn.textContent = 'Eliminando...';
        await callbacksRef.current.onDeleteEstacion?.(props.id);
      });
    };

    renderView();
    return root;
  };

  // Render Estaciones GeoJSON layer
  useEffect(() => {
    const group = layerGroupsRef.current.estaciones;
    if (!group) return;
    group.clearLayers();
    markersByIdRef.current.clear();

    if (!layersVisible.estaciones || !estacionesGeoJson?.features) return;

    estacionesGeoJson.features.forEach((feature) => {
      const coords = feature.geometry?.coordinates;
      if (!Array.isArray(coords) || coords.length < 2) return;
      const [lng, lat] = coords;
      const color = getEstacionTypeColor(feature.properties?.type);
      const isTerminal = feature.properties?.type === 'terminal_transferencia';

      const marker = L.marker([lat, lng], {
        icon: createCircleIcon(color, isTerminal ? 18 : 13),
      });

      marker.bindPopup(() => buildEstacionPopup(feature, zonas), { maxWidth: 300 });
      marker.addTo(group);

      if (feature.properties?.id) {
        markersByIdRef.current.set(feature.properties.id, marker);
      }
    });
  }, [estacionesGeoJson, zonas, layersVisible.estaciones]);

  // Render Zonas (Polygons)
  useEffect(() => {
    const group = layerGroupsRef.current.zonas;
    if (!group) return;
    group.clearLayers();

    if (!layersVisible.zonas || !Array.isArray(zonas)) return;

    zonas.forEach((zona) => {
      if (!zona.area || zona.area.type !== 'Polygon') return;
      const layer = L.geoJSON(
        {
          type: 'Feature',
          properties: { id: zona.id, nombre: zona.nombre },
          geometry: zona.area,
        },
        {
          style: {
            color: zona.color || '#0d9488',
            fillColor: zona.color || '#0d9488',
            fillOpacity: 0.22,
            weight: 2.5,
          },
        }
      );

      const popupEl = document.createElement('div');
      popupEl.innerHTML = `
        <div class="popup-title">${escapeHtml(zona.nombre)}</div>
        <div class="popup-meta">
          <div>Zona GeoJSON Polygon</div>
        </div>
        <div class="popup-actions">
          <button type="button" class="btn btn-sm btn-danger" data-action="del-zona">Eliminar zona</button>
        </div>
      `;
      popupEl.querySelector('[data-action="del-zona"]').addEventListener('click', async (ev) => {
        ev.stopPropagation();
        await callbacksRef.current.onDeleteZona?.(zona.id);
      });

      layer.bindPopup(popupEl);
      layer.addTo(group);
    });
  }, [zonas, layersVisible.zonas]);

  // Render Líneas (LineStrings)
  useEffect(() => {
    const group = layerGroupsRef.current.lineas;
    if (!group) return;
    group.clearLayers();

    if (!layersVisible.lineas || !Array.isArray(lineas)) return;

    lineas.forEach((linea) => {
      if (!linea.recorrido || linea.recorrido.type !== 'LineString') return;
      const lineLayer = L.geoJSON(
        {
          type: 'Feature',
          properties: { nombre: linea.nombre, codigo: linea.codigo },
          geometry: linea.recorrido,
        },
        {
          style: {
            color: linea.color || '#e63946',
            weight: 4.5,
            opacity: 0.85,
          },
        }
      );
      lineLayer.bindPopup(
        `<div class="popup-title">${escapeHtml(linea.codigo)} · ${escapeHtml(linea.nombre)}</div>
         <div class="popup-meta">Estaciones vinculadas: ${linea.num_estaciones ?? linea.estaciones?.length ?? 0}</div>`
      );
      lineLayer.addTo(group);
    });
  }, [lineas, layersVisible.lineas]);

  // Render Puntos de Interés GeoJSON
  useEffect(() => {
    const group = layerGroupsRef.current.puntos;
    if (!group) return;
    group.clearLayers();

    if (!layersVisible.puntos || !puntosGeoJson?.features) return;

    puntosGeoJson.features.forEach((f) => {
      const coords = f.geometry?.coordinates;
      if (!Array.isArray(coords) || coords.length < 2) return;
      const [lng, lat] = coords;
      const marker = L.marker([lat, lng], { icon: createDiamondIcon('#f59e0b') });
      marker.bindPopup(
        `<div class="popup-title">${escapeHtml(f.properties?.nombre)}</div>
         <div class="popup-meta">
           <div><strong>Punto de interés</strong></div>
           <div>${escapeHtml(f.properties?.description || 'Sin descripción')}</div>
         </div>`
      );
      marker.addTo(group);
    });
  }, [puntosGeoJson, layersVisible.puntos]);

  // Render Reportes GeoJSON
  useEffect(() => {
    const group = layerGroupsRef.current.reportes;
    if (!group) return;
    group.clearLayers();

    if (!layersVisible.reportes || !reportesGeoJson?.features) return;

    reportesGeoJson.features.forEach((f) => {
      const coords = f.geometry?.coordinates;
      if (!Array.isArray(coords) || coords.length < 2) return;
      const [lng, lat] = coords;
      const marker = L.marker([lat, lng], { icon: createCircleIcon('#dc2626', 14, '#fef2f2') });
      marker.bindPopup(
        `<div class="popup-title">${escapeHtml(f.properties?.nombre)}</div>
         <div class="popup-meta">
           <div><strong>Reporte:</strong> ${escapeHtml(getReporteTypeLabel(f.properties?.type))}</div>
           <div><strong>Estado:</strong> ${escapeHtml(f.properties?.estado)}</div>
           <div>${escapeHtml(f.properties?.description || '')}</div>
         </div>`
      );
      marker.addTo(group);
    });
  }, [reportesGeoJson, layersVisible.reportes]);

  // Fly to selected station or zone
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !focusTarget) return;

    if (focusTarget.type === 'point' && Array.isArray(focusTarget.coordinates)) {
      const [lng, lat] = focusTarget.coordinates;
      map.flyTo([lat, lng], 15, { duration: 0.8 });
      if (focusTarget.id && markersByIdRef.current.has(focusTarget.id)) {
        setTimeout(() => {
          markersByIdRef.current.get(focusTarget.id)?.openPopup();
        }, 550);
      }
    } else if (focusTarget.type === 'polygon' && focusTarget.geometry) {
      const bounds = L.geoJSON(focusTarget.geometry).getBounds();
      if (bounds.isValid()) {
        map.flyToBounds(bounds, { padding: [30, 30], duration: 0.8 });
      }
    }
  }, [focusTarget]);

  return <div ref={containerRef} className="map-container" />;
}
