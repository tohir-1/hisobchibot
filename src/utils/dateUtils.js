const dayjs = require('dayjs');
const utc = require('dayjs/plugin/utc');
const timezone = require('dayjs/plugin/timezone');
const customParseFormat = require('dayjs/plugin/customParseFormat');

dayjs.extend(utc);
dayjs.extend(timezone);
dayjs.extend(customParseFormat);

const DEFAULT_TZ = 'Asia/Tashkent';

function now(tz = DEFAULT_TZ) {
  return dayjs().tz(tz);
}

function today(tz = DEFAULT_TZ) {
  return dayjs().tz(tz).format('YYYY-MM-DD');
}

function formatDate(date, format = 'YYYY-MM-DD', tz = DEFAULT_TZ) {
  return dayjs(date).tz(tz).format(format);
}

function parseDate(input, tz = DEFAULT_TZ) {
  if (!input) return null;
  const str = String(input).trim().toLowerCase();
  if (['bugun', 'сегодня', 'today', 'сейчас'].includes(str)) {
    return today(tz);
  }
  const parsed = dayjs(str, ['YYYY-MM-DD', 'DD.MM.YYYY', 'DD/MM/YYYY'], true);
  if (parsed.isValid()) {
    return parsed.format('YYYY-MM-DD');
  }
  return null;
}

function getPeriodRange(period, tz = DEFAULT_TZ) {
  const now = dayjs().tz(tz);
  switch (period) {
    case 'today':
      return {
        start: now.startOf('day').format('YYYY-MM-DD'),
        end: now.endOf('day').format('YYYY-MM-DD'),
      };
    case 'yesterday':
      return {
        start: now.subtract(1, 'day').startOf('day').format('YYYY-MM-DD'),
        end: now.subtract(1, 'day').endOf('day').format('YYYY-MM-DD'),
      };
    case 'week':
      return {
        start: now.subtract(6, 'day').startOf('day').format('YYYY-MM-DD'),
        end: now.endOf('day').format('YYYY-MM-DD'),
      };
    case 'month':
      return {
        start: now.subtract(29, 'day').startOf('day').format('YYYY-MM-DD'),
        end: now.endOf('day').format('YYYY-MM-DD'),
      };
    case 'this_month':
      return {
        start: now.startOf('month').format('YYYY-MM-DD'),
        end: now.endOf('month').format('YYYY-MM-DD'),
      };
    case 'last_month':
      return {
        start: now.subtract(1, 'month').startOf('month').format('YYYY-MM-DD'),
        end: now.subtract(1, 'month').endOf('month').format('YYYY-MM-DD'),
      };
    case 'year':
      return {
        start: now.startOf('year').format('YYYY-MM-DD'),
        end: now.endOf('year').format('YYYY-MM-DD'),
      };
    default:
      return {
        start: now.startOf('day').format('YYYY-MM-DD'),
        end: now.endOf('day').format('YYYY-MM-DD'),
      };
  }
}

module.exports = {
  now,
  today,
  formatDate,
  parseDate,
  getPeriodRange,
  dayjs,
};
