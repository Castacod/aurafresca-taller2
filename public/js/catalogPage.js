/**
 * Controlador de la vista principal de Catálogo Dinámico (index.html).
 * Comunicación asíncrona 100% JSON con la API REST Express.
 */
import { api } from './api.js';
import { hydrateSession, addProductToCart } from './state.js';
import { initSharedUI, showToast, openCartDrawer } from './ui.js';
import { initAntigravityCanvas } from './canvasPhysics.js';
import {
  formatCOP,
  formatDateES,
  escapeHTML,
  renderFreshnessBadge,
  renderColdChainBadge,
  renderStockBadge,
  renderFreshnessMeter
} from './semiotics.js';

let productosActuales = [];
let categoriasCargadas = false;

const filtros = {
  categoria: 'todas',
  q: '',
  estadoCaducidad: 'todos',
  cadenaFrio: 'todas',
  ordenar: 'destacados',
  soloDisponibles: false
};

function renderCategoryPills(categorias) {
  const nav = document.getElementById('category-pills');
  if (!nav || categoriasCargadas) return;
  categoriasCargadas = true;

  const botones = [
    '<button type="button" class="pill-btn" data-category="todas" aria-pressed="true">Todas</button>',
    ...categorias.map(
      (cat) =>
        `<button type="button" class="pill-btn" data-category="${escapeHTML(cat)}" aria-pressed="false">${escapeHTML(cat)}</button>`
    )
  ];
  nav.innerHTML = botones.join('');
}

function renderProductCard(p) {
  const caducidad = p.semiotica?.caducidad || {};
  const inventario = p.semiotica?.inventario || {};
  const vencido = caducidad.estado === 'vencido';
  const agotado = p.stock <= 0;
  const bloqueado = vencido || agotado;

  const etiquetaBoton = vencido ? 'Vencido' : agotado ? 'Agotado' : 'Agregar';

  return `
    <article class="product-card" data-product-id="${escapeHTML(p.id)}" data-expired="${vencido}">
      <figure class="product-figure">
        <section class="product-badges-overlay" aria-label="Indicadores semióticos">
          ${renderFreshnessBadge(caducidad)}
          ${renderColdChainBadge(p.cadena_frio, p.temperatura_conservacion)}
        </section>
        <a href="/producto.html?id=${encodeURIComponent(p.id)}" aria-label="Ver detalle de ${escapeHTML(p.nombre)}">
          <img src="${escapeHTML(p.imagen)}" alt="${escapeHTML(p.nombre)}" loading="lazy" />
        </a>
      </figure>

      <section class="product-body">
        <header class="product-meta-top">
          <span>${escapeHTML(p.categoria)}</span>
          <span class="mono">${escapeHTML(p.sku)}</span>
        </header>

        <h3 class="product-title">
          <a href="/producto.html?id=${encodeURIComponent(p.id)}">${escapeHTML(p.nombre)}</a>
        </h3>

        <p class="product-desc">${escapeHTML(p.descripcion)}</p>

        <section class="telemetry-box" aria-label="Telemetría de caducidad e inventario">
          <p class="telemetry-row">
            <span>Vence: <time class="mono" datetime="${escapeHTML(p.fecha_caducidad)}">${escapeHTML(formatDateES(p.fecha_caducidad))}</time></span>
            ${renderStockBadge(inventario, p.stock)}
          </p>
          ${renderFreshnessMeter(caducidad)}
        </section>

        <footer class="product-footer">
          <p>
            <strong class="product-price">${formatCOP(p.precio)}</strong>
            <span class="product-unit">${escapeHTML(p.presentacion)}</span>
          </p>
          <section class="table-actions">
            <a class="btn btn-secondary btn-sm" href="/producto.html?id=${encodeURIComponent(p.id)}">Detalle</a>
            <button
              type="button"
              class="btn btn-primary btn-sm"
              data-add-cart="${escapeHTML(p.id)}"
              ${bloqueado ? 'disabled' : ''}
            >
              ${etiquetaBoton}
            </button>
          </section>
        </footer>
      </section>
    </article>
  `;
}

async function cargarCatalogo() {
  const grid = document.getElementById('catalog-grid');
  const counter = document.getElementById('catalog-result-count');
  if (!grid) return;

  grid.setAttribute('aria-busy', 'true');
  try {
    const res = await api.productos.listar({
      categoria: filtros.categoria,
      q: filtros.q,
      estadoCaducidad: filtros.estadoCaducidad,
      cadenaFrio: filtros.cadenaFrio,
      ordenar: filtros.ordenar,
      soloDisponibles: filtros.soloDisponibles ? 'true' : ''
    });

    productosActuales = res.data || [];
    if (res.meta?.categorias) {
      renderCategoryPills(res.meta.categorias);
    }
    if (counter) {
      counter.textContent = String(productosActuales.length);
    }

    if (productosActuales.length === 0) {
      grid.innerHTML = `
        <article class="empty-state">
          <h3>Sin resultados para los filtros seleccionados</h3>
          <p class="text-secondary">Prueba limpiando los criterios de búsqueda o seleccionando otra categoría.</p>
        </article>
      `;
    } else {
      grid.innerHTML = productosActuales.map(renderProductCard).join('');
    }
  } catch (error) {
    grid.innerHTML = `<article class="empty-state"><h3>Error cargando catálogo</h3><p>${escapeHTML(error.message)}</p></article>`;
  } finally {
    grid.setAttribute('aria-busy', 'false');
  }
}

async function cargarEstadoSistema() {
  try {
    const res = await api.health();
    const el = document.getElementById('footer-db-status');
    if (el && res.data?.persistencia) {
      el.textContent = `DAO activo: ${res.data.persistencia.driver} (${res.data.persistencia.database})`;
    }
  } catch {
    // Silencioso en footer
  }
}

function bindEvents() {
  let searchTimer = null;

  document.getElementById('category-pills')?.addEventListener('click', (event) => {
    const btn = event.target.closest('button[data-category]');
    if (!btn) return;
    filtros.categoria = btn.dataset.category;
    document.querySelectorAll('#category-pills button').forEach((b) => {
      b.setAttribute('aria-pressed', String(b === btn));
    });
    cargarCatalogo();
  });

  document.getElementById('filter-search')?.addEventListener('input', (event) => {
    filtros.q = event.target.value;
    window.clearTimeout(searchTimer);
    searchTimer = window.setTimeout(cargarCatalogo, 220);
  });

  document.getElementById('filter-freshness')?.addEventListener('change', (event) => {
    filtros.estadoCaducidad = event.target.value;
    cargarCatalogo();
  });

  document.getElementById('filter-cold')?.addEventListener('change', (event) => {
    filtros.cadenaFrio = event.target.value;
    cargarCatalogo();
  });

  document.getElementById('filter-sort')?.addEventListener('change', (event) => {
    filtros.ordenar = event.target.value;
    cargarCatalogo();
  });

  document.getElementById('filter-available')?.addEventListener('change', (event) => {
    filtros.soloDisponibles = event.target.checked;
    cargarCatalogo();
  });

  document.getElementById('btn-reset-filters')?.addEventListener('click', () => {
    filtros.categoria = 'todas';
    filtros.q = '';
    filtros.estadoCaducidad = 'todos';
    filtros.cadenaFrio = 'todas';
    filtros.ordenar = 'destacados';
    filtros.soloDisponibles = false;

    document.getElementById('catalog-filters-form')?.reset();
    document.querySelectorAll('#category-pills button').forEach((b) => {
      b.setAttribute('aria-pressed', String(b.dataset.category === 'todas'));
    });
    cargarCatalogo();
  });

  document.getElementById('catalog-grid')?.addEventListener('click', async (event) => {
    const btn = event.target.closest('button[data-add-cart]');
    if (!btn) return;
    const producto = productosActuales.find((p) => p.id === btn.dataset.addCart);
    if (!producto) return;

    try {
      await addProductToCart(producto, 1);
      showToast(`"${producto.nombre}" añadido al carrito.`, 'success');
      openCartDrawer();
    } catch (error) {
      showToast(error.message, 'error');
    }
  });
}

async function init() {
  initAntigravityCanvas('antigravity-canvas');
  await hydrateSession();
  initSharedUI({
    onOrderCreated: () => cargarCatalogo()
  });
  bindEvents();
  await Promise.all([cargarCatalogo(), cargarEstadoSistema()]);
}

init();
