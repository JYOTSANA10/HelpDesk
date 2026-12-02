require('dotenv').config();
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const mongoose = require('mongoose');

const app = express();
app.use(helmet());
app.use(cors({ origin: process.env.CLIENT_URL || 'http://localhost:5173' }));
app.use(express.json({ limit: '1mb' }));
// Five failed/attempted sign-in requests per IP in a rolling 15 minute window.
const loginAttempts = new Map();
app.use('/api/auth/login', (req, res, next) => {
  const now = Date.now();
  const key = req.ip;
  const entry = loginAttempts.get(key);
  if (!entry || entry.resetAt <= now) loginAttempts.set(key, { count: 1, resetAt: now + 15 * 60 * 1000 });
  else if (entry.count >= 5) {
    res.set('Retry-After', String(Math.ceil((entry.resetAt - now) / 1000)));
    return res.status(429).json({ message: 'Too many login attempts. Try again in 15 minutes.' });
  } else entry.count += 1;
  next();
});
setInterval(() => { const now = Date.now(); for (const [key, entry] of loginAttempts) if (entry.resetAt <= now) loginAttempts.delete(key); }, 5 * 60 * 1000).unref();
app.get('/api/health', (_req, res) => res.json({ ok: true }));
app.use('/api/auth', require('./routes/auth'));
app.use('/api/users', require('./routes/users'));
app.use('/api/tickets', require('./routes/tickets'));
app.use((error, _req, res, _next) => {
  console.error(error);
  if (error.code === 11000) return res.status(409).json({ message: 'That email is already in use.' });
  if (error.name === 'ValidationError') return res.status(400).json({ message: error.message });
  res.status(500).json({ message: 'Something went wrong. Please try again.' });
});

const port = process.env.PORT || 5000;
mongoose.connect(process.env.MONGODB_URI )
  .then(() => app.listen(port, () => console.log(`Support desk API listening on ${port}`)))
  .catch((error) => { console.error('MongoDB connection failed:', error.message); process.exit(1); });
