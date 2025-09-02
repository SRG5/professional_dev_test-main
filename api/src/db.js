/**
 * Simple MySQL (TiDB) connection pool using mysql2.
 * This module exposes a promise-based pool to be reused across the app.
 * TiDB speaks the MySQL protocol, so mysql2 works out-of-the-box.
 */

const mysql = require('mysql2');

// Read connection details from env (docker-compose passes them in)
const {
  DB_HOST = 'tidb',
  DB_PORT = '4000',
  DB_USER = 'root',
  DB_PASSWORD = '',
  DB_NAME = 'appdb',
} = process.env;

// Create a standard connection pool (with promise API)
const pool = mysql
  .createPool({
    host: DB_HOST,
    port: Number(DB_PORT),
    user: DB_USER,
    password: DB_PASSWORD,
    database: DB_NAME,
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0,
  })
  .promise();

/**
 * Tiny helper to check DB liveness.
 * Running `SELECT 1` is a common/cheap health check.
 */
async function ping() {
  await pool.query('SELECT 1');
}

module.exports = {
  pool,
  ping,
};