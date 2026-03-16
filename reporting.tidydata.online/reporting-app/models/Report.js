const { pool } = require('../config/db');

const Report = {
  async getAll() {
    const r = await pool.query(`
      SELECT r.*, u.username as created_by_name
      FROM saved_reports r
      LEFT JOIN reporting_users u ON u.id = r.created_by
      ORDER BY r.created_at DESC
    `);
    return r.rows;
  },

  async getById(id) {
    const r = await pool.query('SELECT * FROM saved_reports WHERE id = $1', [id]);
    return r.rows[0] || null;
  },

  async create(title, description, section, queryConfig, userId) {
    const r = await pool.query(
      'INSERT INTO saved_reports (title, description, section, query_config, created_by) VALUES ($1,$2,$3,$4,$5) RETURNING *',
      [title, description, section, JSON.stringify(queryConfig), userId]
    );
    return r.rows[0];
  },

  async delete(id) {
    await pool.query('DELETE FROM saved_reports WHERE id = $1', [id]);
  }
};

module.exports = Report;