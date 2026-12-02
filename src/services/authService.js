import { api, ApiError, request } from './api';

const USER_KEY = 'optibus_user';
const TOKEN_KEY = 'optibus_token';
const MODE_KEY = 'optibus_auth_mode';

export const authService = {
  getSession() {
    try {
      const raw = localStorage.getItem(USER_KEY);
      if (!raw) return null;
      return JSON.parse(raw);
    } catch {
      return null;
    }
  },

  getAuthMode() {
    return localStorage.getItem(MODE_KEY) || 'backend';
  },

  saveSession(user, token = null, mode = 'backend') {
    localStorage.setItem(USER_KEY, JSON.stringify(user));
    localStorage.setItem(MODE_KEY, mode);
    if (token) {
      localStorage.setItem(TOKEN_KEY, token);
    } else {
      localStorage.removeItem(TOKEN_KEY);
    }
  },

  logout() {
    localStorage.removeItem(USER_KEY);
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(MODE_KEY);
  },

  /**
   * Intenta autenticar contra POST /api/usuarios/login (o POST /api/auth/login).
   * Si el backend aún no expone ruta de login (404), valida contra GET /api/usuarios
   * por correo registrado para permitir probar la aplicación mientras el backend agrega bcrypt login.
   */
  async login({ email, password }) {
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !password) {
      throw new Error('Ingresa tu correo electrónico y contraseña.');
    }

    const loginEndpoints = ['/api/usuarios/login', '/api/auth/login'];
    for (const endpoint of loginEndpoints) {
      try {
        const res = await request(endpoint, {
          method: 'POST',
          body: JSON.stringify({ email: cleanEmail, password }),
        });
        const user = res.user || res.usuario || res.data || res;
        const token = res.token || null;
        this.saveSession(user, token, 'backend');
        return { user, mode: 'backend' };
      } catch (err) {
        if (err instanceof ApiError && err.status === 404) {
          continue;
        }
        throw err;
      }
    }

    // Respaldo temporal si el backend en Render todavía no implementa POST /api/usuarios/login
    const listRes = await api.usuarios.list();
    const users = listRes?.data || [];
    const matched = users.find((u) => (u.email || '').toLowerCase() === cleanEmail);
    if (!matched) {
      throw new Error('Credenciales incorrectas: no existe un usuario registrado con ese correo.');
    }
    if (matched.activo === false) {
      throw new Error('Esta cuenta se encuentra desactivada.');
    }
    this.saveSession(matched, null, 'fallback');
    return { user: matched, mode: 'fallback' };
  },

  async register({ nombre, email, password }) {
    const cleanEmail = email.trim().toLowerCase();
    const cleanName = nombre.trim();
    if (!cleanName || !cleanEmail || !password) {
      throw new Error('Completa nombre, correo y contraseña.');
    }
    if (password.length < 6) {
      throw new Error('La contraseña debe tener al menos 6 caracteres.');
    }

    // Verificar si ya existe el correo (además de la validación del backend)
    const existing = await api.usuarios.list();
    const duplicate = (existing?.data || []).some(
      (u) => (u.email || '').toLowerCase() === cleanEmail
    );
    if (duplicate) {
      throw new Error('Ya existe una cuenta registrada con ese correo electrónico.');
    }

    const created = await api.usuarios.create({
      nombre: cleanName,
      email: cleanEmail,
      password,
    });
    const user = created?.data || created?.usuario || created;
    this.saveSession(user, created?.token || null, 'backend');
    return user;
  },
};
