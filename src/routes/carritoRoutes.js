const express = require('express');
const carritoController = require('../controllers/carritoController');
const { authenticate } = require('../middleware/authMiddleware');

const router = express.Router();

router.use(authenticate);
router.get('/', (req, res, next) => carritoController.obtener(req, res, next));
router.post('/', (req, res, next) => carritoController.agregar(req, res, next));
router.post('/sincronizar', (req, res, next) => carritoController.sincronizar(req, res, next));
router.put('/:productoId', (req, res, next) => carritoController.actualizarCantidad(req, res, next));
router.delete('/:productoId', (req, res, next) => carritoController.eliminarItem(req, res, next));
router.delete('/', (req, res, next) => carritoController.vaciar(req, res, next));

module.exports = router;
