const ProductoModel = require('../models/ProductoModel');
const PedidoModel = require('../models/PedidoModel');
const { productoDAO, pedidoDAO, usuarioDAO } = require('../dao/daoFactory');
const dbConnection = require('../config/database');

/**
 * Controlador del Dashboard Organizacional (Capa C de MVC).
 * Consolida métricas de inventario perecedero, alertas automáticas de stock mínimo y caducidad, y ventas.
 */
class DashboardController {
  async obtenerResumen(_req, res, next) {
    try {
      const [productosDocs, pedidosDocs, totalUsuarios] = await Promise.all([
        productoDAO.listar({ soloActivos: false }),
        pedidoDAO.listarTodos(),
        usuarioDAO.contar()
      ]);

      const productos = productosDocs.map((d) => ProductoModel.toDTO(d));
      const pedidos = pedidosDocs.map((d) => PedidoModel.toDTO(d));

      const activos = productos.filter((p) => p.activo);
      const valorInventario = activos.reduce((acc, p) => acc + p.precio * p.stock, 0);
      const unidadesTotales = activos.reduce((acc, p) => acc + p.stock, 0);

      const alertasStock = activos
        .filter((p) => p.semiotica.inventario.alertaActiva)
        .sort((a, b) => a.stock - b.stock);

      const alertasCaducidad = activos
        .filter((p) => ['vencido', 'critico', 'proximo'].includes(p.semiotica.caducidad.estado))
        .sort(
          (a, b) => a.semiotica.caducidad.diasRestantes - b.semiotica.caducidad.diasRestantes
        );

      const porCategoriaMap = {};
      for (const cat of ProductoModel.CATEGORIAS) {
        porCategoriaMap[cat] = { categoria: cat, productos: 0, unidades: 0, valor: 0 };
      }
      for (const p of activos) {
        if (!porCategoriaMap[p.categoria]) {
          porCategoriaMap[p.categoria] = { categoria: p.categoria, productos: 0, unidades: 0, valor: 0 };
        }
        porCategoriaMap[p.categoria].productos += 1;
        porCategoriaMap[p.categoria].unidades += p.stock;
        porCategoriaMap[p.categoria].valor += p.precio * p.stock;
      }

      const distribucionCaducidad = {
        optimo: activos.filter((p) => p.semiotica.caducidad.estado === 'optimo').length,
        proximo: activos.filter((p) => p.semiotica.caducidad.estado === 'proximo').length,
        critico: activos.filter((p) => p.semiotica.caducidad.estado === 'critico').length,
        vencido: activos.filter((p) => p.semiotica.caducidad.estado === 'vencido').length
      };

      const ingresosTotales = pedidos
        .filter((p) => p.estado !== 'cancelado')
        .reduce((acc, p) => acc + p.total, 0);

      res.status(200).json({
        ok: true,
        data: {
          kpis: {
            productosActivos: activos.length,
            productosTotales: productos.length,
            unidadesTotales,
            valorInventario: Math.round(valorInventario),
            alertasStockCount: alertasStock.length,
            alertasCaducidadCount: alertasCaducidad.length,
            pedidosTotales: pedidos.length,
            pedidosPendientes: pedidos.filter((p) => ['pendiente', 'preparando'].includes(p.estado)).length,
            ingresosTotales: Math.round(ingresosTotales),
            usuariosRegistrados: totalUsuarios
          },
          alertas: {
            stock: alertasStock,
            caducidad: alertasCaducidad
          },
          graficos: {
            porCategoria: Object.values(porCategoriaMap),
            distribucionCaducidad
          },
          sistema: dbConnection.getInfo()
        }
      });
    } catch (error) {
      next(error);
    }
  }
}

module.exports = new DashboardController();
