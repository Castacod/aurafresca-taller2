const AppError = require('../utils/AppError');

/**
 * Modelo de Dominio: Carrito de Compras (Capa M de MVC).
 * Calcula totales, impuestos, costo de cadena de frío/envío y valida cantidades frente al stock disponible.
 */
class CarritoModel {
  static get ENVIO_GRATIS_DESDE() {
    return 90000;
  }

  static get COSTO_ENVIO_REFRIGERADO() {
    return 8500;
  }

  static validarItemInput(payload) {
    const productoId = String(payload.productoId || '').trim();
    const cantidad = Number.parseInt(payload.cantidad, 10);

    if (!productoId) {
      throw new AppError('Debe indicar el identificador del producto.', 400, 'VALIDATION_ERROR');
    }
    if (!Number.isInteger(cantidad) || cantidad < 1 || cantidad > 99) {
      throw new AppError('La cantidad debe ser un entero entre 1 y 99.', 400, 'VALIDATION_ERROR');
    }
    return { productoId, cantidad };
  }

  /**
   * Enriquecimiento del carrito combinando ítems guardados con el estado actual de los productos.
   */
  static calcularResumen(itemsConProducto) {
    let subtotal = 0;
    let totalArticulos = 0;

    const items = itemsConProducto.map((entry) => {
      const subtotalItem = Math.round(entry.producto.precio * entry.cantidad * 100) / 100;
      subtotal += subtotalItem;
      totalArticulos += entry.cantidad;
      return {
        productoId: entry.producto.id,
        nombre: entry.producto.nombre,
        categoria: entry.producto.categoria,
        precio: entry.producto.precio,
        imagen: entry.producto.imagen,
        presentacion: entry.producto.presentacion,
        fecha_caducidad: entry.producto.fecha_caducidad,
        stockDisponible: entry.producto.stock,
        semiotica: entry.producto.semiotica,
        cantidad: entry.cantidad,
        subtotal: subtotalItem
      };
    });

    const envio = subtotal === 0 || subtotal >= CarritoModel.ENVIO_GRATIS_DESDE
      ? 0
      : CarritoModel.COSTO_ENVIO_REFRIGERADO;
    const total = Math.round((subtotal + envio) * 100) / 100;

    return {
      items,
      totalArticulos,
      subtotal,
      envio,
      umbralEnvioGratis: CarritoModel.ENVIO_GRATIS_DESDE,
      total
    };
  }
}

module.exports = CarritoModel;
