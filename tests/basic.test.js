const { describe, it } = require('node:test');
const assert = require('node:assert');
const { toMinorUnits, toMajorUnits, formatMoney, parseAmount } = require('../src/utils/formatMoney');
const { parseDate, today } = require('../src/utils/dateUtils');

describe('formatMoney', () => {
  it('converts UZS correctly', () => {
    assert.strictEqual(toMinorUnits(1000, 'UZS'), 1000);
    assert.strictEqual(toMajorUnits(1000, 'UZS'), 1000);
  });

  it('converts USD correctly', () => {
    assert.strictEqual(toMinorUnits(10.5, 'USD'), 1050);
    assert.strictEqual(toMajorUnits(1050, 'USD'), 10.5);
  });

  it('parses amount input', () => {
    assert.strictEqual(parseAmount('1000', 'UZS'), 1000);
    assert.strictEqual(parseAmount('10.50', 'USD'), 1050);
    assert.strictEqual(parseAmount('-5', 'UZS'), null);
  });

  it('formats money', () => {
    const result = formatMoney(1000000, 'UZS');
    assert.ok(result.includes("so'm") || result.includes('1'));
  });
});

describe('dateUtils', () => {
  it('returns today', () => {
    const d = today();
    assert.match(d, /^\d{4}-\d{2}-\d{2}$/);
  });

  it('parses dates', () => {
    assert.strictEqual(parseDate('2025-01-15'), '2025-01-15');
    assert.ok(parseDate('today') || parseDate('bugun'));
  });
});
