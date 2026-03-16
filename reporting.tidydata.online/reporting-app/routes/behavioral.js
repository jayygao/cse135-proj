const express = require('express');
const router = express.Router();
const { requireAuth, requireSection } = require('../middleware/auth');
const { pool } = require('../config/db');

router.get('/', requireAuth, requireSection('behavioral'), async (req, res) => {
  try {
    const data = await pool.query(`
      SELECT id, session_id, event_type, page_url, created_at
      FROM activity_data
      ORDER BY created_at DESC
      LIMIT 100
    `);
    const chartData = await pool.query(`
      SELECT event_type, COUNT(*) as count
      FROM activity_data
      GROUP BY event_type
      ORDER BY count DESC
    `);
    res.render('behavioral', {
      title: 'Behavioral',
      active: 'behavioral',
      rows: data.rows,
      chartData: JSON.stringify(chartData.rows)
    });
  } catch (err) {
    console.error(err);
    res.status(500).render('500', { title: '500 Error' });
  }
});

module.exports = router;