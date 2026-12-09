require('dotenv').config();

const config = {
  botToken: process.env.BOT_TOKEN,
  botUsername: process.env.BOT_USERNAME || 'HisobchiBot',
  adminIds: (process.env.ADMIN_IDS || '')
    .split(',')
    .map((id) => id.trim())
    .filter(Boolean)
    .map(Number),
  databasePath: process.env.DATABASE_PATH || './data/hisobchibot.db',
  timezone: process.env.TIMEZONE || 'Asia/Tashkent',
  nodeEnv: process.env.NODE_ENV || 'development',
  supportedLanguages: ['uz', 'ru', 'en'],
  defaultLanguage: 'uz',
  currencies: {
    UZS: { symbol: "so'm", code: 'UZS', decimals: 0 },
    USD: { symbol: '$', code: 'USD', decimals: 2 },
    EUR: { symbol: '€', code: 'EUR', decimals: 2 },
    RUB: { symbol: '₽', code: 'RUB', decimals: 0 },
    GBP: { symbol: '£', code: 'GBP', decimals: 2 },
    KZT: { symbol: '₸', code: 'KZT', decimals: 0 },
  },
  incomeCategories: [
    'salary',
    'business',
    'gift',
    'freelance',
    'investment',
    'trade',
    'other_income',
  ],
  expenseCategories: [
    'food',
    'transport',
    'housing',
    'utilities',
    'clothing',
    'health',
    'education',
    'entertainment',
    'shopping',
    'communication',
    'travel',
    'other_expense',
  ],
  rateLimit: {
    windowMs: 60 * 1000,
    maxRequests: 30,
  },
};

if (!config.botToken) {
  console.error('❌ BOT_TOKEN is required. Please set it in .env file.');
  process.exit(1);
}

module.exports = config;
