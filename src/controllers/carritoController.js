const CarritoModel = require('../models/CarritoModel');
const ProductoModel = require('../models/ProductoModel');
const { carritoDAO, productoDAO } = require('../dao/daoFactory');
const AppError = require('../utils/AppError');

/**
 * Controlador de Carrito de Compras (Capa C de MVC).
 * Coordina CarritoDAO, ProductoDAO y CarritoModel para persistir y calcular totales en JSON.
 */
class CarritoController {
  async _construirResumenUsuario(usuarioId) {
    const carritoDoc = await carritoDAO.obtenerPorUsuario(usuarioId);
    const itemsValidos = [];
    const itemsPersistir = [];

    for (const item of carritoDoc.items || []) {
      const prodDoc = await productoDAO.obtenerPorId(item.productoId);
      if (!prodDoc || prodDoc.activo === false) continue;
      const prodDTO = ProductoModel.toDTO(prodDoc);
      if (prodDTO.stock <= 0 || prodDTO.semiotica.caducidad.estado === 'vencido') continue;

      const cantidadAjustada = Math.min(item.cantidad, prodDTO.stock);
      itemsValidos.push({ producto: prodDTO, cantidad: cantidadAjustada });
      itemsPersistir.push({ productoId: prodDTO.id, cantidad: cantidadAjustada });
    }

    if (itemsPersistir.length !== (carritoDoc.items || []).length) {
      await carritoDAO.guardarItems(usuarioId, itemsPersistir);
    }

    return CarritoModel.calcularResumen(itemsValidos);
  }

  async obtener(req, res, next) {
    try {
      const resumen = await this._construirResumenUsuario(req.user.id);
      res.status(200).json({ ok: true, data: resumen });
    } catch (error) {
      next(error);
    }
  }

  async agregar(req, res, next) {
    try {
      const { productoId, cantidad } = CarritoModel.validarItemInput(req.body || {});
      const prodDoc = await productoDAO.obtenerPorId(productoId);
      if (!prodDoc || prodDoc.activo === false) {
        throw new AppError('El producto seleccionado no está disponible.', 404, 'PRODUCT_NOT_FOUND');
      }

      const prodDTO = ProductoModel.toDTO(prodDoc);
      if (prodDTO.semiotica.caducidad.estado === 'vencido') {
        throw new AppError(
          'Este producto perecedero está vencido y no puede agregarse al carrito.',
          400,
          'EXPIRED_PRODUCT'
        );
      }

      const carritoDoc = await carritoDAO.obtenerPorUsuario(req.user.id);
      const items = [...(carritoDoc.items || [])];
      const existente = items.find((i) => i.productoId === prodDTO.id);
      const nuevaCantidad = (existente ? existente.cantidad : 0) + cantidad;

      if (nuevaCantidad > prodDTO.stock) {
        throw new AppError(
          `Stock insuficiente. Solo quedan ${prodDTO.stock} unidades disponibles de ${prodDTO.nombre}.`,
          400,
          'INSUFFICIENT_STOCK'
        );
      }

      if (existente) {
        existente.cantidad = nuevaCantidad;
      } else {
        items.push({ productoId: prodDTO.id, cantidad });
      }

      await carritoDAO.guardarItems(req.user.id, items);
      const resumen = await this._construirResumenUsuario(req.user.id);
      res.status(200).json({ ok: true, data: resumen });
    } catch (error) {
      next(error);
    }
  }

  async actualizarCantidad(req, res, next) {
    try {
      const productoId = String(req.params.productoId || '').trim();
      const cantidad = Number.parseInt(req.body?.cantidad, 10);

      if (!Number.isInteger(cantidad) || cantidad < 0) {
        throw new AppError('La cantidad debe ser un número entero mayor o igual a 0.', 400, 'VALIDATION_ERROR');
      }

      const carritoDoc = await carritoDAO.obtenerPorUsuario(req.user.id);
      let items = [...(carritoDoc.items || [])];

      if (cantidad === 0) {
        items = items.filter((i) => i.productoId !== productoId);
      } else {
        const prodDoc = await productoDAO.obtenerPorId(productoId);
        if (!prodDoc) {
          throw new AppError('Producto no encontrado.', 404, 'PRODUCT_NOT_FOUND');
        }
        if (cantidad > prodDoc.stock) {
          throw new AppError(
            `Solo hay ${prodDoc.stock} unidades disponibles en inventario.`,
            400,
            'INSUFFICIENT_STOCK'
          );
        }
        const existente = items.find((i) => i.productoId === productoId);
        if (existente) {
          existente.cantidad = cantidad;
        } else {
          items.push({ productoId, cantidad });
        }
      }

      await carritoDAO.guardarItems(req.user.id, items);
      const resumen = await this._construirResumenUsuario(req.user.id);
      res.status(200).json({ ok: true, data: resumen });
    } catch (error) {
      next(error);
    }
  }

  async eliminarItem(req, res, next) {
    try {
      const productoId = String(req.params.productoId || '').trim();
      const carritoDoc = await carritoDAO.obtenerPorUsuario(req.user.id);
      const items = (carritoDoc.items || []).filter((i) => i.productoId !== productoId);
      await carritoDAO.guardarItems(req.user.id, items);
      const resumen = await this._construirResumenUsuario(req.user.id);
      res.status(200).json({ ok: true, data: resumen });
    } catch (error) {
      next(error);
    }
  }

  async vaciar(req, res, next) {
    try {
      await carritoDAO.vaciar(req.user.id);
      res.status(200).json({
        ok: true,
        data: CarritoModel.calcularResumen([])
      });
    } catch (error) {
      next(error);
    }
  }

  async sincronizar(req, res, next) {
    try {
      const itemsCliente = Array.isArray(req.body?.items) ? req.body.items : [];
      const carritoDoc = await carritoDAO.obtenerPorUsuario(req.user.id);
      const mapa = new Map((carritoDoc.items || []).map((i) => [i.productoId, i.cantidad]));

      for (const raw of itemsCliente) {
        const prodId = String(raw.productoId || '').trim();
        const cant = Number.parseInt(raw.cantidad, 10);
        if (!prodId || !Number.isInteger(cant) || cant < 1) continue;

        const prodDoc = await productoDAO.obtenerPorId(prodId);
        if (!prodDoc || prodDoc.stock <= 0) continue;
        const prodDTO = ProductoModel.toDTO(prodDoc);
        if (prodDTO.semiotica.caducidad.estado === 'vencido') continue;

        const acumulada = Math.min((mapa.get(prodId) || 0) + cant, prodDTO.stock);
        mapa.set(prodId, acumulada);
      }

      const merged = Array.from(mapa.entries()).map(([productoId, cantidad]) => ({
        productoId,
        cantidad
      }));

      await carritoDAO.guardarItems(req.user.id, merged);
      const resumen = await this._construirResumenUsuario(req.user.id);
      res.status(200).json({ ok: true, data: resumen });
    } catch (error) {
      next(error);
    }
  }
}

module.exports = new CarritoController();
