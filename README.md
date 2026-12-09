# HisobchiBot 💰

**Professional Personal Finance Management Telegram Bot**

HisobchiBot — shaxsiy moliyaviy yordamchi. Daromad, xarajat, qarz, budjet va jamg‘armalaringizni Telegram orqali boshqaring.

## Features

- 💰 Balance tracking (income / expense)
- ➕ Income management with categories
- ➖ Expense management with categories
- 🤝 Debt tracking (lent / borrowed)
- 🎯 Budget system with alerts
- 💎 Savings goals
- 📊 Statistics by period
- 📅 PDF / Excel / CSV reports
- 🌐 Multi-language (Uzbek, Russian, English)
- 💱 Multi-currency (UZS, USD, EUR, RUB, GBP, KZT)
- 🔗 Referral system
- 🔔 Reminders (cron)
- 👤 Profile & settings
- 🔒 Admin panel
- 🛡️ Security (rate limit, validation, SQL injection protection)

## Tech Stack

- Node.js 18+
- Telegraf.js
- better-sqlite3
- Zod validation
- ExcelJS / PDFKit
- node-cron
- dayjs

## Installation

### 1. Clone / Download

```bash
# Extract the zip and go to folder
cd hisobchibot
```

### 2. Install dependencies

```bash
npm install
```

### 3. Configure environment

```bash
# Copy example env
copy .env.example .env     # Windows
# cp .env.example .env     # Linux/Mac
```

Edit `.env` file:

```env
BOT_TOKEN=your_token_from_BotFather
BOT_USERNAME=HisobchiBot
ADMIN_IDS=your_telegram_id
DATABASE_PATH=./data/hisobchibot.db
TIMEZONE=Asia/Tashkent
```

**How to get BOT_TOKEN:**
1. Open Telegram and search `@BotFather`
2. Send `/newbot`
3. Follow instructions and copy the token

**How to get your Telegram ID:**
1. Search `@userinfobot` or `@getidsbot`
2. Start it and copy your ID

### 4. Run the bot

**Development (auto-reload):**
```bash
npm run dev
```

**Production:**
```bash
npm start
```

## Project Structure

```
hisobchibot/
├── src/
│   ├── bot.js                 # Main entry point
│   ├── config/
│   │   ├── config.js
│   │   └── database.js
│   ├── commands/
│   ├── handlers/
│   ├── keyboards/
│   ├── services/              # Business logic
│   ├── database/
│   ├── locales/               # uz.json, ru.json, en.json
│   ├── middlewares/
│   ├── utils/
│   └── admin/
├── exports/
├── backups/
├── tests/
├── .env.example
├── package.json
└── README.md
```

## Usage

1. Start the bot with `/start`
2. Choose language
3. Enter your name
4. Select currency
5. Set initial balance (optional)
6. Accept rules
7. Use the main menu

## Admin

Admins listed in `ADMIN_IDS` can use:

```
/admin
```

## Deploy (Free options)

### Local / VPS
```bash
npm start
```

Use `pm2` for production:
```bash
npm install -g pm2
pm2 start src/bot.js --name hisobchibot
pm2 save
```

### Render / Railway / Koyeb
1. Create new Web Service
2. Connect repo or upload files
3. Set environment variables
4. Build command: `npm install`
5. Start command: `npm start`
6. **Important:** Use persistent disk for SQLite (`./data` folder) or switch to PostgreSQL

**Note:** Free tiers may sleep. For 24/7 use a cheap VPS or paid plan.

## Security

- Bot token only in `.env` (never commit)
- Input validation with Zod
- Rate limiting
- User data isolation by telegram_id
- SQL prepared statements (no injection)
- Admin checks

## License

MIT License

## Author

HisobchiBot Team

---

Made with ❤️ for personal finance management.
