const { Telegraf, session } = require('telegraf');
const config = require('./config/config');
const { languageMiddleware } = require('./middlewares/language');
const { rateLimit } = require('./middlewares/rateLimit');
const { requireAuth, isAdmin } = require('./middlewares/auth');
const userService = require('./services/userService');
const { getMainMenu, getLanguageKeyboard, getCurrencyKeyboard } = require('./keyboards/mainMenu');
const {
  getIncomeCategoriesKeyboard,
  getExpenseCategoriesKeyboard,
  getStatsPeriodKeyboard,
  getDebtTypeKeyboard,
  getBudgetPeriodKeyboard,
  getReportsKeyboard,
} = require('./keyboards/inlineKeyboards');
const transactionService = require('./services/transactionService');
const debtService = require('./services/debtService');
const budgetService = require('./services/budgetService');
const savingsService = require('./services/savingsService');
const { formatMoney, parseAmount } = require('./utils/formatMoney');
const { parseDate, today, getPeriodRange } = require('./utils/dateUtils');
const cron = require('node-cron');

// Ensure data directories exist
const fs = require('fs');
const path = require('path');
['data', 'exports', 'backups'].forEach((dir) => {
  const p = path.join(process.cwd(), dir);
  if (!fs.existsSync(p)) fs.mkdirSync(p, { recursive: true });
});

const bot = new Telegraf(config.botToken);

// Middlewares
bot.use(session());
bot.use(rateLimit());
bot.use(languageMiddleware());

// ========== START / REGISTRATION ==========
bot.start(async (ctx) => {
  try {
    const telegramId = ctx.from.id;
    const startPayload = ctx.startPayload; // referral code

    let user = userService.findByTelegramId(telegramId);

    if (user && user.onboarding_completed) {
      await ctx.reply(ctx.t('main_menu'), getMainMenu(ctx.t));
      return;
    }

    // New user or incomplete onboarding
    let referredBy = null;
    if (startPayload && !user) {
      const referrer = userService.getUserByReferralCode(startPayload);
      if (referrer && referrer.telegram_id !== telegramId) {
        referredBy = referrer.id;
      }
    }

    if (!user) {
      user = userService.createUser({
        telegramId,
        username: ctx.from.username,
        firstName: ctx.from.first_name,
        lastName: ctx.from.last_name,
        referredBy,
      });
    }

    await ctx.reply(ctx.t('welcome'));
    await ctx.reply(ctx.t('choose_language'), getLanguageKeyboard());
  } catch (err) {
    console.error('Start error:', err);
    await ctx.reply('Error. Please try again.');
  }
});

// Language selection
bot.action(/lang_(uz|ru|en)/, async (ctx) => {
  try {
    const lang = ctx.match[1];
    const telegramId = ctx.from.id;

    userService.updateUser(telegramId, { language: lang });
    ctx.lang = lang;
    ctx.t = (key, params) => require('./middlewares/language').t(lang, key, params);

    await ctx.answerCbQuery();
    await ctx.editMessageText(ctx.t('language_set'));

    const user = userService.findByTelegramId(telegramId);
    if (user && user.onboarding_completed) {
      await ctx.reply(ctx.t('main_menu'), getMainMenu(ctx.t));
      return;
    }

    // Continue onboarding
    userService.setSession(user.id, 'awaiting_name');
    await ctx.reply(ctx.t('ask_name'));
  } catch (err) {
    console.error(err);
  }
});

// Currency selection
bot.action(/currency_(\w+)/, async (ctx) => {
  try {
    const currency = ctx.match[1];
    const telegramId = ctx.from.id;
    const user = userService.findByTelegramId(telegramId);

    userService.updateUser(telegramId, { currency });
    await ctx.answerCbQuery();
    await ctx.editMessageText(`✅ ${currency}`);

    userService.setSession(user.id, 'awaiting_initial_balance', { currency });
    await ctx.reply(ctx.t('ask_initial_balance'));
  } catch (err) {
    console.error(err);
  }
});

// ========== TEXT MESSAGE HANDLER (STATE MACHINE) ==========
bot.on('text', async (ctx) => {
  try {
    const telegramId = ctx.from.id;
    const text = ctx.message.text.trim();
    let user = userService.findByTelegramId(telegramId);

    // Handle main menu buttons even without full auth for incomplete users
    if (!user) {
      await ctx.reply(ctx.t('error_not_registered'));
      return;
    }

    const session = userService.getSession(user.id);

    // === ONBOARDING STATES ===
    if (session.state === 'awaiting_name') {
      if (text.length < 1 || text.length > 50) {
        await ctx.reply(ctx.t('ask_name'));
        return;
      }
      userService.updateUser(telegramId, { first_name: text });
      userService.setSession(user.id, 'awaiting_currency');
      await ctx.reply(ctx.t('ask_currency'), getCurrencyKeyboard());
      return;
    }

    if (session.state === 'awaiting_initial_balance') {
      const amount = parseAmount(text, user.currency);
      if (amount === null) {
        await ctx.reply(ctx.t('invalid_amount'));
        return;
      }
      userService.updateUser(telegramId, { initial_balance: amount });
      userService.clearSession(user.id);

      // Show rules
      await ctx.reply(ctx.t('rules'), {
        parse_mode: 'HTML',
        ...require('telegraf').Markup.inlineKeyboard([
          [require('telegraf').Markup.button.callback(ctx.t('agree'), 'agree_rules')],
        ]),
      });
      return;
    }

    // Refresh user
    user = userService.findByTelegramId(telegramId);
    if (!user.onboarding_completed) {
      return;
    }

    // === MAIN MENU HANDLERS ===
    const t = ctx.t;

    if (text === t('btn_balance')) {
      const bal = transactionService.getBalance(user.id);
      const todayTotals = transactionService.getTodayTotals(user.id);
      const recent = transactionService.getUserTransactions(user.id, 10);

      let msg = `${t('balance_title')}\n\n`;
      msg += `${t('current_balance', { balance: formatMoney(bal.balance, user.currency) })}\n`;
      msg += `${t('total_income', { amount: formatMoney(bal.totalIncome, user.currency) })}\n`;
      msg += `${t('total_expense', { amount: formatMoney(bal.totalExpense, user.currency) })}\n`;
      msg += `${t('today_income', { amount: formatMoney(todayTotals.total_income, user.currency) })}\n`;
      msg += `${t('today_expense', { amount: formatMoney(todayTotals.total_expense, user.currency) })}\n\n`;
      msg += `${t('recent_transactions')}\n`;

      if (recent.length === 0) {
        msg += t('no_transactions');
      } else {
        for (const tx of recent) {
          const sign = tx.type === 'income' ? '+' : '-';
          const catKey =
            tx.type === 'income'
              ? `income_categories.${tx.category}`
              : `expense_categories.${tx.category}`;
          msg += `${sign}${formatMoney(tx.amount, user.currency)} | ${t(catKey)} | ${tx.transaction_date}\n`;
        }
      }

      await ctx.reply(msg, { parse_mode: 'HTML' });
      return;
    }

    if (text === t('btn_income')) {
      userService.setSession(user.id, 'income_amount');
      await ctx.reply(t('enter_amount'));
      return;
    }

    if (text === t('btn_expense')) {
      userService.setSession(user.id, 'expense_amount');
      await ctx.reply(t('enter_amount'));
      return;
    }

    if (text === t('btn_stats')) {
      await ctx.reply(t('stats_menu'), getStatsPeriodKeyboard(t));
      return;
    }

    if (text === t('btn_debts')) {
      await ctx.reply(t('debt_menu'), getDebtTypeKeyboard(t));
      return;
    }

    if (text === t('btn_budget')) {
      await ctx.reply(t('budget_menu'), getBudgetPeriodKeyboard(t));
      return;
    }

    if (text === t('btn_savings')) {
      const goals = savingsService.getUserGoals(user.id);
      let msg = t('savings_menu') + '\n\n';
      if (goals.length === 0) {
        msg += t('no_data');
      } else {
        for (const g of goals) {
          const pct = savingsService.getProgress(g);
          msg += `🎯 <b>${g.name}</b>\n`;
          msg += `${formatMoney(g.current_amount, user.currency)} / ${formatMoney(g.target_amount, user.currency)}\n`;
          msg += t('goal_progress', { percent: pct }) + '\n\n';
        }
      }
      await ctx.reply(msg, {
        parse_mode: 'HTML',
        ...require('telegraf').Markup.inlineKeyboard([
          [require('telegraf').Markup.button.callback(t('btn_new_goal'), 'savings_new')],
          [require('telegraf').Markup.button.callback(t('btn_back'), 'action_back')],
        ]),
      });
      return;
    }

    if (text === t('btn_reports')) {
      await ctx.reply(t('reports_menu'), getReportsKeyboard(t));
      return;
    }

    if (text === t('btn_profile')) {
      const refCount = userService.getReferralStats(user.id);
      const link = `https://t.me/${config.botUsername}?start=${user.referral_code}`;
      let msg = `${t('profile_title')}\n\n`;
      msg += `${t('profile_name', { name: user.first_name || '-' })}\n`;
      msg += `${t('profile_id', { id: user.telegram_id })}\n`;
      msg += `${t('profile_registered', { date: user.created_at?.split(' ')[0] || '-' })}\n`;
      msg += `${t('profile_currency', { currency: user.currency })}\n`;
      msg += `${t('profile_language', { language: user.language })}\n`;
      msg += `${t('profile_referrals', { count: refCount })}\n\n`;
      msg += t('referral_link', { link, count: refCount });
      await ctx.reply(msg, { parse_mode: 'HTML' });
      return;
    }

    if (text === t('btn_language')) {
      await ctx.reply(t('choose_language'), getLanguageKeyboard());
      return;
    }

    if (text === t('btn_help')) {
      await ctx.reply(t('help_text'), { parse_mode: 'HTML' });
      return;
    }

    if (text === t('btn_reminders')) {
      await ctx.reply('🔔 ' + t('btn_reminders') + '\n\n' + t('no_data'));
      return;
    }

    // === STATE MACHINE FOR TRANSACTIONS ===
    if (session.state === 'income_amount' || session.state === 'expense_amount') {
      const amount = parseAmount(text, user.currency);
      if (amount === null || amount <= 0) {
        await ctx.reply(t('invalid_amount'));
        return;
      }
      const type = session.state === 'income_amount' ? 'income' : 'expense';
      userService.setSession(user.id, `${type}_category`, { amount, type });
      const kb =
        type === 'income'
          ? getIncomeCategoriesKeyboard(t)
          : getExpenseCategoriesKeyboard(t);
      await ctx.reply(t('choose_category'), kb);
      return;
    }

    if (session.state === 'income_date' || session.state === 'expense_date') {
      const date = parseDate(text) || today();
      const data = { ...session.data, date };
      userService.setSession(user.id, session.state.replace('date', 'description'), data);
      await ctx.reply(t('enter_description'));
      return;
    }

    if (session.state === 'income_description' || session.state === 'expense_description') {
      const description = text === '-' ? null : text;
      const data = { ...session.data, description };
      const type = session.state.startsWith('income') ? 'income' : 'expense';
      const catKey =
        type === 'income'
          ? `income_categories.${data.category}`
          : `expense_categories.${data.category}`;

      const msg = t('confirm_transaction', {
        amount: formatMoney(data.amount, user.currency),
        category: t(catKey),
        date: data.date,
        description: description || '-',
      });

      userService.setSession(user.id, 'confirm_transaction', data);
      await ctx.reply(msg, {
        parse_mode: 'HTML',
        ...require('telegraf').Markup.inlineKeyboard([
          [
            require('telegraf').Markup.button.callback(t('btn_confirm'), 'tx_confirm'),
            require('telegraf').Markup.button.callback(t('btn_cancel'), 'action_cancel'),
          ],
        ]),
      });
      return;
    }

    // Debt states
    if (session.state === 'debt_person') {
      userService.setSession(user.id, 'debt_amount', { ...session.data, personName: text });
      await ctx.reply(t('enter_amount'));
      return;
    }

    if (session.state === 'debt_amount') {
      const amount = parseAmount(text, user.currency);
      if (amount === null || amount <= 0) {
        await ctx.reply(t('invalid_amount'));
        return;
      }
      userService.setSession(user.id, 'debt_phone', { ...session.data, amount });
      await ctx.reply(t('enter_phone'));
      return;
    }

    if (session.state === 'debt_phone') {
      const phone = text === '-' ? null : text;
      userService.setSession(user.id, 'debt_due', { ...session.data, phone });
      await ctx.reply(t('enter_due_date'));
      return;
    }

    if (session.state === 'debt_due') {
      const dueDate = text === '-' ? null : parseDate(text);
      const data = session.data;
      debtService.addDebt({
        userId: user.id,
        type: data.debtType,
        personName: data.personName,
        phone: data.phone,
        amount: data.amount,
        dueDate,
      });
      userService.clearSession(user.id);
      await ctx.reply(t('success'));
      await ctx.reply(t('main_menu'), getMainMenu(t));
      return;
    }

    // Savings goal
    if (session.state === 'savings_name') {
      userService.setSession(user.id, 'savings_amount', { name: text });
      await ctx.reply(t('enter_target_amount'));
      return;
    }

    if (session.state === 'savings_amount') {
      const amount = parseAmount(text, user.currency);
      if (amount === null || amount <= 0) {
        await ctx.reply(t('invalid_amount'));
        return;
      }
      userService.setSession(user.id, 'savings_date', { ...session.data, targetAmount: amount });
      await ctx.reply(t('enter_target_date'));
      return;
    }

    if (session.state === 'savings_date') {
      const targetDate = text === '-' ? null : parseDate(text);
      savingsService.createGoal({
        userId: user.id,
        name: session.data.name,
        targetAmount: session.data.targetAmount,
        targetDate,
      });
      userService.clearSession(user.id);
      await ctx.reply(t('success'));
      await ctx.reply(t('main_menu'), getMainMenu(t));
      return;
    }

    // Budget amount
    if (session.state === 'budget_amount') {
      const amount = parseAmount(text, user.currency);
      if (amount === null || amount <= 0) {
        await ctx.reply(t('invalid_amount'));
        return;
      }
      budgetService.setBudget({
        userId: user.id,
        periodType: session.data.periodType,
        amount,
      });
      userService.clearSession(user.id);
      await ctx.reply(t('success'));
      await ctx.reply(t('main_menu'), getMainMenu(t));
      return;
    }
  } catch (err) {
    console.error('Text handler error:', err);
    await ctx.reply(ctx.t('error_generic'));
  }
});

// ========== CALLBACK QUERIES ==========
bot.action('agree_rules', async (ctx) => {
  try {
    const telegramId = ctx.from.id;
    userService.completeOnboarding(telegramId);
    await ctx.answerCbQuery();
    await ctx.editMessageText(ctx.t('registration_complete'));
    await ctx.reply(ctx.t('main_menu'), getMainMenu(ctx.t));
  } catch (err) {
    console.error(err);
  }
});

bot.action('action_cancel', async (ctx) => {
  try {
    const user = userService.findByTelegramId(ctx.from.id);
    if (user) userService.clearSession(user.id);
    await ctx.answerCbQuery();
    await ctx.editMessageText(ctx.t('cancelled'));
    await ctx.reply(ctx.t('main_menu'), getMainMenu(ctx.t));
  } catch (err) {
    console.error(err);
  }
});

bot.action('action_back', async (ctx) => {
  try {
    const user = userService.findByTelegramId(ctx.from.id);
    if (user) userService.clearSession(user.id);
    await ctx.answerCbQuery();
    await ctx.deleteMessage().catch(() => {});
    await ctx.reply(ctx.t('main_menu'), getMainMenu(ctx.t));
  } catch (err) {
    console.error(err);
  }
});

// Category selection
bot.action(/cat_(income|expense)_(\w+)/, async (ctx) => {
  try {
    const type = ctx.match[1];
    const category = ctx.match[2];
    const user = userService.findByTelegramId(ctx.from.id);
    const session = userService.getSession(user.id);

    userService.setSession(user.id, `${type}_date`, {
      ...session.data,
      category,
      type,
    });

    await ctx.answerCbQuery();
    await ctx.editMessageText(ctx.t('enter_date'));
  } catch (err) {
    console.error(err);
  }
});

// Confirm transaction
bot.action('tx_confirm', async (ctx) => {
  try {
    const user = userService.findByTelegramId(ctx.from.id);
    const session = userService.getSession(user.id);
    const data = session.data;

    if (!data || !data.amount) {
      await ctx.answerCbQuery('Session expired');
      return;
    }

    transactionService.addTransaction({
      userId: user.id,
      type: data.type,
      amount: data.amount,
      category: data.category,
      description: data.description,
      transactionDate: data.date,
    });

    userService.clearSession(user.id);
    await ctx.answerCbQuery();
    await ctx.editMessageText(ctx.t('transaction_saved'));
    await ctx.reply(ctx.t('main_menu'), getMainMenu(ctx.t));
  } catch (err) {
    console.error(err);
  }
});

// Debt type
bot.action(/debt_type_(lent|borrowed)/, async (ctx) => {
  try {
    const debtType = ctx.match[1];
    const user = userService.findByTelegramId(ctx.from.id);
    userService.setSession(user.id, 'debt_person', { debtType });
    await ctx.answerCbQuery();
    await ctx.editMessageText(ctx.t('enter_person_name'));
  } catch (err) {
    console.error(err);
  }
});

bot.action('debt_list', async (ctx) => {
  try {
    const user = userService.findByTelegramId(ctx.from.id);
    const debts = debtService.getUserDebts(user.id);
    let msg = ctx.t('btn_my_debts') + '\n\n';
    if (debts.length === 0) {
      msg += ctx.t('no_data');
    } else {
      for (const d of debts) {
        const remaining = d.amount - d.paid_amount;
        msg += `${d.type === 'lent' ? '🤝' : '💳'} <b>${d.person_name}</b>\n`;
        msg += `${formatMoney(remaining, user.currency)} / ${formatMoney(d.amount, user.currency)}\n`;
        msg += `${ctx.t('debt_status.' + d.status)}\n\n`;
      }
    }
    await ctx.answerCbQuery();
    await ctx.editMessageText(msg, { parse_mode: 'HTML' });
  } catch (err) {
    console.error(err);
  }
});

// Budget period
bot.action(/budget_(daily|weekly|monthly)/, async (ctx) => {
  try {
    const periodType = ctx.match[1];
    const user = userService.findByTelegramId(ctx.from.id);
    userService.setSession(user.id, 'budget_amount', { periodType });
    await ctx.answerCbQuery();
    await ctx.editMessageText(ctx.t('enter_amount'));
  } catch (err) {
    console.error(err);
  }
});

// Savings new goal
bot.action('savings_new', async (ctx) => {
  try {
    const user = userService.findByTelegramId(ctx.from.id);
    userService.setSession(user.id, 'savings_name');
    await ctx.answerCbQuery();
    await ctx.editMessageText(ctx.t('enter_goal_name'));
  } catch (err) {
    console.error(err);
  }
});

// Statistics
bot.action(/stats_(\w+)/, async (ctx) => {
  try {
    const period = ctx.match[1];
    const user = userService.findByTelegramId(ctx.from.id);
    const range = getPeriodRange(period);
    const totals = transactionService.getTotals(user.id, range.start, range.end);
    const net = (totals.total_income || 0) - (totals.total_expense || 0);

    let msg = `📊 <b>${ctx.t('btn_stats')}</b> (${range.start} — ${range.end})\n\n`;
    msg += `${ctx.t('total_income', { amount: formatMoney(totals.total_income, user.currency) })}\n`;
    msg += `${ctx.t('total_expense', { amount: formatMoney(totals.total_expense, user.currency) })}\n`;
    msg += `💵 Net: <b>${formatMoney(net, user.currency)}</b>\n`;

    const breakdown = transactionService.getCategoryBreakdown(
      user.id,
      'expense',
      range.start,
      range.end
    );
    if (breakdown.length > 0) {
      msg += `\n📂 Expenses by category:\n`;
      for (const row of breakdown.slice(0, 8)) {
        msg += `• ${ctx.t('expense_categories.' + row.category)}: ${formatMoney(row.total, user.currency)}\n`;
      }
    }

    await ctx.answerCbQuery();
    await ctx.editMessageText(msg, { parse_mode: 'HTML' });
  } catch (err) {
    console.error(err);
  }
});

// Reports (simple text for now, PDF/Excel can be extended)
bot.action(/report_(pdf|excel|csv)/, async (ctx) => {
  try {
    const format = ctx.match[1];
    const user = userService.findByTelegramId(ctx.from.id);
    const bal = transactionService.getBalance(user.id);
    const range = getPeriodRange('this_month');
    const txs = transactionService.getByDateRange(user.id, range.start, range.end);

    let content = `HisobchiBot Report\nUser: ${user.first_name}\nPeriod: ${range.start} - ${range.end}\n\n`;
    content += `Balance: ${formatMoney(bal.balance, user.currency)}\n`;
    content += `Income: ${formatMoney(bal.totalIncome, user.currency)}\n`;
    content += `Expense: ${formatMoney(bal.totalExpense, user.currency)}\n\n`;
    content += `Transactions:\n`;
    for (const tx of txs) {
      content += `${tx.transaction_date} | ${tx.type} | ${formatMoney(tx.amount, user.currency)} | ${tx.category}\n`;
    }

    const filename = `report_${user.id}_${Date.now()}.${format === 'excel' ? 'xlsx' : format}`;
    const filepath = path.join(process.cwd(), 'exports', filename);

    if (format === 'csv' || format === 'pdf') {
      fs.writeFileSync(filepath, content, 'utf8');
      await ctx.answerCbQuery();
      await ctx.replyWithDocument({ source: filepath, filename });
    } else {
      // Simple CSV for excel too as fallback
      fs.writeFileSync(filepath.replace('.xlsx', '.csv'), content, 'utf8');
      await ctx.answerCbQuery();
      await ctx.replyWithDocument({
        source: filepath.replace('.xlsx', '.csv'),
        filename: filename.replace('.xlsx', '.csv'),
      });
    }
  } catch (err) {
    console.error(err);
    await ctx.answerCbQuery('Error generating report');
  }
});

// Admin command
bot.command('admin', async (ctx) => {
  if (!isAdmin(ctx.from.id)) {
    await ctx.reply(ctx.t('admin_only'));
    return;
  }
  const totalUsers = require('./config/database').db
    .prepare('SELECT COUNT(*) as cnt FROM users')
    .get();
  const totalTx = require('./config/database').db
    .prepare('SELECT COUNT(*) as cnt FROM transactions')
    .get();
  await ctx.reply(
    `📊 <b>Admin Panel</b>\n\nUsers: ${totalUsers.cnt}\nTransactions: ${totalTx.cnt}`,
    { parse_mode: 'HTML' }
  );
});

// Error handler
bot.catch((err, ctx) => {
  console.error('Bot error:', err);
  ctx.reply(ctx.t ? ctx.t('error_generic') : 'An error occurred.').catch(() => {});
});

// Cron jobs for reminders (basic)
cron.schedule('0 9 * * *', () => {
  try {
    debtService.checkAndUpdateOverdue();
    console.log('Daily debt check completed');
  } catch (e) {
    console.error('Cron error:', e);
  }
}, { timezone: config.timezone });

// Launch
console.log('🚀 Starting HisobchiBot...');
bot.launch().then(() => {
  console.log('✅ HisobchiBot is running!');
}).catch((err) => {
  console.error('Failed to start bot:', err);
  process.exit(1);
});

// Graceful stop
process.once('SIGINT', () => bot.stop('SIGINT'));
process.once('SIGTERM', () => bot.stop('SIGTERM'));
