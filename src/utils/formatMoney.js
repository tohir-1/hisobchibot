const config = require('../config/config');

/**
 * Convert major currency unit to minor (integer) units
 * e.g. 100.50 USD -> 10050
 */
function toMinorUnits(amount, currency = 'UZS') {
  const curr = config.currencies[currency] || config.currencies.UZS;
  const decimals = curr.decimals;
  const factor = Math.pow(10, decimals);
  return Math.round(Number(amount) * factor);
}

/**
 * Convert minor units back to major units
 */
function toMajorUnits(amount, currency = 'UZS') {
  const curr = config.currencies[currency] || config.currencies.UZS;
  const decimals = curr.decimals;
  const factor = Math.pow(10, decimals);
  return Number(amount) / factor;
}

/**
 * Format money for display
 */
function formatMoney(amountMinor, currency = 'UZS', showSymbol = true) {
  const curr = config.currencies[currency] || config.currencies.UZS;
  const major = toMajorUnits(amountMinor, currency);
  const formatted = major.toLocaleString('en-US', {
    minimumFractionDigits: curr.decimals,
    maximumFractionDigits: curr.decimals,
  });
  if (showSymbol) {
    return `${formatted} ${curr.symbol}`;
  }
  return formatted;
}

/**
 * Parse user input amount to minor units
 */
function parseAmount(input, currency = 'UZS') {
  if (typeof input === 'number') {
    return toMinorUnits(input, currency);
  }
  const cleaned = String(input)
    .replace(/\s/g, '')
    .replace(/,/g, '.')
    .replace(/[^\d.-]/g, '');
  const num = parseFloat(cleaned);
  if (isNaN(num) || num < 0) {
    return null;
  }
  return toMinorUnits(num, currency);
}

module.exports = {
  toMinorUnits,
  toMajorUnits,
  formatMoney,
  parseAmount,
};
