const { pool } = require('../config/db');
const bcrypt = require('bcryptjs');

const User = {
  async findByUsername(username) {
    const r = await pool.query('SELECT * FROM reporting_users WHERE username = $1', [username]);
    return r.rows[0] || null;
  },

  async findById(id) {
    const r = await pool.query('SELECT * FROM reporting_users WHERE id = $1', [id]);
    return r.rows[0] || null;
  },

  async getSections(userId) {
    const r = await pool.query('SELECT section FROM user_sections WHERE user_id = $1', [userId]);
    return r.rows.map(row => row.section);
  },

  async getAll() {
    const r = await pool.query(`
      SELECT u.id, u.username, u.role, u.created_at,
             COALESCE(array_agg(s.section) FILTER (WHERE s.section IS NOT NULL), '{}') AS sections
      FROM reporting_users u
      LEFT JOIN user_sections s ON s.user_id = u.id
      GROUP BY u.id ORDER BY u.created_at ASC
    `);
    return r.rows;
  },

  async create(username, password, role) {
    const hash = await bcrypt.hash(password, 10);
    const r = await pool.query(
      'INSERT INTO reporting_users (username, password_hash, role) VALUES ($1, $2, $3) RETURNING *',
      [username, hash, role]
    );
    return r.rows[0];
  },

  async updateSections(userId, sections) {
    await pool.query('DELETE FROM user_sections WHERE user_id = $1', [userId]);
    for (const s of sections) {
      await pool.query('INSERT INTO user_sections (user_id, section) VALUES ($1, $2)', [userId, s]);
    }
  },

  async updateRole(userId, role) {
    await pool.query('UPDATE reporting_users SET role = $1 WHERE id = $2', [role, userId]);
  },

  async updatePassword(userId, password) {
    const hash = await bcrypt.hash(password, 10);
    await pool.query('UPDATE reporting_users SET password_hash = $1 WHERE id = $2', [hash, userId]);
  },

  async delete(userId) {
    await pool.query('DELETE FROM reporting_users WHERE id = $1', [userId]);
  },

  async validatePassword(plain, hash) {
    return bcrypt.compare(plain, hash);
  }
};

module.exports = User;