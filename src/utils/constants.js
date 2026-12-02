export const LEON_CENTER = [21.1221, -101.6835];
export const LEON_ZOOM = 12;

export const ESTACION_TYPES = [
  { value: 'terminal_transferencia', label: 'Terminal de transferencia', color: '#0f766e' },
  { value: 'paradero_troncal', label: 'Paradero troncal', color: '#2563eb' },
  { value: 'parada_alimentadora', label: 'Parada alimentadora', color: '#7c3aed' },
];

export const ESTACION_ESTADOS = [
  { value: 'operativa', label: 'Operativa', badge: 'success' },
  { value: 'mantenimiento', label: 'En mantenimiento', badge: 'warning' },
  { value: 'cerrada', label: 'Cerrada', badge: 'danger' },
];

export const REPORTE_TYPES = [
  { value: 'retraso', label: 'Retraso' },
  { value: 'saturacion', label: 'Saturación' },
  { value: 'infraestructura', label: 'Infraestructura' },
  { value: 'cierre_vial', label: 'Cierre vial' },
];

export const REPORTE_ESTADOS = [
  { value: 'pendiente', label: 'Pendiente', badge: 'warning' },
  { value: 'resuelto', label: 'Resuelto', badge: 'success' },
];

export function getEstacionTypeLabel(type) {
  return ESTACION_TYPES.find((t) => t.value === type)?.label || type || 'Sin tipo';
}

export function getEstacionTypeColor(type) {
  return ESTACION_TYPES.find((t) => t.value === type)?.color || '#2563eb';
}

export function getEstacionEstadoInfo(estado) {
  return ESTACION_ESTADOS.find((e) => e.value === estado) || { value: estado, label: estado || 'Desconocido', badge: 'neutral' };
}

export function getReporteTypeLabel(type) {
  return REPORTE_TYPES.find((t) => t.value === type)?.label || type || 'Otro';
}

export function getReporteEstadoInfo(estado) {
  return REPORTE_ESTADOS.find((e) => e.value === estado) || { value: estado, label: estado || 'Desconocido', badge: 'neutral' };
}

export function formatDate(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('es-MX', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}
