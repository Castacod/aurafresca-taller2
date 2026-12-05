const path = require('path');
require('dotenv').config({ path: path.resolve(process.cwd(), '.env') });

const env = {
  port: Number.parseInt(process.env.PORT, 10) || 3000,
  nodeEnv: process.env.NODE_ENV || 'development',
  jwtSecret: process.env.JWT_SECRET || 'aurafresca_dev_secret_change_in_prod',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '24h',
  dbDriver: (process.env.DB_DRIVER || 'auto').toLowerCase(),
  mongodbUri: (process.env.MONGODB_URI || '').trim(),
  mongodbDbName: (process.env.MONGODB_DB_NAME || 'aurafresca_db').trim(),
  googleClientId: (process.env.GOOGLE_CLIENT_ID || '').trim(),
  corsOrigin: process.env.CORS_ORIGIN || '*'
};

module.exports = env;
