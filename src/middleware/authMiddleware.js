const jwt = require('jsonwebtoken');
const env = require('../config/env');
const AppError = require('../utils/AppError');
const { usuarioDAO } = require('../dao/daoFactory');
const UsuarioModel = require('../models/UsuarioModel');

function signToken(usuario) {
  return jwt.sign(
    {
      sub: usuario.id,
      email: usuario.email,
      rol: usuario.rol
    },
    env.jwtSecret,
    { expiresIn: env.jwtExpiresIn }
  );
}

async function authenticate(req, _res, next) {
  try {
    const authHeader = req.headers.authorization || '';
    if (!authHeader.startsWith('Bearer ')) {
      throw new AppError('Token de autenticación requerido.', 401, 'AUTH_REQUIRED');
    }

    const token = authHeader.slice(7).trim();
    let payload;
    try {
      payload = jwt.verify(token, env.jwtSecret);
    } catch (_err) {
      throw new AppError('Sesión inválida o expirada. Inicia sesión nuevamente.', 401, 'INVALID_TOKEN');
    }

    const usuarioDoc = await usuarioDAO.obtenerPorId(payload.sub);
    if (!usuarioDoc || usuarioDoc.activo === false) {
      throw new AppError('Cuenta de usuario no encontrada o desactivada.', 401, 'USER_NOT_FOUND');
    }

    req.user = UsuarioModel.toDTO(usuarioDoc);
    next();
  } catch (error) {
    next(error);
  }
}

async function optionalAuth(req, _res, next) {
  const authHeader = req.headers.authorization || '';
  if (!authHeader.startsWith('Bearer ')) {
    req.user = null;
    return next();
  }
  return authenticate(req, _res, (err) => {
    if (err) {
      req.user = null;
      return next();
    }
    return next();
  });
}

function requireAdmin(req, _res, next) {
  if (!req.user) {
    return next(new AppError('Autenticación requerida.', 401, 'AUTH_REQUIRED'));
  }
  if (req.user.rol !== 'admin') {
    return next(
      new AppError('Acceso denegado: se requieren permisos de administrador.', 403, 'FORBIDDEN')
    );
  }
  return next();
}

module.exports = {
  signToken,
  authenticate,
  optionalAuth,
  requireAdmin
};
