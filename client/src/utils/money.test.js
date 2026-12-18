import { describe, it, expect } from 'vitest';
import { formatPaise, rupeesToPaise, paiseToRupeeInput, splitEqually } from './money';

// Intl may use a narrow no-break space in some locales; normalise for comparison.
const normalise = (s) => s.replace(/\s/g, ' ');

describe('formatPaise', () => {
  it('formats paise as INR with Indian digit grouping', () => {
    expect(normalise(formatPaise(123450))).toBe('₹1,234.50');
    expect(normalise(formatPaise(12345678900))).toBe('₹12,34,56,789.00');
  });

  it('formats zero and small values', () => {
    expect(formatPaise(0)).toBe('₹0.00');
    expect(formatPaise(5)).toBe('₹0.05');
  });

  it('treats non-numeric input as zero', () => {
    expect(formatPaise(undefined)).toBe('₹0.00');
    expect(formatPaise(NaN)).toBe('₹0.00');
  });
});

describe('rupeesToPaise', () => {
  it('converts valid strings', () => {
    expect(rupeesToPaise('12.34')).toBe(1234);
    expect(rupeesToPaise('12.3')).toBe(1230);
    expect(rupeesToPaise('12')).toBe(1200);
    expect(rupeesToPaise('12.')).toBe(1200);
    expect(rupeesToPaise(' 0.5 ')).toBe(50);
    expect(rupeesToPaise('0')).toBe(0);
  });

  it('converts numbers without floating point drift', () => {
    expect(rupeesToPaise(0.29)).toBe(29);
    expect(rupeesToPaise(19.99)).toBe(1999);
    expect(rupeesToPaise(100)).toBe(10000);
  });

  it('rejects invalid input', () => {
    expect(rupeesToPaise('12.345')).toBeNull();
    expect(rupeesToPaise('-5')).toBeNull();
    expect(rupeesToPaise(-5)).toBeNull();
    expect(rupeesToPaise('abc')).toBeNull();
    expect(rupeesToPaise('')).toBeNull();
    expect(rupeesToPaise('1e3')).toBeNull();
    expect(rupeesToPaise(NaN)).toBeNull();
    expect(rupeesToPaise(null)).toBeNull();
    expect(rupeesToPaise(undefined)).toBeNull();
  });
});

describe('paiseToRupeeInput', () => {
  it('produces a two-decimal string', () => {
    expect(paiseToRupeeInput(1250)).toBe('12.50');
    expect(paiseToRupeeInput(7)).toBe('0.07');
  });
});

describe('splitEqually', () => {
  it('splits evenly when divisible', () => {
    expect(splitEqually(900, 3)).toEqual([300, 300, 300]);
  });

  it('gives the remainder to the first people', () => {
    expect(splitEqually(1000, 3)).toEqual([334, 333, 333]);
    expect(splitEqually(1001, 4)).toEqual([251, 250, 250, 250]);
  });

  it('always sums to the total', () => {
    const parts = splitEqually(12345, 7);
    expect(parts.reduce((a, b) => a + b, 0)).toBe(12345);
  });

  it('returns an empty array for invalid input', () => {
    expect(splitEqually(1000, 0)).toEqual([]);
    expect(splitEqually(-1, 2)).toEqual([]);
    expect(splitEqually(10.5, 2)).toEqual([]);
  });
});
