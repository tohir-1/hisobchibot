const { db } = require('../config/database');
const { today } = require('../utils/dateUtils');

function addTransaction({
  userId,
  type,
  amount,
  category,
  description = null,
  transactionDate = null,
}) {
  const date = transactionDate || today();
  const result = db
    .prepare(
      `INSERT INTO transactions (user_id, type, amount, category, description, transaction_date)
       VALUES (?, ?, ?, ?, ?, ?)`
    )
    .run(userId, type, amount, category, description, date);

  return getById(result.lastInsertRowid);
}

function getById(id) {
  return db.prepare('SELECT * FROM transactions WHERE id = ?').get(id);
}

function getUserTransactions(userId, limit = 50, offset = 0) {
  return db
    .prepare(
      `SELECT * FROM transactions WHERE user_id = ? ORDER BY transaction_date DESC, id DESC LIMIT ? OFFSET ?`
    )
    .all(userId, limit, offset);
}

function getByDateRange(userId, startDate, endDate) {
  return db
    .prepare(
      `SELECT * FROM transactions 
       WHERE user_id = ? AND transaction_date >= ? AND transaction_date <= ?
       ORDER BY transaction_date DESC, id DESC`
    )
    .all(userId, startDate, endDate);
}

function getTotals(userId, startDate = null, endDate = null) {
  let sql = `
    SELECT 
      COALESCE(SUM(CASE WHEN type = 'income' THEN amount ELSE 0 END), 0) as total_income,
      COALESCE(SUM(CASE WHEN type = 'expense' THEN amount ELSE 0 END), 0) as total_expense
    FROM transactions WHERE user_id = ?
  `;
  const params = [userId];

  if (startDate && endDate) {
    sql += ` AND transaction_date >= ? AND transaction_date <= ?`;
    params.push(startDate, endDate);
  }

  return db.prepare(sql).get(...params);
}

function getBalance(userId) {
  const user = db.prepare('SELECT initial_balance FROM users WHERE id = ?').get(userId);
  const totals = getTotals(userId);
  const balance =
    (user?.initial_balance || 0) +
    (totals.total_income || 0) -
    (totals.total_expense || 0);
  return {
    balance,
    totalIncome: totals.total_income || 0,
    totalExpense: totals.total_expense || 0,
    initialBalance: user?.initial_balance || 0,
  };
}

function getTodayTotals(userId) {
  const date = today();
  return getTotals(userId, date, date);
}

function updateTransaction(id, userId, data) {
  const existing = db
    .prepare('SELECT * FROM transactions WHERE id = ? AND user_id = ?')
    .get(id, userId);
  if (!existing) return null;

  const fields = [];
  const values = [];
  const allowed = ['amount', 'category', 'description', 'transaction_date', 'type'];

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
    `UPDATE transactions SET ${fields.join(', ')} WHERE id = ? AND user_id = ?`
  ).run(...values);

  return getById(id);
}

function deleteTransaction(id, userId) {
  const result = db
    .prepare('DELETE FROM transactions WHERE id = ? AND user_id = ?')
    .run(id, userId);
  return result.changes > 0;
}

function getCategoryBreakdown(userId, type, startDate, endDate) {
  return db
    .prepare(
      `SELECT category, SUM(amount) as total, COUNT(*) as count
       FROM transactions
       WHERE user_id = ? AND type = ? AND transaction_date >= ? AND transaction_date <= ?
       GROUP BY category
       ORDER BY total DESC`
    )
    .all(userId, type, startDate, endDate);
}

module.exports = {
  addTransaction,
  getById,
  getUserTransactions,
  getByDateRange,
  getTotals,
  getBalance,
  getTodayTotals,
  updateTransaction,
  deleteTransaction,
  getCategoryBreakdown,
};
