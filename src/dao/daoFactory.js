const dbConnection = require('../config/database');
const ProductoDAO = require('./ProductoDAO');
const UsuarioDAO = require('./UsuarioDAO');
const CarritoDAO = require('./CarritoDAO');
const PedidoDAO = require('./PedidoDAO');

/**
 * Fábrica de DAOs: centraliza la creación de los objetos de acceso a datos
 * inyectando la conexión activa de base de datos (MongoDB o almacenamiento local).
 */
const daos = {
  productoDAO: new ProductoDAO(dbConnection),
  usuarioDAO: new UsuarioDAO(dbConnection),
  carritoDAO: new CarritoDAO(dbConnection),
  pedidoDAO: new PedidoDAO(dbConnection)
};

module.exports = daos;
