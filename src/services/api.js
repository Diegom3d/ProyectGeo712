const API_BASE = (import.meta.env.VITE_API_URL || 'https://api-optibus.onrender.com').replace(/\/$/, '');

function buildQuery(params = {}) {
  const qs = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && String(value).trim() !== '') {
      qs.append(key, String(value).trim());
    }
  });
  const str = qs.toString();
  return str ? `?${str}` : '';
}

export class ApiError extends Error {
  constructor(message, status, details = null) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.details = details;
  }
}

export async function request(path, options = {}) {
  const url = `${API_BASE}${path}`;
  const headers = {
    'Content-Type': 'application/json',
    ...(options.headers || {}),
  };

  const token = localStorage.getItem('optibus_token');
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const response = await fetch(url, {
    ...options,
    headers,
  });

  const text = await response.text();
  let payload = null;
  try {
    payload = text ? JSON.parse(text) : null;
  } catch {
    payload = null;
  }

  if (!response.ok) {
    const errObj = payload?.error || payload || {};
    const details = Array.isArray(errObj.details) ? errObj.details : null;
    const baseMsg = errObj.message || `Error HTTP ${response.status}`;
    const fullMsg = details && details.length > 0 ? `${baseMsg}: ${details.join('. ')}` : baseMsg;
    throw new ApiError(fullMsg, response.status, details);
  }

  return payload;
}

export const api = {
  baseUrl: API_BASE,

  health: () => request('/api/health'),

  estaciones: {
    list: (params) => request(`/api/estaciones${buildQuery(params)}`),
    geojson: (params) => request(`/api/estaciones/geojson${buildQuery(params)}`),
    getById: (id) => request(`/api/estaciones/${id}`),
    create: (data) => request('/api/estaciones', { method: 'POST', body: JSON.stringify(data) }),
    update: (id, data) => request(`/api/estaciones/${id}`, { method: 'PATCH', body: JSON.stringify(data) }),
    remove: (id) => request(`/api/estaciones/${id}`, { method: 'DELETE' }),
  },

  puntoInteres: {
    list: (params) => request(`/api/puntoInteres${buildQuery(params)}`),
    geojson: (params) => request(`/api/puntoInteres/geojson${buildQuery(params)}`),
    getById: (id) => request(`/api/puntoInteres/${id}`),
    create: (data) => request('/api/puntoInteres', { method: 'POST', body: JSON.stringify(data) }),
    update: (id, data) => request(`/api/puntoInteres/${id}`, { method: 'PATCH', body: JSON.stringify(data) }),
    remove: (id) => request(`/api/puntoInteres/${id}`, { method: 'DELETE' }),
  },

  reportes: {
    list: (params) => request(`/api/reportes${buildQuery(params)}`),
    geojson: (params) => request(`/api/reportes/geojson${buildQuery(params)}`),
    getById: (id) => request(`/api/reportes/${id}`),
    create: (data) => request('/api/reportes', { method: 'POST', body: JSON.stringify(data) }),
    update: (id, data) => request(`/api/reportes/${id}`, { method: 'PATCH', body: JSON.stringify(data) }),
    remove: (id) => request(`/api/reportes/${id}`, { method: 'DELETE' }),
  },

  lineas: {
    list: (params) => request(`/api/lineas${buildQuery(params)}`),
    byNumEstaciones: (num) => request(`/api/lineas/num-estaciones/${num}`),
    getById: (id) => request(`/api/lineas/${id}`),
    create: (data) => request('/api/lineas', { method: 'POST', body: JSON.stringify(data) }),
    update: (id, data) => request(`/api/lineas/${id}`, { method: 'PATCH', body: JSON.stringify(data) }),
    remove: (id) => request(`/api/lineas/${id}`, { method: 'DELETE' }),
  },

  zonas: {
    list: () => request('/api/zonas'),
    getById: (id) => request(`/api/zonas/${id}`),
    create: (data) => request('/api/zonas', { method: 'POST', body: JSON.stringify(data) }),
    update: (id, data) => request(`/api/zonas/${id}`, { method: 'PATCH', body: JSON.stringify(data) }),
    remove: (id) => request(`/api/zonas/${id}`, { method: 'DELETE' }),
  },

  usuarios: {
    list: () => request('/api/usuarios'),
    getById: (id) => request(`/api/usuarios/${id}`),
    create: (data) => request('/api/usuarios', { method: 'POST', body: JSON.stringify(data) }),
    update: (id, data) => request(`/api/usuarios/${id}`, { method: 'PATCH', body: JSON.stringify(data) }),
    remove: (id) => request(`/api/usuarios/${id}`, { method: 'DELETE' }),
  },
};
