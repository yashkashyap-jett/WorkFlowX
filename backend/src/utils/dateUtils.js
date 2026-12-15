const AppError = require('./AppError');

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Parse a YYYY-MM-DD date string strictly in UTC midnight to avoid timezone drift.
 */
function parseIsoDate(dateStr) {
  if (typeof dateStr !== 'string' || !ISO_DATE_RE.test(dateStr)) {
    throw new AppError('Invalid date format. Expected YYYY-MM-DD.', 400);
  }
  const [year, month, day] = dateStr.split('-').map(Number);
  const utcDate = new Date(Date.UTC(year, month - 1, day));
  if (
    utcDate.getUTCFullYear() !== year ||
    utcDate.getUTCMonth() !== month - 1 ||
    utcDate.getUTCDate() !== day
  ) {
    throw new AppError(`Invalid calendar date: ${dateStr}`, 400);
  }
  return utcDate;
}

/**
 * Return today's date as YYYY-MM-DD in local server calendar date.
 */
function getTodayIsoDate() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Calculate inclusive calendar days between startDate and endDate (YYYY-MM-DD).
 * Policy: Counts all calendar days inclusive (including weekends; public holidays are not excluded).
 */
function calculateInclusiveDays(startDateStr, endDateStr) {
  const start = parseIsoDate(startDateStr);
  const end = parseIsoDate(endDateStr);
  const diffMs = end.getTime() - start.getTime();
  if (diffMs < 0) {
    throw new AppError('End date cannot be earlier than start date.', 400);
  }
  const msPerDay = 24 * 60 * 60 * 1000;
  return Math.floor(diffMs / msPerDay) + 1;
}

module.exports = {
  parseIsoDate,
  getTodayIsoDate,
  calculateInclusiveDays,
};

