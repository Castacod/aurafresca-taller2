/**
 * Data Access Object (DAO): Usuarios.
 * Encapsula toda operación de persistencia sobre la colección 'usuarios'.
 */
class UsuarioDAO {
  constructor(dbConnection) {
    this.db = dbConnection;
  }

  _col() {
    return this.db.collection('usuarios');
  }

  async obtenerPorEmail(email) {
    return this._col().findOne({ email: String(email).trim().toLowerCase() });
  }

  async obtenerPorId(id) {
    return this._col().findById(id);
  }

  async crear(datosUsuario) {
    return this._col().insertOne(datosUsuario);
  }

  async actualizar(id, camposActualizados) {
    return this._col().updateById(id, camposActualizados);
  }

  async listar() {
    return this._col().find({}, { sort: { createdAt: -1 } });
  }

  async contar() {
    return this._col().countDocuments();
  }
}

module.exports = UsuarioDAO;
