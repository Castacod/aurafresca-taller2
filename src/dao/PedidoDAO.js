/**
 * Data Access Object (DAO): Pedidos.
 * Gestiona todas las consultas y mutaciones sobre la colección 'pedidos'.
 */
class PedidoDAO {
  constructor(dbConnection) {
    this.db = dbConnection;
  }

  _col() {
    return this.db.collection('pedidos');
  }

  async crear(datosPedido) {
    return this._col().insertOne(datosPedido);
  }

  async listarTodos() {
    return this._col().find({}, { sort: { createdAt: -1 } });
  }

  async listarPorUsuario(usuarioId) {
    return this._col().find({ usuarioId: String(usuarioId) }, { sort: { createdAt: -1 } });
  }

  async obtenerPorId(id) {
    return this._col().findById(id);
  }

  async actualizarEstado(id, nuevoEstado) {
    return this._col().updateById(id, { estado: nuevoEstado });
  }

  async contar() {
    return this._col().countDocuments();
  }
}

module.exports = PedidoDAO;
