/**
 * Script de migración puntual para actualizar las imágenes de los 12 productos
 * ya existentes en MongoDB Atlas (o almacenamiento local) de .svg a fotografías reales .jpg.
 */
const dbConnection = require('../src/config/database');
const { productoDAO } = require('../src/dao/daoFactory');

const MAPA_IMAGENES = {
  'AF-FRU-001': '/assets/products/aguacate-hass.jpg',
  'AF-FRU-002': '/assets/products/arandanos-azules.jpg',
  'AF-FRU-003': '/assets/products/hojas-verdes.jpg',
  'AF-LAC-004': '/assets/products/yogur-griego.jpg',
  'AF-LAC-005': '/assets/products/queso-burrata.jpg',
  'AF-LAC-006': '/assets/products/huevos-felices.jpg',
  'AF-PAN-007': '/assets/products/pan-masa-madre.jpg',
  'AF-CAR-008': '/assets/products/filete-salmon.jpg',
  'AF-CAR-009': '/assets/products/pechuga-pollo.jpg',
  'AF-BEB-010': '/assets/products/jugo-verde.jpg',
  'AF-BEB-011': '/assets/products/kombucha-maracuya.jpg',
  'AF-DEL-012': '/assets/products/hummus-artesanal.jpg'
};

async function runMigration() {
  try {
    await dbConnection.connect();
    let updated = 0;
    for (const [sku, imagen] of Object.entries(MAPA_IMAGENES)) {
      const prod = await productoDAO.obtenerPorSku(sku);
      if (prod && prod.imagen !== imagen) {
        await productoDAO.actualizar(prod.id, { imagen });
        updated += 1;
      }
    }
    const info = dbConnection.getInfo();
    console.log(`Migración de imágenes completada en ${info.driver} (${info.database}): ${updated} productos actualizados.`);
  } catch (error) {
    console.error('Error en migración de imágenes:', error);
    process.exitCode = 1;
  } finally {
    await dbConnection.close();
  }
}

runMigration();
