// api/src/routes/auth.js
const express = require('express');
const router = express.Router();
const logger = require('../logger'); // <-- לוודא נתיב נכון

// דוגמה בלבד – להתאים ללוגיקה שלך
router.post('/login', async (req, res) => {
  const { email, password } = req.body || {};
  const ip = (req.headers['x-forwarded-for']?.split(',')[0]?.trim()) || req.ip || req.socket?.remoteAddress || null;

  try {
    // ... בדיקות משתמש/סיסמה ...
    const user = await findAndValidateUser(email, password); // פונקציה שלך

    // לוג נדרש ע"פ הדרישות: timestamp, userId, action, ip
    logger.info(JSON.stringify({
      timestamp: new Date().toISOString(),
      userId: user.id,
      action: 'login.success',
      ip
    }));

    res.json({ ok: true, user: { id: user.id, email: user.email } });
  } catch (e) {
    logger.info(JSON.stringify({
      timestamp: new Date().toISOString(),
      userId: null,
      action: 'login.failed',
      ip,
      email
    }));
    res.status(401).json({ ok: false, error: 'invalid credentials' });
  }
});

module.exports = router;