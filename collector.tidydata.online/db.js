const { Pool } = require('pg');

const db = new Pool({
  host: 'localhost',
  user: 'analyticsuser',
  password: 'jayjesse123',
  database: 'analytics',
  port: 5432
});

module.exports = db;