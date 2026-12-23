/** Keeps what belongs to a number: digits, and one decimal point when `decimals` (a comma counts as one). */
export function typedNumber(text: string, decimals = false): string {
  const plain = (decimals && !text.includes('.') ? text.replace(',', '.') : text).replace(decimals ? /[^\d.]/g : /\D/g, '');
  const point = plain.indexOf('.');
  return point < 0 ? plain : plain.slice(0, point + 1) + plain.slice(point + 1).replace(/\./g, '');
}

/** The cleaned text, and where the cursor belongs in it. */
export function typedNumberAt(text: string, cursor: number, decimals = false): { text: string; cursor: number } {
  const cleaned = typedNumber(text, decimals);
  const before = typedNumber(text.slice(0, cursor), decimals);
  return { text: cleaned, cursor: Math.min(before.length, cleaned.length) };
}
