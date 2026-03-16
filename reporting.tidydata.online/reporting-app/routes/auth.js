const express = require('express');
const router = express.Router();
const User = require('../models/User');

router.get('/login', (req, res) => {
  if (req.session.user) return res.redirect('/dashboard');
  res.render('login', { title: 'Sign In', error: null });
});

router.post('/login', async (req, res) => {
  const { username, password } = req.body;
  try {
    const user = await User.findByUsername(username?.trim());
    if (!user || !(await User.validatePassword(password, user.password_hash))) {
      return res.render('login', { title: 'Sign In', error: 'Invalid username or password.' });
    }
    const sections = await User.getSections(user.id);
    req.session.regenerate((err) => {
      if (err) throw err;
      req.session.user = { id: user.id, username: user.username, role: user.role, sections };
      const returnTo = req.session.returnTo || '/dashboard';
      delete req.session.returnTo;
      res.redirect(returnTo);
    });
  } catch (err) {
    console.error(err);
    res.render('login', { title: 'Sign In', error: 'Something went wrong. Please try again.' });
  }
});

router.get('/logout', (req, res) => {
  req.session.destroy(() => res.redirect('/login'));
});

module.exports = router;