/**
 * Data Access Object (DAO): Carritos de Compra.
 * Persiste los ítems del carrito por usuario autenticado en la colección 'carritos'.
 */
class CarritoDAO {
  constructor(dbConnection) {
    this.db = dbConnection;
  }

  _col() {
    return this.db.collection('carritos');
  }

  async obtenerPorUsuario(usuarioId) {
    const carrito = await this._col().findOne({ usuarioId: String(usuarioId) });
    return carrito || { usuarioId: String(usuarioId), items: [] };
  }

  async guardarItems(usuarioId, items) {
    return this._col().upsertOne(
      { usuarioId: String(usuarioId) },
      { usuarioId: String(usuarioId), items }
    );
  }

  async vaciar(usuarioId) {
    return this.guardarItems(usuarioId, []);
  }
}

module.exports = CarritoDAO;
