/**
 * Controlador de la vista de Cuenta de Usuario e Historial de Pedidos (cuenta.html).
 */
import { api } from './api.js';
import { store, hydrateSession, logoutUser } from './state.js';
import { initSharedUI, showToast, openAuthDialog } from './ui.js';
import {
  formatCOP,
  formatDateES,
  escapeHTML,
  renderOrderStatusBadge
} from './semiotics.js';

async function cargarCuenta() {
  const guest = document.getElementById('account-guest');
  const workspace = document.getElementById('account-workspace');

  if (!store.user) {
    if (guest) guest.hidden = false;
    if (workspace) workspace.hidden = true;
    return;
  }

  if (guest) guest.hidden = true;
  if (workspace) workspace.hidden = false;

  const profileEl = document.getElementById('profile-details');
  if (profileEl) {
    const metodoAcceso =
      store.user.authProvider === 'google'
        ? 'Google (Verificado)'
        : store.user.authProvider === 'hybrid'
          ? 'Correo + Google (Verificado)'
          : 'Correo y contraseña';

    profileEl.innerHTML = `
      <section class="spec-card"><dt>Nombre</dt><dd>${escapeHTML(store.user.nombre)}</dd></section>
      <section class="spec-card"><dt>Correo</dt><dd class="mono">${escapeHTML(store.user.email)}</dd></section>
      <section class="spec-card"><dt>Método de acceso</dt><dd>${escapeHTML(metodoAcceso)}</dd></section>
      <section class="spec-card"><dt>Rol</dt><dd>${escapeHTML(store.user.rol.toUpperCase())}</dd></section>
      <section class="spec-card"><dt>Dirección</dt><dd>${escapeHTML(store.user.direccion || 'No registrada')}</dd></section>
      <section class="spec-card"><dt>Teléfono</dt><dd>${escapeHTML(store.user.telefono || 'No registrado')}</dd></section>
    `;
  }

  const ordersEl = document.getElementById('account-orders-list');
  if (!ordersEl) return;

  try {
    const res = await api.pedidos.listar();
    const pedidos = res.data || [];

    if (!pedidos.length) {
      ordersEl.innerHTML = `
        <article class="empty-state">
          <h3>Aún no tienes pedidos</h3>
          <p class="text-secondary">Explora el catálogo y realiza tu primer pedido refrigerado.</p>
          <a class="btn btn-primary" href="/index.html">Explorar catálogo</a>
        </article>
      `;
      return;
    }

    ordersEl.innerHTML = pedidos
      .map(
        (ped) => `
      <article class="order-card">
        <header class="order-card-head">
          <section>
            <strong class="mono">${escapeHTML(ped.codigo)}</strong>
            <p class="text-muted">
              <time datetime="${escapeHTML(ped.createdAt)}">${escapeHTML(formatDateES(ped.createdAt))}</time>
              · Pago: ${escapeHTML(ped.metodoPago.toUpperCase())}
            </p>
          </section>
          ${renderOrderStatusBadge(ped.estado)}
        </header>

        <ul class="order-items-mini">
          ${ped.items
            .map(
              (item) => `
            <li>
              <span>${item.cantidad}× ${escapeHTML(item.nombre)}</span>
              <span class="mono">${formatCOP(item.subtotal)}</span>
            </li>
          `
            )
            .join('')}
        </ul>

        <footer class="summary-row summary-total">
          <span>Total pagado (${escapeHTML(ped.entrega?.ciudad || 'Entrega')})</span>
          <output class="mono">${formatCOP(ped.total)}</output>
        </footer>
      </article>
    `
      )
      .join('');
  } catch (error) {
    ordersEl.innerHTML = `<p class="text-muted">Error cargando pedidos: ${escapeHTML(error.message)}</p>`;
  }
}

async function init() {
  await hydrateSession();
  initSharedUI({
    onAuthChanged: () => cargarCuenta(),
    onOrderCreated: () => cargarCuenta()
  });

  document.getElementById('btn-account-login')?.addEventListener('click', () => {
    openAuthDialog('login');
  });

  document.getElementById('btn-logout-account')?.addEventListener('click', () => {
    logoutUser();
    showToast('Sesión cerrada correctamente.', 'warning');
    cargarCuenta();
  });

  await cargarCuenta();
}

init();
