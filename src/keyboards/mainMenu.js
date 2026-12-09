const { Markup } = require('telegraf');

function getMainMenu(t) {
  return Markup.keyboard([
    [t('btn_balance'), t('btn_income')],
    [t('btn_expense'), t('btn_stats')],
    [t('btn_debts'), t('btn_budget')],
    [t('btn_savings'), t('btn_reports')],
    [t('btn_reminders'), t('btn_profile')],
    [t('btn_language'), t('btn_help')],
  ]).resize();
}

function getLanguageKeyboard() {
  return Markup.inlineKeyboard([
    [
      Markup.button.callback('🇺🇿 O‘zbek', 'lang_uz'),
      Markup.button.callback('🇷🇺 Русский', 'lang_ru'),
    ],
    [Markup.button.callback('🇬🇧 English', 'lang_en')],
  ]);
}

function getCurrencyKeyboard() {
  return Markup.inlineKeyboard([
    [
      Markup.button.callback("🇺🇿 UZS", 'currency_UZS'),
      Markup.button.callback('🇺🇸 USD', 'currency_USD'),
    ],
    [
      Markup.button.callback('🇪🇺 EUR', 'currency_EUR'),
      Markup.button.callback('🇷🇺 RUB', 'currency_RUB'),
    ],
    [
      Markup.button.callback('🇬🇧 GBP', 'currency_GBP'),
      Markup.button.callback('🇰🇿 KZT', 'currency_KZT'),
    ],
  ]);
}

function getConfirmKeyboard(t) {
  return Markup.inlineKeyboard([
    [
      Markup.button.callback(t('btn_confirm'), 'confirm_yes'),
      Markup.button.callback(t('btn_cancel'), 'confirm_no'),
    ],
  ]);
}

function getBackCancelKeyboard(t) {
  return Markup.inlineKeyboard([
    [
      Markup.button.callback(t('btn_back'), 'action_back'),
      Markup.button.callback(t('btn_cancel'), 'action_cancel'),
    ],
  ]);
}

function removeKeyboard() {
  return Markup.removeKeyboard();
}

module.exports = {
  getMainMenu,
  getLanguageKeyboard,
  getCurrencyKeyboard,
  getConfirmKeyboard,
  getBackCancelKeyboard,
  removeKeyboard,
};
