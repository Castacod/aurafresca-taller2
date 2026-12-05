const env = require('./config/env');
const dbConnection = require('./config/database');
const { seedInitialData } = require('./utils/seedData');
const createApp = require('./app');

async function bootstrap() {
  try {
    await dbConnection.connect();
    await seedInitialData();

    const app = createApp();
    const info = dbConnection.getInfo();

    app.listen(env.port, () => {
      console.log(`AuraFresca servidor iniciado en http://localhost:${env.port}`);
      console.log(`Motor DAO activo: ${info.driver} (${info.database})`);
    });
  } catch (error) {
    console.error('Error crítico al iniciar el servidor:', error);
    process.exit(1);
  }
}

bootstrap();
