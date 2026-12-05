/**
 * Módulo de Semiótica Visual y Formateo Seguro.
 * Traduce estados técnicos (caducidad, cadena de frío, inventario, pedidos) en
 * significantes claros e inequívocos (color + icono + etiqueta + medidor HTML5).
 */

const copFormatter = new Intl.NumberFormat('es-CO', {
  style: 'currency',
  currency: 'COP',
  maximumFractionDigits: 0
});

export function formatCOP(value) {
  return copFormatter.format(Number(value) || 0);
}

export function formatDateES(isoDate) {
  if (!isoDate) return '—';
  const date = new Date(isoDate.length === 10 ? `${isoDate}T12:00:00` : isoDate);
  if (Number.isNaN(date.getTime())) return isoDate;
  return new Intl.DateTimeFormat('es-CO', {
    day: '2-digit',
    month: 'short',
    year: 'numeric'
  }).format(date);
}

export function escapeHTML(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

export function renderFreshnessBadge(caducidad) {
  const { estado, diasRestantes } = caducidad || { estado: 'optimo', diasRestantes: 10 };
  const etiquetas = {
    optimo: `Óptimo · ${diasRestantes}d`,
    proximo: `Pronto · ${diasRestantes}d`,
    critico: `Urgente · ${diasRestantes}d`,
    vencido: 'Vencido'
  };
  const label = etiquetas[estado] || etiquetas.optimo;
  return `<span class="sem-badge" data-freshness="${escapeHTML(estado)}"><span class="sem-dot" aria-hidden="true"></span>${escapeHTML(label)}</span>`;
}

export function renderColdChainBadge(cadenaFrio, temperatura) {
  const mapa = {
    refrigerado: { icono: '❄', texto: temperatura || '2°C – 4°C' },
    congelado: { icono: '❆', texto: temperatura || '-18°C' },
    ambiente: { icono: '☀', texto: temperatura || '14°C – 18°C' }
  };
  const info = mapa[cadenaFrio] || mapa.refrigerado;
  return `<span class="sem-badge" data-cold="${escapeHTML(cadenaFrio || 'refrigerado')}">${info.icono} ${escapeHTML(info.texto)}</span>`;
}

export function renderStockBadge(inventario, stock) {
  const estado = inventario?.estado || 'disponible';
  const textos = {
    disponible: `En stock (${stock})`,
    bajo: `Stock bajo (${stock})`,
    agotado: 'Agotado'
  };
  return `<span class="sem-badge" data-stock="${escapeHTML(estado)}"><span class="sem-dot" aria-hidden="true"></span>${escapeHTML(textos[estado] || textos.disponible)}</span>`;
}

export function renderOrderStatusBadge(estado) {
  const textos = {
    pendiente: 'Pendiente',
    preparando: 'Preparando frío',
    enviado: 'En ruta',
    entregado: 'Entregado',
    cancelado: 'Cancelado'
  };
  return `<span class="sem-badge" data-status="${escapeHTML(estado)}"><span class="sem-dot" aria-hidden="true"></span>${escapeHTML(textos[estado] || estado)}</span>`;
}

export function renderFreshnessMeter(caducidad) {
  const pct = Number(caducidad?.porcentajeVida ?? 0);
  return `<meter class="freshness-meter" min="0" max="100" low="25" high="55" optimum="85" value="${pct}" aria-label="Nivel de vida útil restante: ${pct}%">${pct}%</meter>`;
}
