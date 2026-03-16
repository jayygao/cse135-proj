const express = require('express');
const router = express.Router();
const { requireAuth, requireSection } = require('../middleware/auth');
const { pool } = require('../config/db');

router.get('/', requireAuth, requireSection('static'), async (req, res) => {
  try {
    const data = await pool.query(`
      SELECT id, session_id, user_agent, language, accepts_cookies,
             js_enabled, screen_width, screen_height, connection_type, created_at
      FROM static_data
      ORDER BY created_at DESC
      LIMIT 100
    `);
    const chartData = await pool.query(`
      SELECT connection_type, COUNT(*) as count
      FROM static_data
      WHERE connection_type IS NOT NULL
      GROUP BY connection_type ORDER BY count DESC
    `);
    res.render('static', {
      title: 'Static Data',
      active: 'static',
      rows: data.rows,
      chartData: JSON.stringify(chartData.rows)
    });
  } catch (err) {
    console.error(err);
    res.status(500).render('500', { title: '500 Error' });
  }
});

module.exports = router;