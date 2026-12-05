const AppError = require('../utils/AppError');

const ESTADOS_PEDIDO = ['pendiente', 'preparando', 'enviado', 'entregado', 'cancelado'];
const METODOS_PAGO = ['tarjeta', 'pse', 'contraentrega'];

/**
 * Modelo de Dominio: Pedido (Capa M de MVC).
 * Valida datos de entrega, método de pago simulado y transiciones de estado del pedido.
 */
class PedidoModel {
  static get ESTADOS() {
    return ESTADOS_PEDIDO;
  }

  static validarCheckout(payload) {
    const errores = [];
    const direccion = String(payload.direccion || '').trim();
    const ciudad = String(payload.ciudad || '').trim();
    const telefono = String(payload.telefono || '').trim();
    const metodoPago = String(payload.metodoPago || 'tarjeta').toLowerCase();
    const notas = String(payload.notas || '').trim();

    if (direccion.length < 6) {
      errores.push('La dirección de entrega es obligatoria (mínimo 6 caracteres).');
    }
    if (ciudad.length < 2) {
      errores.push('La ciudad de entrega es obligatoria.');
    }
    if (telefono.length < 7) {
      errores.push('Ingresa un teléfono de contacto válido.');
    }
    if (!METODOS_PAGO.includes(metodoPago)) {
      errores.push(`Método de pago no válido. Opciones: ${METODOS_PAGO.join(', ')}.`);
    }

    if (errores.length > 0) {
      throw new AppError('Datos de envío o pago inválidos.', 400, 'VALIDATION_ERROR', errores);
    }

    return {
      entrega: { direccion, ciudad, telefono, notas },
      metodoPago
    };
  }

  static validarEstado(estado) {
    const limpio = String(estado || '').toLowerCase().trim();
    if (!ESTADOS_PEDIDO.includes(limpio)) {
      throw new AppError(
        `Estado de pedido inválido. Valores permitidos: ${ESTADOS_PEDIDO.join(', ')}.`,
        400,
        'VALIDATION_ERROR'
      );
    }
    return limpio;
  }

  static generarCodigoPedido() {
    const now = new Date();
    const ymd = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}${String(now.getDate()).padStart(2, '0')}`;
    const rand = Math.floor(1000 + Math.random() * 9000);
    return `AF-${ymd}-${rand}`;
  }

  static toDTO(doc) {
    if (!doc) return null;
    return {
      id: doc.id || (doc._id ? String(doc._id) : null),
      codigo: doc.codigo,
      usuarioId: doc.usuarioId,
      cliente: doc.cliente,
      items: doc.items || [],
      subtotal: Number(doc.subtotal || 0),
      envio: Number(doc.envio || 0),
      total: Number(doc.total || 0),
      metodoPago: doc.metodoPago,
      entrega: doc.entrega,
      estado: doc.estado,
      createdAt: doc.createdAt,
      updatedAt: doc.updatedAt
    };
  }
}

module.exports = PedidoModel;
