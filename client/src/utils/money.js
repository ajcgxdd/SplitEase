// All money in the app is stored and transferred as integer paise (₹1 = 100 paise).

const inrFormatter = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

/** Format integer paise as a rupee string, e.g. 123450 -> "₹1,234.50". */
export function formatPaise(paise) {
  const value = Number.isFinite(paise) ? paise : 0;
  return inrFormatter.format(value / 100);
}

const RUPEE_PATTERN = /^\d+(\.\d{0,2})?$/;

/**
 * Convert a rupee amount (string or number) into integer paise.
 * Returns null for empty, negative, non-numeric, or >2 decimal inputs.
 * Uses string parsing to avoid floating point errors (e.g. 0.29 * 100).
 */
export function rupeesToPaise(input) {
  if (input === null || input === undefined) return null;
  if (typeof input === 'number' && !Number.isFinite(input)) return null;

  const text = String(input).trim();
  if (!RUPEE_PATTERN.test(text)) return null;

  const [whole, fraction = ''] = text.split('.');
  const paise = Number(whole) * 100 + Number(fraction.padEnd(2, '0'));
  return Number.isSafeInteger(paise) ? paise : null;
}

/** Convert integer paise into a plain rupee string for form inputs, e.g. 1250 -> "12.50". */
export function paiseToRupeeInput(paise) {
  if (!Number.isFinite(paise)) return '';
  return (paise / 100).toFixed(2);
}

/**
 * Split a total equally among n people, mirroring the server:
 * everyone gets floor(total / n); the first `remainder` people get +1 paisa.
 */
export function splitEqually(totalPaise, n) {
  if (!Number.isInteger(totalPaise) || totalPaise < 0 || !Number.isInteger(n) || n <= 0) {
    return [];
  }
  const base = Math.floor(totalPaise / n);
  const remainder = totalPaise % n;
  return Array.from({ length: n }, (_, i) => base + (i < remainder ? 1 : 0));
}
