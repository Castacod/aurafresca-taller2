const path = require('path');
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const env = require('./config/env');
const apiRoutes = require('./routes');
const { notFoundHandler, errorHandler } = require('./middleware/errorMiddleware');

function createApp() {
  const app = express();

  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          scriptSrc: ["'self'"],
          styleSrc: ["'self'", 'https://fonts.googleapis.com'],
          fontSrc: ["'self'", 'https://fonts.gstatic.com'],
          imgSrc: ["'self'", 'data:', 'https:', 'http:'],
          connectSrc: ["'self'"]
        }
      }
    })
  );

  app.use(
    cors({
      origin: env.corsOrigin === '*' ? true : env.corsOrigin.split(',').map((o) => o.trim()),
      credentials: false
    })
  );

  // Comunicación de datos estrictamente en formato JSON (soporta imágenes comprimidas en base64)
  app.use(express.json({ limit: '5mb' }));

  // Rutas de la API REST (Backend desacoplado)
  app.use('/api', apiRoutes);

  // Capa de presentación estática desacoplada (/public)
  app.use(express.static(path.resolve(process.cwd(), 'public')));

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}

module.exports = createApp;
