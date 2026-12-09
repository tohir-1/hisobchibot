const config = require('../config/config');

const hits = new Map();

function rateLimit() {
  return async (ctx, next) => {
    const id = ctx.from?.id;
    if (!id) return next();

    const now = Date.now();
    const windowMs = config.rateLimit.windowMs;
    const max = config.rateLimit.maxRequests;

    let record = hits.get(id);
    if (!record || now - record.start > windowMs) {
      record = { start: now, count: 0 };
      hits.set(id, record);
    }

    record.count += 1;

    if (record.count > max) {
      await ctx.reply('⏳ Too many requests. Please wait a moment.');
      return;
    }

    // Cleanup old entries occasionally
    if (Math.random() < 0.01) {
      for (const [key, val] of hits.entries()) {
        if (now - val.start > windowMs * 2) {
          hits.delete(key);
        }
      }
    }

    return next();
  };
}

module.exports = { rateLimit };
