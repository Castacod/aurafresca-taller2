const ProductoModel = require('../models/ProductoModel');
const { productoDAO } = require('../dao/daoFactory');
const AppError = require('../utils/AppError');

/**
 * Controlador de Productos e Inventario (Capa C de MVC).
 * Atiende catálogo público, detalle, filtros avanzados y CRUD administrativo.
 * Todas las lecturas/escrituras de BD pasan estrictamente por ProductoDAO.
 */
class ProductoController {
  async listar(req, res, next) {
    try {
      const {
        categoria,
        q,
        precioMin,
        precioMax,
        estadoCaducidad,
        cadenaFrio,
        soloDisponibles,
        incluirInactivos,
        ordenar
      } = req.query;

      const esAdmin = req.user?.rol === 'admin';
      const soloActivos = !(esAdmin && incluirInactivos === 'true');

      const docs = await productoDAO.listar({
        soloActivos,
        categoria: categoria && categoria !== 'todas' ? categoria : undefined
      });

      let productos = docs.map((d) => ProductoModel.toDTO(d));

      if (q && String(q).trim()) {
        const termino = String(q).trim().toLowerCase();
        productos = productos.filter(
          (p) =>
            p.nombre.toLowerCase().includes(termino) ||
            p.descripcion.toLowerCase().includes(termino) ||
            p.categoria.toLowerCase().includes(termino) ||
            p.sku.toLowerCase().includes(termino) ||
            p.origen.toLowerCase().includes(termino)
        );
      }

      if (precioMin !== undefined && precioMin !== '') {
        const min = Number(precioMin);
        if (Number.isFinite(min)) productos = productos.filter((p) => p.precio >= min);
      }

      if (precioMax !== undefined && precioMax !== '') {
        const max = Number(precioMax);
        if (Number.isFinite(max)) productos = productos.filter((p) => p.precio <= max);
      }

      if (estadoCaducidad && estadoCaducidad !== 'todos') {
        productos = productos.filter((p) => p.semiotica.caducidad.estado === estadoCaducidad);
      }

      if (cadenaFrio && cadenaFrio !== 'todas') {
        productos = productos.filter((p) => p.cadena_frio === cadenaFrio);
      }

      if (soloDisponibles === 'true') {
        productos = productos.filter(
          (p) => p.stock > 0 && p.semiotica.caducidad.estado !== 'vencido'
        );
      }

      switch (ordenar) {
        case 'precio_asc':
          productos.sort((a, b) => a.precio - b.precio);
          break;
        case 'precio_desc':
          productos.sort((a, b) => b.precio - a.precio);
          break;
        case 'caducidad_asc':
          productos.sort(
            (a, b) => a.semiotica.caducidad.diasRestantes - b.semiotica.caducidad.diasRestantes
          );
          break;
        case 'nombre_asc':
          productos.sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
          break;
        case 'stock_asc':
          productos.sort((a, b) => a.stock - b.stock);
          break;
        default:
          productos.sort((a, b) => Number(b.destacado) - Number(a.destacado));
      }

      res.status(200).json({
        ok: true,
        data: productos,
        meta: {
          total: productos.length,
          categorias: ProductoModel.CATEGORIAS
        }
      });
    } catch (error) {
      next(error);
    }
  }

  async obtenerPorId(req, res, next) {
    try {
      const doc = await productoDAO.obtenerPorId(req.params.id);
      if (!doc) {
        throw new AppError('Producto no encontrado.', 404, 'PRODUCT_NOT_FOUND');
      }
      res.status(200).json({
        ok: true,
        data: ProductoModel.toDTO(doc)
      });
    } catch (error) {
      next(error);
    }
  }

  async crear(req, res, next) {
    try {
      const datos = ProductoModel.validarParaGuardar(req.body || {}, false);
      const skuDuplicado = await productoDAO.obtenerPorSku(datos.sku);
      if (skuDuplicado) {
        throw new AppError(`Ya existe un producto con el SKU ${datos.sku}.`, 409, 'SKU_EXISTS');
      }

      const creado = await productoDAO.crear(datos);
      res.status(201).json({
        ok: true,
        data: ProductoModel.toDTO(creado)
      });
    } catch (error) {
      next(error);
    }
  }

  async actualizar(req, res, next) {
    try {
      const existente = await productoDAO.obtenerPorId(req.params.id);
      if (!existente) {
        throw new AppError('Producto no encontrado.', 404, 'PRODUCT_NOT_FOUND');
      }

      const datos = ProductoModel.validarParaGuardar(req.body || {}, true);
      if (datos.sku && datos.sku !== existente.sku) {
        const skuDuplicado = await productoDAO.obtenerPorSku(datos.sku);
        if (skuDuplicado && skuDuplicado.id !== existente.id) {
          throw new AppError(`El SKU ${datos.sku} ya pertenece a otro producto.`, 409, 'SKU_EXISTS');
        }
      }

      const actualizado = await productoDAO.actualizar(req.params.id, datos);
      res.status(200).json({
        ok: true,
        data: ProductoModel.toDTO(actualizado)
      });
    } catch (error) {
      next(error);
    }
  }

  async ajustarStock(req, res, next) {
    try {
      const existente = await productoDAO.obtenerPorId(req.params.id);
      if (!existente) {
        throw new AppError('Producto no encontrado.', 404, 'PRODUCT_NOT_FOUND');
      }

      let nuevoStock;
      if (req.body.delta !== undefined) {
        const delta = Number.parseInt(req.body.delta, 10);
        if (!Number.isInteger(delta)) {
          throw new AppError('El ajuste delta debe ser un entero.', 400, 'VALIDATION_ERROR');
        }
        nuevoStock = Math.max(0, Number(existente.stock) + delta);
      } else if (req.body.stock !== undefined) {
        const stock = Number.parseInt(req.body.stock, 10);
        if (!Number.isInteger(stock) || stock < 0) {
          throw new AppError('El stock debe ser un entero mayor o igual a 0.', 400, 'VALIDATION_ERROR');
        }
        nuevoStock = stock;
      } else {
        throw new AppError('Debes enviar "stock" o "delta" en el cuerpo JSON.', 400, 'VALIDATION_ERROR');
      }

      const actualizado = await productoDAO.actualizarStock(req.params.id, nuevoStock);
      res.status(200).json({
        ok: true,
        data: ProductoModel.toDTO(actualizado)
      });
    } catch (error) {
      next(error);
    }
  }

  async eliminar(req, res, next) {
    try {
      const eliminado = await productoDAO.eliminar(req.params.id);
      if (!eliminado) {
        throw new AppError('Producto no encontrado.', 404, 'PRODUCT_NOT_FOUND');
      }
      res.status(200).json({
        ok: true,
        data: { id: req.params.id, eliminado: true }
      });
    } catch (error) {
      next(error);
    }
  }
}

module.exports = new ProductoController();
