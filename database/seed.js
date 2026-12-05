/**
 * Script independiente para inicializar colecciones e índices y poblar datos iniciales
 * tanto en MongoDB Atlas como en almacenamiento local JSON.
 * Uso: npm run seed
 */
const dbConnection = require('../src/config/database');
const { seedInitialData } = require('../src/utils/seedData');

async function runSeed() {
  try {
    await dbConnection.connect();
    await seedInitialData();
    const info = dbConnection.getInfo();
    console.log(`Semilla aplicada correctamente en ${info.driver} (${info.database}).`);
  } catch (error) {
    console.error('Error ejecutando la semilla:', error);
    process.exitCode = 1;
  } finally {
    await dbConnection.close();
  }
}

runSeed();
