const express = require('express');
const db = require('./db');

const app = express();

app.use((req, res, next) => {
  res.set('Access-Control-Allow-Origin', 'https://test.tidydata.online');
  res.set('Access-Control-Allow-Credentials', 'true');
  res.set('Access-Control-Allow-Methods', 'GET,POST,OPTIONS');
  res.set('Access-Control-Allow-Headers', 'Content-Type');
  res.set('X-Debug', 'our-middleware-ran');
  if (req.method === 'OPTIONS') {
    res.status(204).end();
    return;
  }
  next();
});

app.use(express.json());

app.get('/api/static', async (req, res) => {
  try {
    const data = await db.query('SELECT * FROM static_data');
    res.status(200).json(data.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Get failed' });
  }
});

app.get('/api/static/:id', async (req, res) => {
  const id = req.params.id;
  try {
    const data = await db.query('SELECT * FROM static_data WHERE id = $1', [id]);
    if (data.rows.length === 0) return res.status(404).json({ error: 'Not found' });
    res.status(200).json(data.rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Get failed' });
  }
});

app.post('/api/static/', async (req, res) => {
  const d = req.body;
  try {
    const data = await db.query(
      `INSERT INTO static_data (session_id, user_agent, language, accepts_cookies, js_enabled, images_enabled, css_enabled, window_width, window_height, screen_width, screen_height)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) RETURNING *`,
      [d.sessionId, d.userAgent, d.language, d.cookieEnabled, d.javascriptEnabled, d.imageEnabled, d.cssEnabled, d.innerWidth, d.innerHeight, d.outerWidth, d.outerHeight]
    );
    res.status(201).json(data.rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Insert failed' });
  }
});

app.delete('/api/static/:id', async (req, res) => {
  const id = req.params.id;
  try {
    const data = await db.query('DELETE FROM static_data WHERE id = $1 RETURNING *', [id]);
    if (data.rows.length === 0) return res.status(404).json({ error: 'Not found' });
    res.status(200).json(data.rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Delete failed' });
  }
});

app.put('/api/static/:id', async (req, res) => {
  const id = req.params.id;
  const dataBody = req.body;
  const fields = Object.keys(dataBody);
  const values = Object.values(dataBody);
  if (fields.length === 0) return res.status(400).json({ error: 'No fields provided' });
  const setClause = fields.map((field, i) => `${field} = $${i + 1}`).join(', ');
  values.push(id);
  try {
    const data = await db.query(
      `UPDATE static_data SET ${setClause} WHERE id = $${values.length} RETURNING *`,
      values
    );
    if (data.rows.length === 0) return res.status(404).json({ error: 'Not found' });
    res.status(200).json(data.rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Update failed' });
  }
});

app.post('/collect', async (req, res) => {
  const { sessionId, metricName, data } = req.body || {};

  if (!req.body || !metricName) {
    return res.status(400).json({ error: 'Missing body or metricName.' });
  }

  try {
    if (metricName === 'initialBrowserData') {
      const d = data || {};
      await db.query(
        `INSERT INTO static_data (session_id, user_agent, language, accepts_cookies, js_enabled, images_enabled, css_enabled, window_width, window_height, screen_width, screen_height)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)`,
        [sessionId, d.userAgent??'', d.language??'', d.cookieEnabled??false, d.javascriptEnabled??true, d.imageEnabled??false, d.cssEnabled??false, d.innerWidth??0, d.innerHeight??0, d.outerWidth??0, d.outerHeight??0]
      );
    } else if (metricName === 'navigationTiming') {
      const d = data || {};
      console.log('navigationTiming received:', JSON.stringify(d));
      await db.query(
        `INSERT INTO performance_data (session_id, page_url, load_start, load_end, total_load_time, timing_json)
         VALUES ($1,$2,$3,$4,$5,$6)`,
        [sessionId, req.headers.referer||'', Math.round(d.responseStart??0), Math.round(d.responseEnd??0), Math.round(d.totalTime??0), JSON.stringify(d)]
      );
    } else {
      await db.query(
        `INSERT INTO activity_data (session_id, event_type, event_data, page_url)
         VALUES ($1,$2,$3,$4)`,
        [sessionId, metricName, JSON.stringify(data??{}), req.headers.referer||'']
      );
    }
    res.status(200).json({ success: true });
  } catch (err) {
    console.error('POST /collect error:', err.message || err);
    res.status(500).json({ error: 'Insert failed', detail: err.message });
  }
});

app.listen(4000, () => console.log('Collector server running on port 4000'));