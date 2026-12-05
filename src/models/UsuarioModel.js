const crypto = require('crypto');
const AppError = require('../utils/AppError');

const ROLES_VALIDOS = ['cliente', 'admin'];

/**
 * Modelo de Dominio: Usuario (Capa M de MVC).
 * Encapsula validación de registro, cifrado de contraseñas con scrypt y proyección segura (sin exponer hashes).
 */
class UsuarioModel {
  static hashPassword(password) {
    const salt = crypto.randomBytes(16).toString('hex');
    const derivedKey = crypto.scryptSync(password, salt, 64).toString('hex');
    return `${salt}:${derivedKey}`;
  }

  static verifyPassword(password, storedHash) {
    if (!storedHash || !storedHash.includes(':')) return false;
    const [salt, keyHex] = storedHash.split(':');
    const derived = crypto.scryptSync(password, salt, 64);
    const keyBuffer = Buffer.from(keyHex, 'hex');
    if (derived.length !== keyBuffer.length) return false;
    return crypto.timingSafeEqual(derived, keyBuffer);
  }

  static validarRegistro(payload) {
    const errores = [];
    const nombre = String(payload.nombre || '').trim();
    const email = String(payload.email || '').trim().toLowerCase();
    const password = String(payload.password || '');
    const telefono = String(payload.telefono || '').trim();
    const direccion = String(payload.direccion || '').trim();

    if (nombre.length < 2 || nombre.length > 80) {
      errores.push('El nombre debe tener entre 2 y 80 caracteres.');
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      errores.push('Debes ingresar un correo electrónico válido.');
    }
    if (password.length < 6) {
      errores.push('La contraseña debe tener al menos 6 caracteres.');
    }

    if (errores.length > 0) {
      throw new AppError('Datos de registro inválidos.', 400, 'VALIDATION_ERROR', errores);
    }

    return {
      nombre,
      email,
      passwordHash: UsuarioModel.hashPassword(password),
      rol: 'cliente',
      authProvider: 'local',
      emailVerified: false,
      avatar: '',
      telefono: telefono || '300 000 0000',
      direccion: direccion || 'Bogotá, Colombia',
      activo: true
    };
  }

  static validarUsuarioGoogle(googlePayload) {
    const email = String(googlePayload?.email || '').trim().toLowerCase();
    const googleId = String(googlePayload?.sub || '').trim();
    const nombre = String(googlePayload?.name || email.split('@')[0] || 'Usuario Google').trim();
    const avatar = String(googlePayload?.picture || '').trim();
    const emailVerified = Boolean(googlePayload?.email_verified);

    if (!email || !googleId) {
      throw new AppError('El token de Google no contiene información válida de cuenta.', 401, 'INVALID_GOOGLE_TOKEN');
    }
    if (!emailVerified) {
      throw new AppError('Tu cuenta de Google debe tener el correo verificado.', 403, 'UNVERIFIED_GOOGLE_EMAIL');
    }

    return {
      nombre,
      email,
      googleId,
      passwordHash: null,
      rol: 'cliente',
      authProvider: 'google',
      emailVerified: true,
      avatar,
      telefono: '',
      direccion: '',
      activo: true
    };
  }

  static toDTO(doc) {
    if (!doc) return null;
    return {
      id: doc.id || (doc._id ? String(doc._id) : null),
      nombre: doc.nombre,
      email: doc.email,
      rol: ROLES_VALIDOS.includes(doc.rol) ? doc.rol : 'cliente',
      authProvider: doc.authProvider || (doc.googleId ? 'google' : 'local'),
      emailVerified: Boolean(doc.emailVerified),
      avatar: doc.avatar || '',
      telefono: doc.telefono || '',
      direccion: doc.direccion || '',
      createdAt: doc.createdAt || null
    };
  }
}

module.exports = UsuarioModel;
