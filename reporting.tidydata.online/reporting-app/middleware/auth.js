// Redirect to login if not authenticated
function requireAuth(req, res, next) {
  if (req.session && req.session.user) return next();
  req.session.returnTo = req.originalUrl;
  res.redirect('/login');
}

// Allow only specific roles
function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.session || !req.session.user) return res.redirect('/login');
    if (roles.includes(req.session.user.role)) return next();
    res.status(403).render('403', { user: req.session.user, title: '403 Forbidden' });
  };
}

// Check analyst has access to a specific section
// super_admin always passes, analyst must have section, viewer always blocked
function requireSection(section) {
  return (req, res, next) => {
    if (!req.session || !req.session.user) return res.redirect('/login');
    const { role, sections } = req.session.user;
    if (role === 'super_admin') return next();
    if (role === 'analyst' && sections && sections.includes(section)) return next();
    res.status(403).render('403', { user: req.session.user, title: '403 Forbidden' });
  };
}

module.exports = { requireAuth, requireRole, requireSection };