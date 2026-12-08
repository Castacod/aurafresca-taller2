/**
 * Cliente HTTP centralizado (Fetch API + JSON exclusivo).
 * Gestiona cabeceras de autorización JWT, parseo estricto de respuestas JSON y manejo unificado de errores.
 */

const TOKEN_STORAGE_KEY = 'aurafresca_jwt_token';

export function getStoredToken() {
  return window.localStorage.getItem(TOKEN_STORAGE_KEY);
}

export function setStoredToken(token) {
  if (token) {
    window.localStorage.setItem(TOKEN_STORAGE_KEY, token);
  } else {
    window.localStorage.removeItem(TOKEN_STORAGE_KEY);
  }
}

export async function apiRequest(endpoint, options = {}) {
  const { method = 'GET', body = undefined, headers = {} } = options;
  const token = getStoredToken();

  const requestHeaders = {
    Accept: 'application/json',
    ...headers
  };

  if (body !== undefined) {
    requestHeaders['Content-Type'] = 'application/json';
  }
  if (token) {
    requestHeaders.Authorization = `Bearer ${token}`;
  }

  const response = await fetch(endpoint, {
    method,
    headers: requestHeaders,
    body: body !== undefined ? JSON.stringify(body) : undefined
  });

  const payload = await response.json().catch(() => ({
    ok: false,
    error: { message: 'Respuesta inválida del servidor (no es JSON).' }
  }));

  if (!response.ok || payload.ok === false) {
    const err = new Error(payload?.error?.message || `Error HTTP ${response.status}`);
    err.status = response.status;
    err.code = payload?.error?.code || 'API_ERROR';
    err.details = payload?.error?.details || null;
    throw err;
  }

  return payload;
}

export const api = {
  health: () => apiRequest('/api/health'),

  auth: {
    config: () => apiRequest('/api/auth/config'),
    register: (datos) => apiRequest('/api/auth/register', { method: 'POST', body: datos }),
    login: (credenciales) => apiRequest('/api/auth/login', { method: 'POST', body: credenciales }),
    google: (payload) =>
      apiRequest('/api/auth/google', {
        method: 'POST',
        body: typeof payload === 'string' ? { credential: payload } : payload
      }),
    me: () => apiRequest('/api/auth/me')
  },

  productos: {
    listar: (params = {}) => {
      const qs = new URLSearchParams();
      Object.entries(params).forEach(([key, value]) => {
        if (value !== undefined && value !== null && value !== '') {
          qs.set(key, String(value));
        }
      });
      const suffix = qs.toString() ? `?${qs.toString()}` : '';
      return apiRequest(`/api/productos${suffix}`);
    },
    obtenerPorId: (id) => apiRequest(`/api/productos/${encodeURIComponent(id)}`),
    crear: (datos) => apiRequest('/api/productos', { method: 'POST', body: datos }),
    actualizar: (id, datos) =>
      apiRequest(`/api/productos/${encodeURIComponent(id)}`, { method: 'PUT', body: datos }),
    ajustarStock: (id, payload) =>
      apiRequest(`/api/inventario/${encodeURIComponent(id)}/stock`, {
        method: 'PATCH',
        body: payload
      }),
    eliminar: (id) =>
      apiRequest(`/api/productos/${encodeURIComponent(id)}`, { method: 'DELETE' })
  },

  carrito: {
    obtener: () => apiRequest('/api/carrito'),
    agregar: (productoId, cantidad = 1) =>
      apiRequest('/api/carrito', { method: 'POST', body: { productoId, cantidad } }),
    actualizarCantidad: (productoId, cantidad) =>
      apiRequest(`/api/carrito/${encodeURIComponent(productoId)}`, {
        method: 'PUT',
        body: { cantidad }
      }),
    eliminarItem: (productoId) =>
      apiRequest(`/api/carrito/${encodeURIComponent(productoId)}`, { method: 'DELETE' }),
    vaciar: () => apiRequest('/api/carrito', { method: 'DELETE' }),
    sincronizar: (items) =>
      apiRequest('/api/carrito/sincronizar', { method: 'POST', body: { items } })
  },

  pedidos: {
    listar: () => apiRequest('/api/pedidos'),
    crear: (datos) => apiRequest('/api/pedidos', { method: 'POST', body: datos }),
    actualizarEstado: (id, estado) =>
      apiRequest(`/api/pedidos/${encodeURIComponent(id)}/estado`, {
        method: 'PATCH',
        body: { estado }
      })
  },

  dashboard: {
    resumen: () => apiRequest('/api/dashboard/resumen')
  }
};
