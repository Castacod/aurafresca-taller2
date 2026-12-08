const { OAuth2Client } = require('google-auth-library');
const env = require('../config/env');
const UsuarioModel = require('../models/UsuarioModel');
const { usuarioDAO } = require('../dao/daoFactory');
const { signToken } = require('../middleware/authMiddleware');
const AppError = require('../utils/AppError');

/**
 * Controlador de Autenticación (Capa C de MVC).
 * Orquesta registro/login local y autenticación verificada con Google OAuth 2.0 (ID Token),
 * delegando validaciones a UsuarioModel y persistencia a UsuarioDAO.
 */
class AuthController {
  constructor() {
    this._customGoogleVerifier = null;
  }

  /**
   * Permite inyectar un verificador simulado exclusivamente durante pruebas automatizadas.
   */
  setGoogleVerifier(verifierFn) {
    this._customGoogleVerifier = verifierFn;
  }

  async _verifyGoogleIdToken(idToken) {
    if (this._customGoogleVerifier) {
      return this._customGoogleVerifier(idToken);
    }

    const clientId = (process.env.GOOGLE_CLIENT_ID || env.googleClientId || '').trim();
    if (!clientId) {
      throw new AppError(
        'El inicio de sesión con Google aún no está configurado en el servidor (falta GOOGLE_CLIENT_ID).',
        503,
        'GOOGLE_AUTH_NOT_CONFIGURED'
      );
    }

    const client = new OAuth2Client(clientId);
    try {
      const ticket = await client.verifyIdToken({
        idToken,
        audience: clientId
      });
      return ticket.getPayload();
    } catch (_err) {
      throw new AppError(
        'No se pudo verificar tu credencial de Google. Intenta nuevamente.',
        401,
        'INVALID_GOOGLE_TOKEN'
      );
    }
  }

  config(_req, res) {
    const clientId = (process.env.GOOGLE_CLIENT_ID || env.googleClientId || '').trim();
    res.status(200).json({
      ok: true,
      data: {
        googleEnabled: Boolean(clientId),
        googleClientId: clientId || null
      }
    });
  }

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
      if (!usuarioDoc) {
        throw new AppError('Correo o contraseña incorrectos.', 401, 'INVALID_CREDENTIALS');
      }
      if (!usuarioDoc.passwordHash) {
        throw new AppError(
          'Esta cuenta fue creada con Google. Usa el botón "Continuar con Google" para ingresar.',
          401,
          'GOOGLE_ONLY_ACCOUNT'
        );
      }
      if (!UsuarioModel.verifyPassword(password, usuarioDoc.passwordHash)) {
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

  async _verifyGoogleAccessToken(accessToken) {
    const clientId = (process.env.GOOGLE_CLIENT_ID || env.googleClientId || '').trim();
    if (!clientId) {
      throw new AppError(
        'El inicio de sesión con Google aún no está configurado en el servidor (falta GOOGLE_CLIENT_ID).',
        503,
        'GOOGLE_AUTH_NOT_CONFIGURED'
      );
    }

    try {
      const tokenInfoRes = await fetch(
        `https://www.googleapis.com/oauth2/v3/tokeninfo?access_token=${encodeURIComponent(accessToken)}`
      );
      if (!tokenInfoRes.ok) {
        throw new Error('Tokeninfo inválido');
      }
      const tokenInfo = await tokenInfoRes.json();
      if (tokenInfo.aud !== clientId) {
        throw new Error('Audience de Google no coincide');
      }

      const userInfoRes = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
        headers: { Authorization: `Bearer ${accessToken}` }
      });
      if (!userInfoRes.ok) {
        throw new Error('Userinfo inválido');
      }
      return await userInfoRes.json();
    } catch (_err) {
      throw new AppError(
        'No se pudo verificar tu sesión con Google. Intenta nuevamente.',
        401,
        'INVALID_GOOGLE_TOKEN'
      );
    }
  }

  async googleAuth(req, res, next) {
    try {
      const credential = String(req.body?.credential || '').trim();
      const accessToken = String(req.body?.accessToken || '').trim();

      if (!credential && !accessToken) {
        throw new AppError('Falta el token de verificación de Google.', 400, 'VALIDATION_ERROR');
      }

      const googlePayload = credential
        ? await this._verifyGoogleIdToken(credential)
        : await this._verifyGoogleAccessToken(accessToken);
      const datosGoogle = UsuarioModel.validarUsuarioGoogle(googlePayload);

      let usuarioDoc = await usuarioDAO.obtenerPorEmail(datosGoogle.email);
      let esNuevoUsuario = false;

      if (!usuarioDoc) {
        usuarioDoc = await usuarioDAO.crear(datosGoogle);
        esNuevoUsuario = true;
      } else {
        // Vincula Google a la cuenta existente preservando su rol (cliente o admin) y pedidos
        usuarioDoc = await usuarioDAO.actualizar(usuarioDoc.id, {
          googleId: datosGoogle.googleId,
          emailVerified: true,
          avatar: datosGoogle.avatar || usuarioDoc.avatar || '',
          authProvider: usuarioDoc.passwordHash ? 'hybrid' : 'google'
        });
      }

      const usuarioDTO = UsuarioModel.toDTO(usuarioDoc);
      const token = signToken(usuarioDTO);

      res.status(esNuevoUsuario ? 201 : 200).json({
        ok: true,
        data: {
          usuario: usuarioDTO,
          token,
          esNuevoUsuario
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
