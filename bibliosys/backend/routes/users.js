// routes/users.js  –  Gestión de usuarios (solo Administrador)
const express = require('express');
const router  = express.Router();
const bcrypt  = require('bcryptjs');
const db      = require('../config/db');
const { verifyToken, requireRole, ROLES } = require('../middleware/auth');

// GET /api/users  –  Listar todos los usuarios
router.get('/', verifyToken, requireRole(ROLES.ADMIN), async (req, res) => {
  try {
    const [rows] = await db.query(
      `SELECT u.id, u.username, u.email, u.role_id, r.name AS role_name, u.created_at
       FROM users u JOIN roles r ON u.role_id = r.id
       ORDER BY u.id`
    );
    res.json(rows);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// GET /api/users/readers  –  Solo lectores (para selector de préstamos)
router.get('/readers', verifyToken, requireRole(ROLES.ADMIN, ROLES.LIBRARIAN), async (req, res) => {
  try {
    const [rows] = await db.query(
      'SELECT id, username, email FROM users WHERE role_id = ?', [ROLES.READER]
    );
    res.json(rows);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// POST /api/users  –  Crear usuario
router.post('/', verifyToken, requireRole(ROLES.ADMIN), async (req, res) => {
  const { username, email, password, role_id } = req.body;
  if (!username || !email || !password)
    return res.status(400).json({ error: 'username, email y password son requeridos' });
  try {
    const hash = await bcrypt.hash(password, 10);
    const [result] = await db.query(
      'INSERT INTO users (username, email, password, role_id) VALUES (?,?,?,?)',
      [username, email, hash, role_id || ROLES.READER]
    );
    res.status(201).json({ id: result.insertId, username, email, role_id: role_id || ROLES.READER });
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY')
      return res.status(409).json({ error: 'Email ya registrado' });
    res.status(500).json({ error: err.message });
  }
});

// PUT /api/users/:id  –  Editar usuario
router.put('/:id', verifyToken, requireRole(ROLES.ADMIN), async (req, res) => {
  const { username, email, password, role_id } = req.body;
  const { id } = req.params;
  try {
    if (password) {
      const hash = await bcrypt.hash(password, 10);
      await db.query(
        'UPDATE users SET username=?, email=?, password=?, role_id=? WHERE id=?',
        [username, email, hash, role_id, id]
      );
    } else {
      await db.query(
        'UPDATE users SET username=?, email=?, role_id=? WHERE id=?',
        [username, email, role_id, id]
      );
    }
    res.json({ message: 'Usuario actualizado' });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// DELETE /api/users/:id  –  Eliminar usuario
router.delete('/:id', verifyToken, requireRole(ROLES.ADMIN), async (req, res) => {
  try {
    await db.query('DELETE FROM users WHERE id = ?', [req.params.id]);
    res.json({ message: 'Usuario eliminado' });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

module.exports = router;
