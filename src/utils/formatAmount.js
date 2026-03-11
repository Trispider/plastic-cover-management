// src/utils/formatAmount.js

/**
 * Splits amount into two parts for display:
 * - left: all digits except last 2
 * - right: last 2 digits
 * 
 * Examples:
 *   10000   → { left: '100',   right: '00' }
 *   15075   → { left: '150',   right: '75' }
 *   100000  → { left: '1,000', right: '00' }
 *   4500    → { left: '45',    right: '00' }
 *   250     → { left: '2',     right: '50' }
 *   99      → { left: '0',     right: '99' }
 *   5       → { left: '0',     right: '05' }
 *
 * All calculations remain with full numbers. This is ONLY for display.
 */
export const splitAmount = (amount) => {
  const num = Math.round(parseFloat(amount) || 0);
  const left = Math.floor(num / 100);
  const right = num % 100;
  return {
    left: left.toLocaleString('en-IN'),
    right: String(Math.abs(right)).padStart(2, '0')
  };
};

/**
 * Full formatted amount with ₹ symbol
 */
export const formatFull = (amount) => {
  const num = parseFloat(amount) || 0;
  return `₹${num.toLocaleString('en-IN')}`;
};