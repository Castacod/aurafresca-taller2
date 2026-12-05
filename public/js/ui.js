/**
 * Componentes compartidos de interfaz: Header reactivo, Tema, Toasts, Modal Auth,
 * Drawer de Carrito y Modal de Checkout.
 */
import { api } from './api.js';
import {
  store,
  subscribe,
  toggleTheme,
  setAuthenticatedUser,
  updateCartItemQty,
  removeCartItem,
  clearCart,
  refreshCart
} from './state.js';
import { formatCOP, escapeHTML } from './semiotics.js';

export function showToast(message, tone = 'success') {
  const region = document.getElementById('toast-region');
  if (!region) return;
  const item = document.createElement('article');
  item.className = 'toast';
  item.dataset.tone = tone;
  item.setAttribute('role', 'status');
  item.textContent = message;
  region.appendChild(item);

  window.setTimeout(() => {
    item.remove();
  }, 3800);
}

export function openAuthDialog(defaultTab = 'login') {
  const dialog = document.getElementById('auth-dialog');
  if (!dialog) return;
  switchAuthTab(defaultTab);
  if (!dialog.open) dialog.showModal();
}

function switchAuthTab(mode) {
  const tabLogin = document.getElementById('tab-login');
  const tabRegister = document.getElementById('tab-register');
  const formLogin = document.getElementById('form-login');
  const formRegister = document.getElementById('form-register');
  if (!tabLogin || !tabRegister || !formLogin || !formRegister) return;

  const isLogin = mode === 'login';
  tabLogin.setAttribute('aria-selected', String(isLogin));
  tabRegister.setAttribute('aria-selected', String(!isLogin));
  formLogin.hidden = !isLogin;
  formRegister.hidden = isLogin;
}

export function openCartDrawer() {
  const drawer = document.getElementById('cart-drawer');
  const backdrop = document.getElementById('cart-backdrop');
  if (!drawer || !backdrop) return;
  backdrop.hidden = false;
  backdrop.setAttribute('aria-hidden', 'false');
  drawer.classList.add('is-open');
  drawer.setAttribute('aria-hidden', 'false');
}

export function closeCartDrawer() {
  const drawer = document.getElementById('cart-drawer');
  const backdrop = document.getElementById('cart-backdrop');
  if (!drawer || !backdrop) return;
  drawer.classList.remove('is-open');
  drawer.setAttribute('aria-hidden', 'true');
  backdrop.hidden = true;
  backdrop.setAttribute('aria-hidden', 'true');
}

function renderSharedUI(state) {
  // Enlace condicional al Panel Administrativo
  document.querySelectorAll('[data-admin-link]').forEach((el) => {
    el.hidden = state.user?.rol !== 'admin';
  });

  // Botón de usuario / iniciar sesión
  const authBtn = document.getElementById('btn-auth-open');
  if (authBtn) {
    if (state.user) {
      const primerNombre = state.user.nombre.split(' ')[0];
      authBtn.textContent =
        state.user.rol === 'admin' ? `${primerNombre} (Admin)` : primerNombre;
    } else {
      authBtn.textContent = 'Iniciar sesión';
    }
  }

  // Badge del carrito
  const badge = document.getElementById('cart-count-badge');
  if (badge) {
    badge.textContent = String(state.cart.totalArticulos || 0);
  }

  // Renderizado del Drawer del Carrito
  const listEl = document.getElementById('cart-items-list');
  if (!listEl) return;

  const { items, subtotal, envio, total, umbralEnvioGratis } = state.cart;
  const progress = document.getElementById('cart-shipping-progress');
  const msg = document.getElementById('cart-shipping-msg');

  if (progress && msg) {
    progress.max = umbralEnvioGratis;
    progress.value = Math.min(subtotal, umbralEnvioGratis);
    if (subtotal === 0) {
      msg.textContent = `Envío refrigerado gratis en pedidos desde ${formatCOP(umbralEnvioGratis)}`;
    } else if (subtotal >= umbralEnvioGratis) {
      msg.textContent = '¡Desbloqueaste envío refrigerado GRATIS!';
    } else {
      msg.textContent = `Te faltan ${formatCOP(umbralEnvioGratis - subtotal)} para envío refrigerado gratis.`;
    }
  }

  if (!items || items.length === 0) {
    listEl.innerHTML = `
      <article class="empty-state">
        <h3>Tu carrito está vacío</h3>
        <p class="text-secondary">Agrega productos perecederos frescos desde el catálogo.</p>
      </article>
    `;
  } else {
    listEl.innerHTML = items
      .map(
        (item) => `
      <article class="cart-item" data-cart-item-id="${escapeHTML(item.productoId)}">
        <img class="cart-item-img" src="${escapeHTML(item.imagen)}" alt="${escapeHTML(item.nombre)}" />
        <section class="cart-item-info">
          <header class="telemetry-row">
            <strong>${escapeHTML(item.nombre)}</strong>
            <button type="button" class="btn btn-ghost btn-sm" data-cart-remove="${escapeHTML(item.productoId)}" aria-label="Quitar ${escapeHTML(item.nombre)}">✕</button>
          </header>
          <p class="text-muted">${escapeHTML(item.presentacion || '')} · ${formatCOP(item.precio)}</p>
          <section class="cart-item-controls">
            <section class="qty-stepper" aria-label="Cantidad de ${escapeHTML(item.nombre)}">
              <button type="button" data-cart-dec="${escapeHTML(item.productoId)}" aria-label="Disminuir cantidad">−</button>
              <output>${item.cantidad}</output>
              <button type="button" data-cart-inc="${escapeHTML(item.productoId)}" aria-label="Aumentar cantidad">+</button>
            </section>
            <strong class="mono">${formatCOP(item.subtotal)}</strong>
          </section>
        </section>
      </article>
    `
      )
      .join('');
  }

  const subOut = document.getElementById('cart-subtotal');
  const shipOut = document.getElementById('cart-shipping');
  const totOut = document.getElementById('cart-total');
  const btnCheckout = document.getElementById('btn-open-checkout');
  const btnClear = document.getElementById('btn-cart-clear');

  if (subOut) subOut.textContent = formatCOP(subtotal);
  if (shipOut) shipOut.textContent = envio === 0 && subtotal > 0 ? 'Gratis' : formatCOP(envio);
  if (totOut) totOut.textContent = formatCOP(total);
  if (btnCheckout) btnCheckout.disabled = !items.length;
  if (btnClear) btnClear.disabled = !items.length;
}

let googleScriptPromise = null;

function loadGoogleIdentityScript() {
  if (window.google?.accounts?.id) {
    return Promise.resolve(window.google);
  }
  if (!googleScriptPromise) {
    googleScriptPromise = new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = 'https://accounts.google.com/gsi/client';
      script.async = true;
      script.defer = true;
      script.onload = () => resolve(window.google);
      script.onerror = () => reject(new Error('No se pudo cargar Google Identity Services.'));
      document.head.appendChild(script);
    });
  }
  return googleScriptPromise;
}

async function initGoogleSignInButton(onAuthChanged) {
  const section = document.getElementById('google-auth-section');
  const slot = document.getElementById('google-btn-slot');
  const note = document.getElementById('google-auth-note');
  if (!section || !slot) return;

  try {
    const cfg = await api.auth.config();
    if (!cfg.data?.googleEnabled || !cfg.data?.googleClientId) {
      if (note) {
        note.textContent = 'Google Sign-In pendiente de configurar (variable GOOGLE_CLIENT_ID).';
      }
      slot.innerHTML = '';
      return;
    }

    await loadGoogleIdentityScript();
    if (!window.google?.accounts?.id) return;

    window.google.accounts.id.initialize({
      client_id: cfg.data.googleClientId,
      callback: async (response) => {
        if (!response?.credential) return;
        try {
          const res = await api.auth.google(response.credential);
          await setAuthenticatedUser(res.data.usuario, res.data.token);
          document.getElementById('auth-dialog')?.close();
          const msg = res.data.esNuevoUsuario
            ? `¡Cuenta verificada y creada con Google! Bienvenido, ${res.data.usuario.nombre}.`
            : `Sesión iniciada con Google como ${res.data.usuario.nombre}.`;
          showToast(msg, 'success');
          if (onAuthChanged) onAuthChanged(res.data.usuario);
        } catch (error) {
          showToast(error.message, 'error');
        }
      }
    });

    const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
    slot.innerHTML = '';
    window.google.accounts.id.renderButton(slot, {
      theme: isDark ? 'filled_black' : 'outline',
      size: 'large',
      shape: 'pill',
      text: 'continue_with',
      logo_alignment: 'left',
      locale: 'es',
      width: 300
    });
  } catch {
    if (note) {
      note.textContent = 'No se pudo cargar el botón de Google. Usa correo y contraseña.';
    }
  }
}

export function initSharedUI(options = {}) {
  const { onOrderCreated = null, onAuthChanged = null } = options;

  subscribe(renderSharedUI);
  renderSharedUI(store);
  initGoogleSignInButton(onAuthChanged);

  // Toggle de tema
  document.getElementById('btn-theme-toggle')?.addEventListener('click', toggleTheme);

  // Botón de acceso / perfil
  document.getElementById('btn-auth-open')?.addEventListener('click', () => {
    if (store.user) {
      window.location.href = store.user.rol === 'admin' ? '/admin.html' : '/cuenta.html';
    } else {
      openAuthDialog('login');
    }
  });

  // Abrir / cerrar carrito
  document.getElementById('btn-cart-open')?.addEventListener('click', openCartDrawer);
  document.getElementById('btn-cart-close')?.addEventListener('click', closeCartDrawer);
  document.getElementById('cart-backdrop')?.addEventListener('click', closeCartDrawer);

  // Botones cerrar modales <dialog>
  document.querySelectorAll('[data-close-dialog]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const target = document.getElementById(btn.dataset.closeDialog);
      if (target?.open) target.close();
    });
  });

  // Delegación de eventos en lista del carrito
  document.getElementById('cart-items-list')?.addEventListener('click', async (event) => {
    const target = event.target.closest('button');
    if (!target) return;

    try {
      if (target.dataset.cartRemove) {
        await removeCartItem(target.dataset.cartRemove);
        showToast('Producto eliminado del carrito.', 'warning');
      } else if (target.dataset.cartInc) {
        const item = store.cart.items.find((i) => i.productoId === target.dataset.cartInc);
        if (item) await updateCartItemQty(item.productoId, item.cantidad + 1);
      } else if (target.dataset.cartDec) {
        const item = store.cart.items.find((i) => i.productoId === target.dataset.cartDec);
        if (item) await updateCartItemQty(item.productoId, item.cantidad - 1);
      }
    } catch (error) {
      showToast(error.message, 'error');
    }
  });

  document.getElementById('btn-cart-clear')?.addEventListener('click', async () => {
    await clearCart();
    showToast('Carrito vaciado.', 'warning');
  });

  // Abrir checkout simulado
  document.getElementById('btn-open-checkout')?.addEventListener('click', () => {
    if (!store.user) {
      closeCartDrawer();
      showToast('Inicia sesión o crea tu cuenta para confirmar el pedido.', 'warning');
      openAuthDialog('login');
      return;
    }

    const dialog = document.getElementById('checkout-dialog');
    if (!dialog) return;

    const dir = document.getElementById('chk-direccion');
    const tel = document.getElementById('chk-telefono');
    const totalOut = document.getElementById('checkout-total-output');
    if (dir && !dir.value) dir.value = store.user.direccion || '';
    if (tel && !tel.value) tel.value = store.user.telefono || '';
    if (totalOut) totalOut.textContent = formatCOP(store.cart.total);

    closeCartDrawer();
    dialog.showModal();
  });

  // Envío de checkout simulado
  document.getElementById('form-checkout')?.addEventListener('submit', async (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    const formData = new FormData(form);

    try {
      const payload = {
        direccion: formData.get('direccion'),
        ciudad: formData.get('ciudad'),
        telefono: formData.get('telefono'),
        notas: formData.get('notas'),
        metodoPago: formData.get('metodoPago')
      };
      const res = await api.pedidos.crear(payload);
      await refreshCart();
      document.getElementById('checkout-dialog')?.close();
      form.reset();
      showToast(`Pedido ${res.data.codigo} confirmado con éxito.`, 'success');
      if (onOrderCreated) onOrderCreated(res.data);
    } catch (error) {
      showToast(error.message, 'error');
    }
  });

  // Tabs de Auth
  document.getElementById('tab-login')?.addEventListener('click', () => switchAuthTab('login'));
  document.getElementById('tab-register')?.addEventListener('click', () => switchAuthTab('register'));

  // Botones de autocompletado de credenciales demo
  document.getElementById('btn-fill-cliente')?.addEventListener('click', () => {
    switchAuthTab('login');
    const email = document.getElementById('login-email');
    const pass = document.getElementById('login-password');
    if (email) email.value = 'cliente@aurafresca.co';
    if (pass) pass.value = 'Cliente2026*';
  });

  document.getElementById('btn-fill-admin')?.addEventListener('click', () => {
    switchAuthTab('login');
    const email = document.getElementById('login-email');
    const pass = document.getElementById('login-password');
    if (email) email.value = 'admin@aurafresca.co';
    if (pass) pass.value = 'Admin2026*';
  });

  // Formulario Login
  document.getElementById('form-login')?.addEventListener('submit', async (event) => {
    event.preventDefault();
    const fd = new FormData(event.currentTarget);
    try {
      const res = await api.auth.login({
        email: fd.get('email'),
        password: fd.get('password')
      });
      await setAuthenticatedUser(res.data.usuario, res.data.token);
      document.getElementById('auth-dialog')?.close();
      showToast(`Bienvenido, ${res.data.usuario.nombre}.`, 'success');
      if (onAuthChanged) onAuthChanged(res.data.usuario);
    } catch (error) {
      showToast(error.message, 'error');
    }
  });

  // Formulario Registro
  document.getElementById('form-register')?.addEventListener('submit', async (event) => {
    event.preventDefault();
    const fd = new FormData(event.currentTarget);
    try {
      const res = await api.auth.register({
        nombre: fd.get('nombre'),
        email: fd.get('email'),
        password: fd.get('password'),
        telefono: fd.get('telefono'),
        direccion: fd.get('direccion')
      });
      await setAuthenticatedUser(res.data.usuario, res.data.token);
      document.getElementById('auth-dialog')?.close();
      showToast('Cuenta creada e iniciada correctamente.', 'success');
      if (onAuthChanged) onAuthChanged(res.data.usuario);
    } catch (error) {
      showToast(error.message, 'error');
    }
  });
}
