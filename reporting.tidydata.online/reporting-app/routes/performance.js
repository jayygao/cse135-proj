const express = require('express');
const router = express.Router();
const { requireAuth, requireSection } = require('../middleware/auth');
const { pool } = require('../config/db');

router.get('/', requireAuth, requireSection('performance'), async (req, res) => {
  try {
    const data = await pool.query(`
      SELECT id, session_id, page_url, total_load_time, created_at
      FROM performance_data
      ORDER BY created_at DESC
      LIMIT 100
    `);
    const chartData = await pool.query(`
      SELECT DATE_TRUNC('hour', created_at) as hour,
             ROUND(AVG(total_load_time)) as avg_load
      FROM performance_data
      WHERE created_at >= NOW() - INTERVAL '24 hours'
      GROUP BY hour ORDER BY hour ASC
    `);
    
    res.render('performance', {
      title: 'Performance',
      active: 'performance',
      rows: data.rows,
      chartData: JSON.stringify(chartData.rows)
    });
  } catch (err) {
    console.error(err);
    res.status(500).render('500', { title: '500 Error' });
  }
});

module.exports = router;