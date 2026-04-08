// routes/books.js  –  Catálogo de libros
const express = require('express');
const router  = express.Router();
const db      = require('../config/db');
const { verifyToken, requireRole, ROLES } = require('../middleware/auth');

// GET /api/books  –  Listar (todos los roles)
router.get('/', verifyToken, async (req, res) => {
  const { q, genre } = req.query;
  let sql = 'SELECT * FROM books WHERE 1=1';
  const params = [];
  if (q) {
    sql += ' AND (title LIKE ? OR author LIKE ? OR genre LIKE ?)';
    params.push(`%${q}%`, `%${q}%`, `%${q}%`);
  }
  if (genre) { sql += ' AND genre = ?'; params.push(genre); }
  sql += ' ORDER BY title';
  try {
    const [rows] = await db.query(sql, params);
    res.json(rows);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// GET /api/books/genres  –  Géneros únicos
router.get('/genres', verifyToken, async (req, res) => {
  try {
    const [rows] = await db.query('SELECT DISTINCT genre FROM books WHERE genre IS NOT NULL ORDER BY genre');
    res.json(rows.map(r => r.genre));
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// GET /api/books/:id
router.get('/:id', verifyToken, async (req, res) => {
  try {
    const [rows] = await db.query('SELECT * FROM books WHERE id = ?', [req.params.id]);
    if (!rows.length) return res.status(404).json({ error: 'Libro no encontrado' });
    res.json(rows[0]);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// POST /api/books  –  Crear (Admin o Bibliotecario)
router.post('/', verifyToken, requireRole(ROLES.ADMIN, ROLES.LIBRARIAN), async (req, res) => {
  const { title, author, year, genre, quantity } = req.body;
  if (!title || !author) return res.status(400).json({ error: 'Título y autor requeridos' });
  try {
    const [result] = await db.query(
      'INSERT INTO books (title, author, year, genre, quantity) VALUES (?,?,?,?,?)',
      [title, author, year || null, genre || null, quantity || 0]
    );
    res.status(201).json({ id: result.insertId, title, author, year, genre, quantity });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// PUT /api/books/:id  –  Editar (Admin o Bibliotecario)
router.put('/:id', verifyToken, requireRole(ROLES.ADMIN, ROLES.LIBRARIAN), async (req, res) => {
  const { title, author, year, genre, quantity } = req.body;
  try {
    await db.query(
      'UPDATE books SET title=?, author=?, year=?, genre=?, quantity=? WHERE id=?',
      [title, author, year || null, genre || null, quantity, req.params.id]
    );
    res.json({ message: 'Libro actualizado' });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// DELETE /api/books/:id  –  Eliminar (Admin o Bibliotecario)
router.delete('/:id', verifyToken, requireRole(ROLES.ADMIN, ROLES.LIBRARIAN), async (req, res) => {
  try {
    await db.query('DELETE FROM books WHERE id = ?', [req.params.id]);
    res.json({ message: 'Libro eliminado' });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

module.exports = router;
