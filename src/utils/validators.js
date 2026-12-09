const { z } = require('zod');

const amountSchema = z
  .number()
  .positive('Amount must be positive')
  .finite();

const dateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be YYYY-MM-DD');

const nameSchema = z
  .string()
  .min(1, 'Name is required')
  .max(100, 'Name is too long');

function validateAmount(value) {
  try {
    const num = typeof value === 'string' ? parseFloat(value.replace(/,/g, '.')) : value;
    amountSchema.parse(num);
    return { success: true, data: num };
  } catch (e) {
    return { success: false, error: e.errors?.[0]?.message || 'Invalid amount' };
  }
}

function validateDate(value) {
  try {
    dateSchema.parse(value);
    return { success: true, data: value };
  } catch (e) {
    return { success: false, error: e.errors?.[0]?.message || 'Invalid date' };
  }
}

function validateName(value) {
  try {
    nameSchema.parse(String(value).trim());
    return { success: true, data: String(value).trim() };
  } catch (e) {
    return { success: false, error: e.errors?.[0]?.message || 'Invalid name' };
  }
}

function isValidPhone(phone) {
  if (!phone || phone === '-') return true;
  const cleaned = String(phone).replace(/[\s\-()]/g, '');
  return /^\+?\d{7,15}$/.test(cleaned);
}

module.exports = {
  validateAmount,
  validateDate,
  validateName,
  isValidPhone,
  amountSchema,
  dateSchema,
  nameSchema,
};
