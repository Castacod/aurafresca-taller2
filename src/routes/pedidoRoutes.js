const express = require('express');
const pedidoController = require('../controllers/pedidoController');
const { authenticate, requireAdmin } = require('../middleware/authMiddleware');

const router = express.Router();

router.use(authenticate);
router.get('/', (req, res, next) => pedidoController.listar(req, res, next));
router.post('/', (req, res, next) => pedidoController.crear(req, res, next));
router.patch('/:id/estado', requireAdmin, (req, res, next) => pedidoController.actualizarEstado(req, res, next));

module.exports = router;
