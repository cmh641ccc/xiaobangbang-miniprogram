const path = require('path');
const dotenv = require('dotenv');

dotenv.config({ path: path.join(__dirname, '..', '.env') });

const num = (v, d) => (v === undefined || v === '' ? d : Number(v));

const config = {
  port: num(process.env.PORT, 3000),

  db: {
    driver: (process.env.DB_DRIVER || 'mysql').toLowerCase(),
    host: process.env.DB_HOST || '127.0.0.1',
    port: num(process.env.DB_PORT, 3306),
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'campus_helper',
    sqliteFile: path.resolve(
      __dirname,
      '..',
      process.env.SQLITE_FILE || './data/campus_helper.db'
    ),
  },

  jwt: {
    secret: process.env.JWT_SECRET || 'campus-helper-secret-2027',
    expiresIn: process.env.JWT_EXPIRES_IN || '7d',
  },

  wx: {
    appid: process.env.WX_APPID || '',
    secret: process.env.WX_SECRET || '',
  },

  allowDevLogin: String(process.env.ALLOW_DEV_LOGIN || 'true') === 'true',
  registerBonus: num(process.env.REGISTER_BONUS, 100),
};

module.exports = config;
