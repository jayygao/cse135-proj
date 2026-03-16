require('dotenv').config();
const express = require('express');
const session = require('express-session');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3100;

app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));
app.use(express.static(path.join(__dirname, 'public')));
app.use(express.urlencoded({ extended: true }));
app.use(express.json());

app.use(session({
  secret: process.env.SESSION_SECRET || 'tidydata-secret',
  resave: false,
  saveUninitialized: false,
  cookie: { httpOnly: true, secure: false, maxAge: 1000 * 60 * 60 * 8 }
}));

// Make user available in all views
app.use((req, res, next) => {
  res.locals.user = req.session.user || null;
  next();
});

// Routes
app.use('/',            require('./routes/auth'));
app.use('/dashboard',   require('./routes/dashboard'));
app.use('/performance', require('./routes/performance'));
app.use('/behavioral',  require('./routes/behavioral'));
app.use('/static',      require('./routes/static'));
app.use('/reports',     require('./routes/reports'));
app.use('/admin',       require('./routes/admin'));
app.use('/api',         require('./routes/api'));

// Root redirect
app.get('/', (req, res) => res.redirect(req.session.user ? '/dashboard' : '/login'));

// 404
app.use((req, res) => res.status(404).render('404', { title: '404 Not Found' }));

// 500
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).render('500', { title: '500 Server Error' });
});

app.listen(PORT, () => console.log(`Reporting app running on port ${PORT}`));