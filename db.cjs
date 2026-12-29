// Every route imports this connection pool. SQL is executed ONLY on the server.
const mysql = require('mysql2/promise');
const db = mysql.createPool({
  host: process.env.DB_HOST || '127.0.0.1',
  port: Number(process.env.DB_PORT || 3306),
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: 'medguide_db',
  dateStrings: true,
  waitForConnections: true,
  connectionLimit: 10
});
module.exports = db;
