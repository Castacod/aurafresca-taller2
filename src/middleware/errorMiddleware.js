const AppError = require('../utils/AppError');

function notFoundHandler(req, res) {
  if (req.originalUrl.startsWith('/api/')) {
    return res.status(404).json({
      ok: false,
      error: {
        code: 'ENDPOINT_NOT_FOUND',
        message: `La ruta ${req.method} ${req.originalUrl} no existe en la API.`
      }
    });
  }
  return res.status(404).sendFile('index.html', { root: 'public' });
}

function errorHandler(err, _req, res, _next) {
  if (err instanceof AppError) {
    return res.status(err.statusCode).json({
      ok: false,
      error: {
        code: err.code,
        message: err.message,
        details: err.details || undefined
      }
    });
  }

  // Error de clave duplicada en MongoDB
  if (err && err.code === 11000) {
    return res.status(409).json({
      ok: false,
      error: {
        code: 'DUPLICATE_KEY',
        message: 'Ya existe un registro con ese identificador único (correo o SKU).'
      }
    });
  }

  if (err && err.type === 'entity.parse.failed') {
    return res.status(400).json({
      ok: false,
      error: {
        code: 'INVALID_JSON',
        message: 'El cuerpo de la petición no contiene un JSON válido.'
      }
    });
  }

  console.error('[Error no controlado]:', err);
  return res.status(500).json({
    ok: false,
    error: {
      code: 'INTERNAL_SERVER_ERROR',
      message: 'Ocurrió un error interno en el servidor.'
    }
  });
}

module.exports = {
  notFoundHandler,
  errorHandler
};
