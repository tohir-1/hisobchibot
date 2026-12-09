const { Markup } = require('telegraf');
const config = require('../config/config');

function getIncomeCategoriesKeyboard(t) {
  const cats = config.incomeCategories;
  const buttons = [];
  for (let i = 0; i < cats.length; i += 2) {
    const row = [
      Markup.button.callback(
        t(`income_categories.${cats[i]}`),
        `cat_income_${cats[i]}`
      ),
    ];
    if (cats[i + 1]) {
      row.push(
        Markup.button.callback(
          t(`income_categories.${cats[i + 1]}`),
          `cat_income_${cats[i + 1]}`
        )
      );
    }
    buttons.push(row);
  }
  buttons.push([Markup.button.callback(t('btn_cancel'), 'action_cancel')]);
  return Markup.inlineKeyboard(buttons);
}

function getExpenseCategoriesKeyboard(t) {
  const cats = config.expenseCategories;
  const buttons = [];
  for (let i = 0; i < cats.length; i += 2) {
    const row = [
      Markup.button.callback(
        t(`expense_categories.${cats[i]}`),
        `cat_expense_${cats[i]}`
      ),
    ];
    if (cats[i + 1]) {
      row.push(
        Markup.button.callback(
          t(`expense_categories.${cats[i + 1]}`),
          `cat_expense_${cats[i + 1]}`
        )
      );
    }
    buttons.push(row);
  }
  buttons.push([Markup.button.callback(t('btn_cancel'), 'action_cancel')]);
  return Markup.inlineKeyboard(buttons);
}

function getStatsPeriodKeyboard(t) {
  return Markup.inlineKeyboard([
    [
      Markup.button.callback(t('period_today'), 'stats_today'),
      Markup.button.callback(t('period_yesterday'), 'stats_yesterday'),
    ],
    [
      Markup.button.callback(t('period_week'), 'stats_week'),
      Markup.button.callback(t('period_month'), 'stats_month'),
    ],
    [
      Markup.button.callback(t('period_this_month'), 'stats_this_month'),
      Markup.button.callback(t('period_last_month'), 'stats_last_month'),
    ],
    [
      Markup.button.callback(t('period_year'), 'stats_year'),
    ],
    [Markup.button.callback(t('btn_back'), 'action_back')],
  ]);
}

function getDebtTypeKeyboard(t) {
  return Markup.inlineKeyboard([
    [Markup.button.callback(t('btn_lent'), 'debt_type_lent')],
    [Markup.button.callback(t('btn_borrowed'), 'debt_type_borrowed')],
    [Markup.button.callback(t('btn_my_debts'), 'debt_list')],
    [Markup.button.callback(t('btn_back'), 'action_back')],
  ]);
}

function getBudgetPeriodKeyboard(t) {
  return Markup.inlineKeyboard([
    [
      Markup.button.callback(t('period_daily'), 'budget_daily'),
      Markup.button.callback(t('period_weekly'), 'budget_weekly'),
    ],
    [Markup.button.callback(t('period_monthly'), 'budget_monthly')],
    [Markup.button.callback(t('btn_back'), 'action_back')],
  ]);
}

function getReportsKeyboard(t) {
  return Markup.inlineKeyboard([
    [
      Markup.button.callback(t('btn_pdf'), 'report_pdf'),
      Markup.button.callback(t('btn_excel'), 'report_excel'),
    ],
    [Markup.button.callback(t('btn_csv'), 'report_csv')],
    [Markup.button.callback(t('btn_back'), 'action_back')],
  ]);
}

function getYesNoKeyboard(t, yesAction, noAction) {
  return Markup.inlineKeyboard([
    [
      Markup.button.callback(t('btn_yes'), yesAction),
      Markup.button.callback(t('btn_no'), noAction),
    ],
  ]);
}

module.exports = {
  getIncomeCategoriesKeyboard,
  getExpenseCategoriesKeyboard,
  getStatsPeriodKeyboard,
  getDebtTypeKeyboard,
  getBudgetPeriodKeyboard,
  getReportsKeyboard,
  getYesNoKeyboard,
};
