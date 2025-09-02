/**
 * Express server (Stage 1+2):
 *  - Serves static HTML (./public/index.html)   [kept for convenience]
 *  - Public REST endpoints:
 *      GET  /health         -> DB health (SELECT 1)
 *      GET  /api/users      -> list users (public for demo simplicity)
 *      POST /api/users      -> create user (email+password)
 *      POST /auth/login     -> login (email + password) -> issue token
 *  - Protected endpoint:
 *      GET  /me             -> requires "Authorization: Bearer <token>"
 *
 * Stage 2 addition:
 *  - Publishes a Kafka message to topic KAFKA_TOPIC_USERS (default: "users")
 *    when a user is created (type = "user.created").
 *
 * Notes:
 *  - Tokens are stored in DB and sent as HTTP headers (Bearer).
 *  - Passwords are stored as SHA-256(password + salt) for the assignment.
 *  - Kafka integration is resilient: if the broker is unavailable, the API
 *    still returns 201 Created (we log a warning and continue).
 */

const path = require('path');
const express = require('express');
const { pool, ping } = require('./db');
const { hashPasswordSHA256, generateToken, authMiddleware } = require('./auth');
const { sendUserEvent } = require('./kafka'); // <-- Stage 2: Kafka producer wrapper
const logger = require('./logger');

const app = express();
const PORT = Number(process.env.PORT || 3000);

// Log runtime configuration to assist reviewers and debugging sessions
const {
  DB_HOST = 'tidb',
  DB_PORT = '4000',
  DB_USER = 'root',
  DB_NAME = 'appdb',
  PWD_SALT = 'changeme',
  TOKEN_TTL_HOURS = 24,
  KAFKA_BROKERS = '',
  KAFKA_TOPIC_USERS = 'users',
} = process.env;

console.log(`[DB] host=${DB_HOST} port=${DB_PORT} user=${DB_USER} database=${DB_NAME}`);
console.log(`[AUTH] salt=${PWD_SALT} token_ttl_hours=${TOKEN_TTL_HOURS}`);
console.log(`[Kafka] brokers=${KAFKA_BROKERS || '(disabled)'} topic_users=${KAFKA_TOPIC_USERS}`);

app.use(express.json());

// Serve the minimal static site (you may also serve it via the separate Nginx 'web' service)
app.use(express.static(path.join(__dirname, '..', 'public')));

/**
 * Health endpoint:
 * Returns 200 OK if the app can reach TiDB and run a simple query.
 */
app.get('/health', async (_req, res) => {
  try {
    await ping();
    res.json({ status: 'ok' });
  } catch (err) {
    res.status(500).json({ status: 'error', error: err.message });
  }
});

/**
 * List users from TiDB (SELECT).
 * NOTE: Keep the payload small and explicit; avoid SELECT * in examples.
 */
app.get('/api/users', async (_req, res) => {
  try {
    const [rows] = await pool.query(
      'SELECT id, email, created_at FROM users ORDER BY id DESC LIMIT 100'
    );
    res.json({ data: rows });
  } catch (err) {
    res.status(500).json({ error: 'Failed to list users', details: err.message });
  }
});

/**
 * Create a user (INSERT).
 * Accepts: { "email": "someone@example.com", "password": "..." }
 * If password is omitted, we default to "demo123" for demo convenience.
 *
 * Stage 2:
 *  - After successful DB insert, we publish a Kafka event:
 *      type: "user.created"
 *      payload: { id, email, created_at }
 *    This is fire-and-forget; failures do NOT fail the HTTP request.
 */
app.post('/api/users', async (req, res) => {
  try {
    const email = (req.body?.email || '').trim();
    let password = (req.body?.password || '').trim();
    if (!email || !email.includes('@')) {
      return res.status(400).json({ error: 'Valid email is required' });
    }
    if (!password) {
      password = 'demo123';
    }

    const pwdHash = hashPasswordSHA256(password);
    const [result] = await pool.query(
      'INSERT INTO users (email, password_hash) VALUES (?, ?)',
      [email, pwdHash]
    );

    const [rows] = await pool.query(
      'SELECT id, email, created_at FROM users WHERE id = ?',
      [result.insertId]
    );

    const created = rows[0];
    res.status(201).json({ data: created });

    // ---- Stage 2: publish Kafka event (non-blocking) ----
    // This will no-op and log a warning if brokers are not reachable.
    sendUserEvent('user.created', created).catch(() => {});
  } catch (err) {
    res.status(500).json({ error: 'Failed to create user', details: err.message });
  }
});

/**
 * Login: verify email+password and issue a token stored in DB.
 * Returns: { token, user, expires_in_hours }
 */
app.post('/auth/login', async (req, res) => {
  try {
    const email = (req.body?.email || '').trim();
    const password = (req.body?.password || '').trim();
    if (!email || !email.includes('@') || !password) {
      return res.status(400).json({ error: 'Email and password are required' });
    }

    const [rows] = await pool.query(
      'SELECT id, email, password_hash FROM users WHERE email = ? LIMIT 1',
      [email]
    );
    if (!rows.length) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    const user = rows[0];
    const expected = user.password_hash;
    const candidate = hashPasswordSHA256(password);
    if (expected !== candidate) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    const token = generateToken();
    const ttlHours = Number(TOKEN_TTL_HOURS);
    const ip = (req.headers['x-forwarded-for'] || req.socket.remoteAddress || '').toString();

    await pool.query(
      'INSERT INTO tokens (user_id, token, ip, expires_at) VALUES (?, ?, ?, DATE_ADD(NOW(), INTERVAL ? HOUR))',
      [user.id, token, ip, ttlHours]
    );

    res.json({
      token,
      user: { id: user.id, email: user.email },
      expires_in_hours: ttlHours,
    });
    
    // ---- Stage 3: user activity log (JSON via log4js) ----
    logger.info({
      timestamp: new Date().toISOString(),
      action: 'login.success',
      user_id: user.id,
      ip,
    });
    
  } catch (err) {
    res.status(500).json({ error: 'Login failed', details: err.message });
  }
});

/**
 * Protected: return current user details (requires Bearer token).
 * The authMiddleware sets req.user on success.
 */
app.get('/me', authMiddleware, async (req, res) => {
  res.json({ user: req.user });
});

/**
 * Start the HTTP server.
 * In Docker, the port is published by docker-compose (3000:3000).
 */
app.listen(PORT, () => {
  console.log(`API listening on http://0.0.0.0:${PORT}`);
});