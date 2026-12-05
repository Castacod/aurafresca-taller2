const PedidoModel = require('../models/PedidoModel');
const ProductoModel = require('../models/ProductoModel');
const CarritoModel = require('../models/CarritoModel');
const { pedidoDAO, productoDAO, carritoDAO } = require('../dao/daoFactory');
const AppError = require('../utils/AppError');

/**
 * Controlador de Pedidos (Capa C de MVC).
 * Procesa el checkout simulado descontando stock en tiempo real y permite gestión administrativa de pedidos.
 */
class PedidoController {
  async crear(req, res, next) {
    try {
      const { entrega, metodoPago } = PedidoModel.validarCheckout(req.body || {});

      // Permite enviar ítems explícitos o tomar los del carrito persistido en BD
      let itemsSolicitados = Array.isArray(req.body?.items) && req.body.items.length > 0
        ? req.body.items
        : (await carritoDAO.obtenerPorUsuario(req.user.id)).items || [];

      if (!itemsSolicitados.length) {
        throw new AppError('Tu carrito está vacío. Agrega productos antes de confirmar.', 400, 'EMPTY_CART');
      }

      const itemsConProducto = [];
      for (const raw of itemsSolicitados) {
        const { productoId, cantidad } = CarritoModel.validarItemInput(raw);
        const prodDoc = await productoDAO.obtenerPorId(productoId);
        if (!prodDoc || prodDoc.activo === false) {
          throw new AppError(`El producto ${productoId} ya no está disponible.`, 404, 'PRODUCT_NOT_FOUND');
        }
        const prodDTO = ProductoModel.toDTO(prodDoc);
        if (prodDTO.semiotica.caducidad.estado === 'vencido') {
          throw new AppError(
            `No se puede completar el pedido: "${prodDTO.nombre}" está vencido.`,
            400,
            'EXPIRED_PRODUCT'
          );
        }
        if (cantidad > prodDTO.stock) {
          throw new AppError(
            `Stock insuficiente para "${prodDTO.nombre}". Disponibles: ${prodDTO.stock}.`,
            400,
            'INSUFFICIENT_STOCK'
          );
        }
        itemsConProducto.push({ producto: prodDTO, cantidad });
      }

      const resumen = CarritoModel.calcularResumen(itemsConProducto);

      // Descuenta stock de cada producto a través de ProductoDAO
      for (const entry of itemsConProducto) {
        const nuevoStock = Math.max(0, entry.producto.stock - entry.cantidad);
        await productoDAO.actualizarStock(entry.producto.id, nuevoStock);
      }

      const pedidoCreado = await pedidoDAO.crear({
        codigo: PedidoModel.generarCodigoPedido(),
        usuarioId: req.user.id,
        cliente: {
          nombre: req.user.nombre,
          email: req.user.email
        },
        items: resumen.items.map((item) => ({
          productoId: item.productoId,
          nombre: item.nombre,
          precio: item.precio,
          cantidad: item.cantidad,
          subtotal: item.subtotal
        })),
        subtotal: resumen.subtotal,
        envio: resumen.envio,
        total: resumen.total,
        metodoPago,
        entrega,
        estado: 'pendiente'
      });

      await carritoDAO.vaciar(req.user.id);

      res.status(201).json({
        ok: true,
        data: PedidoModel.toDTO(pedidoCreado)
      });
    } catch (error) {
      next(error);
    }
  }

  async listar(req, res, next) {
    try {
      const docs = req.user.rol === 'admin'
        ? await pedidoDAO.listarTodos()
        : await pedidoDAO.listarPorUsuario(req.user.id);

      const pedidos = docs.map((d) => PedidoModel.toDTO(d));
      res.status(200).json({
        ok: true,
        data: pedidos,
        meta: { total: pedidos.length }
      });
    } catch (error) {
      next(error);
    }
  }

  async actualizarEstado(req, res, next) {
    try {
      const estado = PedidoModel.validarEstado(req.body?.estado);
      const existente = await pedidoDAO.obtenerPorId(req.params.id);
      if (!existente) {
        throw new AppError('Pedido no encontrado.', 404, 'ORDER_NOT_FOUND');
      }

      const actualizado = await pedidoDAO.actualizarEstado(req.params.id, estado);
      res.status(200).json({
        ok: true,
        data: PedidoModel.toDTO(actualizado)
      });
    } catch (error) {
      next(error);
    }
  }
}

module.exports = new PedidoController();
