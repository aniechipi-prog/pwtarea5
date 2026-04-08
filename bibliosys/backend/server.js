// server.js  –  Punto de entrada del servidor Express
require('dotenv').config();
const express = require('express');
const cors    = require('cors');
const path    = require('path');

const app = express();

// ── Middleware ────────────────────────────────────────────
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// ── Archivos estáticos del frontend ──────────────────────
app.use(express.static(path.join(__dirname, '..', 'frontend')));

// ── Rutas API ─────────────────────────────────────────────
app.use('/api/auth',         require('./routes/auth'));
app.use('/api/users',        require('./routes/users'));
app.use('/api/books',        require('./routes/books'));
app.use('/api/transactions', require('./routes/transactions'));

// ── Catch-all: SPA fallback ───────────────────────────────
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, '..', 'frontend', 'index.html'));
});

// ── Iniciar servidor ─────────────────────────────────────
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`\n🚀  BiblioSys corriendo en http://localhost:${PORT}`);
  console.log(`📚  Frontend:  http://localhost:${PORT}`);
  console.log(`🔌  API:       http://localhost:${PORT}/api\n`);
});
