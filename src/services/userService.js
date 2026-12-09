const { db } = require('../config/database');
const { v4: uuidv4 } = require('uuid');
const config = require('../config/config');

function generateReferralCode() {
  return uuidv4().replace(/-/g, '').substring(0, 10).toUpperCase();
}

function findByTelegramId(telegramId) {
  return db
    .prepare('SELECT * FROM users WHERE telegram_id = ?')
    .get(telegramId);
}

function createUser({
  telegramId,
  username,
  firstName,
  lastName,
  language = 'uz',
  currency = 'UZS',
  initialBalance = 0,
  referredBy = null,
}) {
  const existing = findByTelegramId(telegramId);
  if (existing) return existing;

  const referralCode = generateReferralCode();
  const isAdmin = config.adminIds.includes(Number(telegramId)) ? 1 : 0;

  const result = db
    .prepare(
      `INSERT INTO users 
      (telegram_id, username, first_name, last_name, language, currency, initial_balance, referral_code, referred_by, is_admin)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      telegramId,
      username || null,
      firstName || null,
      lastName || null,
      language,
      currency,
      initialBalance,
      referralCode,
      referredBy,
      isAdmin
    );

  const userId = result.lastInsertRowid;

  // Create default settings
  db.prepare(
    `INSERT INTO user_settings (user_id) VALUES (?)`
  ).run(userId);

  // Handle referral
  if (referredBy) {
    db.prepare(
      `INSERT INTO referrals (referrer_id, referred_id, bonus_points) VALUES (?, ?, ?)`
    ).run(referredBy, userId, 10);
  }

  return findByTelegramId(telegramId);
}

function updateUser(telegramId, data) {
  const fields = [];
  const values = [];

  const allowed = [
    'first_name',
    'language',
    'currency',
    'initial_balance',
    'timezone',
    'onboarding_completed',
  ];

  for (const key of allowed) {
    if (data[key] !== undefined) {
      fields.push(`${key} = ?`);
      values.push(data[key]);
    }
  }

  if (fields.length === 0) return findByTelegramId(telegramId);

  fields.push(`updated_at = datetime('now')`);
  values.push(telegramId);

  db.prepare(
    `UPDATE users SET ${fields.join(', ')} WHERE telegram_id = ?`
  ).run(...values);

  return findByTelegramId(telegramId);
}

function completeOnboarding(telegramId) {
  return updateUser(telegramId, { onboarding_completed: 1 });
}

function getReferralStats(userId) {
  const count = db
    .prepare('SELECT COUNT(*) as cnt FROM referrals WHERE referrer_id = ?')
    .get(userId);
  return count?.cnt || 0;
}

function getUserByReferralCode(code) {
  return db
    .prepare('SELECT * FROM users WHERE referral_code = ?')
    .get(code);
}

function getSession(userId) {
  const row = db
    .prepare('SELECT * FROM user_sessions WHERE user_id = ?')
    .get(userId);
  if (!row) return { state: null, data: {} };
  return {
    state: row.state,
    data: row.data ? JSON.parse(row.data) : {},
  };
}

function setSession(userId, state, data = {}) {
  const existing = db
    .prepare('SELECT id FROM user_sessions WHERE user_id = ?')
    .get(userId);

  if (existing) {
    db.prepare(
      `UPDATE user_sessions SET state = ?, data = ?, updated_at = datetime('now') WHERE user_id = ?`
    ).run(state, JSON.stringify(data), userId);
  } else {
    db.prepare(
      `INSERT INTO user_sessions (user_id, state, data) VALUES (?, ?, ?)`
    ).run(userId, state, JSON.stringify(data));
  }
}

function clearSession(userId) {
  db.prepare('DELETE FROM user_sessions WHERE user_id = ?').run(userId);
}

module.exports = {
  findByTelegramId,
  createUser,
  updateUser,
  completeOnboarding,
  getReferralStats,
  getUserByReferralCode,
  getSession,
  setSession,
  clearSession,
  generateReferralCode,
};
