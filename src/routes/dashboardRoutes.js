const express = require('express');
const dashboardController = require('../controllers/dashboardController');
const { authenticate, requireAdmin } = require('../middleware/authMiddleware');

const router = express.Router();

router.get('/resumen', authenticate, requireAdmin, (req, res, next) =>
  dashboardController.obtenerResumen(req, res, next)
);

module.exports = router;
