/**
 * Controlador del Módulo Administrativo (admin.html).
 * Dashboard organizacional, gráfico analítico Canvas, alertas de stock mínimo y caducidad,
 * CRUD completo de inventario y revisión de pedidos.
 */
import { api } from './api.js';
import { store, hydrateSession, subscribe } from './state.js';
import { initSharedUI, showToast, openAuthDialog } from './ui.js';
import {
  formatCOP,
  formatDateES,
  escapeHTML,
  renderFreshnessBadge,
  renderStockBadge,
  renderOrderStatusBadge
} from './semiotics.js';

const PRESET_IMAGES = [
  '/assets/products/aguacate-hass.jpg',
  '/assets/products/arandanos-azules.jpg',
  '/assets/products/hojas-verdes.jpg',
  '/assets/products/yogur-griego.jpg',
  '/assets/products/queso-burrata.jpg',
  '/assets/products/huevos-felices.jpg',
  '/assets/products/pan-masa-madre.jpg',
  '/assets/products/filete-salmon.jpg',
  '/assets/products/pechuga-pollo.jpg',
  '/assets/products/jugo-verde.jpg',
  '/assets/products/kombucha-maracuya.jpg',
  '/assets/products/hummus-artesanal.jpg'
];

let imagenSubidaDataUrl = '';

let resumenActual = null;
let inventarioActual = [];
let pedidosActuales = [];
let tabAlertasActiva = 'stock';

function drawCategoryChart(datosCategoria) {
  const canvas = document.getElementById('inventory-chart');
  if (!canvas || !datosCategoria) return;

  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const cssWidth = canvas.clientWidth || 640;
  const cssHeight = 240;
  canvas.width = Math.floor(cssWidth * dpr);
  canvas.height = Math.floor(cssHeight * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, cssWidth, cssHeight);

  const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
  const textColor = isDark ? '#cbd5e1' : '#334155';
  const gridColor = isDark ? 'rgba(248,250,252,0.1)' : 'rgba(15,23,42,0.08)';
  const barColors = ['#2563eb', '#0ea5e9', '#10b981', '#f59e0b', '#6366f1', '#ec4899'];

  const pad = { top: 24, right: 16, bottom: 48, left: 40 };
  const plotW = cssWidth - pad.left - pad.right;
  const plotH = cssHeight - pad.top - pad.bottom;

  const maxVal = Math.max(10, ...datosCategoria.map((d) => d.unidades));

  // Líneas guía horizontales
  ctx.strokeStyle = gridColor;
  ctx.lineWidth = 1;
  ctx.font = '11px "JetBrains Mono", monospace';
  ctx.fillStyle = textColor;
  ctx.textAlign = 'right';

  for (let step = 0; step <= 4; step += 1) {
    const y = pad.top + (plotH * step) / 4;
    const val = Math.round(maxVal - (maxVal * step) / 4);
    ctx.beginPath();
    ctx.moveTo(pad.left, y);
    ctx.lineTo(cssWidth - pad.right, y);
    ctx.stroke();
    ctx.fillText(String(val), pad.left - 8, y + 4);
  }

  const slotW = plotW / Math.max(1, datosCategoria.length);
  const barW = Math.min(48, slotW * 0.56);

  datosCategoria.forEach((item, index) => {
    const x = pad.left + index * slotW + (slotW - barW) / 2;
    const h = (item.unidades / maxVal) * plotH;
    const y = pad.top + plotH - h;

    ctx.fillStyle = barColors[index % barColors.length];
    ctx.beginPath();
    ctx.roundRect(x, y, barW, Math.max(4, h), [8, 8, 2, 2]);
    ctx.fill();

    // Valor encima de la barra
    ctx.fillStyle = textColor;
    ctx.textAlign = 'center';
    ctx.font = '600 12px "JetBrains Mono", monospace';
    ctx.fillText(String(item.unidades), x + barW / 2, y - 7);

    // Etiqueta corta de categoría
    const label = item.categoria.split(' ')[0];
    ctx.font = '500 11px Inter, sans-serif';
    ctx.fillText(label, x + barW / 2, cssHeight - 18);
  });
}

function renderAlerts() {
  const list = document.getElementById('admin-alerts-list');
  if (!list || !resumenActual) return;

  const alertas =
    tabAlertasActiva === 'stock'
      ? resumenActual.alertas.stock
      : resumenActual.alertas.caducidad;

  if (!alertas.length) {
    list.innerHTML =
      '<p class="text-muted">Sin alertas activas en esta categoría. Operación en estado óptimo.</p>';
    return;
  }

  list.innerHTML = alertas
    .map((p) => {
      const badge =
        tabAlertasActiva === 'stock'
          ? renderStockBadge(p.semiotica.inventario, p.stock)
          : renderFreshnessBadge(p.semiotica.caducidad);

      const detalle =
        tabAlertasActiva === 'stock'
          ? `Mínimo requerido: ${p.stock_minimo} uds`
          : `Vence: ${formatDateES(p.fecha_caducidad)}`;

      return `
        <article class="alert-row">
          <section>
            <strong>${escapeHTML(p.nombre)}</strong>
            <p class="text-muted">${escapeHTML(detalle)}</p>
          </section>
          <section class="table-actions">
            ${badge}
            <button type="button" class="btn btn-secondary btn-sm" data-quick-restock="${escapeHTML(p.id)}" title="Reponer +10 unidades">+10</button>
          </section>
        </article>
      `;
    })
    .join('');
}

function renderKPIs(data) {
  const { kpis, sistema } = data;
  document.getElementById('kpi-activos').textContent = String(kpis.productosActivos);
  document.getElementById('kpi-unidades').textContent = `${kpis.unidadesTotales} unidades en bodega`;
  document.getElementById('kpi-valor').textContent = formatCOP(kpis.valorInventario);
  document.getElementById('kpi-driver').textContent = `DAO: ${sistema.driver} (${sistema.database})`;
  document.getElementById('kpi-alertas-stock').textContent = String(kpis.alertasStockCount);
  document.getElementById('kpi-alertas-caducidad').textContent = String(kpis.alertasCaducidadCount);
  document.getElementById('kpi-ingresos').textContent = `Ingresos: ${formatCOP(kpis.ingresosTotales)} (${kpis.pedidosTotales} pedidos)`;

  const cardStock = document.getElementById('kpi-card-stock');
  const cardCad = document.getElementById('kpi-card-caducidad');
  if (cardStock) cardStock.dataset.alert = String(kpis.alertasStockCount > 0);
  if (cardCad) cardCad.dataset.danger = String(kpis.alertasCaducidadCount > 0);
}

function renderInventarioTable(filtroTexto = '') {
  const tbody = document.getElementById('admin-inventory-tbody');
  if (!tbody) return;

  const q = filtroTexto.trim().toLowerCase();
  const rows = inventarioActual.filter(
    (p) =>
      !q ||
      p.nombre.toLowerCase().includes(q) ||
      p.sku.toLowerCase().includes(q) ||
      p.categoria.toLowerCase().includes(q)
  );

  if (!rows.length) {
    tbody.innerHTML = '<tr><td colspan="6" class="text-muted">No se encontraron productos.</td></tr>';
    return;
  }

  tbody.innerHTML = rows
    .map(
      (p) => `
      <tr>
        <td>
          <section class="table-product-cell">
            <img class="table-thumb" src="${escapeHTML(p.imagen)}" alt="${escapeHTML(p.nombre)}" />
            <section>
              <strong>${escapeHTML(p.nombre)}</strong>
              <p class="mono text-muted">${escapeHTML(p.sku)} · ${escapeHTML(p.presentacion)}</p>
            </section>
          </section>
        </td>
        <td>${escapeHTML(p.categoria)}</td>
        <td class="mono">${formatCOP(p.precio)}</td>
        <td>
          <section class="stock-inline-ctrl">
            <button type="button" class="btn btn-secondary btn-sm" data-stock-delta="${escapeHTML(p.id)}" data-delta="-1" aria-label="Restar 1 al stock">−</button>
            ${renderStockBadge(p.semiotica.inventario, p.stock)}
            <button type="button" class="btn btn-secondary btn-sm" data-stock-delta="${escapeHTML(p.id)}" data-delta="1" aria-label="Sumar 1 al stock">+</button>
          </section>
          <p class="text-muted">Mín: ${p.stock_minimo}</p>
        </td>
        <td>
          ${renderFreshnessBadge(p.semiotica.caducidad)}
          <p class="mono text-muted">
            <time datetime="${escapeHTML(p.fecha_caducidad)}">${escapeHTML(formatDateES(p.fecha_caducidad))}</time>
          </p>
        </td>
        <td>
          <section class="table-actions">
            <button type="button" class="btn btn-secondary btn-sm" data-edit-product="${escapeHTML(p.id)}">Editar</button>
            <button type="button" class="btn btn-danger btn-sm" data-delete-product="${escapeHTML(p.id)}">Eliminar</button>
          </section>
        </td>
      </tr>
    `
    )
    .join('');
}

function renderPedidosTable() {
  const tbody = document.getElementById('admin-orders-tbody');
  if (!tbody) return;

  if (!pedidosActuales.length) {
    tbody.innerHTML = '<tr><td colspan="6" class="text-muted">Aún no se registran pedidos.</td></tr>';
    return;
  }

  const estados = ['pendiente', 'preparando', 'enviado', 'entregado', 'cancelado'];

  tbody.innerHTML = pedidosActuales
    .map(
      (ped) => `
      <tr>
        <td class="mono"><strong>${escapeHTML(ped.codigo)}</strong></td>
        <td>
          <strong>${escapeHTML(ped.cliente?.nombre || 'Cliente')}</strong>
          <p class="text-muted">${escapeHTML(ped.entrega?.ciudad || '')} · ${escapeHTML(ped.entrega?.direccion || '')}</p>
        </td>
        <td class="mono">
          <time datetime="${escapeHTML(ped.createdAt)}">${escapeHTML(formatDateES(ped.createdAt))}</time>
        </td>
        <td>${ped.items.reduce((acc, i) => acc + i.cantidad, 0)} uds (${ped.items.length} refs)</td>
        <td class="mono"><strong>${formatCOP(ped.total)}</strong></td>
        <td>
          <section class="table-actions">
            ${renderOrderStatusBadge(ped.estado)}
            <select class="select" data-order-status="${escapeHTML(ped.id)}" aria-label="Cambiar estado de ${escapeHTML(ped.codigo)}">
              ${estados
                .map(
                  (est) =>
                    `<option value="${est}" ${ped.estado === est ? 'selected' : ''}>${est}</option>`
                )
                .join('')}
            </select>
          </section>
        </td>
      </tr>
    `
    )
    .join('');
}

function updateImagePreview(src, statusLabel = 'Fotografía lista para guardar') {
  const preview = document.getElementById('prod-image-preview');
  const status = document.getElementById('prod-image-status');
  if (preview && src) {
    preview.src = src;
  }
  if (status) {
    status.textContent = statusLabel;
  }
}

function compressImageFile(file) {
  return new Promise((resolve, reject) => {
    if (!file || !file.type.startsWith('image/')) {
      reject(new Error('Selecciona un archivo de imagen válido (JPG, PNG o WebP).'));
      return;
    }

    const reader = new FileReader();
    reader.onerror = () => reject(new Error('No se pudo leer el archivo de imagen.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('El archivo seleccionado no es una imagen válida.'));
      img.onload = () => {
        const maxW = 900;
        const maxH = 675;
        let { width, height } = img;
        const ratio = Math.min(maxW / width, maxH / height, 1);
        width = Math.max(1, Math.round(width * ratio));
        height = Math.max(1, Math.round(height * ratio));

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);

        const dataUrl = canvas.toDataURL('image/jpeg', 0.84);
        const kb = Math.round((dataUrl.length * 3) / 4 / 1024);
        resolve({ dataUrl, kb, width, height });
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

async function handleSelectedImageFile(file) {
  try {
    updateImagePreview(document.getElementById('prod-image-preview')?.src, 'Optimizando fotografía...');
    const { dataUrl, kb, width, height } = await compressImageFile(file);
    imagenSubidaDataUrl = dataUrl;
    const inputUrl = document.getElementById('prod-imagen');
    if (inputUrl) {
      inputUrl.value = `Foto cargada: ${file.name}`;
    }
    updateImagePreview(dataUrl, `${file.name} (${width}×${height} · ${kb} KB)`);
    renderPresetGallery('');
    showToast(`Imagen "${file.name}" cargada y optimizada (${kb} KB).`, 'success');
  } catch (error) {
    showToast(error.message, 'error');
  }
}

function renderPresetGallery(selectedSrc) {
  const container = document.getElementById('preset-image-gallery');
  if (!container) return;
  container.innerHTML = PRESET_IMAGES.map(
    (src) => `
    <button
      type="button"
      class="preset-thumb-btn"
      data-preset-img="${src}"
      aria-pressed="${String(src === selectedSrc)}"
      title="${src.split('/').pop()}"
    >
      <img src="${src}" alt="Fotografía de referencia" />
    </button>
  `
  ).join('');
}

function openProductModal(producto = null) {
  const dialog = document.getElementById('product-dialog');
  const form = document.getElementById('form-product');
  const title = document.getElementById('product-dialog-title');
  if (!dialog || !form || !title) return;

  form.reset();
  imagenSubidaDataUrl = '';
  const fileInput = document.getElementById('prod-image-file');
  if (fileInput) fileInput.value = '';

  if (producto) {
    title.textContent = `Editar: ${producto.nombre}`;
    document.getElementById('prod-id').value = producto.id;
    document.getElementById('prod-nombre').value = producto.nombre;
    document.getElementById('prod-sku').value = producto.sku;
    document.getElementById('prod-categoria').value = producto.categoria;
    document.getElementById('prod-precio').value = producto.precio;
    document.getElementById('prod-stock').value = producto.stock;
    document.getElementById('prod-stock-min').value = producto.stock_minimo;
    document.getElementById('prod-caducidad').value = producto.fecha_caducidad;
    document.getElementById('prod-cadena').value = producto.cadena_frio;
    document.getElementById('prod-temp').value = producto.temperatura_conservacion;
    document.getElementById('prod-presentacion').value = producto.presentacion;
    document.getElementById('prod-lote').value = producto.lote;
    document.getElementById('prod-origen').value = producto.origen;
    document.getElementById('prod-descripcion').value = producto.descripcion;

    if (String(producto.imagen || '').startsWith('data:image/')) {
      imagenSubidaDataUrl = producto.imagen;
      document.getElementById('prod-imagen').value = 'Foto personalizada guardada en MongoDB';
      updateImagePreview(producto.imagen, 'Fotografía personalizada actual');
      renderPresetGallery('');
    } else {
      document.getElementById('prod-imagen').value = producto.imagen;
      updateImagePreview(producto.imagen, 'Fotografía actual del producto');
      renderPresetGallery(producto.imagen);
    }
  } else {
    title.textContent = 'Nuevo Producto Perecedero';
    document.getElementById('prod-id').value = '';
    const enDiezDias = new Date(Date.now() + 10 * 86400000).toISOString().slice(0, 10);
    document.getElementById('prod-caducidad').value = enDiezDias;
    document.getElementById('prod-sku').value = `AF-NEW-${Math.floor(100 + Math.random() * 900)}`;
    document.getElementById('prod-imagen').value = PRESET_IMAGES[0];
    updateImagePreview(PRESET_IMAGES[0], 'Sube una foto real o pega una URL');
    renderPresetGallery(PRESET_IMAGES[0]);
  }

  dialog.showModal();
}

async function cargarPanelAdmin() {
  const guard = document.getElementById('admin-guard');
  const workspace = document.getElementById('admin-workspace');
  const btnNew = document.getElementById('btn-new-product');

  if (store.user?.rol !== 'admin') {
    if (guard) guard.hidden = false;
    if (workspace) workspace.hidden = true;
    if (btnNew) btnNew.hidden = true;
    return;
  }

  if (guard) guard.hidden = true;
  if (workspace) workspace.hidden = false;
  if (btnNew) btnNew.hidden = false;

  try {
    const [resumenRes, prodRes, pedRes] = await Promise.all([
      api.dashboard.resumen(),
      api.productos.listar({ incluirInactivos: 'true', ordenar: 'caducidad_asc' }),
      api.pedidos.listar()
    ]);

    resumenActual = resumenRes.data;
    inventarioActual = prodRes.data || [];
    pedidosActuales = pedRes.data || [];

    renderKPIs(resumenActual);
    drawCategoryChart(resumenActual.graficos.porCategoria);
    renderAlerts();
    const searchVal = document.getElementById('admin-inventory-search')?.value || '';
    renderInventarioTable(searchVal);
    renderPedidosTable();
  } catch (error) {
    showToast(error.message, 'error');
  }
}

function bindEvents() {
  document.getElementById('btn-admin-login-prompt')?.addEventListener('click', () => {
    openAuthDialog('login');
  });

  document.getElementById('btn-refresh-admin')?.addEventListener('click', cargarPanelAdmin);
  document.getElementById('btn-new-product')?.addEventListener('click', () => openProductModal(null));

  // Pestañas de alertas
  document.getElementById('tab-alert-stock')?.addEventListener('click', () => {
    tabAlertasActiva = 'stock';
    document.getElementById('tab-alert-stock').setAttribute('aria-selected', 'true');
    document.getElementById('tab-alert-expiry').setAttribute('aria-selected', 'false');
    renderAlerts();
  });

  document.getElementById('tab-alert-expiry')?.addEventListener('click', () => {
    tabAlertasActiva = 'caducidad';
    document.getElementById('tab-alert-stock').setAttribute('aria-selected', 'false');
    document.getElementById('tab-alert-expiry').setAttribute('aria-selected', 'true');
    renderAlerts();
  });

  // Pestañas principales: Inventario vs Pedidos
  document.getElementById('tab-mod-inventario')?.addEventListener('click', () => {
    document.getElementById('tab-mod-inventario').setAttribute('aria-selected', 'true');
    document.getElementById('tab-mod-pedidos').setAttribute('aria-selected', 'false');
    document.getElementById('section-inventario').hidden = false;
    document.getElementById('section-pedidos').hidden = true;
    document.getElementById('admin-search-wrap').hidden = false;
  });

  document.getElementById('tab-mod-pedidos')?.addEventListener('click', () => {
    document.getElementById('tab-mod-inventario').setAttribute('aria-selected', 'false');
    document.getElementById('tab-mod-pedidos').setAttribute('aria-selected', 'true');
    document.getElementById('section-inventario').hidden = true;
    document.getElementById('section-pedidos').hidden = false;
    document.getElementById('admin-search-wrap').hidden = true;
  });

  document.getElementById('admin-inventory-search')?.addEventListener('input', (event) => {
    renderInventarioTable(event.target.value);
  });

  // Reposición rápida desde centro de alertas
  document.getElementById('admin-alerts-list')?.addEventListener('click', async (event) => {
    const btn = event.target.closest('button[data-quick-restock]');
    if (!btn) return;
    try {
      await api.productos.ajustarStock(btn.dataset.quickRestock, { delta: 10 });
      showToast('Reposición rápida (+10 unidades) aplicada.', 'success');
      await cargarPanelAdmin();
    } catch (error) {
      showToast(error.message, 'error');
    }
  });

  // Acciones en tabla de inventario (Stock +/-, Editar, Eliminar)
  document.getElementById('admin-inventory-tbody')?.addEventListener('click', async (event) => {
    const btn = event.target.closest('button');
    if (!btn) return;

    try {
      if (btn.dataset.stockDelta) {
        const delta = Number.parseInt(btn.dataset.delta, 10);
        await api.productos.ajustarStock(btn.dataset.stockDelta, { delta });
        await cargarPanelAdmin();
      } else if (btn.dataset.editProduct) {
        const prod = inventarioActual.find((p) => p.id === btn.dataset.editProduct);
        if (prod) openProductModal(prod);
      } else if (btn.dataset.deleteProduct) {
        const prod = inventarioActual.find((p) => p.id === btn.dataset.deleteProduct);
        const confirmado = window.confirm(
          `¿Seguro que deseas eliminar "${prod?.nombre || 'este producto'}" del inventario?`
        );
        if (!confirmado) return;
        await api.productos.eliminar(btn.dataset.deleteProduct);
        showToast('Producto eliminado del inventario.', 'warning');
        await cargarPanelAdmin();
      }
    } catch (error) {
      showToast(error.message, 'error');
    }
  });

  // Cambio de estado de pedido
  document.getElementById('admin-orders-tbody')?.addEventListener('change', async (event) => {
    const select = event.target.closest('select[data-order-status]');
    if (!select) return;
    try {
      await api.pedidos.actualizarEstado(select.dataset.orderStatus, select.value);
      showToast(`Estado del pedido actualizado a "${select.value}".`, 'success');
      await cargarPanelAdmin();
    } catch (error) {
      showToast(error.message, 'error');
    }
  });

  // Subida de fotografía desde el dispositivo (clic o arrastrar y soltar)
  document.getElementById('prod-image-file')?.addEventListener('change', (event) => {
    const file = event.target.files?.[0];
    if (file) handleSelectedImageFile(file);
  });

  const dropzone = document.getElementById('prod-upload-dropzone');
  if (dropzone) {
    dropzone.addEventListener('dragover', (event) => {
      event.preventDefault();
      dropzone.classList.add('is-dragover');
    });
    dropzone.addEventListener('dragleave', () => {
      dropzone.classList.remove('is-dragover');
    });
    dropzone.addEventListener('drop', (event) => {
      event.preventDefault();
      dropzone.classList.remove('is-dragover');
      const file = event.dataTransfer?.files?.[0];
      if (file) handleSelectedImageFile(file);
    });
  }

  // Vista previa en vivo al escribir o pegar una URL de imagen
  document.getElementById('prod-imagen')?.addEventListener('input', (event) => {
    const val = event.target.value.trim();
    imagenSubidaDataUrl = '';
    if (val.startsWith('http://') || val.startsWith('https://') || val.startsWith('/assets/')) {
      updateImagePreview(val, 'Vista previa desde URL');
      renderPresetGallery(val);
    }
  });

  // Galería rápida de imágenes en modal CRUD
  document.getElementById('preset-image-gallery')?.addEventListener('click', (event) => {
    const btn = event.target.closest('button[data-preset-img]');
    if (!btn) return;
    imagenSubidaDataUrl = '';
    document.getElementById('prod-imagen').value = btn.dataset.presetImg;
    updateImagePreview(btn.dataset.presetImg, 'Fotografía de referencia seleccionada');
    renderPresetGallery(btn.dataset.presetImg);
  });

  // Guardar producto (Crear o Actualizar)
  document.getElementById('form-product')?.addEventListener('submit', async (event) => {
    event.preventDefault();
    const fd = new FormData(event.currentTarget);
    const id = String(fd.get('id') || '').trim();
    const imagenFinal = imagenSubidaDataUrl || String(fd.get('imagen') || '').trim();

    const payload = {
      nombre: fd.get('nombre'),
      sku: fd.get('sku'),
      categoria: fd.get('categoria'),
      precio: Number(fd.get('precio')),
      stock: Number.parseInt(fd.get('stock'), 10),
      stock_minimo: Number.parseInt(fd.get('stock_minimo'), 10),
      fecha_caducidad: fd.get('fecha_caducidad'),
      cadena_frio: fd.get('cadena_frio'),
      temperatura_conservacion: fd.get('temperatura_conservacion'),
      presentacion: fd.get('presentacion'),
      lote: fd.get('lote'),
      origen: fd.get('origen'),
      descripcion: fd.get('descripcion'),
      imagen: imagenFinal
    };

    try {
      if (id) {
        await api.productos.actualizar(id, payload);
        showToast('Producto actualizado correctamente.', 'success');
      } else {
        await api.productos.crear(payload);
        showToast('Nuevo producto perecedero creado.', 'success');
      }
      document.getElementById('product-dialog')?.close();
      await cargarPanelAdmin();
    } catch (error) {
      const msg = error.details ? error.details.join(' ') : error.message;
      showToast(msg, 'error');
    }
  });

  // Redibujar gráfica al cambiar tema o tamaño
  window.addEventListener('resize', () => {
    if (resumenActual) drawCategoryChart(resumenActual.graficos.porCategoria);
  });
  subscribe(() => {
    if (resumenActual) drawCategoryChart(resumenActual.graficos.porCategoria);
  });
}

async function init() {
  await hydrateSession();
  initSharedUI({
    onAuthChanged: () => cargarPanelAdmin()
  });
  bindEvents();
  await cargarPanelAdmin();

  if (window.location.hash === '#pedidos') {
    document.getElementById('tab-mod-pedidos')?.click();
  }
}

init();
