const express = require('express');
const router = express.Router();
const { requireAuth } = require('../middleware/auth');
const { pool } = require('../config/db');

router.get('/', requireAuth, async (req, res) => {
  const stats = {};
  try { stats.activity = (await pool.query('SELECT COUNT(*) FROM activity_data')).rows[0].count; } catch { stats.activity = '—'; }
  try { stats.performance = (await pool.query('SELECT COUNT(*) FROM performance_data')).rows[0].count; } catch { stats.performance = '—'; }
  try { stats.static = (await pool.query('SELECT COUNT(*) FROM static_data')).rows[0].count; } catch { stats.static = '—'; }
  try {
    stats.avgLoad = (await pool.query('SELECT ROUND(AVG(total_load_time)) as avg FROM performance_data')).rows[0].avg;
  } catch { stats.avgLoad = '—'; }

  res.render('dashboard', { title: 'Dashboard', active: 'dashboard', stats });
});

module.exports = router;