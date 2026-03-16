require('dotenv').config();
const { pool } = require('./config/db');
const bcrypt = require('bcryptjs');

async function setup() {
  console.log('Setting up reporting tables...');

  await pool.query(`
    CREATE TABLE IF NOT EXISTS reporting_users (
      id SERIAL PRIMARY KEY,
      username VARCHAR(100) UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      role VARCHAR(20) NOT NULL CHECK (role IN ('super_admin', 'analyst', 'viewer')),
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS user_sections (
      id SERIAL PRIMARY KEY,
      user_id INTEGER REFERENCES reporting_users(id) ON DELETE CASCADE,
      section VARCHAR(50) NOT NULL,
      UNIQUE(user_id, section)
    );
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS saved_reports (
      id SERIAL PRIMARY KEY,
      title VARCHAR(200) NOT NULL,
      description TEXT,
      section VARCHAR(50) NOT NULL,
      query_config JSONB NOT NULL,
      created_by INTEGER REFERENCES reporting_users(id),
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );
  `);

  // Seed super admin
  const hash = await bcrypt.hash('admin1234', 10);
  await pool.query(`
    INSERT INTO reporting_users (username, password_hash, role)
    VALUES ('admin', $1, 'super_admin')
    ON CONFLICT (username) DO NOTHING;
  `, [hash]);

  // Seed sample analyst with all sections
  const hash2 = await bcrypt.hash('analyst123', 10);
  const r2 = await pool.query(`
    INSERT INTO reporting_users (username, password_hash, role)
    VALUES ('analyst', $1, 'analyst')
    ON CONFLICT (username) DO NOTHING RETURNING id;
  `, [hash2]);
  if (r2.rows.length > 0) {
    const uid = r2.rows[0].id;
    for (const s of ['performance', 'behavioral', 'static']) {
      await pool.query(`INSERT INTO user_sections (user_id, section) VALUES ($1, $2) ON CONFLICT DO NOTHING`, [uid, s]);
    }
  }

  // Seed viewer
  const hash3 = await bcrypt.hash('viewer123', 10);
  await pool.query(`
    INSERT INTO reporting_users (username, password_hash, role)
    VALUES ('viewer', $1, 'viewer')
    ON CONFLICT (username) DO NOTHING;
  `, [hash3]);

  console.log('Done! Default users:');
  console.log('  admin    / admin1234  (super_admin)');
  console.log('  analyst  / analyst123 (analyst - all sections)');
  console.log('  viewer   / viewer123  (viewer)');

  await pool.end();
}

setup().catch(err => { console.error(err); process.exit(1); });