const { db } = require('../config/database');
const { today } = require('../utils/dateUtils');

function addDebt({
  userId,
  type,
  personName,
  phone = null,
  amount,
  dueDate = null,
  description = null,
  debtDate = null,
}) {
  const date = debtDate || today();
  const result = db
    .prepare(
      `INSERT INTO debts (user_id, type, person_name, phone, amount, due_date, description, debt_date, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'pending')`
    )
    .run(userId, type, personName, phone, amount, dueDate, description, date);

  return getById(result.lastInsertRowid);
}

function getById(id) {
  return db.prepare('SELECT * FROM debts WHERE id = ?').get(id);
}

function getUserDebts(userId, type = null) {
  if (type) {
    return db
      .prepare(
        `SELECT * FROM debts WHERE user_id = ? AND type = ? ORDER BY created_at DESC`
      )
      .all(userId, type);
  }
  return db
    .prepare(`SELECT * FROM debts WHERE user_id = ? ORDER BY created_at DESC`)
    .all(userId);
}

function addPayment(debtId, amount, note = null) {
  const debt = getById(debtId);
  if (!debt) return null;

  db.prepare(
    `INSERT INTO debt_payments (debt_id, amount, payment_date, note) VALUES (?, ?, ?, ?)`
  ).run(debtId, amount, today(), note);

  const newPaid = debt.paid_amount + amount;
  let status = 'partial';
  if (newPaid >= debt.amount) {
    status = 'paid';
  }

  db.prepare(
    `UPDATE debts SET paid_amount = ?, status = ?, updated_at = datetime('now') WHERE id = ?`
  ).run(Math.min(newPaid, debt.amount), status, debtId);

  return getById(debtId);
}

function updateDebt(id, userId, data) {
  const existing = db
    .prepare('SELECT * FROM debts WHERE id = ? AND user_id = ?')
    .get(id, userId);
  if (!existing) return null;

  const fields = [];
  const values = [];
  const allowed = [
    'person_name',
    'phone',
    'amount',
    'due_date',
    'description',
    'status',
  ];

  for (const key of allowed) {
    if (data[key] !== undefined) {
      fields.push(`${key} = ?`);
      values.push(data[key]);
    }
  }

  if (fields.length === 0) return existing;

  fields.push(`updated_at = datetime('now')`);
  values.push(id, userId);

  db.prepare(
    `UPDATE debts SET ${fields.join(', ')} WHERE id = ? AND user_id = ?`
  ).run(...values);

  return getById(id);
}

function deleteDebt(id, userId) {
  const result = db
    .prepare('DELETE FROM debts WHERE id = ? AND user_id = ?')
    .run(id, userId);
  return result.changes > 0;
}

function getOverdueDebts(userId) {
  const todayStr = today();
  return db
    .prepare(
      `SELECT * FROM debts 
       WHERE user_id = ? AND status IN ('pending', 'partial') 
       AND due_date IS NOT NULL AND due_date < ?
       ORDER BY due_date ASC`
    )
    .all(userId, todayStr);
}

function checkAndUpdateOverdue() {
  const todayStr = today();
  db.prepare(
    `UPDATE debts SET status = 'overdue', updated_at = datetime('now')
     WHERE status IN ('pending', 'partial') 
     AND due_date IS NOT NULL AND due_date < ?`
  ).run(todayStr);
}

function getDebtSummary(userId) {
  const lent = db
    .prepare(
      `SELECT COALESCE(SUM(amount - paid_amount), 0) as total 
       FROM debts WHERE user_id = ? AND type = 'lent' AND status != 'paid'`
    )
    .get(userId);

  const borrowed = db
    .prepare(
      `SELECT COALESCE(SUM(amount - paid_amount), 0) as total 
       FROM debts WHERE user_id = ? AND type = 'borrowed' AND status != 'paid'`
    )
    .get(userId);

  return {
    totalLent: lent?.total || 0,
    totalBorrowed: borrowed?.total || 0,
  };
}

module.exports = {
  addDebt,
  getById,
  getUserDebts,
  addPayment,
  updateDebt,
  deleteDebt,
  getOverdueDebts,
  checkAndUpdateOverdue,
  getDebtSummary,
};
