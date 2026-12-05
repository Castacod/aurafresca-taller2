/**
 * Controlador de la vista individualizada de Detalle de Producto (producto.html).
 */
import { api } from './api.js';
import { hydrateSession, addProductToCart } from './state.js';
import { initSharedUI, showToast, openCartDrawer } from './ui.js';
import {
  formatCOP,
  formatDateES,
  escapeHTML,
  renderFreshnessBadge,
  renderColdChainBadge,
  renderStockBadge,
  renderFreshnessMeter
} from './semiotics.js';

let productoActual = null;
let cantidadSeleccionada = 1;

function renderDetalle(p) {
  const container = document.getElementById('product-detail-container');
  const bcCat = document.getElementById('breadcrumb-category');
  const bcProd = document.getElementById('breadcrumb-product');
  if (!container) return;

  document.title = `${p.nombre} — AuraFresca`;
  if (bcCat) bcCat.textContent = p.categoria;
  if (bcProd) bcProd.textContent = p.nombre;

  const caducidad = p.semiotica?.caducidad || {};
  const inventario = p.semiotica?.inventario || {};
  const vencido = caducidad.estado === 'vencido';
  const agotado = p.stock <= 0;
  const bloqueado = vencido || agotado;

  const extrasHtml = Object.entries(p.especificaciones || {})
    .map(
      ([clave, valor]) => `
      <section class="spec-card">
        <dt>${escapeHTML(clave.replaceAll('_', ' '))}</dt>
        <dd>${escapeHTML(valor)}</dd>
      </section>
    `
    )
    .join('');

  container.innerHTML = `
    <section class="detail-layout">
      <figure class="detail-media">
        <img src="${escapeHTML(p.imagen)}" alt="${escapeHTML(p.nombre)}" />
      </figure>

      <section class="detail-info">
        <header class="form-stack">
          <section class="detail-badges">
            ${renderFreshnessBadge(caducidad)}
            ${renderColdChainBadge(p.cadena_frio, p.temperatura_conservacion)}
            ${renderStockBadge(inventario, p.stock)}
          </section>
          <h1>${escapeHTML(p.nombre)}</h1>
          <p class="mono text-muted">SKU: ${escapeHTML(p.sku)} · Lote: ${escapeHTML(p.lote)}</p>
        </header>

        <section class="detail-price-box">
          <strong class="detail-price">${formatCOP(p.precio)}</strong>
          <span class="text-muted">${escapeHTML(p.presentacion)}</span>
        </section>

        <p class="text-secondary">${escapeHTML(p.descripcion)}</p>

        <section class="telemetry-box">
          <p class="telemetry-row">
            <strong>Índice de frescura restante</strong>
            <span class="mono">
              Vence el <time datetime="${escapeHTML(p.fecha_caducidad)}">${escapeHTML(formatDateES(p.fecha_caducidad))}</time>
            </span>
          </p>
          ${renderFreshnessMeter(caducidad)}
        </section>

        <section class="purchase-box" aria-label="Control de compra">
          <section class="qty-stepper" aria-label="Seleccionar cantidad">
            <button type="button" id="detail-qty-dec" ${bloqueado ? 'disabled' : ''}>−</button>
            <output id="detail-qty-out">1</output>
            <button type="button" id="detail-qty-inc" ${bloqueado ? 'disabled' : ''}>+</button>
          </section>

          <button type="button" class="btn btn-accent" id="btn-detail-add" ${bloqueado ? 'disabled' : ''}>
            ${vencido ? 'Producto vencido' : agotado ? 'Sin existencias' : 'Agregar al carrito'}
          </button>
        </section>

        <section aria-labelledby="specs-heading">
          <h2 id="specs-heading">Especificaciones Técnicas y Trazabilidad</h2>
          <dl class="specs-grid">
            <section class="spec-card">
              <dt>Categoría</dt>
              <dd>${escapeHTML(p.categoria)}</dd>
            </section>
            <section class="spec-card">
              <dt>Origen / Productor</dt>
              <dd>${escapeHTML(p.origen)}</dd>
            </section>
            <section class="spec-card">
              <dt>Temperatura recomendada</dt>
              <dd>${escapeHTML(p.temperatura_conservacion)}</dd>
            </section>
            <section class="spec-card">
              <dt>Stock mínimo alerta</dt>
              <dd>${p.stock_minimo} unidades</dd>
            </section>
            ${extrasHtml}
          </dl>
        </section>
      </section>
    </section>
  `;

  document.getElementById('detail-qty-dec')?.addEventListener('click', () => {
    cantidadSeleccionada = Math.max(1, cantidadSeleccionada - 1);
    document.getElementById('detail-qty-out').textContent = String(cantidadSeleccionada);
  });

  document.getElementById('detail-qty-inc')?.addEventListener('click', () => {
    cantidadSeleccionada = Math.min(Math.max(1, p.stock), cantidadSeleccionada + 1);
    document.getElementById('detail-qty-out').textContent = String(cantidadSeleccionada);
  });

  document.getElementById('btn-detail-add')?.addEventListener('click', async () => {
    try {
      await addProductToCart(productoActual, cantidadSeleccionada);
      showToast(`Se agregaron ${cantidadSeleccionada} unidad(es) de "${p.nombre}".`, 'success');
      openCartDrawer();
    } catch (error) {
      showToast(error.message, 'error');
    }
  });
}

async function cargarRelacionados(categoria, excludeId) {
  const grid = document.getElementById('related-products-grid');
  if (!grid) return;

  try {
    const res = await api.productos.listar({ categoria, soloDisponibles: 'true' });
    const items = (res.data || []).filter((p) => p.id !== excludeId).slice(0, 3);
    if (!items.length) {
      grid.innerHTML = '<p class="text-muted">No hay otros productos disponibles en esta categoría.</p>';
      return;
    }

    grid.innerHTML = items
      .map(
        (p) => `
      <article class="product-card">
        <figure class="product-figure">
          <section class="product-badges-overlay">
            ${renderFreshnessBadge(p.semiotica?.caducidad)}
          </section>
          <a href="/producto.html?id=${encodeURIComponent(p.id)}">
            <img src="${escapeHTML(p.imagen)}" alt="${escapeHTML(p.nombre)}" />
          </a>
        </figure>
        <section class="product-body">
          <h3 class="product-title"><a href="/producto.html?id=${encodeURIComponent(p.id)}">${escapeHTML(p.nombre)}</a></h3>
          <footer class="product-footer">
            <strong class="product-price">${formatCOP(p.precio)}</strong>
            <a class="btn btn-secondary btn-sm" href="/producto.html?id=${encodeURIComponent(p.id)}">Ver detalle</a>
          </footer>
        </section>
      </article>
    `
      )
      .join('');
  } catch {
    grid.innerHTML = '';
  }
}

async function cargarProducto() {
  const container = document.getElementById('product-detail-container');
  const id = new URLSearchParams(window.location.search).get('id');

  if (!id) {
    container.innerHTML = `
      <article class="empty-state">
        <h1>Producto no especificado</h1>
        <a class="btn btn-primary" href="/index.html">Ir al catálogo</a>
      </article>
    `;
    return;
  }

  try {
    const res = await api.productos.obtenerPorId(id);
    productoActual = res.data;
    cantidadSeleccionada = 1;
    renderDetalle(productoActual);
    await cargarRelacionados(productoActual.categoria, productoActual.id);
  } catch (error) {
    container.innerHTML = `
      <article class="empty-state">
        <h1>No encontramos este producto</h1>
        <p class="text-secondary">${escapeHTML(error.message)}</p>
        <a class="btn btn-primary" href="/index.html">Volver al catálogo</a>
      </article>
    `;
  } finally {
    container.setAttribute('aria-busy', 'false');
  }
}

async function init() {
  await hydrateSession();
  initSharedUI({
    onOrderCreated: () => cargarProducto()
  });
  await cargarProducto();
}

init();
