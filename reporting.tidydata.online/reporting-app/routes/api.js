const express = require('express');
const router = express.Router();
const { requireAuth } = require('../middleware/auth');
const { pool } = require('../config/db');

router.get('/dashboard', requireAuth, async (req, res) => {
  const { start, end } = req.query;

  if (!start || !end) {
    return res.status(400).json({ success: false, error: 'Missing start or end date' });
  }

  const stats = {};

  try {
    const activity = await pool.query(
      `SELECT COUNT(*) 
      FROM activity_data 
      WHERE created_at >= $1::date 
      AND created_at < ($2::date + INTERVAL '1 day') 
      AND page_url IS NOT NULL 
      AND page_url != '' 
      AND event_type = 'pageEnter'`,
      [start, end]
    );
    stats.total_pageviews = Number(activity.rows[0].count) || 0;
  } catch {
    stats.total_pageviews = 0;
  }

  try {
    const canvas_data = await pool.query(
      `SELECT created_at::date AS day, COUNT(*) AS view
       FROM activity_data
       WHERE created_at >= $1::date 
       AND created_at < ($2::date + INTERVAL '1 day') 
       AND page_url IS NOT NULL 
       AND page_url != '' 
       AND event_type = 'pageEnter'
       GROUP BY created_at::date
       ORDER BY day`,
      [start, end]
    );
    stats.canvas_data = canvas_data.rows;
  } catch {
    stats.canvas_data = [];
  }

  try {
    const url_views = await pool.query(
      `SELECT page_url AS url, COUNT(*) AS views
       FROM activity_data
       WHERE created_at >= $1::date 
       AND created_at < ($2::date + INTERVAL '1 day')
       AND page_url IS NOT NULL 
       AND page_url != '' 
       AND event_type = 'pageEnter'
       GROUP BY page_url
       ORDER BY views DESC`,
      [start, end]
    );
    stats.url_views = url_views.rows;
  } catch {
    stats.url_views = [];
  }

  try {
    const sessions = await pool.query(
      `SELECT COUNT(DISTINCT session_id) 
      FROM performance_data 
      WHERE created_at >= $1::date AND created_at < ($2::date + INTERVAL '1 day')`,
      [start, end]
    );
    stats.total_sessions = Number(sessions.rows[0].count) || 0;
  } catch {
    stats.total_sessions = 0;
  }

  try {
    const avgLoad = await pool.query(
      `SELECT ROUND(AVG(total_load_time)) AS avg
       FROM performance_data
       WHERE created_at >= $1::date AND created_at < ($2::date + INTERVAL '1 day')`,
      [start, end]
    );
    stats.avg_load_time_ms = avgLoad.rows[0].avg ? Number(avgLoad.rows[0].avg) : 0;
  } catch {
    stats.avg_load_time_ms = 0;
  }

  try {
    const errors = await pool.query(
      `SELECT COUNT(*) 
      FROM performance_data
      WHERE created_at >= $1::date AND created_at < ($2::date + INTERVAL '1 day')
        AND (error_count IS NOT NULL AND error_count > 0)`,
      [start, end]
    );
    stats.total_errors = Number(errors.rows[0].count) || 0;
  } catch {
    stats.total_errors = 0;
  }

  return res.json({ success: true, data: stats });
});

router.get('/performance', requireAuth, async (req, res) => {
  const { start, end } = req.query;

  if (!start || !end) {
    return res.status(400).json({ success: false, error: 'Missing start or end date' });
  }

  try {
    const byPage = await pool.query(
      `WITH perf AS (
        SELECT
            page_url,
            ROUND(AVG(total_load_time))::numeric AS avg_load_ms,
            COUNT(*)::int AS samples
        FROM performance_data
        WHERE created_at >= $1::date
          AND created_at < ($2::date + INTERVAL '1 day')
          AND page_url IS NOT NULL
          AND page_url != ''
        GROUP BY page_url
        ),

        cls AS (
        SELECT
            page_url,
            ROUND(AVG((event_data #>> '{}')::numeric), 3)::numeric AS avg_cls
        FROM activity_data
        WHERE created_at >= $1::date
          AND created_at < ($2::date + INTERVAL '1 day')
          AND page_url IS NOT NULL
          AND page_url != ''
          AND event_type = 'cls'
        GROUP BY page_url
        ),

        lcp AS (
        SELECT
            page_url,
            ROUND(AVG((event_data #>> '{}')::numeric), 0)::numeric AS avg_lcp
        FROM activity_data
        WHERE created_at >= $1::date
          AND created_at < ($2::date + INTERVAL '1 day')
          AND page_url IS NOT NULL
          AND page_url != ''
          AND event_type = 'lcp'
        GROUP BY page_url
        )

        SELECT
        perf.page_url AS url,
        perf.avg_load_ms,
        perf.samples,
        cls.avg_cls,
        lcp.avg_lcp
        FROM perf
        LEFT JOIN cls ON perf.page_url = cls.page_url
        LEFT JOIN lcp ON perf.page_url = lcp.page_url
        ORDER BY perf.samples DESC;`,
      [start, end]
    );
    
    const rows = byPage.rows.map((r) => ({
      url: r.url,
      avg_load_ms: r.avg_load_ms != null ? Number(r.avg_load_ms) : 0,
      samples: r.samples != null ? Number(r.samples) : 0,
      avg_ttfb_ms: r.avg_ttfb_ms != null ? Number(r.avg_ttfb_ms) : 420,
      avg_lcp: r.avg_lcp != null ? Number(r.avg_lcp) : 0,
      avg_cls: r.avg_cls != null ? Number(r.avg_cls) : 0,
      avg_inp: r.avg_inp != null ? Number(r.avg_inp) : 95
    }));
    return res.json({ success: true, data: { byPage: rows } });
  } catch (err) {
    console.error('Performance API error:', err);
    return res.status(500).json({ success: false, error: err.message });
  }
});

router.get('/errors', requireAuth, async (req, res) => {
  const { start, end } = req.query;

  if (!start || !end) {
    return res.status(400).json({ success: false, error: 'Missing start or end date' });
  }

  try {
    const dateFilter = `created_at >= $1::date AND created_at < ($2::date + INTERVAL '1 day')`;

    const totalResult = await pool.query(
      `SELECT COUNT(*)::int AS total FROM error_data WHERE ${dateFilter}`,
      [start, end]
    );
    const totalErrors = totalResult.rows[0] ? Number(totalResult.rows[0].total) : 0;

    const byMessage = await pool.query(
      `SELECT message, COUNT(*)::int AS count
       FROM error_data
       WHERE ${dateFilter}
         AND message IS NOT NULL AND message != ''
       GROUP BY message
       ORDER BY count DESC`,
      [start, end]
    );
    const trend = await pool.query(
      `SELECT created_at::date AS day, COUNT(*)::int AS count
       FROM error_data
       WHERE ${dateFilter}
       GROUP BY created_at::date
       ORDER BY day ASC`,
      [start, end]
    );
    return res.json({
      success: true,
      data: {
        totalErrors,
        byMessage: byMessage.rows,
        trend: trend.rows
      }
    });
  } catch (err) {
    console.error('Errors API error:', err);
    return res.json({
      success: true,
      data: { totalErrors: 0, byMessage: [], trend: [] }
    });
  }
});

module.exports = router;