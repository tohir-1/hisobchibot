const { db } = require('../config/database');
const config = require('../config/config');

function getUser(telegramId) {
  return db
    .prepare('SELECT * FROM users WHERE telegram_id = ?')
    .get(telegramId);
}

function requireAuth() {
  return async (ctx, next) => {
    const telegramId = ctx.from?.id;
    if (!telegramId) {
      return;
    }

    const user = getUser(telegramId);
    if (!user) {
      await ctx.reply(ctx.t ? ctx.t('error_not_registered') : 'Please /start first.');
      return;
    }

    if (user.is_blocked) {
      await ctx.reply('🚫 Your account is blocked.');
      return;
    }

    ctx.user = user;
    return next();
  };
}

function requireAdmin() {
  return async (ctx, next) => {
    const telegramId = ctx.from?.id;
    if (!telegramId || !config.adminIds.includes(telegramId)) {
      await ctx.reply(ctx.t ? ctx.t('admin_only') : 'Admin only.');
      return;
    }
    return next();
  };
}

function isAdmin(telegramId) {
  return config.adminIds.includes(Number(telegramId));
}

module.exports = {
  getUser,
  requireAuth,
  requireAdmin,
  isAdmin,
};
