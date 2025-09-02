/**
 * Minimal auth utilities:
 *  - hashPasswordSHA256(password, salt) -> HEX string (64 chars)
 *  - generateToken() -> UUIDv4
 *  - authMiddleware(req,res,next) -> validates "Authorization: Bearer <token>"
 *
 * NOTE: For the assignment we use SHA-256(password + salt) to avoid native deps.
 * In production, prefer bcrypt/argon2 with per-user salts and appropriate cost.
 */

const crypto = require('crypto');
const { pool } = require('./db');
const { v4: uuidv4 } = require('uuid');

const PWD_SALT = process.env.PWD_SALT || 'changeme';
const TOKEN_TTL_HOURS = Number(process.env.TOKEN_TTL_HOURS || 24);

/** Compute SHA-256 hex digest of password+salt (uppercased to match seed). */
function hashPasswordSHA256(password, salt = PWD_SALT) {
  const h = crypto.createHash('sha256');
  h.update(String(password) + String(salt));
  return h.digest('hex').toUpperCase();
}

/** Generate opaque token (uuid v4). */
function generateToken() {
  return uuidv4();
}

/** Extract Bearer token from Authorization header. */
function getBearerToken(req) {
  const hdr = req.headers['authorization'] || '';
  const m = /^Bearer\s+([A-Za-z0-9-]{36})$/.exec(hdr);
  return m ? m[1] : null;
}

/**
 * Express middleware that authenticates using the 'tokens' table.
 * Sets req.user = { id, email } on success; otherwise 401.
 */
async function authMiddleware(req, res, next) {
  try {
    const token = getBearerToken(req);
    if (!token) {
      return res.status(401).json({ error: 'Missing or invalid Authorization header' });
    }
    const [rows] = await pool.query(
      `SELECT u.id, u.email
         FROM tokens t
         JOIN users u ON u.id = t.user_id
        WHERE t.token = ?
          AND (t.expires_at IS NULL OR t.expires_at > NOW())
        LIMIT 1`,
      [token]
    );
    if (!rows.length) {
      return res.status(401).json({ error: 'Invalid or expired token' });
    }
    req.user = rows[0];
    next();
  } catch (err) {
    res.status(500).json({ error: 'Auth check failed', details: err.message });
  }
}

module.exports = {
  hashPasswordSHA256,
  generateToken,
  authMiddleware,
};