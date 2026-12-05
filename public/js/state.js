/**
 * Estado reactivo del lado del cliente: sesión, tema visual y carrito sincronizado con la API.
 */
import { api, getStoredToken, setStoredToken } from './api.js';

const GUEST_CART_KEY = 'aurafresca_guest_cart';
const THEME_KEY = 'aurafresca_theme';

const listeners = new Set();

export const store = {
  user: null,
  cart: {
    items: [],
    totalArticulos: 0,
    subtotal: 0,
    envio: 0,
    umbralEnvioGratis: 90000,
    total: 0
  },
  theme: 'light'
};

export function subscribe(callback) {
  listeners.add(callback);
  return () => listeners.delete(callback);
}

function notify() {
  listeners.forEach((fn) => fn(store));
}

export function initTheme() {
  const saved = window.localStorage.getItem(THEME_KEY);
  const preferredDark =
    window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
  const theme = saved || (preferredDark ? 'dark' : 'light');
  applyTheme(theme);
}

export function applyTheme(theme) {
  store.theme = theme === 'dark' ? 'dark' : 'light';
  document.documentElement.setAttribute('data-theme', store.theme);
  window.localStorage.setItem(THEME_KEY, store.theme);
  notify();
}

export function toggleTheme() {
  applyTheme(store.theme === 'dark' ? 'light' : 'dark');
}

function readGuestCart() {
  try {
    const raw = window.localStorage.getItem(GUEST_CART_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function writeGuestCart(items) {
  window.localStorage.setItem(GUEST_CART_KEY, JSON.stringify(items));
}

function computeLocalCartSummary(items) {
  let subtotal = 0;
  let totalArticulos = 0;
  const normalized = items.map((item) => {
    const sub = Math.round(item.precio * item.cantidad * 100) / 100;
    subtotal += sub;
    totalArticulos += item.cantidad;
    return { ...item, subtotal: sub };
  });
  const umbral = 90000;
  const envio = subtotal === 0 || subtotal >= umbral ? 0 : 8500;
  return {
    items: normalized,
    totalArticulos,
    subtotal,
    envio,
    umbralEnvioGratis: umbral,
    total: subtotal + envio
  };
}

export async function hydrateSession() {
  initTheme();
  const token = getStoredToken();
  if (token) {
    try {
      const res = await api.auth.me();
      store.user = res.data.usuario;
      await refreshCart();
      notify();
      return;
    } catch {
      setStoredToken(null);
      store.user = null;
    }
  }
  store.cart = computeLocalCartSummary(readGuestCart());
  notify();
}

export async function refreshCart() {
  if (store.user) {
    const res = await api.carrito.obtener();
    store.cart = res.data;
  } else {
    store.cart = computeLocalCartSummary(readGuestCart());
  }
  notify();
}

export async function setAuthenticatedUser(usuario, token) {
  setStoredToken(token);
  store.user = usuario;

  const guestItems = readGuestCart();
  if (guestItems.length > 0) {
    try {
      const res = await api.carrito.sincronizar(
        guestItems.map((i) => ({ productoId: i.productoId, cantidad: i.cantidad }))
      );
      store.cart = res.data;
      writeGuestCart([]);
    } catch {
      await refreshCart();
    }
  } else {
    await refreshCart();
  }
  notify();
}

export function logoutUser() {
  setStoredToken(null);
  store.user = null;
  store.cart = computeLocalCartSummary(readGuestCart());
  notify();
}

export async function addProductToCart(producto, cantidad = 1) {
  if (producto.stock <= 0) {
    throw new Error('Este producto se encuentra agotado.');
  }
  if (producto.semiotica?.caducidad?.estado === 'vencido') {
    throw new Error('Este producto venció y fue bloqueado para venta.');
  }

  if (store.user) {
    const res = await api.carrito.agregar(producto.id, cantidad);
    store.cart = res.data;
    notify();
    return;
  }

  const items = readGuestCart();
  const existing = items.find((i) => i.productoId === producto.id);
  const nextQty = (existing ? existing.cantidad : 0) + cantidad;
  if (nextQty > producto.stock) {
    throw new Error(`Stock máximo disponible: ${producto.stock} unidades.`);
  }

  if (existing) {
    existing.cantidad = nextQty;
  } else {
    items.push({
      productoId: producto.id,
      nombre: producto.nombre,
      categoria: producto.categoria,
      precio: producto.precio,
      imagen: producto.imagen,
      presentacion: producto.presentacion,
      fecha_caducidad: producto.fecha_caducidad,
      stockDisponible: producto.stock,
      cantidad
    });
  }

  writeGuestCart(items);
  store.cart = computeLocalCartSummary(items);
  notify();
}

export async function updateCartItemQty(productoId, cantidad) {
  if (store.user) {
    const res = await api.carrito.actualizarCantidad(productoId, cantidad);
    store.cart = res.data;
    notify();
    return;
  }

  let items = readGuestCart();
  if (cantidad <= 0) {
    items = items.filter((i) => i.productoId !== productoId);
  } else {
    items = items.map((item) => {
      if (item.productoId !== productoId) return item;
      const safeQty = Math.min(cantidad, item.stockDisponible || 99);
      return { ...item, cantidad: safeQty };
    });
  }
  writeGuestCart(items);
  store.cart = computeLocalCartSummary(items);
  notify();
}

export async function removeCartItem(productoId) {
  if (store.user) {
    const res = await api.carrito.eliminarItem(productoId);
    store.cart = res.data;
    notify();
    return;
  }
  const items = readGuestCart().filter((i) => i.productoId !== productoId);
  writeGuestCart(items);
  store.cart = computeLocalCartSummary(items);
  notify();
}

export async function clearCart() {
  if (store.user) {
    const res = await api.carrito.vaciar();
    store.cart = res.data;
    notify();
    return;
  }
  writeGuestCart([]);
  store.cart = computeLocalCartSummary([]);
  notify();
}
