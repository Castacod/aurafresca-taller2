const express = require('express');
const dbConnection = require('../config/database');
const authRoutes = require('./authRoutes');
const productoRoutes = require('./productoRoutes');
const inventarioRoutes = require('./inventarioRoutes');
const carritoRoutes = require('./carritoRoutes');
const pedidoRoutes = require('./pedidoRoutes');
const dashboardRoutes = require('./dashboardRoutes');

const router = express.Router();

router.get('/health', (_req, res) => {
  res.status(200).json({
    ok: true,
    data: {
      servicio: 'AuraFresca API REST (MVC + DAO)',
      estado: 'operativo',
      timestamp: new Date().toISOString(),
      persistencia: dbConnection.getInfo()
    }
  });
});

router.use('/auth', authRoutes);
router.use('/productos', productoRoutes);
router.use('/inventario', inventarioRoutes);
router.use('/carrito', carritoRoutes);
router.use('/pedidos', pedidoRoutes);
router.use('/dashboard', dashboardRoutes);

module.exports = router;
