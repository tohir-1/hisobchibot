const { db } = require('../config/database');
const { today, getPeriodRange } = require('../utils/dateUtils');
const transactionService = require('./transactionService');

function setBudget({ userId, periodType, amount, category = null }) {
  // Deactivate existing active budgets of same type/category
  db.prepare(
    `UPDATE budgets SET is_active = 0, updated_at = datetime('now')
     WHERE user_id = ? AND period_type = ? AND (category = ? OR (category IS NULL AND ? IS NULL)) AND is_active = 1`
  ).run(userId, periodType, category, category);

  const range = getPeriodRange(
    periodType === 'daily'
      ? 'today'
      : periodType === 'weekly'
        ? 'week'
        : 'this_month'
  );

  const result = db
    .prepare(
      `INSERT INTO budgets (user_id, period_type, amount, category, start_date, end_date, is_active)
       VALUES (?, ?, ?, ?, ?, ?, 1)`
    )
    .run(userId, periodType, amount, category, range.start, range.end);

  return getById(result.lastInsertRowid);
}

function getById(id) {
  return db.prepare('SELECT * FROM budgets WHERE id = ?').get(id);
}

function getActiveBudgets(userId) {
  return db
    .prepare(
      `SELECT * FROM budgets WHERE user_id = ? AND is_active = 1 ORDER BY created_at DESC`
    )
    .all(userId);
}

function getBudgetStatus(userId, budgetId) {
  const budget = getById(budgetId);
  if (!budget || budget.user_id !== userId) return null;

  let spent = 0;
  if (budget.category) {
    const rows = db
      .prepare(
        `SELECT COALESCE(SUM(amount), 0) as total FROM transactions
         WHERE user_id = ? AND type = 'expense' AND category = ?
         AND transaction_date >= ? AND transaction_date <= ?`
      )
      .get(userId, budget.category, budget.start_date, budget.end_date || today());
    spent = rows?.total || 0;
  } else {
    const totals = transactionService.getTotals(
      userId,
      budget.start_date,
      budget.end_date || today()
    );
    spent = totals.total_expense || 0;
  }

  const remaining = budget.amount - spent;
  const percent = budget.amount > 0 ? Math.round((spent / budget.amount) * 100) : 0;

  return {
    budget,
    spent,
    remaining,
    percent,
    isOver: spent > budget.amount,
  };
}

function checkBudgetAlerts(userId) {
  const budgets = getActiveBudgets(userId);
  const alerts = [];

  for (const budget of budgets) {
    const status = getBudgetStatus(userId, budget.id);
    if (!status) continue;

    if (status.percent >= 100) {
      alerts.push({ level: 100, budget, status });
    } else if (status.percent >= 80) {
      alerts.push({ level: 80, budget, status });
    } else if (status.percent >= 50) {
      alerts.push({ level: 50, budget, status });
    }
  }

  return alerts;
}

module.exports = {
  setBudget,
  getById,
  getActiveBudgets,
  getBudgetStatus,
  checkBudgetAlerts,
};
