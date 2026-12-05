const express = require('express');
const productoController = require('../controllers/productoController');
const { authenticate, requireAdmin } = require('../middleware/authMiddleware');

const router = express.Router();

// Rutas específicas de gestión rápida de inventario (PUT /api/inventario/:id según la guía)
router.put('/:id', authenticate, requireAdmin, (req, res, next) => productoController.actualizar(req, res, next));
router.patch('/:id/stock', authenticate, requireAdmin, (req, res, next) => productoController.ajustarStock(req, res, next));

module.exports = router;
