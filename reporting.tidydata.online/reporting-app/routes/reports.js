const express = require('express');
const router = express.Router();
const { requireAuth } = require('../middleware/auth');
const Report = require('../models/Report');

// All roles can view saved reports
router.get('/', requireAuth, async (req, res) => {
  try {
    const reports = await Report.getAll();
    res.render('reports', { title: 'Saved Reports', active: 'reports', reports });
  } catch (err) {
    console.error(err);
    res.status(500).render('500', { title: '500 Error' });
  }
});

// Only super_admin and analyst can save reports
router.post('/', requireAuth, async (req, res) => {
  const { role } = req.session.user;
  if (role === 'viewer') return res.status(403).render('403', { title: '403 Forbidden', user: req.session.user });
  const { title, description, section } = req.body;
  try {
    await Report.create(title, description, section, {}, req.session.user.id);
    res.redirect('/reports');
  } catch (err) {
    console.error(err);
    res.status(500).render('500', { title: '500 Error' });
  }
});

router.post('/delete/:id', requireAuth, async (req, res) => {
  const { role } = req.session.user;
  if (role === 'viewer') return res.status(403).render('403', { title: '403 Forbidden', user: req.session.user });
  await Report.delete(req.params.id);
  res.redirect('/reports');
});

module.exports = router;