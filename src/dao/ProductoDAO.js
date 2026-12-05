/**
 * Data Access Object (DAO): Productos.
 * Aísla por completo el acceso a la colección 'productos' de los controladores y modelos.
 */
class ProductoDAO {
  constructor(dbConnection) {
    this.db = dbConnection;
  }

  _col() {
    return this.db.collection('productos');
  }

  async listar(filtros = {}) {
    const query = {};
    if (filtros.soloActivos) {
      query.activo = true;
    }
    if (filtros.categoria && filtros.categoria !== 'todas') {
      query.categoria = filtros.categoria;
    }
    return this._col().find(query, { sort: { fecha_caducidad: 1 } });
  }

  async obtenerPorId(id) {
    return this._col().findById(id);
  }

  async obtenerPorSku(sku) {
    return this._col().findOne({ sku: String(sku).toUpperCase() });
  }

  async crear(datosProducto) {
    return this._col().insertOne(datosProducto);
  }

  async actualizar(id, camposActualizados) {
    return this._col().updateById(id, camposActualizados);
  }

  async actualizarStock(id, nuevoStock) {
    return this._col().updateById(id, { stock: nuevoStock });
  }

  async eliminar(id) {
    return this._col().deleteById(id);
  }

  async contar() {
    return this._col().countDocuments();
  }
}

module.exports = ProductoDAO;
