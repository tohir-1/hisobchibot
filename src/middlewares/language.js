const fs = require('fs');
const path = require('path');
const { db } = require('../config/database');

const locales = {};
const localeDir = path.join(__dirname, '../locales');

for (const file of fs.readdirSync(localeDir)) {
  if (file.endsWith('.json')) {
    const lang = file.replace('.json', '');
    locales[lang] = JSON.parse(
      fs.readFileSync(path.join(localeDir, file), 'utf8')
    );
  }
}

function t(lang, key, params = {}) {
  const dict = locales[lang] || locales.uz || {};
  let text = dict[key];

  if (text === undefined) {
    // Nested keys like income_categories.salary
    const parts = key.split('.');
    let current = dict;
    for (const part of parts) {
      current = current?.[part];
    }
    text = current;
  }

  if (typeof text !== 'string') {
    return key;
  }

  for (const [k, v] of Object.entries(params)) {
    text = text.replace(new RegExp(`\\{${k}\\}`, 'g'), String(v));
  }

  return text;
}

function getUserLanguage(telegramId) {
  const user = db
    .prepare('SELECT language FROM users WHERE telegram_id = ?')
    .get(telegramId);
  return user?.language || 'uz';
}

function languageMiddleware() {
  return async (ctx, next) => {
    const telegramId = ctx.from?.id;
    if (telegramId) {
      ctx.lang = getUserLanguage(telegramId);
    } else {
      ctx.lang = 'uz';
    }
    ctx.t = (key, params) => t(ctx.lang, key, params);
    return next();
  };
}

module.exports = {
  t,
  getUserLanguage,
  languageMiddleware,
  locales,
};
