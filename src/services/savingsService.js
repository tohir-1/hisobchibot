const { db } = require('../config/database');
const { today } = require('../utils/dateUtils');

function createGoal({
  userId,
  name,
  targetAmount,
  targetDate = null,
}) {
  const result = db
    .prepare(
      `INSERT INTO savings_goals (user_id, name, target_amount, start_date, target_date, status)
       VALUES (?, ?, ?, ?, ?, 'active')`
    )
    .run(userId, name, targetAmount, today(), targetDate);

  return getById(result.lastInsertRowid);
}

function getById(id) {
  return db.prepare('SELECT * FROM savings_goals WHERE id = ?').get(id);
}

function getUserGoals(userId, status = 'active') {
  if (status) {
    return db
      .prepare(
        `SELECT * FROM savings_goals WHERE user_id = ? AND status = ? ORDER BY created_at DESC`
      )
      .all(userId, status);
  }
  return db
    .prepare(
      `SELECT * FROM savings_goals WHERE user_id = ? ORDER BY created_at DESC`
    )
    .all(userId);
}

function deposit(goalId, userId, amount, note = null) {
  const goal = db
    .prepare('SELECT * FROM savings_goals WHERE id = ? AND user_id = ?')
    .get(goalId, userId);
  if (!goal || goal.status !== 'active') return null;

  db.prepare(
    `INSERT INTO savings_transactions (goal_id, user_id, type, amount, note)
     VALUES (?, ?, 'deposit', ?, ?)`
  ).run(goalId, userId, amount, note);

  const newAmount = goal.current_amount + amount;
  let status = goal.status;
  if (newAmount >= goal.target_amount) {
    status = 'completed';
  }

  db.prepare(
    `UPDATE savings_goals SET current_amount = ?, status = ?, updated_at = datetime('now') WHERE id = ?`
  ).run(newAmount, status, goalId);

  return getById(goalId);
}

function withdraw(goalId, userId, amount, note = null) {
  const goal = db
    .prepare('SELECT * FROM savings_goals WHERE id = ? AND user_id = ?')
    .get(goalId, userId);
  if (!goal || goal.status !== 'active') return null;
  if (amount > goal.current_amount) return null;

  db.prepare(
    `INSERT INTO savings_transactions (goal_id, user_id, type, amount, note)
     VALUES (?, ?, 'withdraw', ?, ?)`
  ).run(goalId, userId, amount, note);

  const newAmount = goal.current_amount - amount;

  db.prepare(
    `UPDATE savings_goals SET current_amount = ?, updated_at = datetime('now') WHERE id = ?`
  ).run(newAmount, goalId);

  return getById(goalId);
}

function getProgress(goal) {
  if (!goal || goal.target_amount <= 0) return 0;
  return Math.min(100, Math.round((goal.current_amount / goal.target_amount) * 100));
}

function deleteGoal(id, userId) {
  const result = db
    .prepare('DELETE FROM savings_goals WHERE id = ? AND user_id = ?')
    .run(id, userId);
  return result.changes > 0;
}

function getTotalSaved(userId) {
  const row = db
    .prepare(
      `SELECT COALESCE(SUM(current_amount), 0) as total FROM savings_goals WHERE user_id = ? AND status = 'active'`
    )
    .get(userId);
  return row?.total || 0;
}

module.exports = {
  createGoal,
  getById,
  getUserGoals,
  deposit,
  withdraw,
  getProgress,
  deleteGoal,
  getTotalSaved,
};
