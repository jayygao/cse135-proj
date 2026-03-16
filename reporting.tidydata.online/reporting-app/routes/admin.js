const express = require('express');
const router = express.Router();
const { requireAuth, requireRole } = require('../middleware/auth');
const User = require('../models/User');

const SECTIONS = ['performance', 'behavioral', 'static'];

// All admin routes require super_admin
router.use(requireAuth, requireRole('super_admin'));

router.get('/', async (req, res) => {
  const users = await User.getAll();
  res.render('admin', { title: 'User Management', active: 'admin', users, sections: SECTIONS, error: null, success: null });
});

router.post('/users/create', async (req, res) => {
  const { username, password, role } = req.body;
  const sections = req.body.sections ? (Array.isArray(req.body.sections) ? req.body.sections : [req.body.sections]) : [];
  try {
    const user = await User.create(username, password, role);
    if (role === 'analyst') await User.updateSections(user.id, sections);
    res.redirect('/admin?success=User created');
  } catch (err) {
    const users = await User.getAll();
    res.render('admin', { title: 'User Management', active: 'admin', users, sections: SECTIONS, error: 'Username already exists.', success: null });
  }
});

router.post('/users/:id/sections', async (req, res) => {
  const sections = req.body.sections ? (Array.isArray(req.body.sections) ? req.body.sections : [req.body.sections]) : [];
  await User.updateSections(req.params.id, sections);
  res.redirect('/admin?success=Sections updated');
});

router.post('/users/:id/role', async (req, res) => {
  await User.updateRole(req.params.id, req.body.role);
  res.redirect('/admin?success=Role updated');
});

router.post('/users/:id/password', async (req, res) => {
  await User.updatePassword(req.params.id, req.body.password);
  res.redirect('/admin?success=Password updated');
});

router.post('/users/:id/delete', async (req, res) => {
  if (parseInt(req.params.id) === req.session.user.id) {
    return res.redirect('/admin?error=Cannot delete yourself');
  }
  await User.delete(req.params.id);
  res.redirect('/admin?success=User deleted');
});

module.exports = router;