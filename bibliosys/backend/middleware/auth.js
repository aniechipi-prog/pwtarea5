// middleware/auth.js  –  Verificación JWT y control de roles
const jwt = require('jsonwebtoken');

// Verifica que el token JWT sea válido
function verifyToken(req, res, next) {
  const header = req.headers['authorization'];
  if (!header) return res.status(401).json({ error: 'Token requerido' });

  const token = header.startsWith('Bearer ') ? header.slice(7) : header;
  try {
    req.user = jwt.verify(token, process.env.JWT_SECRET);
    next();
  } catch {
    return res.status(401).json({ error: 'Token inválido o expirado' });
  }
}

// Fábrica: permite solo los role_id indicados
function requireRole(...roles) {
  return (req, res, next) => {
    if (!roles.includes(req.user.role_id)) {
      return res.status(403).json({ error: 'Sin permisos para esta acción' });
    }
    next();
  };
}

// Constantes de roles
const ROLES = { ADMIN: 1, LIBRARIAN: 2, READER: 3 };

module.exports = { verifyToken, requireRole, ROLES };
