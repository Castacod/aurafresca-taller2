const UsuarioModel = require('../models/UsuarioModel');
const { usuarioDAO } = require('../dao/daoFactory');
const { signToken } = require('../middleware/authMiddleware');
const AppError = require('../utils/AppError');

/**
 * Controlador de Autenticación (Capa C de MVC).
 * Orquesta registro, login y perfil, delegando validaciones a UsuarioModel y persistencia a UsuarioDAO.
 */
class AuthController {
  async register(req, res, next) {
    try {
      const datosValidados = UsuarioModel.validarRegistro(req.body || {});
      const existente = await usuarioDAO.obtenerPorEmail(datosValidados.email);
      if (existente) {
        throw new AppError('Este correo electrónico ya está registrado.', 409, 'EMAIL_EXISTS');
      }

      const creado = await usuarioDAO.crear(datosValidados);
      const usuarioDTO = UsuarioModel.toDTO(creado);
      const token = signToken(usuarioDTO);

      res.status(201).json({
        ok: true,
        data: {
          usuario: usuarioDTO,
          token
        }
      });
    } catch (error) {
      next(error);
    }
  }

  async login(req, res, next) {
    try {
      const email = String(req.body?.email || '').trim().toLowerCase();
      const password = String(req.body?.password || '');

      if (!email || !password) {
        throw new AppError('Debes ingresar correo y contraseña.', 400, 'VALIDATION_ERROR');
      }

      const usuarioDoc = await usuarioDAO.obtenerPorEmail(email);
      if (!usuarioDoc || !UsuarioModel.verifyPassword(password, usuarioDoc.passwordHash)) {
        throw new AppError('Correo o contraseña incorrectos.', 401, 'INVALID_CREDENTIALS');
      }

      const usuarioDTO = UsuarioModel.toDTO(usuarioDoc);
      const token = signToken(usuarioDTO);

      res.status(200).json({
        ok: true,
        data: {
          usuario: usuarioDTO,
          token
        }
      });
    } catch (error) {
      next(error);
    }
  }

  async me(req, res) {
    res.status(200).json({
      ok: true,
      data: {
        usuario: req.user
      }
    });
  }
}

module.exports = new AuthController();
