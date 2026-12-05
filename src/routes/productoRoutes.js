const express = require('express');
const productoController = require('../controllers/productoController');
const { authenticate, optionalAuth, requireAdmin } = require('../middleware/authMiddleware');

const router = express.Router();

router.get('/', optionalAuth, (req, res, next) => productoController.listar(req, res, next));
router.get('/:id', optionalAuth, (req, res, next) => productoController.obtenerPorId(req, res, next));
router.post('/', authenticate, requireAdmin, (req, res, next) => productoController.crear(req, res, next));
router.put('/:id', authenticate, requireAdmin, (req, res, next) => productoController.actualizar(req, res, next));
router.delete('/:id', authenticate, requireAdmin, (req, res, next) => productoController.eliminar(req, res, next));

module.exports = router;
