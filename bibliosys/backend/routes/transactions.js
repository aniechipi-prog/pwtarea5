// routes/transactions.js  –  Préstamos y devoluciones
const express = require('express');
const router  = express.Router();
const db      = require('../config/db');
const { verifyToken, requireRole, ROLES } = require('../middleware/auth');

// GET /api/transactions  –  Admin y Bibliotecario ven todas; Lector solo las suyas
router.get('/', verifyToken, async (req, res) => {
  const { status } = req.query;
  const today = new Date().toISOString().split('T')[0];

  let sql = `
    SELECT t.*, u.username, u.email, b.title AS book_title, b.author
    FROM transactions t
    JOIN users u ON t.user_id = u.id
    JOIN books b ON t.book_id = b.id
    WHERE 1=1
  `;
  const params = [];

  // Lector: solo sus transacciones
  if (req.user.role_id === ROLES.READER) {
    sql += ' AND t.user_id = ?'; params.push(req.user.id);
  }

  if (status === 'active')   { sql += ' AND t.returned = 0 AND t.date_of_return >= ?'; params.push(today); }
  if (status === 'returned') { sql += ' AND t.returned = 1'; }
  if (status === 'overdue')  { sql += ' AND t.returned = 0 AND t.date_of_return < ?';  params.push(today); }

  sql += ' ORDER BY t.id DESC';
  try {
    const [rows] = await db.query(sql, params);
    res.json(rows);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// POST /api/transactions  –  Nuevo préstamo
//   Bibliotecario presta para cualquier lector
//   Lector solicita para sí mismo
router.post('/', verifyToken, async (req, res) => {
  let { user_id, book_id, date_of_issue, date_of_return } = req.body;
  const role = req.user.role_id;

  // Lector solo puede pedir para sí mismo
  if (role === ROLES.READER) user_id = req.user.id;

  if (!user_id || !book_id || !date_of_issue || !date_of_return)
    return res.status(400).json({ error: 'Todos los campos son requeridos' });

  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();

    // Verificar disponibilidad
    const [[book]] = await conn.query('SELECT quantity FROM books WHERE id = ? FOR UPDATE', [book_id]);
    if (!book) { await conn.rollback(); return res.status(404).json({ error: 'Libro no encontrado' }); }
    if (book.quantity < 1) { await conn.rollback(); return res.status(400).json({ error: 'Sin ejemplares disponibles' }); }

    // Insertar transacción
    const [result] = await conn.query(
      'INSERT INTO transactions (user_id, book_id, date_of_issue, date_of_return) VALUES (?,?,?,?)',
      [user_id, book_id, date_of_issue, date_of_return]
    );

    // Decrementar stock
    await conn.query('UPDATE books SET quantity = quantity - 1 WHERE id = ?', [book_id]);

    await conn.commit();
    res.status(201).json({ id: result.insertId, message: 'Préstamo registrado' });
  } catch (err) {
    await conn.rollback();
    res.status(500).json({ error: err.message });
  } finally { conn.release(); }
});

// PUT /api/transactions/:id/return  –  Registrar devolución
router.put('/:id/return', verifyToken, async (req, res) => {
  const role = req.user.role_id;
  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();

    const [[tx]] = await conn.query('SELECT * FROM transactions WHERE id = ? FOR UPDATE', [req.params.id]);
    if (!tx) { await conn.rollback(); return res.status(404).json({ error: 'Transacción no encontrada' }); }

    // Lector solo puede devolver los suyos
    if (role === ROLES.READER && tx.user_id !== req.user.id) {
      await conn.rollback();
      return res.status(403).json({ error: 'No puedes devolver préstamos de otro usuario' });
    }
    if (tx.returned) { await conn.rollback(); return res.status(400).json({ error: 'Ya fue devuelto' }); }

    await conn.query('UPDATE transactions SET returned = 1 WHERE id = ?', [req.params.id]);
    await conn.query('UPDATE books SET quantity = quantity + 1 WHERE id = ?', [tx.book_id]);

    await conn.commit();
    res.json({ message: 'Devolución registrada' });
  } catch (err) {
    await conn.rollback();
    res.status(500).json({ error: err.message });
  } finally { conn.release(); }
});

// GET /api/transactions/stats  –  Estadísticas para dashboard
router.get('/stats', verifyToken, async (req, res) => {
  const today = new Date().toISOString().split('T')[0];
  const isReader = req.user.role_id === ROLES.READER;
  const userFilter = isReader ? `AND t.user_id = ${req.user.id}` : '';
  try {
    const [[s]] = await db.query(`
      SELECT
        COUNT(*) AS total,
        SUM(t.returned = 0 AND t.date_of_return >= '${today}') AS active,
        SUM(t.returned = 0 AND t.date_of_return < '${today}')  AS overdue,
        SUM(t.returned = 1) AS returned
      FROM transactions t WHERE 1=1 ${userFilter}
    `);
    const [[books]] = await db.query('SELECT COUNT(*) AS total, SUM(quantity) AS available FROM books');
    const [[users]] = await db.query('SELECT COUNT(*) AS total FROM users');
    res.json({ transactions: s, books, users });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

module.exports = router;
